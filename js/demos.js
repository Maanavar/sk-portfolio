/* The six playable case studies. Each demo has two forms:
   poster(el) draws the quiet version in the tile and returns update(p), p from 0 to 1
   mount(el)  builds the full version in the case study */
'use strict';

(function () {
  /* The product pages under /work/ use this file on its own */
  const SK = window.SK = window.SK || {};
  const reduced = SK.reduced || window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';

  function svg(tag, attrs = {}, parent) {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    if (parent) parent.appendChild(el);
    return el;
  }
  function html(markup) {
    const box = document.createElement('div');
    box.innerHTML = markup.trim();
    return box.firstElementChild;
  }
  function range({ label, min, max, step = 1, value, format, onInput }) {
    const el = html(`<label class="range"><span>${label}</span><output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`);
    const input = el.querySelector('input');
    const output = el.querySelector('output');
    const paint = () => {
      const now = Number(input.value);
      input.style.setProperty('--fill', `${((now - min) / (max - min)) * 100}%`);
      output.textContent = format(now);
      input.setAttribute('aria-valuetext', output.textContent);
    };
    input.addEventListener('input', () => { paint(); onInput(Number(input.value)); });
    paint();
    return { el, input, output, set(next) { input.value = next; paint(); }, paint };
  }
  function shell(el, title, note) {
    el.innerHTML = '';
    const demo = html(`<div class="demo">
      <p class="demo__title">${title}</p>
      <div class="demo__stage"></div>
      <p class="demo__read" aria-live="polite"></p>
      <div class="demo__controls"></div>
      <p class="demo__note">${note}</p>
    </div>`);
    el.appendChild(demo);
    return {
      stage: demo.querySelector('.demo__stage'),
      read: demo.querySelector('.demo__read'),
      controls: demo.querySelector('.demo__controls')
    };
  }
  /* Small seeded generator so sample data is the same on every visit */
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ======================================================================
     Vinaadi: where the nine grahas are, worked out in the browser.
     Planets use the JPL approximate Keplerian elements, the Moon a short
     series, then the Lahiri ayanamsa shifts them to the sidereal zodiac.
     ====================================================================== */
  const DEG = Math.PI / 180;
  const wrap = angle => ((angle % 360) + 360) % 360;
  const ELEMENTS = {
    /* a, e, i, L, long. perihelion, long. node, then change per century */
    Mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    Venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
    Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
    Mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    Jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]
  };
  function helio(name, T) {
    const n = ELEMENTS[name];
    const [a, e, inc, L, peri, node] = [0, 1, 2, 3, 4, 5].map(i => n[i] + n[i + 6] * T);
    const M = wrap(L - peri + 180) - 180;
    let E = M + (e / DEG) * Math.sin(M * DEG);
    for (let i = 0; i < 6; i += 1) {
      E += (M - (E - (e / DEG) * Math.sin(E * DEG))) / (1 - e * Math.cos(E * DEG));
    }
    const x = a * (Math.cos(E * DEG) - e);
    const y = a * Math.sqrt(1 - e * e) * Math.sin(E * DEG);
    const w = (peri - node) * DEG, O = node * DEG, I = inc * DEG;
    return [
      (Math.cos(w) * Math.cos(O) - Math.sin(w) * Math.sin(O) * Math.cos(I)) * x + (-Math.sin(w) * Math.cos(O) - Math.cos(w) * Math.sin(O) * Math.cos(I)) * y,
      (Math.cos(w) * Math.sin(O) + Math.sin(w) * Math.cos(O) * Math.cos(I)) * x + (-Math.sin(w) * Math.sin(O) + Math.cos(w) * Math.cos(O) * Math.cos(I)) * y
    ];
  }
  /* Tropical longitudes in degrees for d days after noon on 1 January 2000 */
  function tropical(d) {
    const T = d / 36525;
    const precession = 1.39697 * T; /* the elements are fixed to the year 2000 */
    const earth = helio('Earth', T);
    const seen = name => {
      const p = helio(name, T);
      return wrap(Math.atan2(p[1] - earth[1], p[0] - earth[0]) / DEG + precession);
    };
    const Mm = (134.963 + 13.064993 * d) * DEG;
    const D = (297.85 + 12.190749 * d) * DEG;
    const Ms = (357.529 + 0.98560028 * d) * DEG;
    const F = (93.272 + 13.22935 * d) * DEG;
    const moon = 218.316 + 13.17639648 * d + 6.289 * Math.sin(Mm) - 1.274 * Math.sin(Mm - 2 * D)
      + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F);
    const node = wrap(125.0445 - 0.05295377 * d);
    return {
      Sun: wrap(Math.atan2(-earth[1], -earth[0]) / DEG + precession),
      Moon: wrap(moon),
      Mercury: seen('Mercury'), Venus: seen('Venus'), Mars: seen('Mars'),
      Jupiter: seen('Jupiter'), Saturn: seen('Saturn'),
      Rahu: node, Ketu: wrap(node + 180)
    };
  }
  function sidereal(d) {
    const ayanamsa = 23.853 + (1.39697 * d) / 36525;
    const at = tropical(d);
    Object.keys(at).forEach(name => { at[name] = wrap(at[name] - ayanamsa); });
    return at;
  }
  const daysNow = () => Date.now() / 86400000 - 10957.5;

  const SIGNS = {
    en: ['Mesham', 'Rishabam', 'Mithunam', 'Kadagam', 'Simmam', 'Kanni', 'Thulam', 'Viruchigam', 'Dhanusu', 'Magaram', 'Kumbam', 'Meenam'],
    ta: ['மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்', 'சிம்மம்', 'கன்னி', 'துலாம்', 'விருச்சிகம்', 'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்']
  };
  const GRAHAS = [
    { id: 'Moon', r: 62, en: 'Mo', ta: 'சந்', fill: '#ecebee', ink: '#0f1d3d' },
    { id: 'Mercury', r: 90, en: 'Me', ta: 'பு', fill: '#9fc4ff', ink: '#0f1d3d' },
    { id: 'Venus', r: 118, en: 'Ve', ta: 'சு', fill: '#ff7fae', ink: '#0f1d3d' },
    { id: 'Sun', r: 146, en: 'Su', ta: 'சூ', fill: '#fdbb12', ink: '#0f1d3d' },
    { id: 'Mars', r: 174, en: 'Ma', ta: 'செ', fill: '#e8364f', ink: '#ffffff' },
    { id: 'Jupiter', r: 202, en: 'Ju', ta: 'கு', fill: '#ffd98a', ink: '#0f1d3d' },
    { id: 'Saturn', r: 230, en: 'Sa', ta: 'ச', fill: '#7f93c9', ink: '#0f1d3d' },
    { id: 'Rahu', r: 258, en: 'Ra', ta: 'ரா', fill: '#ffffff', ink: '#0f1d3d' },
    { id: 'Ketu', r: 258, en: 'Ke', ta: 'கே', fill: '#ffffff', ink: '#0f1d3d' }
  ];
  function orbit(el) {
    const root = svg('svg', { viewBox: '0 0 680 680', class: 'orbit' }, el);
    const c = 340;
    let language = 'en';
    [...new Set(GRAHAS.map(g => g.r))].forEach(r => svg('circle', { cx: c, cy: c, r, fill: 'none', stroke: '#35508c', 'stroke-width': 3 }, root));
    svg('circle', { cx: c, cy: c, r: 306, fill: 'none', stroke: '#1b3468', 'stroke-width': 44 }, root);
    svg('circle', { cx: c, cy: c, r: 16, fill: '#fff' }, root);
    const defs = svg('defs', {}, root);
    const names = SIGNS.en.map((_, i) => {
      const mid = (i * 30 + 15 - 90) * DEG;
      const flip = Math.sin(mid) > 0.05;
      const r = flip ? 306 : 306;
      const from = mid + (flip ? 14 : -14) * DEG, to = mid + (flip ? -14 : 14) * DEG;
      const id = `sign-${Math.random().toString(36).slice(2)}`;
      svg('path', { id, d: `M${c + r * Math.cos(from)} ${c + r * Math.sin(from)}A${r} ${r} 0 0 ${flip ? 0 : 1} ${c + r * Math.cos(to)} ${c + r * Math.sin(to)}` }, defs);
      const edge = (i * 30 - 90) * DEG;
      svg('circle', { cx: c + 306 * Math.cos(edge), cy: c + 306 * Math.sin(edge), r: 5, fill: '#fdbb12' }, root);
      const text = svg('text', { 'font-size': 20, fill: '#fff' }, root);
      const along = svg('textPath', { href: `#${id}`, startOffset: '50%' }, text);
      return along;
    });
    const bodies = GRAHAS.map(g => {
      const group = svg('g', {}, root);
      svg('circle', { r: 17, fill: g.fill }, group);
      const text = svg('text', { fill: g.ink, 'font-size': 16, y: 1 }, group);
      return { ...g, group, text };
    });
    function label() {
      names.forEach((node, i) => { node.textContent = SIGNS[language][i]; });
      bodies.forEach(body => {
        body.text.textContent = body[language];
        body.text.setAttribute('font-size', language === 'ta' ? 14 : 16);
      });
    }
    label();
    return {
      root,
      show(days) {
        const at = sidereal(days);
        bodies.forEach(body => {
          const angle = (at[body.id] - 90) * DEG;
          body.group.setAttribute('transform', `translate(${(c + body.r * Math.cos(angle)).toFixed(1)} ${(c + body.r * Math.sin(angle)).toFixed(1)})`);
        });
        return at;
      },
      setLanguage(next) { language = next; label(); }
    };
  }

  const vinaadi = {
    poster(el) {
      const chart = orbit(el);
      const start = daysNow();
      let shift = 0, target = 0, clock = 0, last = 0, frame = 0;
      chart.show(start);
      function loop(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        clock += dt * 0.7;
        shift += (target - shift) * 0.06;
        chart.show(start + clock + shift);
        frame = requestAnimationFrame(loop);
      }
      return {
        update(p) { target = (p - 0.5) * 160; },
        play(on) {
          if (on && !frame && !reduced.matches) { last = performance.now(); frame = requestAnimationFrame(loop); }
          if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
        }
      };
    },
    mount(el) {
      const ui = shell(el, 'Drag the sky to any date', 'These positions are calculated in your browser with simplified formulas, good to about a degree. The real product uses the Swiss Ephemeris. No AI is involved until this part is right.');
      const chart = orbit(ui.stage);
      const today = daysNow();
      let language = 'en', timer = 0;
      const text = {
        en: { Moon: 'the Moon', Sun: 'the Sun', Jupiter: 'Jupiter' },
        ta: { Moon: 'சந்திரன்', Sun: 'சூரியன்', Jupiter: 'குரு' }
      };
      const slider = range({
        label: 'Date', min: -3650, max: 3650, value: 0,
        format: v => new Date(Date.now() + v * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        onInput: v => { stop(); show(v); }
      });
      function show(offset) {
        const at = chart.show(today + offset);
        const sign = name => SIGNS[language][Math.floor(at[name] / 30)];
        ui.read.textContent = language === 'en'
          ? `The Moon is in ${sign('Moon')}, the Sun in ${sign('Sun')}, and Jupiter in ${sign('Jupiter')}.`
          : `${text.ta.Moon}: ${sign('Moon')}, ${text.ta.Sun}: ${sign('Sun')}, ${text.ta.Jupiter}: ${sign('Jupiter')}`;
        ui.read.lang = language;
      }
      const row = html('<div class="demo__row"><button type="button" class="chipbtn" data-play aria-pressed="false">Play time</button><button type="button" class="chipbtn" data-today>Today</button><button type="button" class="chipbtn" data-lang lang="ta">தமிழ்</button></div>');
      const play = row.querySelector('[data-play]');
      function stop() {
        clearInterval(timer);
        timer = 0;
        play.setAttribute('aria-pressed', 'false');
        play.textContent = 'Play time';
        ui.read.setAttribute('aria-live', 'polite');
      }
      play.addEventListener('click', () => {
        if (timer) { stop(); return; }
        play.setAttribute('aria-pressed', 'true');
        play.textContent = 'Pause';
        ui.read.setAttribute('aria-live', 'off');
        let at = Number(slider.input.value);
        timer = setInterval(() => {
          const dialog = el.closest('dialog');
          if (!el.isConnected || (dialog && !dialog.open)) { stop(); return; }
          at += 0.6;
          if (at > 3650) at = -3650;
          slider.set(at);
          show(at);
        }, 40);
      });
      row.querySelector('[data-today]').addEventListener('click', () => { stop(); slider.set(0); show(0); });
      const lang = row.querySelector('[data-lang]');
      lang.addEventListener('click', () => {
        language = language === 'en' ? 'ta' : 'en';
        chart.setLanguage(language);
        lang.textContent = language === 'en' ? 'தமிழ்' : 'English';
        lang.lang = language === 'en' ? 'ta' : 'en';
        show(Number(slider.input.value));
      });
      ui.controls.append(slider.el, row);

      /* One full turn of the wheel by hand is one year */
      if (window.matchMedia('(pointer: fine)').matches) {
        chart.root.classList.add('can-spin');
        const angleAt = event => {
          const box = chart.root.getBoundingClientRect();
          return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) / DEG;
        };
        let grabbed = null, exact = 0;
        chart.root.addEventListener('pointerdown', event => {
          stop();
          grabbed = angleAt(event);
          exact = Number(slider.input.value);
          chart.root.setPointerCapture(event.pointerId);
        });
        chart.root.addEventListener('pointermove', event => {
          if (grabbed === null) return;
          const angle = angleAt(event);
          exact = Math.max(-3650, Math.min(3650, exact + ((wrap(angle - grabbed + 180) - 180) / 360) * 365.25));
          grabbed = angle;
          slider.set(Math.round(exact));
          show(exact);
        });
        ['pointerup', 'pointercancel'].forEach(type => chart.root.addEventListener(type, () => { grabbed = null; }));
      }
      show(0);
    }
  };

  /* ======================================================================
     EduHire: change what matters, watch the ranking explain itself
     ====================================================================== */
  const FACTORS = [
    { id: 'subject', name: 'Subject', weight: 40, color: '#0f2147' },
    { id: 'location', name: 'Location', weight: 20, color: '#d91c3c' },
    { id: 'board', name: 'Board', weight: 20, color: '#2f62c9' },
    { id: 'salary', name: 'Salary', weight: 10, color: '#e0508a' },
    { id: 'experience', name: 'Experience', weight: 10, color: '#8a5a00' }
  ];
  const TEACHERS = [
    { name: 'Meena', about: 'Maths, CBSE, lives 35 km away', fit: [100, 40, 100, 70, 80] },
    { name: 'Arun', about: 'Maths, state board, lives 2 km away', fit: [100, 100, 40, 90, 40] },
    { name: 'Fathima', about: 'Physics and maths, CBSE, 6 km away', fit: [60, 80, 100, 100, 90] },
    { name: 'Joseph', about: 'Maths, CBSE, would move from Chennai', fit: [100, 10, 100, 40, 100] }
  ];
  function rankTeachers(weights) {
    const total = weights.reduce((sum, w) => sum + w, 0) || 1;
    return TEACHERS.map((teacher, index) => {
      const parts = teacher.fit.map((value, i) => (value * weights[i]) / total);
      return { ...teacher, index, parts, score: parts.reduce((a, b) => a + b, 0) };
    }).sort((a, b) => b.score - a.score || a.index - b.index);
  }

  const eduhire = {
    poster(el) {
      const root = svg('svg', { viewBox: '0 0 520 340', preserveAspectRatio: 'xMidYMid meet' }, el);
      const rows = TEACHERS.map((_, index) => {
        const group = svg('g', {}, root);
        group.style.transition = 'transform 0.8s var(--spring)';
        svg('rect', { x: 0, y: 0, width: 520, height: 68, fill: '#fff', opacity: 0.5 }, group);
        const bars = FACTORS.map(factor => svg('rect', { y: 22, height: 24, width: 100, fill: factor.color }, group));
        return { index, group, bars };
      });
      let shown = '';
      function update(p) {
        /* Sweep from "subject matters" to "being nearby matters" */
        const weights = [70 - p * 60, 5 + p * 60, 20, 10, 10];
        const ranked = rankTeachers(weights);
        const key = ranked.map(r => r.index).join() + Math.round(p * 24);
        if (key === shown) return;
        shown = key;
        ranked.forEach((teacher, place) => {
          const row = rows[teacher.index];
          row.group.style.transform = `translateY(${place * 90}px)`;
          let x = 20;
          teacher.parts.forEach((part, i) => {
            const width = part * 4.6;
            row.bars[i].style.transformBox = 'view-box';
            row.bars[i].style.transform = `translateX(${x}px) scaleX(${width / 100})`;
            x += width + 3;
          });
        });
      }
      update(0.2);
      return { update };
    },
    mount(el) {
      const ui = shell(el, 'Set what matters. The ranking explains itself.', 'Sample teachers for one opening: maths, CBSE school, Coimbatore. The starting weights are the ones EduHire uses.');
      const list = document.createElement('ol');
      list.className = 'rank';
      ui.stage.appendChild(list);
      const items = TEACHERS.map(teacher => {
        const li = html(`<li><span><strong>${teacher.name}</strong><small>${teacher.about}</small></span><b></b><span class="rank__bar">${FACTORS.map(f => `<i style="background:${f.color}"></i>`).join('')}</span></li>`);
        list.appendChild(li);
        return li;
      });
      const box = html('<div class="weights"></div>');
      let sliders = [];
      const weights = () => sliders.map(s => Number(s.input.value));
      sliders = FACTORS.map(factor => {
        const slider = range({ label: factor.name, min: 0, max: 100, value: factor.weight, format: () => '', onInput: show });
        slider.el.style.setProperty('--c', factor.color);
        box.appendChild(slider.el);
        return slider;
      });
      function show() {
        const w = weights();
        const total = w.reduce((a, b) => a + b, 0);
        sliders.forEach((slider, i) => {
          const text = `${total ? Math.round((w[i] / total) * 100) : 0}%`;
          slider.output.textContent = text;
          slider.input.setAttribute('aria-valuetext', text);
        });
        const ranked = rankTeachers(w);
        const before = items.map(li => li.offsetTop);
        ranked.forEach(teacher => {
          const li = items[teacher.index];
          li.querySelector('b').textContent = Math.round(teacher.score);
          li.querySelectorAll('i').forEach((bar, i) => bar.style.setProperty('--w', teacher.parts[i]));
        });
        const order = ranked.map(t => items[t.index]);
        if (order.some((li, i) => list.children[i] !== li)) {
          order.forEach(li => list.appendChild(li));
          if (!reduced.matches) {
            items.forEach((li, i) => {
              const dy = before[i] - li.offsetTop;
              if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.2, 1.2, 0.35, 1)' });
            });
          }
        }
        const [first, second] = ranked;
        const lead = Math.round(first.score) - Math.round(second.score);
        const edge = first.parts.map((part, i) => part - second.parts[i]);
        const reason = FACTORS[edge.indexOf(Math.max(...edge))].name.toLowerCase();
        if (!total) ui.read.textContent = 'Nothing matters yet. Raise a slider.';
        else if (lead <= 0) ui.read.textContent = `${first.name} and ${second.name} are level.`;
        else ui.read.textContent = `${first.name} leads ${second.name} by ${lead} ${lead === 1 ? 'point' : 'points'}, mostly on ${reason}.`;
      }
      const reset = html('<div class="demo__row"><button type="button" class="chipbtn">Back to EduHire\'s weights</button></div>');
      reset.querySelector('button').addEventListener('click', () => { sliders.forEach((s, i) => s.set(FACTORS[i].weight)); show(); });
      ui.controls.append(box, reset);
      show();
    }
  };

  /* ======================================================================
     Recall: how sure must the AI be before it acts alone?
     ====================================================================== */
  const DOCS = (function () {
    const random = seeded(11);
    return Array.from({ length: 60 }, () => {
      const sure = 50 + 49.5 * Math.pow(random(), 0.3);
      return { sure, wrong: random() < Math.pow((100 - sure) / 50, 1.2) * 0.42 };
    }).sort((a, b) => b.sure - a.sure);
  })();

  const recall = {
    poster(el) {
      const root = svg('svg', { viewBox: '0 0 520 340' }, el);
      const cols = 12;
      const marks = DOCS.map((doc, i) => {
        const x = (i % cols) * 43 + 6, y = Math.floor(i / cols) * 68 + 8;
        return svg('path', { d: `M${x} ${y}h20l10 11v37h-30z`, fill: '#fff' }, root);
      });
      marks.forEach(mark => { mark.style.transition = 'fill 0.35s, opacity 0.35s'; });
      function update(p) {
        const limit = 99 - p * 45;
        marks.forEach((mark, i) => {
          const auto = DOCS[i].sure >= limit;
          mark.setAttribute('fill', auto ? '#fff' : '#8f0f25');
          if (auto && DOCS[i].wrong) mark.setAttribute('fill', '#fdbb12');
        });
      }
      update(0.45);
      return { update };
    },
    mount(el) {
      const ui = shell(el, 'How sure must the AI be before it acts alone?', 'Sixty made-up documents, much harder than real ones so you can see the trade-off. Yellow means the AI misread it. The real system classifies 98% correctly.');
      const board = html('<div class="docs"><p class="docs__zone docs__zone--auto">Handled by AI <b></b></p><p class="docs__zone docs__zone--human">Sent to a person <b></b></p></div>');
      const [autoCount, humanCount] = board.querySelectorAll('b');
      const marks = DOCS.map(doc => {
        const i = document.createElement('i');
        if (doc.wrong) i.dataset.wrong = '1';
        board.appendChild(i);
        return i;
      });
      ui.stage.appendChild(board);
      const slider = range({ label: 'Confidence needed', min: 50, max: 100, value: 90, format: v => `${v}%`, onInput: show });
      ui.controls.appendChild(slider.el);

      function show() {
        const limit = Number(slider.input.value);
        const width = board.clientWidth, height = Math.max(board.clientHeight, 260);
        const size = Math.max(15, Math.min(26, Math.sqrt((width * 0.6 * (height - 60)) / 60) * 0.56));
        board.style.setProperty('--size', `${size}px`);
        const cell = { x: size * 1.4, y: size * 1.62 };
        const zones = {
          auto: { left: 0, cols: Math.max(1, Math.floor((width * 0.6) / cell.x)), n: 0 },
          human: { left: width * 0.66, cols: Math.max(1, Math.floor((width * 0.34) / cell.x)), n: 0 }
        };
        let slipped = 0;
        DOCS.forEach((doc, i) => {
          const name = doc.sure >= limit ? 'auto' : 'human';
          const zone = zones[name];
          const x = zone.left + (zone.n % zone.cols) * cell.x;
          const y = 58 + Math.floor(zone.n / zone.cols) * cell.y;
          zone.n += 1;
          if (name === 'auto' && doc.wrong) slipped += 1;
          marks[i].dataset.zone = name;
          marks[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
        autoCount.textContent = zones.auto.n;
        humanCount.textContent = zones.human.n;
        const deepest = Math.max(Math.ceil(zones.auto.n / zones.auto.cols), Math.ceil(zones.human.n / zones.human.cols));
        board.style.minHeight = `${Math.max(280, 64 + deepest * cell.y)}px`;
        const misses = slipped === 0 ? 'no mistakes slip through' : `${slipped} ${slipped === 1 ? 'mistake slips' : 'mistakes slip'} through`;
        ui.read.textContent = `At ${limit}%, a person reads ${zones.human.n} of 60 documents and ${misses}.`;
      }
      new ResizeObserver(show).observe(ui.stage);
      requestAnimationFrame(show);
    }
  };

  /* ======================================================================
     Eflex: what a 25% average saving looks like on a real bill
     ====================================================================== */
  const YEARS = {
    'Hot summers': [0.82, 0.8, 0.84, 0.92, 1.08, 1.28, 1.42, 1.4, 1.16, 0.88, 0.7, 0.7],
    'Cold winters': [1.46, 1.36, 1.14, 0.9, 0.72, 0.68, 0.7, 0.7, 0.74, 0.92, 1.24, 1.44],
    'Same all year': Array(12).fill(1)
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const eflex = {
    poster(el) {
      const root = svg('svg', { viewBox: '0 0 760 340' }, el);
      const bars = YEARS['Hot summers'].map((value, i) => {
        const h = value * 190, x = i * 63 + 6;
        svg('rect', { x, y: 330 - h * 0.75, width: 48, height: h * 0.75, fill: '#0f2147' }, root);
        const cut = svg('rect', { x, y: 330 - h, width: 48, height: h * 0.25 - 4, fill: '#d91c3c' }, root);
        return cut;
      });
      return {
        update(p) {
          bars.forEach((cut, i) => {
            const near = Math.exp(-Math.pow((i / 11 - p) * 4, 2));
            cut.style.transform = `translateY(${(-56 * near).toFixed(1)}px)`;
          });
        }
      };
    },
    mount(el) {
      const ui = shell(el, 'What 25% looks like on your own bill', '25% is the average saving across Eflex users. The shape of the year here is a sample, and your own saving could be higher or lower.');
      const root = svg('svg', { viewBox: '0 0 760 380' }, ui.stage);
      root.setAttribute('role', 'img');
      let season = 'Hot summers';
      const bars = MONTHS.map((month, i) => {
        const x = i * 63 + 6;
        const group = { keep: svg('rect', { x, width: 48, y: 340, height: 1, fill: '#0f2147' }, root), cut: svg('rect', { x, width: 48, y: 340, height: 1, fill: '#d91c3c' }, root), now: 0 };
        const label = svg('text', { x: x + 24, y: 366, 'text-anchor': 'middle', 'font-size': 19, fill: '#4a5470' }, root);
        label.textContent = month;
        return group;
      });
      const slider = range({ label: 'Your average monthly bill', min: 40, max: 300, step: 5, value: 180, format: v => `$${v}`, onInput: () => show() });
      const chips = html(`<div class="demo__row" role="group" aria-label="Shape of the year">${Object.keys(YEARS).map(name => `<button type="button" class="chipbtn" aria-pressed="${name === season}">${name}</button>`).join('')}</div>`);
      chips.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        season = button.textContent;
        chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        show();
      });
      ui.controls.append(slider.el, chips);
      let frame = 0;
      function show() {
        const bill = Number(slider.input.value);
        const targets = YEARS[season].map(value => ((value * bill) / (300 * 1.46)) * 320);
        const settle = () => {
          let moving = false;
          bars.forEach((bar, i) => {
            bar.now = reduced.matches ? targets[i] : bar.now + (targets[i] - bar.now) * 0.16;
            if (Math.abs(targets[i] - bar.now) > 0.3) moving = true; else bar.now = targets[i];
            const keep = bar.now * 0.75, cut = bar.now * 0.25;
            bar.keep.setAttribute('y', 340 - keep);
            bar.keep.setAttribute('height', keep);
            bar.cut.setAttribute('y', 340 - keep - cut - 3);
            bar.cut.setAttribute('height', cut);
          });
          frame = moving ? requestAnimationFrame(settle) : 0;
        };
        if (!frame) settle();
        const text = `A $${bill} monthly bill becomes $${Math.round(bill * 0.75)}. That's $${(bill * 0.25 * 12).toLocaleString('en-US')} back in a year.`;
        ui.read.textContent = text;
        root.setAttribute('aria-label', `Twelve monthly bills with the 25% saving marked. ${text}`);
      }
      show();
    }
  };

  /* ======================================================================
     Enmovil: a story you move through, with 17 stops in 6 chapters
     ====================================================================== */
  const CHAPTERS = [3, 3, 3, 3, 3, 2];
  const ROUTE = 'M20 292 C120 292 120 180 210 180 S300 310 400 300 S480 90 580 96 S640 250 740 236';
  function route(el, viewBox) {
    const root = svg('svg', { viewBox, class: 'route' }, el);
    svg('path', { d: ROUTE, fill: 'none', stroke: '#e55c90', 'stroke-width': 16, 'stroke-linecap': 'round' }, root);
    const done = svg('path', { d: ROUTE, fill: 'none', stroke: '#0f2147', 'stroke-width': 16, 'stroke-linecap': 'round' }, root);
    const length = done.getTotalLength();
    done.style.strokeDasharray = `${length}`;
    const spots = Array.from({ length: 17 }, (_, i) => {
      const at = done.getPointAtLength((length * (i + 0.7)) / 17.4);
      return svg('circle', { cx: at.x, cy: at.y, r: 9, fill: '#fff', stroke: '#0f2147', 'stroke-width': 4 }, root);
    });
    const truck = svg('g', {}, root);
    svg('rect', { x: -30, y: -20, width: 38, height: 30, fill: '#fdbb12', stroke: '#0f2147', 'stroke-width': 4 }, truck);
    svg('path', { d: 'M8 -12h13l9 11v11H8z', fill: '#fff', stroke: '#0f2147', 'stroke-width': 4, 'stroke-linejoin': 'round' }, truck);
    svg('circle', { cx: -17, cy: 12, r: 6, fill: '#0f2147' }, truck);
    svg('circle', { cx: 17, cy: 12, r: 6, fill: '#0f2147' }, truck);
    return {
      root,
      show(p) {
        const along = length * p;
        done.style.strokeDashoffset = `${length - along}`;
        const a = done.getPointAtLength(along), b = done.getPointAtLength(Math.min(length, along + 2)), c = done.getPointAtLength(Math.max(0, along - 2));
        const tilt = Math.atan2(b.y - c.y, b.x - c.x) / DEG;
        truck.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${tilt * 0.7}) scale(1.35) translate(0 -28)`);
        let seen = 0;
        spots.forEach((spot, i) => {
          const passed = along >= (length * (i + 0.7)) / 17.4;
          if (passed) seen += 1;
          spot.setAttribute('fill', passed ? '#d91c3c' : '#fff');
          spot.setAttribute('r', passed ? 12 : 9);
        });
        return seen;
      }
    };
  }
  const enmovil = {
    poster(el) {
      const map = route(el, '0 30 760 330');
      let now = 0.4, target = 0.4, frame = 0;
      map.show(now);
      function step() {
        now += (target - now) * 0.12;
        map.show(now);
        frame = Math.abs(target - now) > 0.001 ? requestAnimationFrame(step) : 0;
      }
      return { update(p) { target = Math.max(0.02, Math.min(0.99, p)); if (!frame) frame = requestAnimationFrame(step); } };
    },
    mount(el) {
      const ui = shell(el, 'Drive through the story', 'A sketch of how the real experience moves: scrolling carries the buyer through six chapters and 17 interactive hotspots.');
      const map = route(ui.stage, '0 30 760 330');
      const slider = range({ label: 'Scroll position', min: 0, max: 100, value: 34, format: v => `${v}%`, onInput: show });
      const weeks = n => Array.from({ length: 8 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      const compare = html(`<div class="weeks"><div><span>Estimate, 8 weeks</span><span aria-hidden="true">${weeks(8)}</span></div><div><span>Shipped, 2 weeks</span><span aria-hidden="true">${weeks(2)}</span></div></div>`);
      ui.controls.append(slider.el, compare);
      function show() {
        const seen = map.show(Number(slider.input.value) / 100);
        let chapter = 1, stops = 0;
        for (const count of CHAPTERS) { stops += count; if (seen <= stops) break; chapter += 1; }
        ui.read.textContent = seen === 17
          ? 'All six chapters and 17 hotspots. The whole story, explored.'
          : `Chapter ${chapter} of 6. ${seen} of 17 hotspots explored.`;
      }
      show();
    }
  };

  /* ======================================================================
     Maanavar: the decision to stop
     ====================================================================== */
  const maanavar = {
    poster(el) {
      const root = svg('svg', { viewBox: '0 0 520 340' }, el);
      const dots = Array.from({ length: 29 }, (_, i) => {
        const cx = (i % 8) * 64 + 36, cy = Math.floor(i / 8) * 80 + 44;
        return i === 28
          ? svg('circle', { cx, cy, r: 24, fill: 'none', stroke: '#fdbb12', 'stroke-width': 10 }, root)
          : svg('circle', { cx, cy, r: 20, fill: '#ff7fae' }, root);
      });
      return {
        update(p) {
          dots.forEach((dot, i) => {
            const near = Math.exp(-Math.pow((i / 28 - p) * 5, 2));
            dot.setAttribute('r', ((i === 28 ? 24 : 18) + near * 9).toFixed(1));
          });
        }
      };
    },
    mount(el) {
      const ui = shell(el, 'April 2022. Schools are back in classrooms and online learning has gone quiet. What would you do?', 'Each dot is one month of Maanavar, from December 2019 to April 2022.');
      /* One row per year, one column per month: December 2019 to April 2022 */
      const months = html('<div class="months" aria-hidden="true"></div>');
      const addMonth = (year, month, className) => {
        if (!months.querySelector(`[data-year="${year}"]`)) {
          const label = html(`<span data-year="${year}" class="${className || ''}">${year}</span>`);
          label.style.gridRow = year - 2018;
          months.appendChild(label);
        }
        const dot = document.createElement('i');
        dot.className = className || '';
        dot.style.gridArea = `${year - 2018} / ${month + 1}`;
        months.appendChild(dot);
        return dot;
      };
      let last = null;
      for (let n = 11; n < 40; n += 1) last = addMonth(2019 + Math.floor(n / 12), (n % 12) + 1);
      ui.stage.appendChild(months);
      ui.read.textContent = 'It was live in a few schools and colleges. Your call.';
      const answers = {
        'Keep selling': 'The product was good, but the need had gone. More selling doesn\'t bring a need back, and every extra month costs.',
        'Rebuild it for something else': 'Possible, but that\'s a new product for a new problem, still carrying the costs of the old one.',
        'Stop': 'That\'s what I did. I shelved it on purpose, and it became the foundation for how I lead products now.'
      };
      const row = html(`<div class="demo__row">${Object.keys(answers).map(name => `<button type="button" class="chipbtn" aria-pressed="false">${name}</button>`).join('')}</div>`);
      row.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        ui.read.textContent = answers[button.textContent];
        months.querySelectorAll('.ghost').forEach(dot => dot.remove());
        const stop = button.textContent === 'Stop';
        last.classList.toggle('end', stop);
        if (!stop) {
          for (let i = 0; i < 12; i += 1) {
            addMonth(2019 + Math.floor((40 + i) / 12), ((40 + i) % 12) + 1, 'ghost').style.setProperty('--i', i);
          }
        }
      });
      ui.controls.appendChild(row);
    }
  };

  SK.demos = { vinaadi, eduhire, recall, eflex, enmovil, maanavar };
  SK.astro = { tropical, sidereal };

  /* A product page names its demo in the markup */
  document.querySelectorAll('[data-demo]:not([data-demo=""])').forEach(el => SK.demos[el.dataset.demo].mount(el));
})();
