/* Job match. Rules first, AI second: requirements are recognised and scored
   here in the browser, so every line can be checked. The AI only writes the
   summary, and the match still works when it can't be reached. */
'use strict';

(function () {
  const { $, $$, escHtml, fieldError, goTo, work, reduced } = window.SK;

  /* kind: yes = clear evidence, part = partial evidence.
     cases: how strongly each project proves it. */
  const REQUIREMENTS = [
    { name: 'AI products', kind: 'yes', re: /\b(a\.?i\.?|artificial intelligence|llms?|gen(erative)?[ -]?ai|machine learning|ml|gpt|claude)\b/gi, proof: 'Vinaadi AI and EduHire both ship AI inside the product.', cases: { vinaadi: 2, eduhire: 2, recall: 1 } },
    { name: 'RAG and search', kind: 'yes', re: /\b(rag|retrieval|vector (db|database|search)s?|embeddings?|pinecone|weaviate|semantic search|knowledge base)\b/gi, proof: 'RAG workflows with Pinecone and Weaviate.', section: 'systems' },
    { name: 'Agents and automation', kind: 'yes', re: /\b(agents?|agentic|tool[- ]calling|mcp|workflow automation|automat(e|ion|ing)|copilots?)\b/gi, proof: 'Screening and resume agents in EduHire. Enmovil was built with AI coding agents.', cases: { eduhire: 2, enmovil: 2, recall: 1 } },
    { name: 'AI quality and evaluation', kind: 'yes', re: /\b(evals?|evaluation|hallucinat\w+|model (quality|performance|accuracy)|accuracy|responsible ai|guardrails?|precision|recall rate)\b/gi, proof: 'A recall classifier at 98% accuracy, with exceptions sent to people.', cases: { recall: 3 } },
    { name: 'Human oversight and trust', kind: 'yes', re: /\b(human[- ]in[- ]the[- ]loop|trust( and|&| &)? safety|explainab\w+|transparen\w+|ethic\w+|oversight|bias)\b/gi, proof: 'EduHire scores are rules that schools can see inside. Recall sends doubtful cases to a person.', cases: { recall: 2, eduhire: 2 } },
    { name: 'Zero to one', kind: 'yes', re: /\b(0[- ]?(to|→|-)[- ]?1|zero[- ]to[- ]one|mvps?|start-?ups?|founder|founding|ambigu\w+|greenfield|from scratch|entrepreneur\w*|early[- ]stage)\b/gi, proof: 'Three products founded or co-founded, from research to launch.', cases: { vinaadi: 2, maanavar: 3, eduhire: 1 } },
    { name: 'Product strategy and roadmap', kind: 'yes', re: /\b(roadmaps?|product (strategy|vision)|strateg(y|ic)|prioriti[sz]\w*|okrs?|vision)\b/gi, proof: 'Head of product at ZAS Digital since 2019.', section: 'experience', cases: { eflex: 1 } },
    { name: 'PRDs and agile delivery', kind: 'yes', re: /\b(prds?|specs?|specifications?|user stories|backlogs?|agile|scrum|sprints?|jira|acceptance criteria)\b/gi, proof: 'PRDs, roadmaps and agile delivery across 15+ shipped products.', section: 'method' },
    { name: 'Working across teams', kind: 'yes', re: /\b(stakeholders?|cross[- ]functional\w*|collaborat\w+|communicat\w+|partner with (engineering|design))\b/gi, proof: 'Client and engineering teams across 4 countries.', section: 'testimonials' },
    { name: 'Data and experiments', kind: 'yes', re: /\b(analytics|metrics|kpis?|a\/b|experiment\w*|funnels?|data[- ](driven|informed)|amplitude|mixpanel|insights)\b/gi, proof: 'Amplitude, Mixpanel and A/B testing. Eflex retention rose 35% through analytics and segmentation.', cases: { eflex: 2 } },
    { name: 'Growth and retention', kind: 'yes', re: /\b(growth|retention|activation|engagement|adoption|plg|product[- ]led|churn|conversion)\b/gi, proof: 'Eflex: 3k+ users who save 25% on average.', cases: { eflex: 3 } },
    { name: 'UX and user research', kind: 'yes', re: /\b(ux|user (research|experience|interviews?|journeys?|needs)|customer (discovery|research|interviews?|needs|empathy)|usability|wireframes?|prototyp\w+|figma|design thinking)\b/gi, proof: 'Owned research, UX and onboarding for Maanavar.', cases: { maanavar: 2, vinaadi: 1, eflex: 1 } },
    { name: 'B2B and enterprise', kind: 'yes', re: /\b(b2b|saas|enterprise|platforms?)\b/gi, proof: 'Enmovil for enterprise logistics buyers. P&G sites at Mindtree.', cases: { enmovil: 2, recall: 1 } },
    { name: 'Marketplaces and hiring tech', kind: 'yes', re: /\b(marketplaces?|two[- ]sided|matching|recruit(ment|ing)? (platform|tech|software|product)|hr ?tech|talent (platform|tech)|ats)\b/gi, proof: 'EduHire matches teachers and schools.', cases: { eduhire: 3 } },
    { name: 'EdTech', kind: 'yes', re: /\b(ed-?tech|lms|e-?learning|learning (platform|product)s?|students?|teachers?|schools?)\b/gi, proof: 'Maanavar LMS, and EduHire for schools.', cases: { maanavar: 3, eduhire: 2 } },
    { name: 'Energy and climate', kind: 'yes', re: /\b(energy|climate|utilit(y|ies)|sustainab\w+|clean ?tech|renewables?|smart home)\b/gi, proof: 'Eflex, a clean energy product since 2020.', cases: { eflex: 3 } },
    { name: 'Logistics and supply chain', kind: 'yes', re: /\b(logistics|supply chain|freight|shipping|warehouse|fleet|maritime|transportation)\b/gi, proof: 'Enmovil, plus a harbour vessel management system.', cases: { enmovil: 3 } },
    { name: 'Healthcare', kind: 'yes', re: /\b(health ?care|health ?tech|patients?|clinical|hospitals?|medical)\b/gi, proof: 'Patient portal work for a US children\'s hospital, at Element Blue.', section: 'experience' },
    { name: 'Retail and e-commerce', kind: 'yes', re: /\b(e-?commerce|retail(?! bank)|checkout|merchandis\w+|consumer goods|d2c|dtc)\b/gi, proof: 'Chennai Silks e-commerce: 35% more sales, 4.8 app rating.', section: 'experience' },
    { name: 'Payments', kind: 'part', re: /\b(payments?|fintech|billing|pci|stripe|financial services)\b/gi, proof: 'Stripe, Razorpay and PayPal integrations, PCI-DSS compliant. My background isn\'t pure fintech.', section: 'experience' },
    { name: 'Technical depth', kind: 'yes', re: /\b(apis?|sql|technical (background|depth|fluency|skills|understanding|product)|engineering (background|degree)|computer science|architecture|cloud|aws|azure|system design|software (development|engineer\w*))\b/gi, proof: 'Started as a software engineer. APIs, SQL Server, React Native and cloud work since.', section: 'experience', cases: { eduhire: 1, recall: 1 } },
    { name: 'Mobile apps', kind: 'yes', re: /\b(mobile|ios|android|react native|apps? store)\b/gi, proof: 'Eflex is mobile first, in React Native.', cases: { eflex: 2 } },
    { name: 'Compliance and documents', kind: 'yes', re: /\b(complian\w+|regulat\w+|risk management|audit\w*|ocr|document (processing|review|management)|gdpr|hipaa|soc ?2)\b/gi, proof: 'Recall management: a compliance workflow with OCR and ML.', cases: { recall: 3 } },
    { name: 'Launch and pricing', kind: 'yes', re: /\b(go[- ]to[- ]market|gtm|pricing|moneti[sz]\w+|product launch\w*|launch(es|ing|ed)?|subscriptions?)\b/gi, proof: 'EduHire launched with subscription plans and a managed service.', cases: { eduhire: 1, vinaadi: 1 } },
    { name: 'Real-time and video', kind: 'yes', re: /\b(real[- ]time|webrtc|video|streaming)\b/gi, proof: 'Live interviews over WebRTC in EduHire. Real-time alerts in Recall.', cases: { eduhire: 1, recall: 1 } },
    { name: 'Local languages and markets', kind: 'yes', re: /\b(locali[sz]\w+|multi-?lingual|languages?|internationali[sz]\w+|india|emerging markets?)\b/gi, proof: 'Vinaadi AI works in Tamil and English.', cases: { vinaadi: 3 } },
    { name: 'Location and work mode', kind: 'yes', re: /\b(remote|hybrid|on-?site|in[- ]office|relocat\w+|travel)\b/gi, proof: 'Open to remote, hybrid, on-site or relocating, in any country.', section: 'contact' },
    { name: 'Leading people', kind: 'part', re: /\b(people management|manage a team|direct reports|mentor\w*|coach\w*|lead(ing)? (a|the) team|team leadership)\b/gi, proof: 'I\'ve led product at ZAS Digital as co-founder. Ask me about team size and structure.', section: 'contact' },
    { name: 'Work authorisation', kind: 'part', re: /\b(visa|sponsorship|work (authori[sz]ation|permit)|authori[sz]ed to work|right to work|security clearance|citizens?(hip)?)\b/gi, proof: 'This depends on the country, so let\'s talk about it directly.', section: 'contact' },
    { name: 'MBA or advanced degree', kind: 'part', re: /\b(mba|master'?s|ph\.?d|advanced degree)\b/gi, proof: 'I have a BE in Computer Science and graduate coursework at the University of Houston.', section: 'experience' }
  ];
  const NOT_YET = [
    ['Gaming', /\b(gaming|video ?games?|game (design|studio))\b/i],
    ['Crypto and web3', /\b(crypto\w*|blockchain|web3|defi)\b/i],
    ['Hardware and robotics', /\b(robotics?|hardware product|firmware|semiconductors?)\b/i],
    ['Cybersecurity products', /\b(cyber ?security|infosec|threat detection|siem)\b/i],
    ['Insurance', /\b(insurance|insurtech|underwriting)\b/i],
    ['Banking', /\b(banking|lending|mortgages?|trading platform)\b/i],
    ['Ad tech', /\b(ad ?tech|programmatic|demand side)\b/i],
    ['Pharma and biotech', /\b(pharma\w*|biotech\w*|drug discovery)\b/i]
  ];

  const SAMPLE = `Senior Product Manager, AI

We build a B2B SaaS platform that helps operations teams process documents and route exceptions automatically.

What you'll do
- Own the roadmap for our AI features, from customer discovery to launch
- Work with engineering on RAG and agent workflows, and define how we evaluate quality
- Set where a human reviews the output, and keep us compliant with customer audits
- Write clear PRDs, align stakeholders, and mentor two junior PMs
- Use analytics and experiments to improve adoption and retention

What we're looking for
- 8+ years in product management, including 0 to 1 work
- A technical background and comfort with APIs
- Experience in insurance or banking is a plus
- Remote, with some travel`;

  function read(jd) {
    const found = [];
    REQUIREMENTS.forEach(req => {
      const hits = (jd.match(req.re) || []).length;
      if (hits) found.push({ ...req, hits: Math.min(hits, 3) });
    });

    const years = [...jd.matchAll(/(\d{1,2})\s*(?:\+|plus|or more|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*years?(?=[^.\n]{0,60}\b(?:experience|product|management|managing|building|working|pm)\b)/gi)].map(m => Number(m[1])).filter(n => n <= 25);
    if (years.length) {
      const need = Math.max(...years);
      const proof = '10+ years in tech, 7+ of them owning products.';
      found.push({ name: `${need}+ years of experience`, kind: need <= 7 ? 'yes' : need <= 10 ? 'part' : 'no', proof, section: 'experience', hits: 1 });
    }
    NOT_YET.forEach(([name, re]) => {
      if (re.test(jd)) found.push({ name, kind: 'no', proof: 'I don\'t have work here to show you yet.', hits: 1 });
    });

    const weight = {}, reasons = {};
    found.filter(req => req.kind !== 'no' && req.cases)
      .sort((a, b) => b.hits - a.hits)
      .forEach(req => Object.entries(req.cases).forEach(([id, strength]) => {
        weight[id] = (weight[id] || 0) + strength * req.hits;
        if (strength > 1) (reasons[id] = reasons[id] || []).push(req.name.replace(/^(?!AI|RAG|PRD|UX|B2B|EdTech)./, c => c.toLowerCase()));
      }));
    const order = Object.keys(weight).sort((a, b) => weight[b] - weight[a] || work.ids.indexOf(a) - work.ids.indexOf(b));
    return { found, order, reasons, count: kind => found.filter(req => req.kind === kind).length };
  }

  /* ----- Drawing the result ----- */
  const INK = {
    yes: { title: 'I can show you this', color: 'var(--red)' },
    part: { title: 'Partly, or worth a conversation', color: 'var(--mustard)' },
    no: { title: 'Not yet', color: 'transparent', border: 'var(--field-rule)' }
  };

  function ring(items) {
    const size = 360 / items.length;
    const point = angle => [100 + 82 * Math.cos((angle * Math.PI) / 180), 100 + 82 * Math.sin((angle * Math.PI) / 180)];
    return items.map((item, i) => {
      const gap = Math.min(5, size * 0.22);
      const from = -90 + i * size + gap / 2, to = -90 + (i + 1) * size - gap / 2;
      const [x1, y1] = point(from), [x2, y2] = point(to);
      const stroke = item.kind === 'no' ? 'var(--rule)' : INK[item.kind].color;
      return `<path data-i="${i}" d="M${x1.toFixed(2)} ${y1.toFixed(2)}A82 82 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" stroke="${stroke}"/>`;
    }).join('');
  }

  function link(req) {
    if (req.cases) {
      const id = Object.keys(req.cases).sort((a, b) => req.cases[b] - req.cases[a])[0];
      return ` <a href="#case-${id}">See ${escHtml(work.titleOf(id))}</a>`;
    }
    return '';
  }

  const SHOW = 5; /* the strongest matches first, the rest on request */

  function draw(result) {
    const rank = { yes: 0, part: 1, no: 2 };
    const items = [...result.found].sort((a, b) => rank[a.kind] - rank[b.kind] || b.hits - a.hits);
    const yes = result.count('yes');
    const group = kind => {
      const list = items.filter(item => item.kind === kind);
      if (!list.length) return '';
      const ink = INK[kind];
      const extra = list.length > SHOW + 1 ? list.length - SHOW : 0;
      return `<div class="fit__group" style="--c:${ink.color};${ink.border ? `--cb:${ink.border}` : ''}"><h4>${ink.title}</h4><ul class="fit__list">${list.map((item, n) =>
        `<li data-i="${items.indexOf(item)}"${extra && n >= SHOW ? ' hidden' : ''}><strong>${escHtml(item.name)}</strong><span>${escHtml(item.proof)}${link(item)}</span></li>`).join('')}</ul>${extra ? `<button type="button" class="textbtn" data-more>Show ${extra} more</button>` : ''}</div>`;
    };
    const box = document.createElement('div');
    box.className = 'fit';
    box.innerHTML = `
      <div class="fit__top">
        <div class="fit__ring" aria-hidden="true"><svg viewBox="0 0 200 200">${ring(items)}</svg><p>${yes}<small>of ${items.length}</small></p></div>
        <div>
          <h3>I can show evidence for ${yes} of the ${items.length} things this job asks for.</h3>
          ${result.order.length ? '<button type="button" class="btn btn--primary btn--small" data-arranged>See my work in this order</button>' : ''}
        </div>
      </div>
      ${group('yes')}${group('part')}${group('no')}
      <div data-ai></div>`;

    /* Pointing at a line lights up its part of the ring */
    const arcs = $$('.fit__ring path', box);
    $$('.fit__list li', box).forEach(li => {
      const lit = on => arcs[li.dataset.i].classList.toggle('is-lit', on);
      li.addEventListener('pointerenter', () => lit(true));
      li.addEventListener('pointerleave', () => lit(false));
    });
    $$('[data-more]', box).forEach(more => more.addEventListener('click', () => {
      const rest = $$('li[hidden]', more.previousElementSibling);
      rest.forEach(li => { li.hidden = false; });
      const first = rest.map(li => $('a', li)).find(Boolean);
      if (first) first.focus({ preventScroll: true });
      more.hidden = true;
    }));
    const go = $('[data-arranged]', box);
    if (go) go.addEventListener('click', () => goTo('projects'));
    if (!reduced.matches) {
      arcs.forEach((arc, i) => arc.animate([{ opacity: 0, strokeWidth: 2 }, { opacity: 1, strokeWidth: 15 }], { duration: 420, delay: i * 35, fill: 'backwards', easing: 'cubic-bezier(0.2, 1.3, 0.4, 1)' }));
    }
    return box;
  }

  let run = 0;
  async function summarise(jd, result, holder) {
    const mine = ++run;
    holder.innerHTML = `<div class="ai-out"><h4>In my AI assistant's words</h4>${window.SK.skeleton('Writing a short summary.')}</div>`;
    const list = kind => result.found.filter(r => r.kind === kind).map(r => r.name).join(', ') || 'none';
    const prompt = `Analyze this job description against Senthilkumar Sivaraman's actual background.
Be honest but always constructive. Do not oversell, but do not state gaps as hard negatives either.
The page already lists the matching requirements, so do not repeat them and do not give a score.

Matched with evidence: ${list('yes')}
Partial: ${list('part')}
Not yet: ${list('no')}

JOB DESCRIPTION:
${jd.slice(0, 8000)}

Respond using exactly these plain section headers, with at most 3 short bullets under each:
WHERE I ADD MORE THAN ASKED
HONEST GAPS
RECOMMENDATION

Under HONEST GAPS, acknowledge the area, then pivot to adjacent experience, transferable strength, or willingness and ability to grow quickly.
If the JD mentions work location, travel, or relocation, note that Senthil is fully open to any country, any work mode (remote, hybrid, on-site), and international assignments with no restrictions.`;
    try {
      const reply = await window.SK.callGroq([{ role: 'system', content: window.SK.SENTHIL_CONTEXT }, { role: 'user', content: prompt }], 700);
      if (mine !== run) return;
      holder.innerHTML = `<div class="ai-out"><h4>In my AI assistant's words</h4>${window.SK.render(reply)}</div>`;
    } catch (error) {
      if (mine !== run) return;
      holder.replaceChildren(window.SK.renderError(error, () => summarise(jd, result, holder)));
    }
  }

  function match() {
    const jd = $('#jdInput').value.trim();
    const output = $('#jdOutput');
    if (jd.length < 50) {
      fieldError('jdInput', 'Paste the full job description, so there\'s enough to match against.');
      $('#jdInput').focus();
      return;
    }
    const result = read(jd);
    if (result.found.length < 3) {
      fieldError('jdInput', 'I could only recognise a couple of requirements here. Add the responsibilities and requirements sections.');
      $('#jdInput').focus();
      return;
    }
    fieldError('jdInput', '');
    const box = draw(result);
    output.replaceChildren(box);
    if (window.innerWidth <= 860) output.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
    if (result.order.length) {
      const names = result.order.slice(0, 2).map(work.titleOf);
      work.order(result.order, result.reasons, `Ordered for the job you pasted, starting with ${names.join(' and ')}.`);
    }
    summarise(jd, result, $('[data-ai]', box));
  }

  $('#jdForm').addEventListener('submit', event => { event.preventDefault(); match(); });
  $('#jdInput').addEventListener('input', () => fieldError('jdInput', ''));
  $('#jdSample').addEventListener('click', () => { $('#jdInput').value = SAMPLE; match(); });

  window.SK.readJob = read;
})();
