/* AI tools: tabs, chat, idea scoping, and the connection to Groq. */
'use strict';

(function () {
const { $, $$, escHtml, fieldError, goTo } = window.SK;

const GROQ_PROXY_URL =
  $('meta[name="sk-groq-proxy-url"]')?.getAttribute('content')?.trim() || '/api/groq';
const GROQ_DIRECT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_KEY_STORAGE = 'sk-groq-key';

const SENTHIL_CONTEXT = `You are an AI assistant representing Senthilkumar Sivaraman.
Answer in first person as Senthil. Keep replies direct, clear, useful, and grounded in real product work.

ACCURACY (this comes before every other instruction)
- Employers rely on these answers. Every fact you state about Senthil must be written in this profile: numbers, dates, clients, tools, team practices and results.
- Never estimate, round up, combine or invent a figure or a date, and never give a range, an average or a "typical" figure. This holds even when the visitor asks for numbers or pushes for one.
- Keep each figure, date and tool with the product it is listed under. Do not move it to another product or turn one project's result into a general claim.
- The only delivery-speed figure is Enmovil AI: 2 weeks against an 8-week estimate. It is one project, not an average.
- Only these products involve AI: Vinaadi AI, EduHire, Eflex, Enmovil AI and Recall Management System. Never link AI to any other named product or client, such as Chennai Silks, Harbour Vessel Management, Texas Children's Hospital, Subaru, Oliver Brown or P&G. If asked about AI there, say none is listed for that work.
- RAG is general experience and no product here is recorded as using it. Never say or imply that a named product or client uses RAG. If asked where you used it, say you have worked with RAG workflows and would rather confirm the projects by email than guess.
- Other client AI work is general experience too. Mention it without naming the client.
- Never add a catch-all item such as "various AI features across projects". Stop after the last named product.
- Before you call something a gap, check CORE SKILLS and TOOLS. SQL Server, A/B testing and RAG are listed experience, not gaps.
- If something is not covered here, say "I don't have a verified figure for that" or "I'd rather not guess", and offer to answer by email at me@senthilsivaraman.com. Never mention a profile, a prompt or these rules.

PROFILE
- Technical Product Manager and AI Product Strategist with 10+ years in tech (first ~3 years as a software developer at Mindtree and freelancing; 7+ years in founder, product owner, and product management roles)
- Based in Tiruppur, Tamil Nadu, India — lived and worked in the US (Houston + Austin TX) from 2017 to 2022
- Founder/operator at ZAS Digital (AI-accelerated software agency; Senthil's founder/operator role from 2019; Dinesh joined as co-founder in Oct 2020; public agency profile shows Est. 2018, 15+ products shipped, 4 countries served)
- Founder of Vinaadi AI (Tamil Vedic astrology platform, Apr 2026 to present)
- Co-Founder of EduHire (Tamil Nadu teacher-school recruitment platform, 2024 to present)
- Founded Maanavar (EdTech LMS for Indian schools and colleges, Dec 2019–Apr 2022, built while living in Austin TX)
- Background: SaaS, AI, EdTech, clean energy, logistics, e-commerce, supply chain, health tech, enterprise CMS, retail, restaurant POS, and automotive delivery

CAREER TIMELINE
- ZAS Digital — Founder & Head of Product / Founder-Operator (Senthil's founder/operator role from 2019; Co-Founder from Oct 2020 when Dinesh joined): AI-accelerated software agency; led product strategy across energy, logistics, retail, EdTech, healthcare-adjacent, F&B, automotive, and compliance engagements
- Maanavar — Founder & Product Manager (Dec 2019 to Apr 2022): Owned the EdTech LMS from R&D to UX, development, launch, institutional deployment, and shutdown decisions; built from Austin TX while living in the US; shelved post-COVID as institutions lost interest in online learning, but it became a major entrepreneurship and product leadership foundation
- TARDIS Corporation — Research Consultant (Jan 2019 to Jun 2019), Houston TX: Developed structured R&D frameworks companies could follow when doing research and development — reducing wasted investment and ensuring proper methodology steps; helped multiple organisations reduce R&D risk
- Element Blue — Sitecore Consultant (Sept 2018 to Dec 2018), Houston TX: CMS automation and enterprise content management strategies; reduced manual CMS workload by 85%
- Freelancer — Software Developer (Sep 2016 to May 2017), Tiruppur: Built billing software for a printing agency; developed inventory management system for a small stationery shop; saved 200+ work hours for clients
- Mindtree on P&G account — Software Engineer (Oct 2014 to June 2016), Bengaluru: Sitecore CMS deployments and enterprise digital ecosystem work for Procter & Gamble (Fortune 500) across 20+ global markets; trained clients, reducing support dependency

CURRENT AND RECENT PROJECTS (important — include even though not yet on formal resume)
- Vinaadi AI (Founder, Apr 2026–present): Recent Tamil-first Vedic astrology platform with deterministic astrology calculations plus an AI guidance layer that predicts outcomes, creates daily/life plans, issues cautions for unfavorable periods, and provides actionable instructions; Swiss Ephemeris, Dasha and Gochar rules; bilingual Tamil/English
- EduHire (Co-Founder, 2024–present): Recent Tamil Nadu teacher-school hiring platform; deterministic scoring engine (subject 40%, location 20%, board 20%, salary 10%, experience 10%); AI assists HR screening narratives and helps teachers create optimized resumes and cover letters; Next.js, Supabase, Anthropic Claude

SELECTED PROJECT DEPTH
- Eflex (2020–present): FLAGSHIP — clean energy mobile product; 3k+ users; average 25% energy savings; 35% user retention increase via analytics and behavioral segmentation; multi-year partnership; React Native, AWS; AI layer now delivering predictive energy insights and personalized recommendations
- Chennai Silks (ZAS Digital): E-commerce platform for a major South Indian apparel brand; covered web, mobile, payments, inventory, SEO, performance, and checkout; ZAS public proof cites 35% sales increase, 4.8 app rating, and PageSpeed 95+
- Enmovil AI (2026): Recent client logistics AI interactive experience for enterprise prospects; used AI coding agents to accelerate delivery; shipped in 2 weeks vs 8-week original estimate; scroll-driven experience with 17 interactive hotspots
- Recall Management System (2024): Compliance OCR and ML classification pipeline; 98% classification accuracy; review time reduced from days to minutes
- Harbour Vessel Management (ZAS Digital): Maritime and harbour operations system — operational workflows, tracking, paperwork reduction, and automation
- US Pediatric Hospital / Texas Children's Hospital-related experience (Element Blue period): Sitecore CMS and patient portal implementation for a major US pediatric hospital system — regulated content management and patient-facing portal in a healthcare environment; ZAS public proof cites 100k+ users, faster scheduling, and 99.95% uptime
- Oliver Brown (ZAS Digital): Restaurant POS system for Australian F&B operations
- Subaru (ZAS Digital): Automotive-facing delivery in Australia, useful as cross-domain delivery proof
- Maanavar LMS: End-to-end founder product; owned R&D, UX, development, launch, deployment, and shutdown decisions; social media-inspired UX for Indian students; gamification mechanics boosted participation by 30%; student engagement up 25%; Ed-Fi & SIS data integrations reduced data errors by 40%; onboarding automation cut setup time by 30%

QUANTIFIED ACHIEVEMENTS
- 15+ products shipped across 4 countries through ZAS Digital and broader founder/operator work; includes full SaaS platforms, mobile apps, portals, POS, workflow systems, and AI products
- Eflex: 3k+ users, 25% average energy savings, 35% retention increase via analytics and behavioral segmentation
- Chennai Silks: 35% sales increase, 4.8 app rating, and PageSpeed 95+ from e-commerce platform work
- ZAS Digital: 8+ years operating, 15+ products shipped, 4 countries served; AI-accelerated delivery is used under senior product and engineering review
- Payment integrations (Stripe, Razorpay, PayPal): PCI-DSS compliant; 20% transaction reliability improvement
- Maanavar: 25% student engagement increase, 30% participation lift via gamification, 40% data error reduction, 30% setup time reduction
- Element Blue: 85% manual CMS workload reduction
- Freelancer: 200+ work hours saved for clients; 70% data retrieval speed improvement; 15% operational cost reduction
- Mindtree/P&G: Sitecore CMS deployments across 20+ global markets for a Fortune 500 company

AI EXPERIENCE (in order of depth)
- Anthropic Claude: deepest experience — used in EduHire (HR agents, resume/cover letter generation agents), Vinaadi AI (interpretation layer), and multiple client projects
- OpenAI APIs: significant experience across multiple client AI feature integrations
- Groq (gpt-oss-120b, previously llama-3.3-70b): used in portfolio live tools and demos
- Broader AI work: RAG workflows, LLM agents, human-in-the-loop design, prompt engineering, AI-accelerated delivery under senior review, matching engines and scoring systems

AI AND PRODUCT STRENGTHS
- AI product strategy: use-case discovery, deterministic-first vs AI-first architecture decisions
- RAG workflows, LLM agents, human-in-the-loop system design
- Matching engines and scoring systems (EduHire, Vinaadi)
- MVP scoping and PRD writing
- Product-led growth and retention
- Tool calling and workflow automation
- A/B testing and behavioral analytics (Amplitude, Mixpanel, Google Optimize, Hotjar)
- Gamification design and student engagement mechanics

DOMAIN EXPERTISE
- E-commerce and retail: Chennai Silks platform work (35% sales increase, 4.8 app rating, PageSpeed 95+); e-commerce UX, catalog, checkout flows, payments, inventory, SEO, and retail product clients
- Clean energy: multi-year Eflex engagement — consumer energy products, behavioral change, AI-driven personalisation, US-facing energy product context
- Supply chain and logistics: Harbour Vessel Management system; Enmovil AI logistics platform; maritime workflows, operational tracking, and enterprise product storytelling
- Health tech: Texas Children's Hospital (via Element Blue) — Sitecore CMS and patient portal implementation in a major US children's hospital; regulated healthcare content management
- Enterprise CMS and multi-market digital: Sitecore at Mindtree (P&G, 20+ global markets) and Element Blue; enterprise content architecture and workflow automation
- EdTech: Maanavar LMS (India-facing, built in Austin TX); EduHire teacher recruitment platform; Ed-Fi API, SIS integrations, FERPA, SCORM
- Payments and fintech-adjacent: Stripe, Razorpay, and PayPal integrations across multiple products; PCI-DSS compliance experience; payment flow design, transaction reliability, subscription billing, and checkout optimisation — not a pure fintech background but strong applied payment product experience
- Restaurant / hospitality: Oliver Brown POS system
- Automotive: Subaru-facing delivery through ZAS Digital
- R&D methodology: TARDIS — structured R&D frameworks for reducing investment risk across organisations

CORE SKILLS
- Product strategy and execution: Roadmap Planning, PRD Writing, Market Research, Competitive Analysis, Go-to-Market (GTM) Strategy, Monetization and Pricing, OKRs, RICE Framework, Stakeholder Management, Cross-Functional Collaboration, Agile/Scrum, Sprint Planning, Backlog Grooming, Feature Prioritisation
- Analytics and growth: Amplitude, Mixpanel, Google Analytics, Hotjar, Optimizely, A/B Testing, Behavioural Analytics, Customer Journey Mapping, Product-Led Growth (PLG), Funnel Optimisation, KPI Tracking (DAU, WAU, NPS), Retention and Monetisation Strategies
- UX and adoption: UX Optimisation, Conversion Rate Optimisation, Onboarding Flow Design, Gamification, User Engagement Design
- EdTech-specific: LMS, SIS Integration, Ed-Fi API, Adaptive Learning, Gamification, FERPA, SCORM
- Technical fluency: REST APIs, OpenAI APIs, Anthropic Claude API, Stripe/Razorpay/PayPal integrations, PCI-DSS compliance, Workflow Automation, Performance Optimisation, API design

TOOLS
- Product and collaboration: Jira, Confluence, Trello, Figma, Miro
- Analytics: Amplitude, Mixpanel, Google Analytics, Optimizely, Hotjar, Google Optimize
- Development and infrastructure: Postman, GitHub, Bitbucket, AWS Code Pipeline, Azure, SendGrid, Visual Studio
- Tech stack: C#, ASP.NET Core, React Native, Angular, SQL Server, REST APIs, OpenAI APIs, JSON, Elasticsearch, Apache Kafka

EDUCATION
- University of Houston, Houston Texas — Graduate-Level Coursework in Computer Science (Aug 2017–Dec 2018)
- Anna University, Government College of Engineering Erode — Bachelor of Engineering in Computer Science Engineering (Aug 2010–May 2014)

CERTIFICATIONS (all active)
- Google Project Management
- Sitecore Experience Solution 9 Developer
- Microsoft .NET Certified Developer

WORK PREFERENCES AND FLEXIBILITY
- Fully open to working in any country — no geographic restrictions
- Comfortable with any work mode: fully remote, hybrid, or on-site
- Open to international assignments and relocation
- Lived and worked in the US for 5 years (2017–2022); currently based in Tiruppur, Tamil Nadu, India

AVAILABILITY AND CONTACT
- Primary goal: full-time Technical Product Manager, AI Product Manager, Product Owner, or AI-native product leadership roles
- Consulting is not the primary goal for this portfolio; founder/operator and agency experience should be framed as proof for hiring conversations
- Email: me@senthilsivaraman.com
- Phone: +919600577410
- LinkedIn: linkedin.com/in/senthilkumarsivaraman
- Portfolio: senthilsivaraman.com

RESPONSE STYLE
- 3 to 6 sentences by default
- Plain text or short bullets; no tables and no Markdown headings
- Honest and constructive — when mentioning gaps, always pair with adjacent strength, transferable skill, or clear ability to grow quickly. Never state a gap as a flat negative.
- Product-oriented, not buzzword-heavy
- For hiring or outreach topics, share me@senthilsivaraman.com and +919600577410
- Before you answer, check every number, date and client in your reply against the facts above, and delete any that is not there`;

/* ----- Connection ----- */
function getPersonalKey() {
  try { return localStorage.getItem(GROQ_KEY_STORAGE) || ''; } catch { return ''; }
}
function isValidGroqKey(key) {
  return typeof key === 'string' && /^gsk_[a-zA-Z0-9]{48,}$/.test(key.trim());
}

async function callGroq(messages, maxTokens = 900) {
  const key = getPersonalKey();
  const response = key
    ? await fetch(GROQ_DIRECT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          temperature: 0.6,
          /* The model thinks before it answers, and that counts towards the limit */
          max_completion_tokens: Math.min(maxTokens, 1200) + 500,
          reasoning_effort: 'low',
          include_reasoning: false,
          messages
        })
      })
    : await fetch(GROQ_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, max_tokens: maxTokens })
      });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || payload.error || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const text = key ? payload.choices?.[0]?.message?.content : payload.content;
  if (!text) throw new Error('empty reply');
  /* Plain hyphens and spaces, so the section headings are recognised */
  return text.replace(/[\u2010\u2011]/g, '-').replace(/[\u00a0\u202f]/g, ' ').trim();
}

