/* The six-stage ring, the architecture builder, and the career timeline. */
'use strict';

(function () {
  const { $, $$, escHtml } = window.SK;

  /* ----- Six stages ----- */
  const NAMES = ['Discover', 'Design', 'Build', 'Evaluate', 'Launch', 'Improve'];
  const steps = $$('#loop [data-step]');
  const progress = $('.loop__progress');
  let step = 0;

  function goStep(next, focus = false) {
    step = (next + 6) % 6;
    steps.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === step));
      button.classList.toggle('is-done', i <= step);
      button.tabIndex = i === step ? 0 : -1;
    });
    if (focus) steps[step].focus();
    $$('#loop [data-panel]').forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== step; });
    $('#loopName').textContent = NAMES[step];
    $('#loopNext').textContent = step === 5 ? 'Start again' : `Next: ${NAMES[step + 1]}`;
    /* The ring closes on the last stage, because improving leads back to discovering */
    progress.style.strokeDasharray = `${step === 5 ? 6 : step} 6`;
  }
  steps.forEach((button, i) => {
    button.addEventListener('click', () => goStep(i));
    button.addEventListener('keydown', event => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      goStep(step + by, true);
    });
  });
  $('#loopNext').addEventListener('click', () => goStep(step + 1));
  goStep(0);

  /* ----- Architecture builder ----- */
  const NAVY = ['var(--ink)', 'var(--bg)'], RED = ['#d91c3c', '#fff'], PINK = ['#ff7fae', '#0f1d3d'], MUSTARD = ['#fdbb12', '#0f1d3d'];
  const VERDICTS = {
    '': ['Start without AI.', 'Clear rules are cheaper, faster and easier to trust. Ship that first, measure it, and add AI when the rules run out.'],
    data: ['Use RAG.', 'It grounds answers in your own content. The work is in retrieval quality, reliable answers, and showing people where an answer came from.'],
    action: ['Use an agent.', 'It can plan and call tools over several steps. Give it boundaries, approvals and a business metric, not open-ended freedom.'],
    risk: ['AI suggests, people decide.', 'When mistakes hurt, nothing happens until a person approves it. Set the confidence level before you write the PRD.'],
    'data,action': ['An agent that can look things up.', 'Mix the two only on purpose. Without a clear boundary you get a system that users can\'t predict or trust.'],
    'data,risk': ['RAG, with human review.', 'Grounded answers still go wrong. Low confidence goes to a person, and high confidence shows its source.'],
    'action,risk': ['An agent that asks first.', 'It prepares the action and a person approves it. Widen its freedom only as the evaluation scores earn it.'],
    'data,action,risk': ['All three, one at a time.', 'Ship retrieval first, then actions, with human approval throughout. Each layer proves itself before the next one starts.']
  };
  const pipe = $('#pipe');
  function build() {
    const needs = $$('#needs input:checked').map(input => input.value);
    const has = name => needs.includes(name);
    const nodes = [['User need', NAVY]];
    if (has('data')) nodes.push(['Retriever', PINK], ['Vector store', PINK], ['Context', PINK]);
    if (has('action')) nodes.push(['Plan', MUSTARD], ['Tool call', MUSTARD], ['Result', MUSTARD]);
    if (!needs.length) nodes.push(['Clear rules', NAVY]);
    if (has('data') && !has('action')) nodes.push(['Answer', PINK]);
    if (needs.length === 1 && has('risk')) nodes.push(['AI suggestion', MUSTARD]);
    if (has('risk')) nodes.push(['Confidence check', RED], ['Human review', RED]);
    if (has('action')) nodes.push(['Action', MUSTARD]);
    nodes.push([needs.length ? 'Evaluation' : 'Measure', NAVY]);

    const before = new Set($$('li', pipe).map(li => li.textContent));
    let fresh = 0;
    pipe.innerHTML = nodes.map(([name, [bg, fg]]) => {
      const isNew = !before.has(name);
      return `<li class="${isNew ? 'is-new' : ''}" style="--c:${bg};--ct:${fg};--i:${isNew ? fresh++ : 0}">${escHtml(name)}</li>`;
    }).join('');
    const [verdict, why] = VERDICTS[needs.join(',')];
    $('#verdict').textContent = verdict;
    $('#verdictWhy').textContent = why;
  }
  $('#needs').addEventListener('change', build);
  build();

  /* ----- Career timeline ----- */
  const timeline = $('#timeline');
  const now = new Date();
  const today = Math.min(2027, now.getFullYear() + now.getMonth() / 12);
  const axis = $('.tl__axis', timeline);
  for (let year = 2014; year <= 2026; year += 2) {
    const mark = document.createElement('span');
    mark.style.setProperty('--y', year);
    mark.textContent = year;
    axis.appendChild(mark);
  }
  $$('.tl__row', timeline).forEach((row, i) => {
    if (row.style.getPropertyValue('--e') === '2027') row.style.setProperty('--e', Math.max(today, Number(row.style.getPropertyValue('--s')) + 0.2));
    $('.tl__track i', row).style.transitionDelay = `${i * 70}ms, 0ms`;
    const button = $('button', row);
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') === 'true';
      $$('.tl__row > button', timeline).forEach(other => other.setAttribute('aria-expanded', 'false'));
      button.setAttribute('aria-expanded', String(!open));
    });
  });
  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting) return;
    timeline.classList.add('is-in');
    observer.disconnect();
  }, { threshold: 0.15 }).observe(timeline);
})();
