// Arizona images everywhere

// Login required for bag and favourites
function needLogin() {
  if (localStorage.getItem(TOKEN)) return false;
  closeTryOnModal(); closeAllDrawers(); navigateTo('login'); showToast('Please sign in first.');
  return true;
}
for (const name of ['addToCart', 'toggleFavorite']) {
  const original = window[name];
  window[name] = (...args) => { if (!needLogin()) return original(...args); };
}

// Underline the navbar item of the section on screen
function markNav() {
  let active = '';
  for (const id of ['about-section', 'collection-section', 'benefits-section']) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top < innerHeight / 3) active = id;
  }
  document.querySelectorAll('header nav button').forEach((b) =>
    b.classList.toggle('nav-active', !!active && b.getAttribute('onclick').includes(active)));
}
addEventListener('scroll', markNav, { passive: true });

// MediaPipe eye tracking for the live camera
let landmarker, frameId;
const overlayEl = () => document.getElementById('tryon-glasses-overlay');
async function trackFace() {
  if (!landmarker) {
    const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22';
    const v = await import(base + '/vision_bundle.mjs');
    landmarker = await v.FaceLandmarker.createFromOptions(await v.FilesetResolver.forVisionTasks(base + '/wasm'), {
      baseOptions: { modelAssetPath: '/public/mediapipe/face_landmarker.task' }, runningMode: 'VIDEO', numFaces: 1,
    });
  }
  cancelAnimationFrame(frameId);
  const video = document.getElementById('tryon-video');
  const loop = () => {
    if (!tryOnState.stream) return;
    frameId = requestAnimationFrame(loop);
    if (video.readyState < 2) return;
    const face = landmarker.detectForVideo(video, performance.now()).faceLandmarks[0];
    const el = overlayEl();
    el.style.display = face ? '' : 'none';
    if (!face) return;
    const W = video.clientWidth, H = video.clientHeight;
    const k = Math.max(W / video.videoWidth, H / video.videoHeight);
    const w = video.videoWidth * k, h = video.videoHeight * k;
    const pt = (i) => ({ x: W - ((W - w) / 2 + face[i].x * w), y: (H - h) / 2 + face[i].y * h });
    const [l, r] = [pt(33), pt(263)].sort((a, b) => a.x - b.x);
    const [s1, s2] = [pt(127), pt(356)];
    const width = Math.hypot(s1.x - s2.x, s1.y - s2.y) * tryOnState.scale;
    el.style.left = (l.x + r.x) / 2 + 'px';
    el.style.top = (l.y + r.y) / 2 + width * 0.03 + 'px';
    el.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(r.y - l.y, r.x - l.x)}rad)`;
    document.getElementById('tryon-glasses-svg').style.width = width + 'px';
  };
  loop();
}
const baseSource = setTryOnSource;
setTryOnSource = async (mode) => {
  await baseSource(mode);
  const live = !!tryOnState.stream;
  overlayEl().style.display = live ? '' : 'none';
  if (live) trackFace().catch(() => showToast('Face tracking could not load. Check your internet.'));
};
const baseOpen = openTryOnModal;
openTryOnModal = (...args) => { baseOpen(...args); if (!tryOnState.stream) setTryOnSource('demo'); };
