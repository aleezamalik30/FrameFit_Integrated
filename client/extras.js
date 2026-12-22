// Extra features; loaded after api.js
document.head.insertAdjacentHTML('beforeend', `<style>#toast-container{top:50%!important;bottom:auto!important;left:50%!important;right:auto!important;transform:translate(-50%,-50%);align-items:center;z-index:100}header nav button.on,#mobile-menu button.on{box-shadow:0 2px 0 #18365c;color:#18365c}</style>`);

// Login required for bag and favourites
const needLogin = (fn) => (...a) => {
  if (localStorage.getItem(TOKEN)) return fn(...a);
  closeAllDrawers(); closeTryOnModal(); navigateTo('login'); showToast('Please sign in first.');
};
addToCart = needLogin(addToCart); buyNow = needLogin(buyNow); toggleFavorite = needLogin(toggleFavorite);
addFromTryOnToCart = needLogin(addFromTryOnToCart); toggleFavoriteFromTryOn = needLogin(toggleFavoriteFromTryOn);
if (!localStorage.getItem(TOKEN)) { state.cart = []; state.favorites = []; saveState(); updateHeaderBadges(); }

// Navbar underline for the section on screen
const markNav = () => {
  const current = ['about', 'collection', 'benefits', 'contact'].filter((n) => {
    const r = document.getElementById(n + '-section')?.getBoundingClientRect();
    return r && r.top < 200 && r.bottom > 200;
  })[0] || (state.view === 'product' ? 'collection' : '');
  document.querySelectorAll('header button[onclick^="scrollToSection"]').forEach((b) =>
    b.classList.toggle('on', b.getAttribute('onclick').includes(`'${current}-section'`)));
};
addEventListener('scroll', markNav);

const appBefore = renderApp;
renderApp = () => {
  appBefore();
  markNav();
};

// MediaPipe face tracking for live camera
let landmarker, face, faceAt = 0, smoothPd = 0, smoothedPose, lastVideoTime = -1;
let trackingError = '';
let trackingRun = 0;
const faceSamples = [];
const MP = '/node_modules/@mediapipe/tasks-vision';

function measureFace(points, video) {
  const distance = (a, b) => Math.hypot(
    (points[a].x - points[b].x) * video.videoWidth,
    (points[a].y - points[b].y) * video.videoHeight,
  );
  const faceWidth = distance(234, 454);
  const eyeWidth = (distance(469, 471) + distance(474, 476)) / 2;
  if (!faceWidth || !eyeWidth) return null;
  return {
    pd: distance(468, 473) / eyeWidth * 11.7,
    heightRatio: distance(10, 152) / faceWidth,
    jawRatio: distance(172, 397) / faceWidth,
    foreheadRatio: distance(127, 356) / faceWidth,
  };
}

function classifyFaceShape({ heightRatio, jawRatio, foreheadRatio }) {
  if (heightRatio >= 1.5) return 'Oblong';
  if (heightRatio >= 1.35) return 'Oval';
  if (foreheadRatio > jawRatio + 0.12 && jawRatio < 0.78) return 'Heart';
  if (foreheadRatio < 0.73 && jawRatio < 0.73) return 'Diamond';
  if (jawRatio >= 0.82) return 'Square';
  if (heightRatio >= 1.25) return 'Oval';
  if (jawRatio >= 0.76) return 'Square';
  if (jawRatio <= 0.70) return 'Heart';
  return 'Round';
}

function applyTrackedPose() {
  if (!smoothedPose) return;
  const overlay = document.getElementById('tryon-glasses-overlay');
  const width = document.getElementById('tryon-glasses-svg').getBoundingClientRect().width;
  if (!width) return;
  overlay.style.visibility = 'visible';
  overlay.style.left = `${smoothedPose.x}px`;
  overlay.style.top = `${smoothedPose.y}px`;
  overlay.style.transform = `translate(-50%, -50%) rotate(${smoothedPose.angle}rad) scale(${smoothedPose.scale * tryOnState.scale})`;
}

