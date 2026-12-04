const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#primary-nav');
const mobileLayout = window.matchMedia('(max-width: 820px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const home = document.querySelector('.site-header .brand');
const navLinks = [...navigation.querySelectorAll('a')];
const menuBackground = document.querySelectorAll('#main, .site-footer, .skip-link');
const pageRoot = document.documentElement;
const backgroundUpdates = [];

function isMenuOpen() {
  return menu.getAttribute('aria-expanded') === 'true';
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('span').textContent = open ? 'Close' : 'Menu';
  document.body.classList.toggle('menu-open', open);
  navigation.inert = mobileLayout.matches && !open;
  for (const element of menuBackground) element.inert = open;
  for (const update of backgroundUpdates) update();
  if (open) navLinks[0].focus({ preventScroll: true });
}

document.body.classList.add('header-enhanced');
menu.hidden = false;
setMenu(false);
menu.addEventListener('click', () => setMenu(!isMenuOpen()));
mobileLayout.addEventListener('change', () => {
  const wasOpen = isMenuOpen();
  const hadFocus = navigation.contains(document.activeElement) || document.activeElement === menu;
  setMenu(false);
  if (hadFocus && (wasOpen || mobileLayout.matches)) home.focus({ preventScroll: true });
});

home.addEventListener('click', () => setMenu(false));
navigation.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  setMenu(false);
});

const leadScene = document.querySelector('.hero, .gallery-intro, .chapter-hero');
const movingScenes = [...document.querySelectorAll('.hero, .gallery-intro, .story__intro, .challenge')];
const desktopPointer = window.matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)');
let pointerX = 0;
let pointerY = 0;
let navigationFrame = 0;

function updateSceneMotion() {
  if (reducedMotion.matches || document.hidden || isMenuOpen()) return;

  const scrollableHeight = pageRoot.scrollHeight - window.innerHeight;
  const progress = scrollableHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight)) : 0;
  const viewportHeight = window.innerHeight;
  const travel = mobileLayout.matches ? 9 : 23;
  const positions = movingScenes.map((scene) => scene.getBoundingClientRect());

  pageRoot.style.setProperty('--reading-progress', progress.toFixed(4));
  for (const [index, scene] of movingScenes.entries()) {
    const position = positions[index];
    if (position.bottom < 0 || position.top > viewportHeight) continue;
    const progressThroughScene = Math.min(1, Math.max(-1, -position.top / viewportHeight));
    const x = scene === leadScene && desktopPointer.matches ? pointerX : 0;
    const y = scene === leadScene && desktopPointer.matches ? pointerY : 0;
    scene.style.setProperty('--scene-x', `${x.toFixed(2)}px`);
    scene.style.setProperty('--scene-y', `${(progressThroughScene * travel + y).toFixed(2)}px`);
    scene.style.setProperty('--scene-zoom', mobileLayout.matches ? '1.036' : '1.082');
  }
}

function updateNavigation() {
  navigationFrame = 0;
  document.body.classList.toggle('has-scrolled', window.scrollY > 24);
  updateSceneMotion();
}

