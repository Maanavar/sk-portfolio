const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_MAX_TOKENS = 900;
const MAX_ALLOWED_TOKENS = 1200;
/* gpt-oss models think before they answer, and that counts towards the token limit */
const REASONING_HEADROOM = 500;
const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 24000;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant']);
const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 10;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname !== '/api/groq') {
      return jsonResponse({ error: 'Not found' }, 404, corsHeaders);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
    }

    const originCheck = validateOrigin(request, env);
    if (!originCheck.ok) {
      return jsonResponse({ error: originCheck.error }, originCheck.status, corsHeaders);
    }

    if (!env.GROQ_API_KEY) {
      return jsonResponse({ error: 'Missing GROQ_API_KEY secret.' }, 503, corsHeaders);
    }

    if (!env.RATE_LIMITER) {
      return jsonResponse({ error: 'Missing RATE_LIMITER binding.' }, 503, corsHeaders);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400, corsHeaders);
    }

    const normalized = normalizeRequest(body, env);
    if (!normalized.ok) {
      return jsonResponse({ error: normalized.error }, 400, corsHeaders);
    }

    // Last check before Groq, so requests rejected above never use up the limit.
    let limit;
    try {
      limit = await takeRateLimitSlot(request, env);
    } catch (error) {
      // Refuse rather than forward unmetered: the limit protects a shared key.
      console.error('Rate limiter failed:', error);
      return jsonResponse({ error: 'Rate limiter unavailable.' }, 503, corsHeaders);
    }
    if (!limit.allowed) {
      const headers = new Headers(corsHeaders);
      headers.set('Retry-After', String(Math.ceil(limit.retryAfterMs / 1000)));
      return jsonResponse({ error: 'Rate limit reached. Try again later.' }, 429, headers);
    }

    const upstream = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.GROQ_API_KEY}`
      },
      body: JSON.stringify(normalized.payload)
    });

    const upstreamText = await upstream.text();
    const upstreamPayload = parseJson(upstreamText);

    if (!upstream.ok) {
      const upstreamError =
        upstreamPayload?.error?.message || `Groq request failed with status ${upstream.status}.`;
      const status = upstream.status === 429 ? 429 : 502;
      return jsonResponse({ error: upstreamError }, status, corsHeaders);
    }

    const content = upstreamPayload?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return jsonResponse({ error: 'Groq returned an empty response.' }, 502, corsHeaders);
    }

    return jsonResponse({ content }, 200, corsHeaders);
  }
};

/**
 * Durable Object holding one visitor's recent requests; the Worker addresses it by hashed IP.
 * Allows RATE_LIMIT_MAX_REQUESTS in any RATE_LIMIT_WINDOW_MS (a sliding window, so there is
 * no reset moment around which a visitor could spend the limit twice).
 */
export class IpRateLimiter {
  constructor(ctx, env) {
    this.storage = ctx.storage;
    this.env = env;
  }

  async fetch() {
    const now = Date.now();
    const maxRequests = getPositiveInt(
      this.env.RATE_LIMIT_MAX_REQUESTS,
      DEFAULT_RATE_LIMIT_MAX_REQUESTS
    );
    const windowMs = this.windowMs();

    // storage.kv is synchronous: with no await between the read and the write,
    // parallel requests cannot both take the last slot.
    const recent = this.recentRequests(now);
    if (recent.length >= maxRequests) {
      const retryAfterMs = recent[recent.length - maxRequests] + windowMs - now;
      return Response.json({ allowed: false, retryAfterMs });
    }

    this.storage.kv.put('requests', [...recent, now]);
    await this.storage.setAlarm(now + windowMs);
    return Response.json({ allowed: true });
  }

  // Deletes the visitor's record once every request in it has left the window.
  async alarm() {
    const recent = this.recentRequests(Date.now());
    if (recent.length) {
      await this.storage.setAlarm(recent.at(-1) + this.windowMs());
    } else {
      await this.storage.deleteAll();
    }
  }

  recentRequests(now) {
    const windowStart = now - this.windowMs();
    return (this.storage.kv.get('requests') ?? []).filter(time => time > windowStart);
  }

  windowMs() {
    return getPositiveInt(this.env.RATE_LIMIT_WINDOW_MS, DEFAULT_RATE_LIMIT_WINDOW_MS);
  }
}

async function takeRateLimitSlot(request, env) {
  // Cloudflare sets CF-Connecting-IP itself, so unlike Origin a client cannot fake it.
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = await sha256Hex(`${env.RATE_LIMIT_SALT || ''}:${visitorNetwork(ip)}`);
  const limiter = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName(key));
  const response = await limiter.fetch('https://rate-limiter/');
  return response.json();
}

// An IPv6 connection usually gets a whole /64 and can switch address at will,
// so IPv6 visitors are limited by /64 prefix. IPv4 addresses are used as they are.
function visitorNetwork(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const tailGroups = tail ? tail.split(':') : [];
    while (groups.length + tailGroups.length < 8) groups.push('0');
    groups.push(...tailGroups);
  }
  return `${groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function normalizeRequest(body, env) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  if (!rawMessages.length || rawMessages.length > MAX_MESSAGES) {
    return {
      ok: false,
      error: `messages must contain between 1 and ${MAX_MESSAGES} entries.`
    };
  }

  const messages = [];
  let totalLength = 0;

  for (const entry of rawMessages) {
    const role = typeof entry?.role === 'string' ? entry.role.trim() : '';
    const content = typeof entry?.content === 'string' ? entry.content.trim() : '';

    if (!ALLOWED_ROLES.has(role)) {
      return { ok: false, error: `Unsupported message role: ${role || 'unknown'}.` };
    }

    if (!content) {
      return { ok: false, error: 'Each message must include non-empty content.' };
    }

    totalLength += content.length;
    if (totalLength > MAX_CONTENT_LENGTH) {
      return {
        ok: false,
        error: `Total prompt size cannot exceed ${MAX_CONTENT_LENGTH} characters.`
      };
    }

    messages.push({ role, content });
  }

  const requestedTokens = body.max_tokens ?? body.maxTokens;
  const maxTokens = Math.min(
    getPositiveInt(requestedTokens, DEFAULT_MAX_TOKENS),
    MAX_ALLOWED_TOKENS
  );

  const model = env.GROQ_MODEL || DEFAULT_MODEL;
  const reasons = model.startsWith('openai/gpt-oss-');

  return {
    ok: true,
    payload: {
      model,
      temperature: 0.6,
      max_completion_tokens: maxTokens + (reasons ? REASONING_HEADROOM : 0),
      /* Groq rejects these two on models that don't support them */
      ...(reasons && { reasoning_effort: 'low', include_reasoning: false }),
      messages
    }
  };
}