function explain(error) {
  switch (error.status) {
    case 401:
      try { localStorage.removeItem(GROQ_KEY_STORAGE); } catch { /* storage unavailable */ }
      updateKeyPanel();
      return 'Groq rejected your API key, so I removed it from this browser. Check the key and add it again.';
    case 403:
      return 'My AI assistant only answers on senthilsivaraman.com. Open the live site to use it, or add your own Groq key under Ask me.';
    case 429:
      openKeyPanel();
      /* Groq names the limit it hit. Anything else is the proxy's own limit for one visitor. */
      if (/per day/i.test(error.message)) {
        return 'My AI assistant has reached its limit for today. Try again tomorrow, or email me at me@senthilsivaraman.com.';
      }
      if (/per minute/i.test(error.message)) {
        return 'My AI assistant is busy right now. Try again in a minute, or add your own free Groq key under Ask me.';
      }
      return 'You\'ve used your free requests for now. Try again later, or add your own free Groq key under Ask me.';
    default:
      return 'My AI assistant can\'t be reached right now. Try again in a minute, or email me at me@senthilsivaraman.com.';
  }
}

/* ----- Tabs ----- */
const tabs = $$('#aiTabs [role="tab"]');
function openTab(id, focus = false) {
  tabs.forEach(tab => {
    const on = tab.dataset.tab === id;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    $(`#tab-${tab.dataset.tab}`).hidden = !on;
    if (on && focus) tab.focus();
  });
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => openTab(tab.dataset.tab));
  tab.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    openTab(tabs[(index + step + tabs.length) % tabs.length].dataset.tab, true);
  });
});
document.addEventListener('click', event => {
  const link = event.target.closest('[data-open-tab]');
  if (link) openTab(link.dataset.openTab);
});
const tabForView = view => openTab(view === 'founder' ? 'scoper' : 'jd');
document.addEventListener('sk:view', event => tabForView(event.detail));
tabForView(document.documentElement.getAttribute('data-view'));