function scheduleNavigation() {
  if (!navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', scheduleNavigation, { passive: true });
window.addEventListener('resize', scheduleNavigation);
window.addEventListener('hashchange', scheduleNavigation);

function applyMotionPreference() {
  pageRoot.classList.toggle('motion-enabled', !reducedMotion.matches);
  if (reducedMotion.matches) {
    pageRoot.classList.remove('entering-page');
    for (const animation of document.getAnimations()) {
      if (animation.id.startsWith('itsboujie-')) animation.cancel();
    }
  }
  scheduleNavigation();
}

reducedMotion.addEventListener('change', applyMotionPreference);
document.addEventListener('visibilitychange', scheduleNavigation);
if ('ResizeObserver' in window) new ResizeObserver(scheduleNavigation).observe(document.querySelector('main'));
applyMotionPreference();
updateNavigation();

leadScene?.addEventListener('pointermove', (event) => {
  if (!desktopPointer.matches || reducedMotion.matches || event.pointerType !== 'mouse' || isMenuOpen()) return;
  const bounds = leadScene.getBoundingClientRect();
  pointerX = 11 * ((event.clientX - bounds.left) / bounds.width - .5);
  pointerY = 8 * ((event.clientY - bounds.top) / bounds.height - .5);
  scheduleNavigation();
}, { passive: true });

leadScene?.addEventListener('pointerleave', () => {
  pointerX = 0;
  pointerY = 0;
  scheduleNavigation();
});

const sectionPieces = document.querySelectorAll('.gallery-section > h2, .gallery-toolbar, .site-footer__main, .site-footer__utility, .action-section > div:first-child');
if ('IntersectionObserver' in window) {
  const revealSections = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('has-revealed');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: .08 });
  for (const part of sectionPieces) {
    part.classList.add('section-reveal');
    revealSections.observe(part);
  }
}

const routeNames = new Map([...document.querySelectorAll('.footer-pages a')].map((link) => [
  new URL(link.href).pathname,
  link.textContent.trim(),
]));
const rootPath = new URL('./', location.href).pathname;
routeNames.set(rootPath, routeNames.get(new URL('index.html', location.href).pathname));

const intro = document.querySelector('#intro');
const introName = document.querySelector('#intro-name');
const heroImage = document.querySelector('.hero__media img, .gallery-intro__photo img, .chapter-hero img, .music-lead .release__cover img');
const skipIntro = document.querySelector('#skip-intro');
const replayIntro = document.querySelector('#replay-intro');
const pageName = document.body.dataset.pageName;
let introTimer;
let introExitTimer;
let introStarted;
let routeTimer;
let pageEntered = false;

function enterPage() {
  if (pageEntered) return;
  pageEntered = true;
  if (reducedMotion.matches) return;
  pageRoot.classList.add('entering-page');
  window.setTimeout(() => pageRoot.classList.remove('entering-page'), 1500);
}

function finishIntro() {
  if (intro.hidden || intro.classList.contains('is-leaving') || intro.classList.contains('intro--next')) return;
  window.clearTimeout(introTimer);
  intro.classList.add('is-leaving');
  enterPage();
  if (intro.contains(document.activeElement)) home.focus({ preventScroll: true });
  introExitTimer = window.setTimeout(() => { intro.hidden = true; }, reducedMotion.matches ? 0 : 190);
}

function showIntro(name, outgoing = false) {
  window.clearTimeout(introTimer);
  window.clearTimeout(introExitTimer);
  intro.classList.remove('is-leaving');
  intro.classList.toggle('intro--next', outgoing);
  skipIntro.hidden = outgoing;
  intro.hidden = false;
  intro.dataset.destination = name.toLowerCase().replaceAll(' ', '-');
  introName.textContent = name;
  introStarted = performance.now();
}

function finishWhenReady() {
  if (intro.hidden || intro.classList.contains('intro--next')) return;
  window.clearTimeout(introTimer);
  const minimum = reducedMotion.matches ? 0 : 220;
  introTimer = window.setTimeout(finishIntro, Math.max(0, minimum - (performance.now() - introStarted)));
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    || link.hasAttribute('download') || (link.target && link.target.toLowerCase() !== '_self')) return;

  const target = new URL(link.href);
  const destination = routeNames.get(target.pathname);
  if (target.origin !== location.origin || !destination || (destination === pageName && target.search === location.search)) return;

  event.preventDefault();
  window.clearTimeout(routeTimer);
  showIntro(destination, true);
  routeTimer = window.setTimeout(() => location.assign(target.href), reducedMotion.matches ? 100 : 255);
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  window.clearTimeout(routeTimer);
  intro.hidden = true;
  intro.classList.remove('intro--next');
  enterPage();
});

