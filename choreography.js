// ItsBoujie release r12: page choreography that sits on top of site.js.
// Content is readable before this runs: only elements still below the fold get a
// "before" state, and reduced motion resolves everything to its final state.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 820px)');
  const connection = navigator.connection || {};
  const lowPower = Boolean(connection.saveData)
    || matchMedia('(prefers-reduced-data: reduce)').matches
    || (navigator.deviceMemory && navigator.deviceMemory <= 2)
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  const page = document.body.dataset.pageName || '';
  const icon = (name, cls = 'icon') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="assets/icons.svg#i-${name}"/></svg>`;

  if (!reduce.matches) root.classList.add('motion-ready');
  reduce.addEventListener('change', () => {
    root.classList.toggle('motion-ready', !reduce.matches);
    if (reduce.matches) {
      for (const element of document.querySelectorAll('[data-rv]')) element.classList.add('is-in');
      for (const layer of document.querySelectorAll('.flip-layer')) layer.remove();
    }
  });

  /* ---------- Scroll reveals ---------- */
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -7% 0px', threshold: .1 }) : null;

  function belowFold(element) {
    if (element.closest('[hidden]') || !element.getClientRects().length) return false;
    return element.getBoundingClientRect().top > innerHeight * .9;
  }

  // Stagger by position within a visual row, so each row enters as a unit, left to right.
  function reveal(selector, kind = 'rise', { cap = phone.matches ? 3 : 5 } = {}) {
    const elements = [...document.querySelectorAll(selector)].filter((element) => !element.hasAttribute('data-rv'));
    if (!observer || reduce.matches) return;
    const rows = new Map();
    for (const element of elements) {
      if (!belowFold(element)) continue;
      const top = Math.round(element.getBoundingClientRect().top / 8);
      const column = rows.get(top) || 0;
      rows.set(top, column + 1);
      element.dataset.rv = kind;
      element.style.setProperty('--rv-i', String(Math.min(column, cap)));
      observer.observe(element);
    }
  }

  function revealAll() {
    reveal('.journey-grid > .journey-card', 'card');
    reveal('.films-grid > .film-card');
    reveal('.gallery-grid > .gallery-card, .art-contact > figure');
    reveal('.art-film', 'print');
    reveal('.step-list > li');
    reveal('.connect-list > li');
    reveal('.report-facts > li');
    reveal('.school-dates > p');
    reveal('.judging-bars', 'group');
    reveal('.round-timeline', 'group');
    reveal('.chapter-story__pictures > picture');
    reveal('.footage-panel__heading, .round-section__heading, .art-section__heading');
  }

  // Cards that appear after a filter or "show more" enter in reading order.
  function enter(cards) {
    if (reduce.matches || typeof Element.prototype.animate !== 'function') return;
    let index = 0;
    for (const card of cards) {
      const box = card.getBoundingClientRect();
      if (box.top > innerHeight || box.bottom < 0) continue;
      card.animate([{ opacity: 0, transform: `translateY(${phone.matches ? 8 : 16}px)` }, { opacity: 1, transform: 'none' }],
        { duration: phone.matches ? 340 : 460, delay: Math.min(index++, phone.matches ? 4 : 8) * (phone.matches ? 40 : 55), easing: 'cubic-bezier(.18,.77,.26,1)', fill: 'backwards' });
    }
  }

  document.addEventListener('click', (event) => {
    const control = event.target.closest('[data-film-filters] button, [data-film-more], [data-gallery-controls] button, [data-gallery-more]');
    if (!control) return;
    const grid = control.closest('[data-film-filters], [data-film-more]') ? '[data-film-card]' : null;
    const before = new Set([...document.querySelectorAll(grid || '[data-gallery-card]')].filter((card) => !card.hidden));
    requestAnimationFrame(() => {
      const shown = [...document.querySelectorAll(grid || '[data-gallery-card]')].filter((card) => !card.hidden);
      if (grid) enter(control.matches('[data-film-more]') ? shown.filter((card) => !before.has(card)) : shown);
      for (const card of shown) card.classList.add('is-in');
    });
  });

  // Posters that are still downloading arrive once decoded, not line by line.
  for (const image of document.querySelectorAll('.film-card__poster img, .gallery-card img, .journey-card img')) {
    if (image.complete || reduce.matches) continue;
    image.dataset.decode = '';
    const show = () => (image.decode ? image.decode().catch(() => {}) : Promise.resolve()).then(() => image.classList.add('is-decoded'));
    image.addEventListener('load', show, { once: true });
    image.addEventListener('error', () => image.classList.add('is-decoded'), { once: true });
  }

  /* ---------- Song preview: the record and waveform tell the truth ---------- */
  const audio = document.querySelector('#song-preview');
  if (audio) {
    const turners = [document.querySelector('.index-page #preview-toggle'), document.querySelector('.music-lead .release__cover')].filter(Boolean);
    const wave = document.querySelector('.release-player__wave');
    const bars = wave ? [...wave.querySelectorAll('.wave-bar')] : [];
    const buttons = [...document.querySelectorAll('#preview-toggle, #release-preview-toggle')];
    let angle = 0;
    let speed = 0;
    let last = 0;
    let frame = 0;
    let analyser;
    let levels;
    let settle;

    const state = (name) => {
      for (const s of ['playing', 'buffering', 'paused', 'ended']) document.body.classList.toggle(`audio-${s}`, s === name);
      for (const button of buttons) button.setAttribute('aria-busy', String(name === 'buffering'));
    };
    const paint = () => { for (const element of turners) element.style.setProperty('--record-turn', `${angle.toFixed(2)}deg`); };

    function tick(now) {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      const target = document.body.classList.contains('audio-playing') ? 100 : 0; // degrees per second (3.6 s a turn)
      speed += (target - speed) * Math.min(1, dt / 220);
      angle = (angle + speed * dt / 1000) % 360;
      paint();
      if (analyser && levels && document.body.classList.contains('audio-playing')) {
        analyser.getByteFrequencyData(levels);
        bars.forEach((bar, i) => {
          const bin = Math.min(levels.length - 1, Math.round(1.6 ** (i * .42) + i * 1.5));
          bar.style.setProperty('--level', (.18 + (levels[bin] / 255) * .9).toFixed(3));
        });
      }
      if (speed > .4 || document.body.classList.contains('audio-playing')) frame = requestAnimationFrame(tick);
      else { frame = 0; last = 0; }
    }
    const run = () => { if (!frame && !reduce.matches) frame = requestAnimationFrame(tick); };

    function connectAnalyser() {
      if (analyser || !wave || lowPower || !window.AudioContext) return;
      try {
        const context = new AudioContext();
        const source = context.createMediaElementSource(audio);
        analyser = context.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = .72;
        levels = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(context.destination);
        audio.addEventListener('play', () => { if (context.state === 'suspended') context.resume(); });
        context.resume();
      } catch (error) {
        analyser = null;
      }
    }
    for (const button of buttons) button.addEventListener('click', connectAnalyser);

    audio.addEventListener('playing', () => { cancelAnimationFrame(settle); state('playing'); run(); });
    audio.addEventListener('waiting', () => {
      state('buffering');
      for (const button of buttons) if (button.id === 'preview-toggle') button.textContent = 'Loading preview…';
    });
    audio.addEventListener('pause', () => { if (!audio.ended) state('paused'); });
    audio.addEventListener('ended', () => {
      state('ended');
      for (const bar of bars) bar.style.setProperty('--level', '.3');
      if (reduce.matches) return;
      // Settle the record to its label-upright rest position.
      const from = angle;
      const to = from > 180 ? 360 : 0;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 700);
        angle = from + (to - from) * (1 - (1 - t) ** 3);
        paint();
        if (t < 1) settle = requestAnimationFrame(step); else angle = 0;
      };
      settle = requestAnimationFrame(step);
    });
    reduce.addEventListener('change', () => { if (reduce.matches) { angle = 0; paint(); } });
  }

  // Music: the sleeve opens once on arrival.
  const sleeve = document.querySelector('.music-lead');
  if (sleeve) {
    const open = () => sleeve.classList.add('sleeve-open');
    if (reduce.matches) open(); else setTimeout(open, 420);
  }

  /* ---------- Zanzibar: a route that advances at chapter changes ---------- */
  const stops = [...document.querySelectorAll('[data-route-stop]')];
  if (stops.length > 1) {
    const nav = document.createElement('nav');
    nav.className = 'route-progress';
    nav.setAttribute('aria-label', 'Journey chapters');
    const list = document.createElement('ol');
    list.style.setProperty('--steps', stops.length);
    const links = stops.map((stop) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${stop.id}`;
      link.innerHTML = `${icon(stop.dataset.routeIcon)}<span>${stop.dataset.routeLabel}</span>`;
      item.append(link);
      list.append(item);
      return link;
    });
    nav.append(list);
    const hero = document.querySelector('.chapter-hero');
    hero.after(nav);
    let current = -1;
    const mark = (index) => {
      if (index === current) return;
      current = index;
      list.style.setProperty('--step', Math.max(0, index));
      links.forEach((link, i) => {
        link.classList.toggle('is-reached', i <= index);
        if (i === index) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
      });
    };
    mark(0);
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) mark(stops.indexOf(entry.target));
    }, { rootMargin: '-42% 0px -52% 0px' });
    for (const stop of stops) watch.observe(stop);
    new IntersectionObserver(([entry]) => nav.classList.toggle('is-hidden', entry.isIntersecting && phone.matches),
      { threshold: .35 }).observe(hero);

    // Subtle foreground depth on the overlapping chapter pictures (desktop only).
    const layers = [...document.querySelectorAll('.chapter-story__pictures picture:nth-child(2)')];
    let ticking = false;
    const depth = () => {
      ticking = false;
      if (reduce.matches || phone.matches || lowPower) { for (const l of layers) l.style.translate = ''; return; }
      for (const layer of layers) {
        const box = layer.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) continue;
        const offset = (box.top + box.height / 2 - innerHeight / 2) * -.07;
        layer.style.translate = `0 ${Math.max(-28, Math.min(28, offset)).toFixed(1)}px`;
      }
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(depth); } }, { passive: true });
    depth();
  }

  /* ---------- Challenge: the current round, by Eastern Time ---------- */
  const rounds = document.querySelector('[data-round-timeline]');
  if (rounds) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const items = [...rounds.querySelectorAll('li')];
    let reached = -1;
    items.forEach((item, index) => {
      item.style.setProperty('--li', index);
      const { roundStart: start, roundEnd: end } = item.dataset;
      const past = end < today;
      const now = start <= today && today <= end;
      item.classList.toggle('is-past', past);
      item.classList.toggle('is-current', now);
      if (now) item.setAttribute('aria-current', 'step');
      if (past || now) reached = index;
    });
    rounds.style.setProperty('--progress', String(Math.max(0, reached) / (items.length - 1)));
  }

  /* ---------- Films and Gallery: continuity between card and viewer ---------- */
  function flip(fromBox, toBox, src, { reverse = false, radius = '.7rem' } = {}) {
    if (reduce.matches || !src || !fromBox.width || !toBox.width || typeof Element.prototype.animate !== 'function') return;
    const layer = new Image();
    layer.className = 'flip-layer';
    layer.alt = '';
    layer.src = src;
    layer.style.cssText = `left:${toBox.left}px;top:${toBox.top}px;width:${toBox.width}px;height:${toBox.height}px;border-radius:${radius}`;
    const dx = fromBox.left - toBox.left;
    const dy = fromBox.top - toBox.top;
    const sx = fromBox.width / toBox.width;
    const sy = fromBox.height / toBox.height;
    const start = { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 1 };
    const end = { transform: 'none', opacity: 1 };
    const fade = { transform: 'none', opacity: 0 };
    document.body.append(layer);
    const frames = reverse ? [end, start] : [start, end, fade];
    layer.animate(frames, { duration: phone.matches ? 320 : 420, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' })
      .finished.catch(() => {}).finally(() => layer.remove());
  }

  const filmDialog = document.querySelector('.film-dialog');
  if (filmDialog) {
    const player = filmDialog.querySelector('video');
    let opener;
    let scrollY = 0;
    // Icon labels for the viewer controls site.js builds.
    const controls = filmDialog.querySelector('.film-controls');
    if (controls) {
      const [previous, , next] = controls.children;
      previous.innerHTML = `${icon('previous')}<span>Previous film</span>`;
      next.innerHTML = `<span>Next film</span>${icon('next')}`;
    }
    document.addEventListener('click', (event) => {
      const film = event.target.closest('a[data-film]');
      if (!film || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      opener = film;
      scrollY = window.scrollY;
      const poster = film.querySelector('img');
      const from = (poster || film).getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (filmDialog.open) flip(from, player.getBoundingClientRect(), poster && (poster.currentSrc || poster.src));
      }));
    });
    player.addEventListener('waiting', () => filmDialog.classList.add('is-loading'));
    player.addEventListener('playing', () => filmDialog.classList.remove('is-loading'));
    player.addEventListener('emptied', () => filmDialog.classList.remove('is-loading'));
    filmDialog.addEventListener('close', () => {
      if (Math.abs(window.scrollY - scrollY) > 2) window.scrollTo({ top: scrollY, behavior: 'instant' });
      const card = opener && (opener.closest('.film-card, .screening-room') || opener);
      if (card && !reduce.matches) card.animate([{ boxShadow: '0 0 0 3px #edbd80' }, { boxShadow: '0 0 0 0 #edbd8000' }], { duration: 1100, easing: 'ease-out' });
    });
  }

  const photoDialog = document.querySelector('.photo-dialog');
  if (photoDialog) {
    let scrollY = 0;
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-photo]');
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const thumb = link.querySelector('img');
      const from = thumb.getBoundingClientRect();
      scrollY = window.scrollY;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!photoDialog.open) return;
        const target = photoDialog.querySelector('img');
        const box = target.getBoundingClientRect();
        // Fit the thumbnail's aspect inside the contained image box.
        const ratio = thumb.naturalWidth / thumb.naturalHeight || from.width / from.height;
        let width = box.width;
        let height = width / ratio;
        if (height > box.height) { height = box.height; width = height * ratio; }
        const to = { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
        flip(from, to, thumb.currentSrc || thumb.src, { radius: '.2rem' });
      }));
    });
    photoDialog.addEventListener('close', () => {
      if (Math.abs(window.scrollY - scrollY) > 2) window.scrollTo({ top: scrollY, behavior: 'instant' });
    });
  }

  /* ---------- Community: make the primary action obvious once ---------- */
  if (page === 'Community') {
    const primary = document.querySelector('.chapter-hero .button--gold');
    if (primary && !reduce.matches) setTimeout(() => primary.classList.add('primary-glow'), 700);
  }

  if (document.readyState === 'complete') revealAll();
  else addEventListener('load', revealAll, { once: true });
  // Content that is already on screen at script time is left exactly as it is.
  requestAnimationFrame(revealAll);
})();
