/* Shared helpers, theme, visitor type, navigation and the headline. */
'use strict';

window.SK = (function () {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  }

  function escHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Runs a DOM change inside a view transition when the browser has them.
     `names` maps elements to transition names before and after the change. */
  async function transition(change, before = [], after = () => []) {
    if (!document.startViewTransition || reduced.matches) {
      change();
      return;
    }
    before.forEach(([el, name]) => { el.style.viewTransitionName = name; });
    let named = [];
    const vt = document.startViewTransition(() => {
      before.forEach(([el]) => { el.style.viewTransitionName = ''; });
      change();
      named = after();
      named.forEach(([el, name]) => { el.style.viewTransitionName = name; });
    });
    try { await vt.finished; } catch { /* skipped, the change still applied */ }
    named.forEach(([el]) => { el.style.viewTransitionName = ''; });
  }

  let toastTimer = 0;
  function toast(text) {
    const el = $('#toast');
    /* A modal dialog hides everything outside it, so show the toast inside */
    ($$('dialog[open]').pop() || document.body).appendChild(el);
    el.textContent = text;
    void el.offsetHeight;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Email address copied');
    } catch {
      toast(text);
    }
  }

  function fieldError(id, message) {
    const field = document.getElementById(id);
    const error = document.getElementById(`${id}Error`);
    if (!field) return;
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      if (error) {
        field.setAttribute('aria-describedby', error.id);
        error.textContent = message;
        error.hidden = false;
      }
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
      if (error) error.hidden = true;
    }
  }

  function goTo(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
  }

  /* ----- Theme ----- */
  function setTheme(theme, remember = true) {
    root.setAttribute('data-theme', theme);
    if (remember) store('sk-theme', theme);
    const meta = $('#themeColorMeta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a1530' : '#ecebee');
    const toggle = $('#darkToggle');
    if (toggle) toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    document.dispatchEvent(new CustomEvent('sk:theme'));
  }
  const toggleTheme = () => setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  setTheme(root.getAttribute('data-theme'), false);
  $('#darkToggle').addEventListener('click', toggleTheme);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
    let saved = null;
    try { saved = localStorage.getItem('sk-theme'); } catch { /* storage unavailable */ }
    if (!saved) setTheme(event.matches ? 'dark' : 'light', false);
  });

  /* ----- Visitor type ----- */
  function setView(view) {
    root.setAttribute('data-view', view);
    store('sk-view', view);
    $$('input[name="view"]').forEach(input => { input.checked = input.value === view; });
    document.dispatchEvent(new CustomEvent('sk:view', { detail: view }));
  }
  $$('input[name="view"]').forEach(input => {
    input.checked = input.value === root.getAttribute('data-view');
    input.addEventListener('change', () => setView(input.value));
  });

  /* ----- Navigation ----- */
  const nav = $('#nav');
  const dock = $('.dock');
  let lastY = window.scrollY;
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 24);
    dock.classList.toggle('is-on', y > 260);
    if (Math.abs(y - lastY) > 6) {
      nav.classList.toggle('is-away', y > lastY && y > 500);
      lastY = y;
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const sectionIds = ['home', 'projects', 'ai-advisor', 'method', 'experience', 'contact'];
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      $$('[data-section]').forEach(link => {
        const here = link.dataset.section === entry.target.id;
        link.classList.toggle('is-here', here);
        if (here) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionIds.forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });

  $$('[data-copy]').forEach(button => button.addEventListener('click', () => copy(button.dataset.copy)));

  /* ----- Headline: letters widen near the pointer ----- */
  (function headline() {
    const title = $('#heroTitle');
    const lines = $$('.line', title);
    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = lines.map(line => line.textContent.trim()).join(' ');

    const letters = [];
    lines.forEach(line => {
      const text = line.textContent;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true');
      for (const char of text) {
        const span = document.createElement('span');
        span.className = 'ch';
        span.textContent = char;
        line.appendChild(span);
        letters.push({ el: span, now: 92, vel: 0, target: 92, x: 0, y: 0 });
      }
    });
    title.prepend(spoken);
    if (reduced.matches) return;

    const REST = 92, WIDE = 122;
    let pointer = null, frame = 0;

    function measure() {
      letters.forEach(letter => {
        const box = letter.el.getBoundingClientRect();
        letter.x = box.left + box.width / 2 + window.scrollX;
        letter.y = box.top + box.height / 2 + window.scrollY;
      });
    }
    function tick() {
      let moving = false;
      letters.forEach(letter => {
        letter.vel = (letter.vel + (letter.target - letter.now) * 0.09) * 0.78;
        letter.now += letter.vel;
        if (Math.abs(letter.vel) > 0.02 || Math.abs(letter.target - letter.now) > 0.05) moving = true;
        letter.el.style.fontStretch = `${Math.max(75, Math.min(125, letter.now)).toFixed(1)}%`;
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
    function aim() {
      const reach = Math.max(150, window.innerWidth * 0.13);
      letters.forEach(letter => {
        if (!pointer) { letter.target = REST; return; }
        const d = Math.hypot(letter.x - pointer.x, (letter.y - pointer.y) * 1.3);
        letter.target = REST + (WIDE - REST) * Math.exp(-(d * d) / (reach * reach));
      });
      wake();
    }

    /* One entrance: the headline opens out from condensed */
    letters.forEach((letter, i) => {
      letter.now = 75;
      letter.target = 75;
      letter.el.style.fontStretch = '75%';
      setTimeout(() => { letter.target = REST; letter.vel = 2.4; wake(); }, 120 + i * 16);
    });

    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const hero = $('#home');
      hero.addEventListener('pointerenter', measure);
      hero.addEventListener('pointermove', event => { pointer = { x: event.pageX, y: event.pageY }; aim(); }, { passive: true });
      hero.addEventListener('pointerleave', () => { pointer = null; aim(); });
    }
  })();

  return { $, $$, escHtml, transition, toast, copy, fieldError, goTo, setTheme, toggleTheme, setView, reduced };
})();