skipIntro.addEventListener('click', finishIntro);
replayIntro.addEventListener('click', () => {
  showIntro(pageName);
  window.scrollTo(0, 0);
  skipIntro.focus({ preventScroll: true });
  introTimer = window.setTimeout(finishIntro, 620);
});
replayIntro.hidden = false;
heroImage?.addEventListener('load', finishWhenReady);
heroImage?.addEventListener('error', finishWhenReady);
if (!reducedMotion.matches) {
  showIntro(pageName);
  introTimer = window.setTimeout(finishIntro, 640);
  if (!heroImage || heroImage.complete) finishWhenReady();
} else {
  enterPage();
}

document.addEventListener('focusin', (event) => {
  if (!intro.contains(event.target)) finishIntro();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !intro.hidden && !intro.classList.contains('intro--next')) {
    finishIntro();
  } else if (event.key === 'Escape' && isMenuOpen()) {
    setMenu(false);
    menu.focus();
  } else if (event.key === 'Tab' && isMenuOpen()) {
    const last = navLinks.at(-1);
    if (event.shiftKey && document.activeElement === home) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      home.focus();
    }
  }
});

for (const scene of document.querySelectorAll('[data-motion-scene]')) {
  const video = scene.querySelector('video');
  const still = scene.querySelector('picture img');
  const toggle = scene.querySelector('[data-motion-toggle]');
  const title = toggle.dataset.sceneName;
  let inView = false;
  let userPaused = false;
  let activeSource = '';

  function updateMotionControl(playing) {
    const label = `${playing ? 'Pause' : 'Play'} ${title} background motion`;
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.toggleAttribute('data-playing', playing);
  }

  // One rendition per visit, picked once from the layout, the screen and the connection:
  // phones get 720x1280 (or a lighter file on slow links); wide layouts get 1600x900, or 1920x1080
  // when the hero is drawn across at least ~1700 device pixels. All are fast-start H.264.
  const chosen = {};
  function pickSource() {
    const kind = mobileLayout.matches ? 'phone' : 'wide';
    if (chosen[kind] !== undefined) return chosen[kind];
    const data = video.dataset;
    const connection = navigator.connection;
    const slow = connection && (/(^|-)2g$|^3g$/.test(connection.effectiveType || '') || connection.downlink < 1.5);
    if (slow && data[`${kind}Lite`]) chosen[kind] = data[`${kind}Lite`];
    else if (data[`${kind}Hd`] && scene.clientWidth * (window.devicePixelRatio || 1) >= 1700) chosen[kind] = data[`${kind}Hd`];
    else chosen[kind] = data[kind];
    return chosen[kind];
  }

  function syncMotion() {
    const source = pickSource();
    if (reducedMotion.matches || navigator.connection?.saveData || !source) {
      video.pause();
      video.classList.remove('is-visible');
      toggle.hidden = true;
      return;
    }
    const sourceChanged = source !== activeSource;
    if (sourceChanged) video.classList.remove('is-visible');
    if (!inView || document.hidden || userPaused || isMenuOpen() || document.querySelector('.film-dialog[open]')) {
      video.pause();
      return;
    }
    if (sourceChanged) {
      if (!still.complete) return;
      toggle.hidden = true;
      activeSource = source;
      video.src = source;
    }
    if (!video.error) video.play().catch(() => {});
  }

  video.addEventListener('playing', () => {
    video.classList.add('is-visible');
    toggle.hidden = false;
    updateMotionControl(true);
  });
  video.addEventListener('pause', () => updateMotionControl(false));
  video.addEventListener('error', () => {
    video.classList.remove('is-visible');
    toggle.hidden = true;
  });
  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    syncMotion();
  });
  still.addEventListener('load', syncMotion);
  still.addEventListener('error', syncMotion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncMotion();
    }, { threshold: .18 }).observe(scene);
  }
  document.addEventListener('visibilitychange', syncMotion);
  reducedMotion.addEventListener('change', syncMotion);
  mobileLayout.addEventListener('change', syncMotion);
  backgroundUpdates.push(syncMotion);
}

