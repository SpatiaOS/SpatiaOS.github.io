// Small card images use the same full frame as the retained original assets.
const sources = new WeakMap();

function previewPath(original, width) {
  return original.replace(/^assets\//, 'assets/previews-20261204/')
    .replace(/\.[^/.]+$/, '-' + width + '.webp');
}

export function heroThumbnail(original) {
  return previewPath(original, 320);
}

export function prepareCardPreview(image, asset, frameRatio, fit) {
  const sourceRatio = asset.width / asset.height;
  const scale = sourceRatio / frameRatio;
  // A wide image cropped by cover needs more pixels than the card width;
  // a portrait image shown with contain needs fewer. DPR is handled by srcset.
  const widthFactor = fit === 'contain' ? Math.min(1, scale) : Math.max(1, scale);
  sources.set(image, {
    original: asset.src, width: asset.width, widthFactor,
    widths: [640, 960].filter((width) => width < asset.width),
    loaded: false, fallback: false,
  });
  image.dataset.src = asset.src;
  image.addEventListener('error', () => {
    const source = sources.get(image);
    source.fallback = true;
    image.removeAttribute('srcset'); image.removeAttribute('sizes');
    image.src = source.original;
  }, {once: true});
}

export function loadCardPreview(image, frameWidth) {
  const source = sources.get(image);
  if (!source || source.fallback || frameWidth <= 0) return;
  const size = Math.ceil(frameWidth * source.widthFactor) + 'px';
  if (image.sizes !== size) image.sizes = size;
  if (source.loaded) return;
  // Set the selection inputs before src, so the full original is not fetched
  // first. The original remains the highest-resolution candidate.
  image.srcset = [
    ...source.widths.map((width) => previewPath(source.original, width) + ' ' + width + 'w'),
    source.original + ' ' + source.width + 'w',
  ].join(', ');
  image.src = source.widths.length ? previewPath(source.original, source.widths[0]) : source.original;
  delete image.dataset.src;
  source.loaded = true;
}
