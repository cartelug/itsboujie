const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#primary-nav');
const mobileLayout = window.matchMedia('(max-width: 820px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const home = document.querySelector('.site-header .brand');
const navLinks = [...navigation.querySelectorAll('a')];
const navDestinations = navLinks.map((link) => new URL(link.href).pathname === location.pathname && link.hash
  ? document.getElementById(link.hash.slice(1))
  : null);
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
  navDestinations[navLinks.indexOf(link)]?.focus({ preventScroll: true });
});

const leadScene = document.querySelector('.hero, .gallery-intro');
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
  const activeIndex = navDestinations.findLastIndex((section) => section && section.getBoundingClientRect().top <= 128);
  for (const [index, link] of navLinks.entries()) {
    if (!navDestinations[index]) continue;
    if (index === activeIndex) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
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

const sectionPieces = document.querySelectorAll('.release__cover, .release__copy, .story__copy, .story__frame, .challenge__copy, .community__inner > *, .gallery-section > h2, .gallery-toolbar, .art-section__heading, .art-film, .art-contact, .site-footer__main, .site-footer__utility');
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

const pagePaths = new Set(['index.html', 'gallery.html'].map((name) => new URL(name, location.href).pathname));
let routeTimer;
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    || reducedMotion.matches || link.hasAttribute('download') || (link.target && link.target.toLowerCase() !== '_self')) return;

  const target = new URL(link.href);
  if (target.origin !== location.origin || !pagePaths.has(target.pathname) || target.pathname === location.pathname) return;
  event.preventDefault();
  window.clearTimeout(routeTimer);
  pageRoot.classList.add('route-leaving');
  routeTimer = window.setTimeout(() => location.assign(target.href), 230);
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  window.clearTimeout(routeTimer);
  pageRoot.classList.remove('route-leaving');
});

const intro = document.querySelector('#intro');
const heroImage = document.querySelector('.hero__media img, .gallery-intro__photo img');
const skipIntro = document.querySelector('#skip-intro');
const replayIntro = document.querySelector('#replay-intro');
let introTimer;
let introExitTimer;
let pageEntered = false;

function enterPage() {
  if (pageEntered) return;
  pageEntered = true;
  if (reducedMotion.matches) return;
  pageRoot.classList.add('entering-page');
  window.setTimeout(() => pageRoot.classList.remove('entering-page'), 1500);
}

function finishIntro() {
  if (intro.hidden || intro.classList.contains('is-leaving')) return;
  window.clearTimeout(introTimer);
  intro.classList.add('is-leaving');
  enterPage();
  if (intro.contains(document.activeElement)) home.focus({ preventScroll: true });
  introExitTimer = window.setTimeout(() => { intro.hidden = true; }, reducedMotion.matches ? 0 : 190);
}

function startIntro(replay = false) {
  window.clearTimeout(introTimer);
  window.clearTimeout(introExitTimer);
  intro.classList.remove('is-leaving');
  intro.hidden = false;
  introTimer = window.setTimeout(finishIntro, replay ? 620 : 680);
  if (replay) {
    window.scrollTo(0, 0);
    skipIntro.focus({ preventScroll: true });
  }
}

skipIntro.addEventListener('click', finishIntro);
replayIntro.addEventListener('click', () => startIntro(true));
replayIntro.hidden = false;
heroImage?.addEventListener('load', finishIntro);
heroImage?.addEventListener('error', finishIntro);
if (heroImage && !heroImage.complete) startIntro();
else enterPage();
document.addEventListener('focusin', (event) => {
  if (!intro.contains(event.target)) finishIntro();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !intro.hidden) {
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

  function syncMotion() {
    const source = mobileLayout.matches ? video.dataset.phone : video.dataset.wide;
    if (reducedMotion.matches || navigator.connection?.saveData || !source) {
      video.pause();
      video.classList.remove('is-visible');
      toggle.hidden = true;
      return;
    }
    if (!inView || document.hidden || userPaused || isMenuOpen()) {
      video.pause();
      return;
    }
    if (source !== activeSource) {
      video.classList.remove('is-visible');
      toggle.hidden = true;
      if (!still.complete) return;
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
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncMotion();
  }, { threshold: .18 }).observe(scene);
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
  const positions = [position, releasePosition];
  let playbackMessage = previewMessage;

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
    elapsed.textContent = current;
    duration.textContent = total;
    releaseTime.textContent = `${current} / ${total}`;
  }

  function setPreviewButton(label, playing = false) {
    previewButton.textContent = label;
    previewButton.toggleAttribute('data-playing', playing);
    releaseButton.toggleAttribute('data-playing', playing);
    releaseButton.setAttribute('aria-label', label);
    releaseButton.title = label;
  }

  function showPreviewError() {
    playbackMessage.textContent = 'The preview couldn’t load. Try a streaming link instead.';
    playbackMessage.hidden = false;
    setPreviewButton('Play preview');
  }

  previewButton.hidden = false;
  releasePlayer.hidden = false;

  async function togglePlayback(event) {
    playbackMessage = event.currentTarget === releaseButton ? releaseMessage : previewMessage;
    if (!audio.paused) {
      audio.pause();
      return;
    }

    previewMessage.hidden = true;
    releaseMessage.hidden = true;
    try {
      if (audio.error) audio.load();
      await audio.play();
    } catch (error) {
      if (error.name !== 'AbortError') showPreviewError();
    }
  }

  previewButton.addEventListener('click', togglePlayback);
  releaseButton.addEventListener('click', togglePlayback);

  audio.addEventListener('playing', () => {
    preview.hidden = false;
    setPreviewButton('Pause preview', true);
    updatePreview();
  });

  audio.addEventListener('pause', () => { setPreviewButton('Play preview'); });
  audio.addEventListener('ended', () => { setPreviewButton('Replay preview'); });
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
  let activeFilter = 'all';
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
  dialogCaption.textContent = photo.closest('figure').querySelector('figcaption').textContent;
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