function setupSongPreview(audio) {
  const previewButton = document.querySelector('#preview-toggle');
  const preview = document.querySelector('#preview');
  const position = document.querySelector('#preview-position');
  const elapsed = document.querySelector('#preview-elapsed');
  const duration = document.querySelector('#preview-duration');
  const previewMessage = document.querySelector('#preview-message');
  const releasePlayer = document.querySelector('#release-player');
  const releaseButton = document.querySelector('#release-preview-toggle');
  const releasePosition = document.querySelector('#release-position');
  const releaseTime = document.querySelector('#release-time');
  const releaseMessage = document.querySelector('#release-preview-message');
  const positions = [position, releasePosition].filter(Boolean);
  let playbackMessage = previewMessage || releaseMessage;

  function timestamp(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
  }

  function updatePreview() {
    if (!Number.isFinite(audio.duration)) return;
    const current = timestamp(audio.currentTime);
    const total = timestamp(audio.duration);
    for (const slider of positions) {
      slider.max = audio.duration;
      slider.value = audio.currentTime;
      slider.disabled = false;
      slider.setAttribute('aria-valuetext', `${current} of ${total}`);
    }
    if (elapsed) elapsed.textContent = current;
    if (duration) duration.textContent = total;
    if (releaseTime) releaseTime.textContent = `${current} / ${total}`;
  }

  function setPreviewButton(label, playing = false) {
    if (previewButton) {
      previewButton.textContent = label;
      previewButton.toggleAttribute('data-playing', playing);
    }
    if (releaseButton) {
      releaseButton.toggleAttribute('data-playing', playing);
      releaseButton.setAttribute('aria-label', label);
      releaseButton.title = label;
    }
  }

  function showPreviewError() {
    playbackMessage.textContent = 'The preview couldn’t load. Try a streaming link instead.';
    playbackMessage.hidden = false;
    setPreviewButton('Play preview');
  }

  if (previewButton) previewButton.hidden = false;
  if (releasePlayer) releasePlayer.hidden = false;

  async function togglePlayback(event) {
    playbackMessage = event.currentTarget === releaseButton ? releaseMessage : previewMessage;
    if (!audio.paused) {
      audio.pause();
      return;
    }

    if (previewMessage) previewMessage.hidden = true;
    if (releaseMessage) releaseMessage.hidden = true;
    try {
      if (audio.error) audio.load();
      await audio.play();
    } catch (error) {
      if (error.name !== 'AbortError') showPreviewError();
    }
  }

  previewButton?.addEventListener('click', togglePlayback);
  releaseButton?.addEventListener('click', togglePlayback);

  audio.addEventListener('playing', () => {
    document.body.classList.add('song-playing');
    if (preview) preview.hidden = false;
    setPreviewButton('Pause preview', true);
    updatePreview();
  });

  audio.addEventListener('waiting', () => document.body.classList.remove('song-playing'));
  audio.addEventListener('pause', () => {
    document.body.classList.remove('song-playing');
    setPreviewButton('Play preview');
  });
  audio.addEventListener('ended', () => {
    document.body.classList.remove('song-playing');
    setPreviewButton('Replay preview');
  });
  audio.addEventListener('loadedmetadata', updatePreview);
  audio.addEventListener('timeupdate', updatePreview);
  audio.addEventListener('error', showPreviewError);
  for (const slider of positions) {
    slider.addEventListener('input', () => {
      audio.currentTime = slider.valueAsNumber;
      updatePreview();
    });
  }
}

const songPreview = document.querySelector('#song-preview');
if (songPreview) setupSongPreview(songPreview);

