'use strict';
(() => {
  const $ = (selector) => document.querySelector(selector);
  const menu = $('#menu-button');
  const nav = $('#site-nav');
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav.classList.toggle('is-open', open);
  });
  nav.addEventListener('click', (event) => {
    if (!event.target.closest('a')) return;
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', 'Open navigation');
    nav.classList.remove('is-open');
  });
  const dialog = $('#image-dialog');
  let lastImageButton = null;
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-lightbox]');
    if (!button) return;
    lastImageButton = button;
    const image = button.querySelector('img');
    $('#image-dialog-title').textContent = button.dataset.title;
    $('#dialog-image').src = button.dataset.lightbox;
    $('#dialog-image').alt = image?.alt || button.dataset.title;
    $('#dialog-original').href = button.dataset.lightbox;
    dialog.showModal();
    $('#close-dialog').focus();
  });
  $('#close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    lastImageButton?.focus({preventScroll: true});
    lastImageButton = null;
  });
  $('#copy-citation').addEventListener('click', async () => {
    const value = $('#bibtex').textContent;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const area = document.createElement('textarea');
        area.value = value; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.append(area); area.select();
        const ok = document.execCommand('copy'); area.remove();
        if (!ok) throw Error('Clipboard unavailable');
      }
      $('#copy-status').textContent = 'BibTeX copied.';
    } catch {
      const range = document.createRange(); range.selectNodeContents($('#bibtex'));
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      $('#copy-status').textContent = 'Citation selected. Copy it with your keyboard or device menu.';
    }
  });
})();