function validateOrigin(request, env) {
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || '');
  if (!allowedOrigins.length) {
    return { ok: false, status: 503, error: 'Missing ALLOWED_ORIGINS configuration.' };
  }

  const origin = request.headers.get('Origin');
  if (!origin) {
    return { ok: false, status: 403, error: 'Missing Origin header.' };
  }

  if (!isOriginAllowed(origin, allowedOrigins)) {
    return { ok: false, status: 403, error: 'Origin not allowed.' };
  }

  return { ok: true };
}

function buildCorsHeaders(request, env) {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  });

  const origin = request.headers.get('Origin');
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || '');
  if (origin && isOriginAllowed(origin, allowedOrigins)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }

  return headers;
}

function parseAllowedOrigins(value) {
  return String(value)
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean);
}

function isOriginAllowed(origin, allowedOrigins) {
  return allowedOrigins.some(allowed => {
    if (allowed.includes('*')) return wildcardOriginMatch(origin, allowed);
    return origin === allowed;
  });
}

function wildcardOriginMatch(origin, pattern) {
  try {
    const originUrl = new URL(origin);
    const patternUrl = new URL(pattern.replace('*.', 'placeholder.'));
    if (originUrl.protocol !== patternUrl.protocol) return false;
    const expectedHost = patternUrl.hostname.replace(/^placeholder\./, '');
    return originUrl.hostname === expectedHost || originUrl.hostname.endsWith(`.${expectedHost}`);
  } catch {
    return false;
  }
}

function getPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function jsonResponse(payload, status, headers) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
  responseHeaders.set('Cache-Control', 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  responseHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return new Response(JSON.stringify(payload), { status, headers: responseHeaders });
}

function parseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
