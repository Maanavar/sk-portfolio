/* Ctrl+K search and quick actions, and the hidden greeting. */
'use strict';

(function () {
  const { $, $$, work, goTo, openTab, ask, copy, toggleTheme, setView } = window.SK;
  const dialog = $('#palette');
  const input = $('#paletteInput');
  const list = $('#paletteList');
  const mac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
  $$('[data-shortcut]').forEach(kbd => { kbd.textContent = mac ? '⌘ K' : 'Ctrl K'; });

  const section = (name, id, words = '') => ({ name, note: 'Go to', words, run: () => goTo(id) });
  const tool = (name, tab, words) => ({ name, note: 'Tool', words, run: () => { openTab(tab); goTo('ai-advisor'); } });
  const COMMANDS = [
    tool('Match me to a job description', 'jd', 'jd fit recruiter hiring role'),
    ...work.ids.map(id => ({ name: work.titleOf(id), note: 'Case study', words: $(`#case-${id} .case__lead`).textContent, run: () => work.open(id) })),
    { name: 'Request my resume', note: 'Email', words: 'cv pdf download', run: () => { location.href = 'mailto:me@senthilsivaraman.com?subject=Resume%20request%20for%20AI%20Product%20role'; } },
    { name: 'Copy my email address', note: 'Copy', words: 'mail contact', run: () => copy('me@senthilsivaraman.com') },
    tool('Ask my AI assistant', 'chat', 'chat question'),
    tool('Scope a product idea', 'scoper', 'mvp plan founder startup'),
    section('Work', 'projects', 'projects portfolio case studies'),
    section('Method', 'method', 'process how discover evaluate'),
    section('RAG, agents, or something simpler?', 'systems', 'architecture builder ai'),
    section('Experience', 'experience', 'career timeline jobs zas digital mindtree education'),
    section('What I can lead', 'capabilities', 'skills'),
    section('What people say', 'testimonials', 'quotes feedback references'),
    section('Contact', 'contact', 'message form hire'),
    { name: 'Open LinkedIn', note: 'New tab', words: 'social profile', run: () => window.open('https://www.linkedin.com/in/senthilkumarsivaraman', '_blank', 'noopener') },
    { name: 'Switch light or dark theme', note: 'Setting', words: 'mode color night', run: toggleTheme },
    { name: 'I\'m hiring', note: 'Setting', words: 'recruiter view', run: () => { setView('hiring'); goTo('home'); } },
    { name: 'I\'m a founder', note: 'Setting', words: 'startup view', run: () => { setView('founder'); goTo('home'); } }
  ];

  let shown = [], active = 0;

  function search(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return COMMANDS.slice(0, 10);
    const found = COMMANDS
      .map(command => {
        const name = command.name.toLowerCase(), all = `${name} ${command.words.toLowerCase()}`;
        if (!words.every(word => all.includes(word))) return null;
        return { command, score: words.reduce((sum, word) => sum + (name.startsWith(word) ? 3 : name.includes(word) ? 2 : 1), 0) };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .map(hit => hit.command);
    if (query.trim().length > 2) found.push({ name: `Ask me: ${query.trim()}`, note: 'AI assistant', run: () => ask(query) });
    return found;
  }

  function paint() {
    list.innerHTML = '';
    shown.forEach((command, i) => {
      const li = document.createElement('li');
      li.id = `cmd-${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === active));
      const note = document.createElement('small');
      note.textContent = command.note;
      li.append(command.name, note);
      li.addEventListener('pointermove', () => { if (active !== i) { active = i; mark(); } });
      li.addEventListener('click', () => choose(i));
      list.appendChild(li);
    });
    mark();
  }
  function mark() {
    $$('li', list).forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === active));
      if (i === active) li.scrollIntoView({ block: 'nearest' });
    });
    if (shown.length) input.setAttribute('aria-activedescendant', `cmd-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }
  function refresh() { shown = search(input.value); active = 0; paint(); }
  function choose(i) {
    const command = shown[i];
    if (!command) return;
    dialog.close();
    command.run();
  }
  function openPalette() {
    if (dialog.open) { dialog.close(); return; }
    if ($('dialog.case[open]')) return;
    input.value = '';
    refresh();
    dialog.showModal();
    input.focus();
  }

  input.addEventListener('input', refresh);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by && shown.length) { event.preventDefault(); active = (active + by + shown.length) % shown.length; mark(); }
    if (event.key === 'Enter') { event.preventDefault(); choose(active); }
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  $$('[data-open-palette]').forEach(button => button.addEventListener('click', openPalette));

  let typed = '';
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openPalette();
      return;
    }
    /* "vanakkam", hello in Tamil */
    if (event.target.closest('input, textarea, select') || event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-8);
    if (typed === 'vanakkam') {
      typed = '';
      if ($('dialog[open]')) return;
      if (window.SK.greet) window.SK.greet(); else window.SK.toast('வணக்கம்! Thanks for saying hello.');
    }
  });
})();
