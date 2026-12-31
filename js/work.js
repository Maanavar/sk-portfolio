/* The patchwork of work: live tiles, expanding case studies, re-ordering. */
'use strict';

(function () {
  const { $, $$, transition, demos, reduced } = window.SK;
  const quilt = $('#quilt');
  const tiles = $$('.tile', quilt);
  const myOrder = tiles.map(tile => tile.dataset.case);
  const titleOf = id => $(`#ct-${id}`).textContent;
  const tileOf = id => $(`.tile[data-case="${id}"]`, quilt);

  /* ----- Tiles react to the pointer, or to scrolling on touch screens ----- */
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const posters = new Map();
  const visible = new Set();

  tiles.forEach(tile => {
    const poster = demos[tile.dataset.case].poster($('.tile__art', tile));
    posters.set(tile, poster);
    if (!hover || reduced.matches) return;
    tile.addEventListener('pointermove', event => {
      const box = tile.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      tile.style.setProperty('--mx', `${x * 100}%`);
      tile.style.setProperty('--my', `${y * 100}%`);
      tile.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
      tile.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
      poster.update(x);
    }, { passive: true });
    tile.addEventListener('pointerleave', () => {
      tile.style.setProperty('--rx', '0deg');
      tile.style.setProperty('--ry', '0deg');
    });
  });

  const watch = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const poster = posters.get(entry.target);
      if (entry.isIntersecting) visible.add(entry.target); else visible.delete(entry.target);
      if (poster.play) poster.play(entry.isIntersecting);
    });
  });
  tiles.forEach(tile => watch.observe(tile));

  if (!hover && !reduced.matches) {
    let queued = false;
    window.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        visible.forEach(tile => {
          const box = tile.getBoundingClientRect();
          const p = 1 - (box.top + box.height * 0.5) / window.innerHeight;
          posters.get(tile).update(Math.max(0, Math.min(1, p)));
        });
      });
    }, { passive: true });
  }

  /* Some embedded previews block history changes, and the page works without them */
  function note(method, state, url) {
    try { history[method](state, '', url); } catch { /* blocked */ }
  }

  /* ----- Case studies ----- */
  const cases = $$('dialog.case');
  let current = null;
  let returnTo = null;

  cases.forEach(dialog => {
    const id = dialog.dataset.case;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'case__close';
    close.setAttribute('aria-label', 'Close case study');
    close.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17"/></svg>';
    close.addEventListener('click', leave);
    dialog.prepend(close);

    const next = document.createElement('div');
    next.className = 'case__next';
    next.innerHTML = '<button type="button" class="textbtn" data-next></button><button type="button" class="textbtn" data-ask>Ask me about this project</button>';
    $('.case__story', dialog).appendChild(next);
    $('[data-next]', next).addEventListener('click', () => show(following(id), 'swap'));
    $('[data-ask]', next).addEventListener('click', () => {
      returnTo = null;
      closeNow();
      note('replaceState', null, '#ai-advisor');
      window.SK.ask(`Tell me about ${titleOf(id)}. What was the hardest product decision?`);
    });

    /* Escape closes through the same path as the button */
    dialog.addEventListener('cancel', event => { event.preventDefault(); leave(); });
  });

  function following(id) {
    const order = $$('.tile', quilt).map(tile => tile.dataset.case);
    return order[(order.indexOf(id) + 1) % order.length];
  }

  function prepare(id) {
    const dialog = $(`#case-${id}`);
    const holder = $('[data-demo]', dialog);
    if (!holder.firstChild) demos[id].mount(holder);
    $('[data-next]', dialog).textContent = `Next: ${titleOf(following(id))}`;
    return dialog;
  }

  function show(id, how) {
    const tile = tileOf(id);
    const from = current;
    const change = () => {
      if (from) from.close();
      current = $(`#case-${id}`);
      current.showModal();
      prepare(id);
      current.scrollTop = 0;
      $('.case__story', current).scrollTop = 0;
      document.body.style.overflow = 'hidden';
      const heading = $('h2', current);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };
    if (how === 'swap') {
      note('replaceState', { caseId: id }, `#case-${id}`);
      returnTo = tile;
      transition(change);
      return;
    }
    returnTo = tile;
    transition(change, [[tile, 'case-panel']], () => [[$('.case__demo', current), 'case-panel']]);
  }

  function closeNow() {
    if (!current) return;
    current.close();
    current = null;
    document.body.style.overflow = '';
    if (returnTo) $('h3 a', returnTo).focus({ preventScroll: true });
  }

  function hide() {
    if (!current) return;
    const tile = tileOf(current.dataset.case);
    tile.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    transition(closeNow, [[$('.case__demo', current), 'case-panel']], () => [[tile, 'case-panel']]);
  }

  /* Back button closes the case, so the address and the page always agree */
  function leave() {
    if (history.state && history.state.caseId) history.back();
    else { note('replaceState', null, '#projects'); hide(); }
  }
  function sync() {
    const match = location.hash.match(/^#case-(\w+)$/);
    const id = match && demos[match[1]] ? match[1] : null;
    if (id && (!current || current.dataset.case !== id)) show(id);
    if (!id && current) hide();
  }
  window.addEventListener('popstate', sync);

  function open(id) {
    if (current && current.dataset.case === id) return;
    note('pushState', { caseId: id }, `#case-${id}`);
    show(id);
  }
  document.addEventListener('click', event => {
    /* Tiles link to real pages, so they can be shared and found by search engines */
    const link = event.target.closest('a[data-open-case], a[href^="#case-"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    open(link.dataset.openCase || link.getAttribute('href').slice(6));
  });

  /* ----- Re-order the quilt for a job description ----- */
  const banner = $('#workOrder');
  function arrange(ids) {
    transition(
      () => ids.forEach(id => quilt.appendChild(tileOf(id))),
      tiles.map(tile => [tile, `tile-${tile.dataset.case}`]),
      () => tiles.map(tile => [tile, `tile-${tile.dataset.case}`])
    );
  }
  /* Wait until the visitor is looking, so they see the work rearrange */
  let pending = null;
  let settle = 0;
  function arriveWhenStill() {
    clearTimeout(settle);
    settle = setTimeout(() => {
      window.removeEventListener('scroll', arriveWhenStill);
      if (pending) arrange(pending);
      pending = null;
    }, 220);
  }
  const arrival = new IntersectionObserver(entries => {
    if (!pending || !entries.some(entry => entry.isIntersecting)) return;
    arrival.disconnect();
    window.addEventListener('scroll', arriveWhenStill, { passive: true });
    arriveWhenStill();
  }, { rootMargin: '0px 0px -25% 0px' });

  function order(ids, reasons, summary) {
    tiles.forEach(tile => {
      let why = $('.tile__why', tile);
      if (!why) {
        why = document.createElement('p');
        why.className = 'tile__why';
        $('.tile__text', tile).appendChild(why);
      }
      const list = reasons[tile.dataset.case] || [];
      why.hidden = !list.length;
      why.textContent = list.length ? `Fits this job on ${list.slice(0, 3).join(', ')}` : '';
    });
    $('#workOrderText').textContent = summary;
    banner.hidden = false;
    pending = [...ids, ...myOrder.filter(id => !ids.includes(id))];
    arrival.observe(quilt);
  }
  function resetOrder() {
    tiles.forEach(tile => { const why = $('.tile__why', tile); if (why) why.hidden = true; });
    banner.hidden = true;
    pending = null;
    arrange(myOrder);
    $('#workTitle').scrollIntoView({ block: 'nearest' });
  }
  $('#workReset').addEventListener('click', resetOrder);

  window.SK.work = { open, order, resetOrder, titleOf, ids: myOrder };
  sync();
})();