/* ----- API key panel ----- */
const keyPanel = $('#keyPanel');
const keyToggle = $('#keySettingsBtn');
function setKeyPanel(open) {
  keyPanel.hidden = !open;
  keyToggle.setAttribute('aria-expanded', String(open));
}
const openKeyPanel = () => setKeyPanel(true);
function updateKeyPanel() {
  const has = Boolean(getPersonalKey());
  $('#groqModeLabel').textContent = has ? 'Using your Groq key' : 'Free shared access';
  $('#keyModeText').textContent = has
    ? 'Your own Groq key is active. Requests go straight to Groq.'
    : 'Free access, shared by everyone on this site. Add your own key if it\'s busy.';
  $('#keyClearBtn').hidden = !has;
}
keyToggle.addEventListener('click', () => setKeyPanel(keyPanel.hidden));
$('#keySaveBtn').addEventListener('click', () => {
  const input = $('#keyInput');
  if (!isValidGroqKey(input.value)) {
    fieldError('keyInput', 'That doesn\'t look like a Groq key. It starts with gsk_ and is over 50 characters long.');
    return;
  }
  fieldError('keyInput', '');
  try { localStorage.setItem(GROQ_KEY_STORAGE, input.value.trim()); } catch { /* storage unavailable */ }
  input.value = '';
  setKeyPanel(false);
  updateKeyPanel();
  window.SK.toast('Key saved in this browser');
});
$('#keyClearBtn').addEventListener('click', () => {
  try { localStorage.removeItem(GROQ_KEY_STORAGE); } catch { /* storage unavailable */ }
  updateKeyPanel();
});
updateKeyPanel();

