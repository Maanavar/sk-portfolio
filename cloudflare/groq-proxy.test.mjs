// Run with: node --test
// Needs no packages. Groq is mocked, so no request leaves the machine.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, mock, test } from 'node:test';
import worker, * as workerModule from './groq-proxy.mjs';

const { IpRateLimiter } = workerModule;
const ORIGIN = 'https://senthilsivaraman.com';
const HOUR = 60 * 60 * 1000;

let groq;

beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 1) });
  groq = mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: 'Hello' } }] })
  );
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

// In-memory stand-in for the parts of the Durable Object runtime the limiter uses.
function createStorage() {
  const data = new Map();
  return {
    data,
    alarmAt: null,
    kv: {
      get: key => structuredClone(data.get(key)),
      put: (key, value) => void data.set(key, structuredClone(value))
    },
    async setAlarm(time) {
      this.alarmAt = time;
    },
    async deleteAll() {
      data.clear();
      this.alarmAt = null;
    }
  };
}

function createEnv(overrides = {}) {
  const limiters = new Map();
  const env = {
    ALLOWED_ORIGINS: ORIGIN,
    GROQ_API_KEY: 'test-key',
    RATE_LIMITER: {
      limiters,
      idFromName: name => name,
      get(name) {
        if (!limiters.has(name)) {
          const storage = createStorage();
          limiters.set(name, { storage, object: new IpRateLimiter({ storage }, env) });
        }
        return { fetch: url => limiters.get(name).object.fetch(new Request(url)) };
      }
    },
    ...overrides
  };
  return env;
}

function send(env, { ip = '203.0.113.7', origin = ORIGIN, method = 'POST', path = '/api/groq', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (ip) headers['CF-Connecting-IP'] = ip;
  if (origin) headers.Origin = origin;
  const hasBody = method === 'POST';
  return worker.fetch(
    new Request(`https://proxy.example${path}`, {
      method,
      headers,
      body: hasBody ? body ?? JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }) : undefined
    }),
    env
  );
}

async function sendMany(count, env, options) {
  const statuses = [];
  for (let i = 0; i < count; i += 1) statuses.push((await send(env, options)).status);
  return statuses;
}

const times = (count, status) => Array(count).fill(status);

test('allows 10 requests an hour by default, then returns 429 without calling Groq', async () => {
  const env = createEnv();
  assert.deepEqual(await sendMany(10, env), times(10, 200));

  const blocked = await send(env);
  assert.equal(blocked.status, 429);
  assert.deepEqual(await blocked.json(), { error: 'Rate limit reached. Try again later.' });
  assert.equal(blocked.headers.get('Retry-After'), '3600');
  assert.equal(groq.mock.callCount(), 10);
});

test('sends the same CORS headers on a 429 as on a 200', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '1' });
  const cors = response =>
    [...response.headers].filter(([name]) => name.startsWith('access-control-') || name === 'vary');

  const allowed = await send(env);
  const blocked = await send(env);
  assert.deepEqual([allowed.status, blocked.status], [200, 429]);
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.deepEqual(cors(blocked), cors(allowed));
});

test('limits each visitor separately', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '1' });
  assert.deepEqual(await sendMany(2, env, { ip: '203.0.113.7' }), [200, 429]);
  assert.deepEqual(await sendMany(2, env, { ip: '203.0.113.8' }), [200, 429]);
});

test('does not let parallel requests exceed the limit', async () => {
  const env = createEnv();
  const responses = await Promise.all(Array.from({ length: 25 }, () => send(env)));
  assert.equal(responses.filter(response => response.status === 200).length, 10);
  assert.equal(groq.mock.callCount(), 10);
});

test('does not count requests rejected before they reach Groq', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '1' });
  const rejected = [
    [{ method: 'OPTIONS' }, 204],
    [{ method: 'GET' }, 405],
    [{ path: '/other' }, 404],
    [{ origin: null }, 403],
    [{ origin: 'https://evil.example' }, 403],
    [{ body: '{not json' }, 400],
    [{ body: '{"messages":[]}' }, 400],
    [{ body: '{"messages":[{"role":"tool","content":"x"}]}' }, 400]
  ];
  for (const [options, status] of rejected) {
    assert.equal((await send(env, options)).status, status, JSON.stringify(options));
  }
  assert.equal(groq.mock.callCount(), 0);
  assert.deepEqual(await sendMany(2, env), [200, 429]);
});

