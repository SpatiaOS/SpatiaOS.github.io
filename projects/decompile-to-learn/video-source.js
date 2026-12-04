// Lightweight playback copies preserve framing and duration, with lower
// resolution/frame rate where needed. Original files remain available separately.
const releasePrefix = 'https://github.com/SpatiaOS/SpatiaOS.github.io/releases/download/decompile-to-learn-media-20261204/';
const optimized = new Set([
  'assets--dynamic-demos--domino-chain-reaction--output.mp4',
  'assets--dynamic-demos--water-pouring-into-a-glass--output.mp4',
  'assets--gallery-path-1024-20261202--dynamic-01.mp4',
  'assets--gallery-path-1024-20261202--dynamic-03.mp4',
  'assets--gallery-path-1024-20261202--dynamic-04.mp4',
  'assets--gallery-path-1024-20261202--dynamic-05.mp4',
  'assets--gallery-path-1024-20261202--dynamic-06.mp4',
  'assets--gallery-path-1024-20261202--dynamic-07.mp4',
  'assets--gallery-path-1024-20261202--object-01.mp4',
  'assets--gallery-path-1024-20261202--object-02.mp4',
  'assets--gallery-path-1024-20261202--object-03.mp4',
  'assets--gallery-path-1024-20261202--object-04.mp4',
  'assets--gallery-path-1024-20261202--object-05.mp4',
  'assets--gallery-path-1024-20261202--object-06.mp4',
  'assets--gallery-path-1024-20261202--object-07.mp4',
  'assets--gallery-path-1024-20261202--object-08.mp4',
  'assets--gallery-path-1024-20261202--object-09.mp4',
  'assets--gallery-path-1024-20261202--scene-01.mp4',
  'assets--gallery-path-1024-20261202--scene-02.mp4',
  'assets--gallery-path-1024-20261202--scene-03.mp4',
  'assets--gallery-path-1024-20261202--scene-04.mp4',
  'assets--gallery-path-1024-20261202--scene-05.mp4',
  'assets--gallery-path-1024-20261202--scene-06.mp4',
  'assets--gallery-path-1024-20261202--scene-07.mp4',
  'assets--gallery-path-1024-20261202--scene-08.mp4',
  'assets--gallery-path-1024-20261202--scene-09.mp4',
  'assets--gallery-path-1024-20261202--scene-10.mp4',
  'assets--gallery-path-1024-20261202--scene-11.mp4',
  'assets--gallery-path-1024-20261202--scene-12.mp4',
  'assets--gallery-path-1024-20261202--scene-13.mp4',
  'assets--gallery-path-1024-20261202--scene-14.mp4',
  'assets--gallery-path-1024-20261202--scene-15.mp4',
  'assets--hero-20261204--v05.mp4',
  'assets--hero-20261204--v07.mp4',
  'assets--hero-20261204--v19.mp4',
  'assets--tours--basketball-landscape-574ebb847f18e29c.mp4',
  'assets--tours--demo54-08.mp4',
  'assets--tours--demo54-15.mp4',
  'assets--tours--demo54-19.mp4',
]);
const sources = new WeakMap();

export function loadVideoSource(video, original) {
  const filename = original.startsWith(releasePrefix) ? original.slice(releasePrefix.length) : '';
  const preferred = optimized.has(filename) ? releasePrefix + 'web-v2--' + filename : original;
  sources.set(video, {original, preferred, retried: false});
  video.src = preferred;
}

export function retryVideoSource(video) {
  const source = sources.get(video);
  if (!source || source.retried || source.preferred === source.original || video.getAttribute('src') !== source.preferred) return false;
  source.retried = true;
  const position = video.currentTime;
  if (position > 0) {
    video.addEventListener('loadedmetadata', () => {
      if (sources.get(video) === source && video.hasAttribute('src')) video.currentTime = Math.min(position, video.duration);
    }, {once: true});
  }
  video.src = source.original;
  video.load();
  return true;
}