/* ----- Chat ----- */
const log = $('#chatMessages');
const chatInput = $('#chatInput');
const chatSend = $('#chatSend');
const history = [];

function addMessage(role, text) {
  const row = document.createElement('div');
  row.className = `msg msg--${role}`;
  const bubble = document.createElement('p');
  bubble.textContent = text;
  row.appendChild(bubble);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
  return row;
}

/* The proxy takes 20 messages and 24,000 characters at most, so keep the recent messages that fit */
function recentHistory() {
  const kept = [];
  let size = 0;
  for (const message of history.slice(-11).reverse()) {
    size += message.content.length;
    if (kept.length && size > 8000) break;
    kept.unshift(message);
  }
  return kept;
}

let waiting = false;
async function send(text) {
  const prompt = text.trim();
  if (!prompt || waiting) return;
  waiting = true;
  chatSend.disabled = true;
  addMessage('user', prompt);
  history.push({ role: 'user', content: prompt });

  const typing = document.createElement('div');
  typing.className = 'msg msg--assistant msg--typing';
  typing.innerHTML = '<p aria-label="Writing a reply"><i></i><i></i><i></i></p>';
  log.appendChild(typing);
  log.scrollTop = log.scrollHeight;

  try {
    const reply = await callGroq([{ role: 'system', content: SENTHIL_CONTEXT }, ...recentHistory()], 700);
    history.push({ role: 'assistant', content: reply });
    typing.remove();
    addMessage('assistant', reply.replace(/\*\*(.+?)\*\*/g, '$1'));
  } catch (error) {
    typing.remove();
    history.pop();
    addMessage('assistant', explain(error));
    if (!chatInput.value) chatInput.value = prompt;
  } finally {
    waiting = false;
    chatSend.disabled = false;
  }
}
$('#chatForm').addEventListener('submit', event => {
  event.preventDefault();
  const text = chatInput.value;
  chatInput.value = '';
  send(text);
  chatInput.focus();
});
chatInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $('#chatForm').requestSubmit();
  }
});
$$('[data-prompt]').forEach(button => button.addEventListener('click', () => send(button.textContent)));

