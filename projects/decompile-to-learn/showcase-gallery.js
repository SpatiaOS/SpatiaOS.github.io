import {loadVideoSource, retryVideoSource} from './video-source.js?v=20261204-web-v2';
import {prepareCardPreview, loadCardPreview} from './image-previews.js?v=20261204-previews';

(() => {
  const root = document.querySelector('#showcase-gallery');
  if (!root) return;
  const dialog = document.querySelector('#image-dialog');
  const fullImage = document.querySelector('#dialog-image');
  const dialogTitle = document.querySelector('#image-dialog-title');
  const originalLink = document.querySelector('#dialog-original');
  const originalLinkLabel = originalLink.textContent;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const items = [], buttons = [], tracks = [];
  let activeIndex = -1, viewerGeneration = 0, dialogVideo = null;

  const navigation = document.createElement('div');
  navigation.className = 'gallery-dialog-navigation'; navigation.hidden = true;
  navigation.setAttribute('role', 'group'); navigation.setAttribute('aria-label', 'Browse gallery videos');
  const previous = document.createElement('button');
  previous.type = 'button'; previous.className = 'button compact'; previous.textContent = 'Previous';
  previous.setAttribute('aria-label', 'Previous gallery video');
  const position = document.createElement('span');
  position.className = 'gallery-dialog-position'; position.setAttribute('role', 'status'); position.setAttribute('aria-live', 'polite');
  const next = document.createElement('button');
  next.type = 'button'; next.className = 'button compact'; next.textContent = 'Next'; next.setAttribute('aria-label', 'Next gallery video');
  navigation.append(previous, position, next); fullImage.before(navigation);

  function resetDialogVideo() {
    viewerGeneration++;
    if (dialogVideo) {
      dialogVideo.pause(); dialogVideo.removeAttribute('src'); dialogVideo.load(); dialogVideo.remove(); dialogVideo = null;
    }
    fullImage.hidden = false; originalLink.textContent = originalLinkLabel;
  }
  function showItem(index) {
    if (index < 0 || index >= items.length) return;
    activeIndex = index;
    const item = items[index];
    resetDialogVideo(); dialogTitle.textContent = item.title; fullImage.hidden = true;
    const video = document.createElement('video');
    video.id = 'gallery-dialog-video'; video.className = 'gallery-dialog-video';
    video.controls = true; video.playsInline = true; video.preload = 'none'; video.muted = true; video.defaultMuted = true;
    video.loop = item.video.playback === 'loop';
    video.setAttribute('aria-label', item.title + ' video'); video.width = item.video.width; video.height = item.video.height;
    video.poster = item.pair.render.src; dialogVideo = video; fullImage.before(video);
    navigation.hidden = false; position.textContent = (index + 1) + ' / ' + items.length;
    previous.disabled = index === 0; next.disabled = index === items.length - 1;
    originalLink.href = item.video.src; originalLink.textContent = 'Original video';
    dialog.dataset.galleryId = item.id;
    const wasOpen = dialog.open;
    if (!wasOpen) dialog.showModal();
    // Only an explicit card or viewer-navigation action attaches a video URL.
    const generation = viewerGeneration;
    let wantsPlayback = true;
    video.addEventListener('play', () => { wantsPlayback = true; });
    video.addEventListener('pause', () => {
      // A media failure can pause the element without changing the user's intent.
      if (!video.error) wantsPlayback = false;
    });
    video.addEventListener('error', () => {
      const resume = wantsPlayback && !document.hidden;
      if (generation !== viewerGeneration || !dialog.open || !retryVideoSource(video)) return;
      if (!resume) return;
      video.play().then(() => {
        if (generation !== viewerGeneration || !dialog.open || document.hidden || !wantsPlayback) video.pause();
      }).catch(() => { /* Native playback controls remain available. */ });
    });
    loadVideoSource(video, item.video.src); video.load();
    video.play().then(() => {
      if (generation !== viewerGeneration || !dialog.open || document.hidden || !wantsPlayback) video.pause();
    }).catch(() => { /* Native playback controls remain available. */ });
    if (!wasOpen) document.querySelector('#close-dialog').focus();
  }
  previous.addEventListener('click', () => showItem(activeIndex - 1));
  next.addEventListener('click', () => showItem(activeIndex + 1));
  document.addEventListener('click', (event) => {
    // Paper figures retain the report lightbox, without a gallery player.
    if (!event.target.closest('[data-lightbox]')) return;
    activeIndex = -1; navigation.hidden = true; resetDialogVideo();
    delete dialog.dataset.galleryId;
  });
  document.addEventListener('keydown', (event) => {
    if (!dialog.open || activeIndex < 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target === dialogVideo || dialogVideo?.contains(event.target)) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); showItem(activeIndex - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); showItem(activeIndex + 1); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) dialogVideo?.pause(); });
  addEventListener('pagehide', () => { dialogVideo?.pause(); });
  dialog.addEventListener('close', () => {
    resetDialogVideo();
    if (activeIndex >= 0) {
      const button = buttons[activeIndex], card = button.closest('.gallery-card'), track = card.parentElement;
      const cardBounds = card.getBoundingClientRect(), trackBounds = track.getBoundingClientRect();
      if (cardBounds.left < trackBounds.left || cardBounds.right > trackBounds.right) {
        track.scrollTo({left: cardBounds.left - trackBounds.left + track.scrollLeft, behavior: 'auto'});
      }
      button.focus({preventScroll: true});
    }
    activeIndex = -1; navigation.hidden = true; delete dialog.dataset.galleryId;
  });
  function imageFor(asset, description, frameRatio, fit) {
    const image = document.createElement('img');
    image.width = asset.width; image.height = asset.height;
    image.alt = description; image.decoding = 'async';
    prepareCardPreview(image, asset, frameRatio, fit);
    return image;
  }
  function loadCard(card, frameWidth = card.querySelector('.gallery-pair').clientWidth) {
    for (const image of card.querySelectorAll('img')) loadCardPreview(image, frameWidth);
  }
  function staticPair(item, groupId) {
    const pair = document.createElement('span'); pair.className = 'gallery-pair';
    if (item.pair.render.height > item.pair.render.width) pair.dataset.fit = 'contain';
    const frameRatio = groupId === 'objects' ? 1 : 16 / 9;
    const fit = groupId === 'objects' || pair.dataset.fit === 'contain' ? 'contain' : 'cover';
    [['wireframe', item.pair.wireframe.label || 'Wireframe'], ['render', 'Render']].forEach(([key, label]) => {
      const view = document.createElement('span'); view.className = 'gallery-pair-view'; view.dataset.view = key;
      const name = document.createElement('span'); name.className = 'gallery-pair-label'; name.textContent = label;
      view.append(name, imageFor(item.pair[key], item.title + ', ' + label.toLowerCase() + ' view', frameRatio, fit)); pair.append(view);
    });
    return pair;
  }
  document.addEventListener('keydown', (event) => {
    if (!dialog.open && ['Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      buttons.forEach((button) => { delete button.dataset.pointerFocus; });
    }
  });
  function configureTrack(track, group) {
    const cards = Array.from(track.children);
    track.id = 'gallery-' + group.id + '-track'; track.tabIndex = 0;
    track.setAttribute('role', 'group'); track.setAttribute('aria-label', group.title + ' horizontal gallery');
    const controls = document.createElement('div'); controls.className = 'gallery-track-controls';
    controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Browse ' + group.title);
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'button compact gallery-track-previous'; back.textContent = 'Previous';
    back.setAttribute('aria-label', 'Previous ' + group.title + ' gallery item'); back.setAttribute('aria-controls', track.id);
    const range = document.createElement('span'); range.className = 'gallery-track-position';
    range.setAttribute('role', 'status'); range.setAttribute('aria-live', 'polite'); range.setAttribute('aria-atomic', 'true');
    const forward = document.createElement('button');
    forward.type = 'button'; forward.className = 'button compact gallery-track-next'; forward.textContent = 'Next';
    forward.setAttribute('aria-label', 'Next ' + group.title + ' gallery item'); forward.setAttribute('aria-controls', track.id);
    controls.append(back, range, forward);
    let nearViewport = false, cardWidth = 0, step = 0, viewportWidth = 0, maxScroll = 0;
    function measure() {
      // Equal-width cards need one measurement per resize, not every card on
      // every scroll frame. Keep the active range calculation layout-free.
      cardWidth = cards[0].getBoundingClientRect().width;
      step = cards.length > 1 ? cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left : cardWidth;
      viewportWidth = track.clientWidth; maxScroll = track.scrollWidth - viewportWidth;
      refresh();
    }
    function refresh() {
      if (step <= 0) return;
      const left = Math.max(0, track.scrollLeft);
      const firstIndex = Math.max(0, Math.floor((left + 1 - cardWidth) / step) + 1);
      const lastIndex = Math.min(cards.length - 1, Math.ceil((left + viewportWidth - 1) / step) - 1);
      if (lastIndex >= firstIndex) {
        const first = firstIndex + 1, last = lastIndex + 1;
        const text = first + (last > first ? '\u2013' + last : '') + ' / ' + cards.length;
        if (range.textContent !== text) {
          range.textContent = text;
          range.setAttribute('aria-label', group.title + ': items ' + first + (last > first ? ' to ' + last : '') + ' of ' + cards.length);
        }
        if (nearViewport) {
          // Prepare both views for visible cards and one neighbor. Full-size
          // offscreen pairs otherwise compete with the selected video.
          for (let index = Math.max(0, firstIndex - 1); index <= Math.min(cards.length - 1, lastIndex + 1); index++) loadCard(cards[index], cardWidth - 2);
        }
      }
      back.disabled = left <= 2; forward.disabled = left >= maxScroll - 2;
    }
    let refreshPending = false;
    function scheduleRefresh() {
      if (refreshPending) return;
      refreshPending = true; requestAnimationFrame(() => { refreshPending = false; refresh(); });
    }
    function scrollToCard(index) {
      index = Math.max(0, Math.min(cards.length - 1, index));
      loadCard(cards[index], cardWidth - 2);
      track.scrollTo({left: index * step, behavior: reducedMotion.matches ? 'auto' : 'smooth'});
    }
    function move(direction) {
      const nearest = step > 0 ? Math.round(track.scrollLeft / step) : 0;
      scrollToCard(nearest + direction);
    }
    back.addEventListener('click', () => move(-1)); forward.addEventListener('click', () => move(1));
    track.addEventListener('scroll', scheduleRefresh, {passive: true});
    track.addEventListener('keydown', (event) => {
      if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
      else if (event.key === 'Home') { event.preventDefault(); scrollToCard(0); }
      else if (event.key === 'End') { event.preventDefault(); scrollToCard(cards.length - 1); }
    });
    new ResizeObserver(measure).observe(track);
    new IntersectionObserver(([entry]) => {
      nearViewport = entry.isIntersecting;
      if (nearViewport) refresh();
    }, {rootMargin: '240px 0px'}).observe(track);
    tracks.push({measure});
    return controls;
  }
  function renderGallery(data, pairs) {
    const fragment = document.createDocumentFragment();
    for (const group of data.groups) {
      const section = document.createElement('section'); section.className = 'gallery-group gallery-group-' + group.id;
      section.id = 'gallery-' + group.id; section.setAttribute('aria-labelledby', section.id + '-title');
      const heading = document.createElement('h3'); heading.id = section.id + '-title';
      heading.className = 'gallery-group-title'; heading.textContent = group.title;
      const header = document.createElement('div'); header.className = 'gallery-group-header'; header.append(heading);
      const grid = document.createElement('div'); grid.className = 'gallery-grid';
      for (const originalItem of group.items) {
        const item = {...originalItem, pair: pairs.items[originalItem.id]};
        const card = document.createElement('figure'); card.className = 'gallery-card';
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'gallery-image-button'; button.dataset.galleryId = item.id;
        button.addEventListener('pointerenter', () => loadCard(card), {once: true});
        button.addEventListener('focus', () => loadCard(card), {once: true});
        // A pointer click must not leave the render selected after the viewer closes.
        button.addEventListener('pointerdown', () => { button.dataset.pointerFocus = 'true'; });
        button.setAttribute('aria-label', 'Play video: ' + item.title); button.append(staticPair(item, group.id));
        const footer = document.createElement('span'); footer.className = 'gallery-card-footer';
        const title = document.createElement('span'); title.className = 'gallery-card-title'; title.textContent = item.title;
        const play = document.createElement('span'); play.className = 'gallery-play-label'; play.textContent = 'Play video';
        footer.append(title, play); button.append(footer);
        const index = items.length; button.addEventListener('click', () => showItem(index));
        card.append(button); grid.append(card); items.push(item); buttons.push(button);
      }
      header.append(configureTrack(grid, group)); section.append(header, grid); fragment.append(section);
    }
    root.replaceChildren(fragment); tracks.forEach((track) => track.measure());
    root.setAttribute('aria-busy', 'false'); root.dataset.galleryReady = 'true';
    root.dataset.galleryCount = String(items.length); root.dataset.playback = 'click-only';
  }
  function isLocalAsset(value) {
    if (typeof value !== 'string' || !value.startsWith('assets/') || value.includes('..') || value.includes('\\')) return false;
    return new URL(value, location.href).origin === location.origin;
  }
  function isReleaseVideo(value) {
    const prefix = 'https://github.com/SpatiaOS/SpatiaOS.github.io/releases/download/decompile-to-learn-media-20261204/';
    return typeof value === 'string' && value.startsWith(prefix) && /^[A-Za-z0-9_-]+\.mp4$/.test(value.slice(prefix.length));
  }
  const dimensions = (value) => Number.isFinite(value.width) && value.width > 0 && Number.isFinite(value.height) && value.height > 0;
  const validVideo = (video) => video && (isLocalAsset(video.src) || isReleaseVideo(video.src)) && /\.(mp4|webm)(?:\?|$)/i.test(video.src) && isLocalAsset(video.poster) && dimensions(video) && Number.isFinite(video.duration) && video.duration > 0 && ['once', 'loop'].includes(video.playback);
  function validate(data, pairs) {
    if (!Array.isArray(data.groups) || !data.groups.length || pairs.schema !== 1 || !pairs.items || typeof pairs.items !== 'object') throw Error('Invalid gallery');
    const ids = new Set(), groupIds = new Set();
    for (const group of data.groups) {
      if (!['scenes', 'objects', 'dynamics'].includes(group.id) || groupIds.has(group.id) || typeof group.title !== 'string' || !Array.isArray(group.items) || !group.items.length) throw Error('Invalid gallery group');
      groupIds.add(group.id);
      for (const item of group.items) {
        const pair = pairs.items[item.id];
        if (typeof item.id !== 'string' || ids.has(item.id) || typeof item.title !== 'string' || !validVideo(item.video)) throw Error('Invalid gallery item');
        if (!pair?.wireframe || !pair.render || !dimensions(pair.wireframe) || !dimensions(pair.render) || !isLocalAsset(pair.wireframe.src) || !['assets/gallery-wireframe-20261203/', 'assets/gallery-wireframe-20261204/'].some(prefix => pair.wireframe.src.startsWith(prefix)) || pair.render.src !== item.video.poster) throw Error('Unmatched gallery pair');
        if (item.id === 'dynamic-05' ? pair.wireframe.label !== 'Wireframe + volume' : pair.wireframe.label !== undefined) throw Error('Invalid wireframe view label');
        const wireRatio = pair.wireframe.width / pair.wireframe.height, renderRatio = pair.render.width / pair.render.height;
        if (Math.abs(wireRatio / renderRatio - 1) > 0.01) throw Error('Gallery pair aspect ratios differ');
        ids.add(item.id);
      }
    }
    if (Object.keys(pairs.items).length !== ids.size) throw Error('Gallery pair count differs');
  }
  root.setAttribute('aria-busy', 'true');
  Promise.all(['assets/gallery-20261202/gallery.json', 'assets/gallery-wireframe-20261203/pairs.json'].map((url) => fetch(url + '?v=20261204-perf').then((response) => {
    if (!response.ok) throw Error('Gallery could not be loaded');
    return response.json();
  }))).then(([data, pairs]) => {
    validate(data, pairs); renderGallery(data, pairs);
  }).catch(() => {
    const message = document.createElement('p'); message.className = 'gallery-unavailable'; message.append('The gallery is available in the ');
    const link = document.createElement('a'); link.href = 'https://github.com/SpatiaOS/SpatiaOS.github.io/releases/download/decompile-to-learn-media-20261204/paper.pdf'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'technical report';
    message.append(link, '.'); root.replaceChildren(message); root.setAttribute('aria-busy', 'false'); root.dataset.galleryReady = 'false';
  });
})();