async function track() {
  const video = document.getElementById('tryon-video');
  const stream = tryOnState.stream;
  const run = ++trackingRun;
  trackingError = '';
  try {
    if (!landmarker) {
      const v = await import(MP + '/vision_bundle.mjs');
      landmarker = await v.FaceLandmarker.createFromOptions(await v.FilesetResolver.forVisionTasks(MP + '/wasm'),
        { baseOptions: { modelAssetPath: '/public/mediapipe/face_landmarker.task' }, runningMode: 'VIDEO', numFaces: 1 });
    }
  } catch (e) {
    trackingError = e.message || 'Face tracking could not load.';
    document.getElementById('tryon-glasses-overlay').style.visibility = 'visible';
    return showToast('Face tracking could not load. Check your connection and try again.');
  }

  lastVideoTime = -1;
  faceAt = 0;
  faceSamples.length = 0;
  smoothedPose = null;
  const frame = () => {
    if (run !== trackingRun || !stream || tryOnState.stream !== stream || video.srcObject !== stream) {
      face = null;
      return;
    }

    const now = performance.now();
    let detected = null;
    if (video.readyState >= 2 && video.videoWidth && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      try {
        detected = landmarker.detectForVideo(video, now).faceLandmarks?.[0] || null;
      } catch (e) {
        trackingError = e.message || 'Face tracking failed.';
      }
    }

    if (detected) {
      face = detected;
      faceAt = now;
      const sample = measureFace(face, video);
      if (sample) {
        faceSamples.push(sample);
        if (faceSamples.length > 15) faceSamples.shift();
      }

      const box = video.parentElement, W = box.clientWidth, H = box.clientHeight;
      const k = Math.max(W / video.videoWidth, H / video.videoHeight);
      // mirrored video, cropped by object-cover
      const at = (i) => ({ x: W - (face[i].x * video.videoWidth * k + (W - video.videoWidth * k) / 2), y: face[i].y * video.videoHeight * k + (H - video.videoHeight * k) / 2 });
      const [l, r] = [at(468), at(473)].sort((a, b) => a.x - b.x);
      const pd = Math.hypot(r.x - l.x, r.y - l.y);
      smoothPd = smoothPd ? smoothPd * 0.7 + pd * 0.3 : pd;
      const width = document.getElementById('tryon-glasses-svg').getBoundingClientRect().width;
      if (width) {
        const x = (l.x + r.x) / 2;
        const y = (l.y + r.y) / 2;
        const angle = Math.atan2(r.y - l.y, r.x - l.x);
        const rawScale = Math.max(0.35, Math.min(3, smoothPd * 2.8 / width));
        if (!smoothedPose) smoothedPose = { x, y, angle, scale: rawScale };
        else {
          const blend = 0.28;
          const angleDelta = Math.atan2(Math.sin(angle - smoothedPose.angle), Math.cos(angle - smoothedPose.angle));
          smoothedPose.x += (x - smoothedPose.x) * blend;
          smoothedPose.y += (y - smoothedPose.y) * blend;
          smoothedPose.angle += angleDelta * blend;
          smoothedPose.scale += (rawScale - smoothedPose.scale) * blend;
        }
        applyTrackedPose();
      }
    } else if (now - faceAt > 400) {
      face = null;
      if (now - faceAt > 1200) {
        document.getElementById('tryon-glasses-overlay').style.visibility = 'hidden';
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
const stopWebcamBeforeTracking = stopWebcam;
stopWebcam = () => {
  trackingRun += 1;
  face = null;
  faceAt = 0;
  smoothedPose = null;
  faceSamples.length = 0;
  stopWebcamBeforeTracking();
};
const sourceBefore = setTryOnSource;
setTryOnSource = async (mode) => {
  const previousStream = tryOnState.stream;
  await sourceBefore(mode);
  if (mode === 'camera' && tryOnState.stream && tryOnState.stream !== previousStream) track();
};
const transformBefore = applyOverlayTransform;
applyOverlayTransform = () => {
  if (tryOnState.stream) applyTrackedPose();
  else transformBefore();
};
const openBefore = openTryOnModal;
openTryOnModal = (id) => { openBefore(id); setTryOnSource('demo'); };

runAiFaceScan = () => {
  if (!tryOnState.stream) return showToast('Turn on Live Camera before scanning your face.');
  if (trackingError) return showToast('Face tracking is unavailable. Check your connection and reload the page.');
  if (!face || performance.now() - faceAt > 400) return showToast('Face not detected. Face the camera in good lighting.');

  const samples = faceSamples.length ? faceSamples : [measureFace(face, document.getElementById('tryon-video'))];
  const valid = samples.filter(Boolean);
  if (!valid.length) return showToast('Face landmarks could not be measured. Adjust the lighting and try again.');
  const average = (key) => valid.reduce((total, sample) => total + sample[key], 0) / valid.length;
  const pd = Math.round(average('pd'));
  const shape = classifyFaceShape({
    heightRatio: average('heightRatio'),
    jawRatio: average('jawRatio'),
    foreheadRatio: average('foreheadRatio'),
  });
  const size = pd < 60 ? 'Small' : pd > 66 ? 'Large' : 'Medium';
  const set = (id, t) => { document.getElementById(id).textContent = t; };
  document.getElementById('ai-scan-overlay').classList.remove('hidden');
  document.getElementById('scan-btn-text').textContent = 'Analyzing…';
  set('ai-face-shape', shape);
  set('ai-pd', `~${pd} mm`);
  set('ai-best-size', size);
  set('ai-match-badge', 'Camera Estimate');
  setTryOnSize(size);
  setTimeout(() => {
    document.getElementById('ai-scan-overlay').classList.add('hidden');
    document.getElementById('scan-btn-text').textContent = 'Rescan Face';
  }, 900);
  showToast(`Face scan complete: ${shape} face, ${pd} mm estimated PD.`);
};