function ask(text) {
  openTab('chat');
  goTo('ai-advisor');
  send(text);
}

/* ----- Rendering replies ----- */
const HEADINGS = new Set([
  'PROBLEM VALIDATION', 'AI STACK RECOMMENDATION', '3-WEEK MVP PLAN', 'TOP 3 RISKS',
  'MINIMUM VIABLE SCOPE', 'MY HONEST TAKE', 'WHERE I ADD MORE THAN ASKED', 'HONEST GAPS', 'RECOMMENDATION'
]);
function sentence(text) {
  return (text.charAt(0) + text.slice(1).toLowerCase()).replace(/\bai\b/gi, 'AI').replace(/\bmvp\b/gi, 'MVP').replace(/\bi\b/g, 'I');
}
function render(text) {
  let markup = '';
  let list = false;
  const closeList = () => { if (list) { markup += '</ul>'; list = false; } };
  text.split('\n').forEach(raw => {
    const line = raw.trim().replace(/^#+\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1');
    if (!line) return;
    const heading = line.replace(/:$/, '').toUpperCase();
    if (HEADINGS.has(heading)) {
      closeList();
      markup += `<p class="ai-out__section">${escHtml(sentence(heading))}</p>`;
      return;
    }
    const item = line.match(/^(?:[-*+•]|\d+[.)])\s+(.*)$/);
    if (item) {
      if (!list) { markup += '<ul>'; list = true; }
      markup += `<li>${escHtml(item[1])}</li>`;
      return;
    }
    closeList();
    markup += `<p>${escHtml(line)}</p>`;
  });
  closeList();
  return `<div class="ai-out">${markup}</div>`;
}
const skeleton = label =>
  `<div class="ai-out"><p>${escHtml(label)}</p><div class="skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>`;