const photoFilters = document.querySelector('[data-gallery-controls]');
if (photoFilters) {
  const filterButtons = [...photoFilters.querySelectorAll('[data-filter]')];
  const cards = [...document.querySelectorAll('[data-gallery-card]')];
  const more = document.querySelector('[data-gallery-more]');
  const summary = document.querySelector('[data-gallery-status]');
  const batchSize = 24;
  const requestedFilter = new URLSearchParams(location.search).get('view');
  let activeFilter = filterButtons.some((button) => button.dataset.filter === requestedFilter) ? requestedFilter : 'all';
  let limit = batchSize;

  function renderGallery(animate = false) {
    const previousPositions = new Map();
    const animateGrid = animate && !reducedMotion.matches && typeof more.animate === 'function';
    if (animateGrid) {
      for (const card of cards) {
        for (const animation of card.getAnimations()) {
          if (animation.id === 'itsboujie-gallery-card') animation.cancel();
        }
        if (!card.hidden) previousPositions.set(card, card.getBoundingClientRect());
      }
    }

    let count = 0;
    for (const card of cards) {
      const matches = activeFilter === 'all' || card.dataset.category === activeFilter;
      if (matches) count += 1;
      card.hidden = !matches || count > limit;
    }
    const displayed = Math.min(count, limit);
    summary.textContent = displayed === count ? `${count} photos` : `${displayed} of ${count} photos`;
    more.hidden = displayed === count;
    scheduleNavigation();

    if (!animateGrid) return;
    const visibleChanges = cards.filter((card) => !card.hidden)
      .map((card) => ({ card, position: card.getBoundingClientRect() }))
      .filter(({ position }) => position.top < innerHeight + 170 && position.bottom > -60);
    let stagger = 0;
    for (const { card, position } of visibleChanges) {
      const previous = previousPositions.get(card);
      const dx = previous ? Math.min(100, Math.max(-100, previous.left - position.left)) : 0;
      const dy = previous ? Math.min(100, Math.max(-100, previous.top - position.top)) : 15;
      if (previous && Math.abs(dx) + Math.abs(dy) < 1) continue;
      const animation = card.animate([
        { transform: `translate(${dx}px, ${dy}px)`, opacity: previous ? 1 : .22 },
        { transform: 'translate(0, 0)', opacity: 1 },
      ], { duration: 400, delay: Math.min(stagger++ * 34, 170), easing: 'cubic-bezier(.18,.77,.26,1)', fill: 'backwards' });
      animation.id = 'itsboujie-gallery-card';
    }
    summary.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }).id = 'itsboujie-gallery-count';
  }

  photoFilters.hidden = false;
  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter));
    button.addEventListener('click', () => {
      if (activeFilter === button.dataset.filter && limit === batchSize) return;
      activeFilter = button.dataset.filter;
      limit = batchSize;
      for (const filter of filterButtons) filter.setAttribute('aria-pressed', String(filter === button));
      renderGallery(true);
    });
  }
  more.addEventListener('click', () => {
    const firstNew = cards.find((card) => card.hidden && (activeFilter === 'all' || card.dataset.category === activeFilter));
    limit += batchSize;
    renderGallery(true);
    firstNew?.querySelector('a').focus({ preventScroll: true });
    firstNew?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
  renderGallery();
}

const photoDialog = document.querySelector('.photo-dialog');
if (photoDialog && typeof photoDialog.showModal === 'function') {
  const photoLinks = [...document.querySelectorAll('[data-photo]')];
  const dialogImage = photoDialog.querySelector('img');
  const dialogCaption = photoDialog.querySelector('#photo-caption');
  let photoIndex = 0;
  let photoOpener;
  let visiblePhotos = [];
  let photoVersion = 0;
  let slideAnimation;
  let swipeStart;

  function showPhoto(index, direction = 0) {
    photoIndex = (index + visiblePhotos.length) % visiblePhotos.length;
    const photo = visiblePhotos[photoIndex];
    const version = ++photoVersion;
    slideAnimation?.cancel();
    dialogImage.src = photo.href;
    dialogImage.alt = photo.querySelector('img').alt;
    dialogCaption.textContent = photo.querySelector('img')?.alt || photo.closest('figure').querySelector('figcaption').textContent;
    if (!direction || reducedMotion.matches || typeof dialogImage.animate !== 'function') return;
    dialogImage.decode().then(() => {
      if (version !== photoVersion || !photoDialog.open || reducedMotion.matches) return;
      const distance = direction * (mobileLayout.matches ? 20 : 32);
      slideAnimation = dialogImage.animate([
        { opacity: .38, transform: `translateX(${distance}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ], { duration: 300, easing: 'cubic-bezier(.18,.77,.26,1)' });
      slideAnimation.id = 'itsboujie-photo-slide';
    }).catch(() => {});
  }

  photoLinks.forEach((photo) => {
    photo.addEventListener('click', (event) => {
      if (!photoDialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      photoOpener = photo;
      visiblePhotos = photoLinks.filter((link) => !link.closest('[hidden]') && link.dataset.photoGroup === photo.dataset.photoGroup);
      showPhoto(visiblePhotos.indexOf(photo));
      photoDialog.showModal();
    });
  });

  photoDialog.querySelectorAll('[data-direction]').forEach((button) => {
    const direction = Number(button.dataset.direction);
    button.addEventListener('click', () => showPhoto(photoIndex + direction, direction));
  });

  photoDialog.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    showPhoto(photoIndex + direction, direction);
  });

  dialogImage.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary || visiblePhotos.length < 2) return;
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  dialogImage.addEventListener('pointerup', (event) => {
    if (!swipeStart || swipeStart.id !== event.pointerId) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = undefined;
    if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy) * 1.35) return;
    const direction = dx > 0 ? -1 : 1;
    showPhoto(photoIndex + direction, direction);
  });

  dialogImage.addEventListener('pointercancel', () => { swipeStart = undefined; });

  photoDialog.addEventListener('click', (event) => {
    if (event.target === photoDialog) photoDialog.close();
  });

  photoDialog.addEventListener('close', () => {
    photoVersion += 1;
    slideAnimation?.cancel();
    swipeStart = undefined;
    photoOpener?.focus({ preventScroll: true });
  });
}

const filmFilters = document.querySelector('[data-film-filters]');
if (filmFilters) {
  const filterButtons = [...filmFilters.querySelectorAll('button[data-filter]')];
  const cards = [...document.querySelectorAll('[data-film-card]')];
  const more = document.querySelector('[data-film-more]');
  const summary = document.querySelector('[data-film-status]');
  const batchSize = 12;
  const requestedFilter = new URLSearchParams(location.search).get('view');
  let activeFilter = filterButtons.some((button) => button.dataset.filter === requestedFilter) ? requestedFilter : 'all';
  const isMatch = (card) => activeFilter === 'all' || card.dataset.category === activeFilter;
  let limit = batchSize;

  function renderFilms() {
    let count = 0;
    for (const card of cards) {
      const matches = isMatch(card);
      if (matches) count += 1;
      card.hidden = !matches || count > limit;
    }
    const visible = Math.min(limit, count);
    summary.textContent = visible < count ? `${visible} of ${count} clips` : `${count} clips`;
    more.hidden = visible === count;
    for (const button of filterButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter));
    }
    scheduleNavigation();
  }

  function revealLinkedFilm() {
    const clip = cards.find((card) => '#' + card.id === location.hash);
    if (!clip) return;
    if (!isMatch(clip)) {
      activeFilter = clip.dataset.category;
      limit = batchSize;
    }
    const index = cards.filter(isMatch).indexOf(clip);
    limit = Math.max(limit, Math.ceil((index + 1) / batchSize) * batchSize);
    renderFilms();
    requestAnimationFrame(() => clip.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }

  filmFilters.hidden = false;
  filmFilters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button || button.dataset.filter === activeFilter) return;
    activeFilter = button.dataset.filter;
    limit = batchSize;
    renderFilms();
  });
  more.addEventListener('click', () => {
    const firstNew = cards.find((card) => card.hidden && isMatch(card));
    limit += batchSize;
    renderFilms();
    firstNew?.querySelector('[data-film]').focus({ preventScroll: true });
    firstNew?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
  renderFilms();
  revealLinkedFilm();
  window.addEventListener('hashchange', revealLinkedFilm);
}

const screeningRoom = document.querySelector('[data-screening-room]');
if (screeningRoom) {
  const frames = [...screeningRoom.querySelectorAll('.screening-frame')];
  const choices = document.createElement('div');
  choices.className = 'screening-choices';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', 'Choose a film');
  let frameRequest = 0;
  const buttons = frames.map((frame, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const thumbnail = new Image();
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    thumbnail.src = 'assets/archive/' + frame.dataset.film + '-thumb.webp';
    const label = document.createElement('span');
    label.textContent = frame.dataset.label;
    button.append(thumbnail, label);
    button.addEventListener('click', () => {
      frame.style.backgroundImage = 'url("' + thumbnail.src + '")';
      const image = frame.querySelector('img');
      image.loading = 'eager';
      const request = ++frameRequest;
      const reveal = () => {
        if (request !== frameRequest) return;
        selectFrame(index);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          image.animate([{opacity: 0.35}, {opacity: 1}], {duration: 180, easing: 'ease-out'});
        }
      };
      image.decode().then(reveal, reveal);
    });
    choices.append(button);
    return button;
  });
  function selectFrame(index) {
    frames.forEach((frame, i) => {
      frame.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
  }
  screeningRoom.append(choices);
  selectFrame(0);
  screeningRoom.classList.add('is-ready');
}

const filmDialog = document.querySelector('.film-dialog');
if (filmDialog && typeof filmDialog.showModal === 'function') {
  const player = filmDialog.querySelector('video');
  const title = filmDialog.querySelector('h2');
  const errorMessage = filmDialog.querySelector('[data-film-error]');
  const fallback = filmDialog.querySelector('[data-film-fallback]');
  let opener;
  let films = [];
  let currentFilm = 0;
  const controls = document.createElement('div');
  controls.className = 'film-controls';
  controls.innerHTML = '<button type="button" class="button button--outline" data-step="-1">Previous film</button><span aria-live="polite" aria-atomic="true"></span><button type="button" class="button button--outline" data-step="1">Next film</button>';
  filmDialog.append(controls);
  const position = controls.querySelector('span');

  function playFilm(index) {
    currentFilm = (index + films.length) % films.length;
    const film = films[currentFilm];
    title.textContent = film.dataset.filmTitle;
    position.textContent = (currentFilm + 1) + ' / ' + films.length;
    position.setAttribute('aria-label', title.textContent + ', film ' + (currentFilm + 1) + ' of ' + films.length);
    errorMessage.hidden = true;
    fallback.href = film.href;
    const poster = film.querySelector('img');
    player.poster = poster.currentSrc || poster.src;
    player.src = film.href;
    player.play().catch(() => {});
  }
  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (button) playFilm(currentFilm + Number(button.dataset.step));
  });
  filmDialog.addEventListener('keydown', event => {
    if (event.target === player || event.altKey || event.metaKey || event.ctrlKey || films.length < 2) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      playFilm(currentFilm + step);
    }
  });

  document.addEventListener('click', (event) => {
    const film = event.target.closest('a[data-film]');
    if (!film || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = film;
    const collection = film.closest('.screening-room, .films-grid') || film.parentElement;
    films = [...collection.querySelectorAll('a[data-film]')].filter(link => !link.closest('[data-film-card][hidden]'));
    controls.hidden = films.length < 2;
    document.querySelector('#song-preview')?.pause();
    filmDialog.showModal();
    for (const update of backgroundUpdates) update();
    playFilm(films.indexOf(film));
  });

  player.addEventListener('error', () => { errorMessage.hidden = false; });
  filmDialog.addEventListener('click', (event) => {
    if (event.target === filmDialog) filmDialog.close();
  });
  filmDialog.addEventListener('close', () => {
    player.pause();
    player.removeAttribute('src');
    player.removeAttribute('poster');
    player.load();
    opener?.focus({ preventScroll: true });
    for (const update of backgroundUpdates) update();
  });
}