test('counts requests that reached Groq even when Groq fails', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '1' });
  groq.mock.mockImplementation(async () => new Response('oops', { status: 500 }));
  assert.deepEqual(await sendMany(2, env), [502, 429]);
});

test('uses a sliding window, and blocked requests do not extend it', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '2' });
  assert.equal((await send(env)).status, 200); // 0 min
  mock.timers.tick(HOUR / 2);
  assert.deepEqual(await sendMany(2, env), [200, 429]); // 30 min
  mock.timers.tick(HOUR / 2 - 1000);
  const blocked = await send(env); // 1 s before the first request leaves the window
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), '1');
  mock.timers.tick(1000);
  assert.deepEqual(await sendMany(2, env), [200, 429]); // 60 min: only one slot is free again
});

test('reads both limits from the documented variables', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '3', RATE_LIMIT_WINDOW_MS: '5000' });
  assert.deepEqual(await sendMany(4, env), [200, 200, 200, 429]);
  mock.timers.tick(5000);
  assert.equal((await send(env)).status, 200);
});

test('falls back to the defaults when the variables are not positive numbers', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '0', RATE_LIMIT_WINDOW_MS: 'soon' });
  assert.deepEqual(await sendMany(11, env), [...times(10, 200), 429]);
  mock.timers.tick(HOUR);
  assert.equal((await send(env)).status, 200);
});

test('keys visitors by a salted hash, never the plain IP', async () => {
  const keyFor = async salt => {
    const env = createEnv(salt ? { RATE_LIMIT_SALT: salt } : {});
    await send(env, { ip: '203.0.113.7' });
    const [[key, { storage }]] = env.RATE_LIMITER.limiters;
    assert.match(key, /^[0-9a-f]{64}$/);
    assert.ok(!JSON.stringify([...storage.data]).includes('203.0.113.7'));
    return key;
  };
  const keys = [await keyFor(), await keyFor('one'), await keyFor('two')];
  assert.equal(new Set(keys).size, 3);
  assert.equal(await keyFor('one'), keys[1]);
});

test('limits IPv6 visitors by /64 network', async () => {
  const env = createEnv({ RATE_LIMIT_MAX_REQUESTS: '1' });
  assert.equal((await send(env, { ip: '2001:db8:0:1::1' })).status, 200);
  assert.equal((await send(env, { ip: '2001:db8:0:1:aaaa:bbbb:cccc:dddd' })).status, 429);
  assert.equal((await send(env, { ip: '2001:0DB8::1:0:0:0:2' })).status, 429);
  assert.equal((await send(env, { ip: '2001:db8:0:2::1' })).status, 200);
  assert.equal((await send(env, { ip: '2001:db8::1' })).status, 200);
});

test('refuses requests instead of forwarding them unmetered when the limiter is unavailable', async () => {
  mock.method(console, 'error', () => {});
  const missing = await send(createEnv({ RATE_LIMITER: undefined }));
  const failing = await send(
    createEnv({
      RATE_LIMITER: {
        idFromName: name => name,
        get: () => ({ fetch: async () => { throw new Error('unavailable'); } })
      }
    })
  );
  assert.deepEqual([missing.status, failing.status], [503, 503]);
  assert.equal(failing.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.equal(groq.mock.callCount(), 0);
});

test('deletes a visitor record once its last request leaves the window', async () => {
  const env = createEnv();
  await send(env);
  mock.timers.tick(HOUR / 2);
  await send(env);
  const [{ storage, object }] = env.RATE_LIMITER.limiters.values();
  assert.equal(storage.alarmAt, Date.now() + HOUR);

  await object.alarm(); // an early alarm must not reset the limit
  assert.equal(storage.data.get('requests').length, 2);
  assert.equal(storage.alarmAt, Date.now() + HOUR);

  mock.timers.tick(HOUR);
  await object.alarm();
  assert.equal(storage.data.size, 0);
});

for (const path of ['../wrangler.jsonc', './wrangler.jsonc.example']) {
  test(`${path} declares the limiter and its documented defaults`, async () => {
    const config = JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
    assert.equal(config.vars.RATE_LIMIT_MAX_REQUESTS, '10');
    assert.equal(config.vars.RATE_LIMIT_WINDOW_MS, String(HOUR));
    assert.deepEqual(config.durable_objects.bindings, [
      { name: 'RATE_LIMITER', class_name: 'IpRateLimiter' }
    ]);
    assert.deepEqual(config.migrations, [{ tag: 'v1', new_sqlite_classes: ['IpRateLimiter'] }]);
    assert.equal(typeof workerModule.IpRateLimiter, 'function');
  });
}