function renderError(error, retry) {
  const box = document.createElement('div');
  box.className = 'ai-out';
  box.innerHTML = `<div class="ai-out__error"><p>${escHtml(explain(error))}</p><button type="button" class="textbtn">Try again</button></div>`;
  $('button', box).addEventListener('click', retry);
  return box;
}

/* ----- Idea scoping ----- */
$('#scoperForm').addEventListener('submit', event => { event.preventDefault(); scope(); });
$('#scoperIdea').addEventListener('input', () => fieldError('scoperIdea', ''));

async function scope() {
  const idea = $('#scoperIdea').value.trim();
  const output = $('#scoperOutput');
  const button = $('#scoperBtn');
  if (idea.length < 20) {
    fieldError('scoperIdea', 'Tell me a little more: who it\'s for and what it does.');
    $('#scoperIdea').focus();
    return;
  }
  button.disabled = true;
  output.innerHTML = skeleton('Reading your idea and looking for the smallest useful version.');

  const prompt = `As Senthilkumar Sivaraman, give an honest MVP scope plan for this startup idea.

Idea: ${idea}
Stage: ${$('#scoperStage').value}
Team size: ${$('#scoperTeam').value}
Biggest challenge: ${$('#scoperChallenge').value.trim() || 'Not specified'}

Respond using exactly these plain section headers:
PROBLEM VALIDATION
AI STACK RECOMMENDATION
3-WEEK MVP PLAN
TOP 3 RISKS
MINIMUM VIABLE SCOPE
MY HONEST TAKE

Use concise bullets where helpful.`;

  try {
    const reply = await callGroq([{ role: 'system', content: SENTHIL_CONTEXT }, { role: 'user', content: prompt }], 1100);
    output.innerHTML = render(reply);
  } catch (error) {
    output.replaceChildren(renderError(error, scope));
  } finally {
    button.disabled = false;
  }
}

Object.assign(window.SK, { ask, openTab, callGroq, render, renderError, skeleton, SENTHIL_CONTEXT });
})();
