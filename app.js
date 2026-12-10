// Phase 0 camera test for the training app.
// Checks: camera access, in-app recording (direct and via canvas), the device camera fallback,
// voice cues, on-device storage of clips, and recording after the app is closed and reopened.

const VERSION = 'camera-test v2';
const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- results kept between launches ----------
const RESULTS_KEY = 'camtest-results';
let results = {};
try { results = JSON.parse(localStorage.getItem(RESULTS_KEY) || '{}'); } catch (e) { results = {}; }

function saveResults() {
  try { localStorage.setItem(RESULTS_KEY, JSON.stringify(results)); } catch (e) { /* storage blocked */ }
  renderSummary();
}
function setResult(key, value) { results[key] = value; saveResults(); }

let launches = 1;
try {
  launches = parseInt(localStorage.getItem('camtest-launches') || '0', 10) + 1;
  localStorage.setItem('camtest-launches', String(launches));
} catch (e) { /* ignore */ }

const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const env = {};

// ---------- step 1: device info ----------
async function collectEnv() {
  env.version = VERSION;
  env.mode = standalone ? 'home-screen app' : 'browser tab';
  env.launch = launches;
  env.userAgent = navigator.userAgent;
  env.screen = `${screen.width}x${screen.height} @${window.devicePixelRatio}x`;
  env.mediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  env.mediaRecorder = typeof window.MediaRecorder !== 'undefined';
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  env.recordFormats = env.mediaRecorder && MediaRecorder.isTypeSupported
    ? types.filter((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }).join(', ') || 'none'
    : 'n/a';
  env.canvasCapture = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  env.speech = 'speechSynthesis' in window;
  await refreshStorage();
  renderEnv();
}

async function refreshStorage() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      env.storage = `${mb(est.usage)} used of ${mb(est.quota)} allowed`;
    } else env.storage = 'unknown';
    if (navigator.storage && navigator.storage.persisted) {
      env.persisted = (await navigator.storage.persisted()) ? 'yes' : 'no';
    } else env.persisted = 'not supported';
  } catch (e) { env.storage = 'error: ' + e.message; }
  const el = $('#storage-info');
  if (el) el.textContent = `Storage: ${env.storage}. Protected from clean-up: ${env.persisted}.`;
}

function mb(bytes) {
  if (bytes == null) return '?';
  if (bytes > 1e9) return (bytes / 1e9).toFixed(1) + ' GB';
  return (bytes / 1e6).toFixed(1) + ' MB';
}

function renderEnv() {
  const labels = {
    mode: 'Running as', launch: 'Times opened', screen: 'Screen', mediaDevices: 'Camera access available',
    mediaRecorder: 'In-app recording available', recordFormats: 'Recording formats', canvasCapture: 'Canvas recording available',
    speech: 'Voice available', storage: 'Storage', persisted: 'Storage protected', userAgent: 'Browser',
  };
  $('#env').innerHTML = '';
  for (const [key, label] of Object.entries(labels)) {
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd');
    const v = env[key];
    dd.textContent = v === true ? 'yes' : v === false ? 'no' : String(v);
    $('#env').append(dt, dd);
  }
  const mode = $('#mode');
  if (standalone) {
    mode.className = 'mode ok';
    mode.textContent = 'Running from the home-screen icon. This is the real test.';
  } else {
    mode.className = 'mode warn';
    mode.textContent = 'Running in a browser tab. Do the steps here once, then tap Share, then Add to Home Screen, open the new icon and do them again.';
  }
  $('#version').textContent = '· ' + VERSION;
  renderSummary();
}

// ---------- step 2: camera ----------
let stream = null;
let facing = 'environment';
const soundWanted = () => !!($('#chk-sound') && $('#chk-sound').checked);
const preview = $('#preview');

async function startCamera() {
  stopCamera();
  if (!env.mediaDevices) {
    setResult(`camera_${env.mode}`, 'not available');
    $('#cam-info').textContent = 'This browser can\'t open the camera inside the app. Try step 4 instead.';
    return false;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: soundWanted(),
    });
    preview.srcObject = stream;
    preview.hidden = false;
    await preview.play().catch(() => {});
    await waitFor(() => preview.videoWidth > 0, 3000);
    const s = stream.getVideoTracks()[0].getSettings();
    const mic = stream.getAudioTracks().length ? 'Microphone on.' : 'No microphone.';
    const info = `Camera on (${facing === 'environment' ? 'back' : 'front'}). ${mic} Camera reports ${s.width}x${s.height}; screen shows ${preview.videoWidth}x${preview.videoHeight}.`;
    $('#cam-info').textContent = info;
    setResult(`camera_${env.mode}`, `works (${facing}) track ${s.width}x${s.height}, shown ${preview.videoWidth}x${preview.videoHeight}, mic ${stream.getAudioTracks().length ? 'on' : 'off'}`);
    return true;
  } catch (e) {
    $('#cam-info').textContent = `Camera didn't open: ${e.name}. ${e.message}` + (soundWanted() ? ' Try again with "Record sound" switched off.' : '');
    setResult(`camera_${env.mode}`, `failed: ${e.name} ${e.message}`);
    return false;
  }
}

function stopCamera() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}

async function waitFor(fn, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (fn()) return true; await sleep(100); }
  return false;
}

$('#btn-start').addEventListener('click', startCamera);
$('#chk-sound').addEventListener('change', () => { if (stream) startCamera(); });
$('#btn-flip').addEventListener('click', async () => {
  facing = facing === 'environment' ? 'user' : 'environment';
  $('#btn-flip').textContent = facing === 'environment' ? 'Switch to front camera' : 'Switch to back camera';
  await startCamera();
});

// ---------- step 3: recording ----------
let lastBlob = null;
let lastLabel = '';
let lastMethod = '';
let busy = false;

function pickMime(withAudio) {
  if (!env.mediaRecorder || !MediaRecorder.isTypeSupported) return '';
  const prefs = withAudio
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return prefs.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
}

function speak(text) {
  try {
    if (!env.speech) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}

async function countdown() {
  const box = $('#countdown');
  box.hidden = false; box.className = 'countdown';
  for (const n of ['3', '2', '1']) { box.textContent = n; speak(n); await sleep(1000); }
  box.textContent = 'Go!'; speak('Go!');
}

async function record(method) {
  if (busy) return;
  if (!env.mediaRecorder) {
    setResult(`record_${method}_${env.mode}`, 'MediaRecorder not available');
    alert('In-app recording isn\'t available here. Try step 4.');
    return;
  }
  busy = true;
  const key = `record_${method}_${env.mode}`;
  const buttons = [$('#btn-rec-direct'), $('#btn-rec-canvas')];
  buttons.forEach((b) => { b.disabled = true; });
  let rafId = 0;
  try {
    if (!stream) { const ok = await startCamera(); if (!ok) throw new Error('camera did not open'); }
    await countdown();

    let recStream = stream;
    if (method === 'canvas') {
      if (!env.canvasCapture) throw new Error('canvas recording not available');
      const c = document.createElement('canvas');
      c.width = preview.videoWidth; c.height = preview.videoHeight;
      const ctx = c.getContext('2d');
      const draw = () => { ctx.drawImage(preview, 0, 0, c.width, c.height); rafId = requestAnimationFrame(draw); };
      draw();
      recStream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]);
    }

    const withAudio = recStream.getAudioTracks().length > 0;
    const mime = pickMime(withAudio);
    const rec = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((r) => { rec.onstop = r; });
    const started = Date.now();
    rec.start(1000);

    const box = $('#countdown');
    box.className = 'countdown rec';
    for (let s = 5; s > 0; s--) { box.textContent = `Recording… ${s}`; await sleep(1000); }
    rec.stop();
    await Promise.race([stopped, sleep(4000)]);
    cancelAnimationFrame(rafId);
    box.hidden = true;
    speak('Done');

    const blob = new Blob(chunks, { type: rec.mimeType || mime || 'video/mp4' });
    if (!blob.size) throw new Error('recording produced an empty file');
    lastBlob = blob; lastMethod = method;
    lastLabel = method === 'direct' ? 'Clip A' : 'Clip B';

    const pb = $('#playback');
    pb.src = URL.createObjectURL(blob);
    $('#rec-result').hidden = false;
    await new Promise((r) => { pb.onloadedmetadata = r; setTimeout(r, 3000); });

    const shown = orientation(preview.videoWidth, preview.videoHeight);
    const saved = orientation(pb.videoWidth, pb.videoHeight);
    const match = shown === saved ? 'same shape as the camera view' : 'DIFFERENT shape from the camera view (may be sideways)';
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    $('#rec-info').textContent = `${lastLabel}: ${blob.type || 'unknown type'}, ${mb(blob.size)}, ${pb.videoWidth}x${pb.videoHeight}, ${match}.`;
    setResult(key, `recorded ${secs}s, ${blob.type}, ${mb(blob.size)}, ${pb.videoWidth}x${pb.videoHeight}, camera view ${preview.videoWidth}x${preview.videoHeight}, sound track ${withAudio ? 'yes' : 'no'}`);

    const okLaunches = new Set(results[`recordLaunches_${method}`] || []);
    okLaunches.add(launches);
    setResult(`recordLaunches_${method}`, Array.from(okLaunches).sort((a, b) => a - b));
    pb.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    cancelAnimationFrame(rafId);
    $('#countdown').hidden = true;
    setResult(key, `failed: ${e.name || ''} ${e.message}`);
    alert(`Recording didn't work: ${e.message}`);
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
    busy = false;
  }
}

function orientation(w, h) { return !w || !h ? 'unknown' : w >= h ? 'landscape' : 'portrait'; }

$('#btn-rec-direct').addEventListener('click', () => record('direct'));
$('#btn-rec-canvas').addEventListener('click', () => record('canvas'));
$('#btn-upright-yes').addEventListener('click', (e) => { setResult(`looksRight_${lastMethod}_${env.mode}`, 'yes'); mark(e.target); });
$('#btn-upright-no').addEventListener('click', (e) => { setResult(`looksRight_${lastMethod}_${env.mode}`, 'NO'); mark(e.target); });
$('#btn-sound-yes').addEventListener('click', (e) => { setResult(`soundHeard_${lastMethod}_${env.mode}`, 'yes'); mark(e.target); });
$('#btn-sound-no').addEventListener('click', (e) => { setResult(`soundHeard_${lastMethod}_${env.mode}`, 'NO'); mark(e.target); });
$('#btn-save-rec').addEventListener('click', async (e) => {
  if (!lastBlob) return;
  await saveClip(lastBlob, `${lastLabel} (${env.mode})`);
  mark(e.target);
});

function mark(btn) { btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1500); }

// ---------- step 4: device camera fallback ----------
let nativeBlob = null;
$('#native-input').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  nativeBlob = file;
  const v = $('#native-playback');
  v.src = URL.createObjectURL(file);
  $('#native-result').hidden = false;
  await new Promise((r) => { v.onloadedmetadata = r; setTimeout(r, 3000); });
  $('#native-info').textContent = `Got ${file.type || 'video'}, ${mb(file.size)}, ${v.videoWidth}x${v.videoHeight}.`;
  setResult(`nativeCamera_${env.mode}`, `works: ${file.type}, ${mb(file.size)}, ${v.videoWidth}x${v.videoHeight}`);
});
$('#btn-save-native').addEventListener('click', async (e) => {
  if (!nativeBlob) return;
  await saveClip(nativeBlob, `Camera app clip (${env.mode})`);
  mark(e.target);
});

// ---------- step 5: voice ----------
$('#btn-speak').addEventListener('click', () => {
  speak('Left foot wall passes. Thirty seconds. Three, two, one, go!');
  setResult('voice', 'played, waiting for answer');
});
$('#btn-heard').addEventListener('click', (e) => { setResult('voice', 'heard'); mark(e.target); });
$('#btn-not-heard').addEventListener('click', (e) => { setResult('voice', 'NOT heard'); mark(e.target); });

// ---------- step 6: on-device storage ----------
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('camtest', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('clips', { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveClip(blob, label) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('clips', 'readwrite');
      tx.objectStore('clips').add({ blob, label, type: blob.type, size: blob.size, at: Date.now(), launch: launches });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    setResult(`saveClip_${env.mode}`, 'saved OK');
    await renderClips();
  } catch (e) {
    setResult(`saveClip_${env.mode}`, `failed: ${e.name} ${e.message}`);
    alert(`Couldn't save the clip: ${e.message}`);
  }
}

async function allClips() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('clips').objectStore('clips').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteClip(id) {
  const db = await openDb();
  await new Promise((resolve) => {
    const tx = db.transaction('clips', 'readwrite');
    tx.objectStore('clips').delete(id);
    tx.oncomplete = resolve;
  });
  await renderClips();
}

async function renderClips() {
  const list = $('#clips');
  list.innerHTML = '';
  let clips = [];
  try { clips = await allClips(); } catch (e) {
    list.textContent = `Couldn't read saved clips: ${e.message}`;
    setResult(`readClips_${env.mode}`, `failed: ${e.message}`);
    return;
  }
  if (!clips.length) {
    const li = document.createElement('li'); li.textContent = 'No clips saved yet.'; list.append(li);
  }
  for (const c of clips) {
    const li = document.createElement('li');
    const when = new Date(c.at).toLocaleString();
    const text = document.createElement('span');
    text.textContent = `${c.label} · ${mb(c.size)} · ${when}`;
    const play = document.createElement('button'); play.textContent = 'Play';
    play.addEventListener('click', () => {
      const p = $('#clip-player'); p.hidden = false; p.src = URL.createObjectURL(c.blob); p.play().catch(() => {});
    });
    const del = document.createElement('button'); del.textContent = 'Delete'; del.className = 'quiet';
    del.addEventListener('click', () => deleteClip(c.id));
    const btns = document.createElement('span'); btns.className = 'row'; btns.style.margin = '0'; btns.append(play, del);
    li.append(text, btns); list.append(li);
  }
  const fromEarlier = clips.filter((c) => c.launch && c.launch < launches).length;
  if (fromEarlier) setResult(`clipsKeptAfterReopen_${env.mode}`, `yes, ${fromEarlier} clip(s) from earlier launches still here`);
  await refreshStorage();
  renderSummary();
}

$('#btn-persist').addEventListener('click', async (e) => {
  try {
    const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false;
    setResult(`persist_${env.mode}`, ok ? 'granted' : 'not granted');
  } catch (err) { setResult(`persist_${env.mode}`, 'error ' + err.message); }
  await refreshStorage(); renderEnv(); mark(e.target);
});
$('#btn-reload').addEventListener('click', () => { stopCamera(); location.reload(); });

// ---------- step 7: reopen ----------
function renderLaunch() {
  const direct = results.recordLaunches_direct || [];
  $('#launch-info').textContent = `This is launch number ${launches}. Clip A has recorded successfully on launches: ${direct.length ? direct.join(', ') : 'none yet'}.`;
}

// ---------- step 8: summary ----------
function renderSummary() {
  const lines = [`Training app camera test (${VERSION})`, `Date: ${new Date().toLocaleString()}`, ''];
  lines.push('DEVICE');
  for (const k of ['mode', 'launch', 'screen', 'mediaDevices', 'mediaRecorder', 'recordFormats', 'canvasCapture', 'speech', 'storage', 'persisted', 'userAgent']) {
    if (env[k] !== undefined) lines.push(`- ${k}: ${env[k]}`);
  }
  lines.push('', 'RESULTS');
  const keys = Object.keys(results).sort();
  if (!keys.length) lines.push('- none yet');
  for (const k of keys) {
    const v = Array.isArray(results[k]) ? results[k].join(', ') : results[k];
    lines.push(`- ${k}: ${v}`);
  }
  const box = $('#summary');
  if (box) box.value = lines.join('\n');
  if ($('#launch-info')) renderLaunch();
}

$('#btn-copy').addEventListener('click', async () => {
  const text = $('#summary').value;
  try {
    await navigator.clipboard.writeText(text);
    $('#copy-info').textContent = 'Copied. Paste it into your chat with Claude.';
  } catch (e) {
    const box = $('#summary'); box.focus(); box.select();
    $('#copy-info').textContent = 'Couldn\'t copy automatically. The text is selected: tap Copy, or take a screenshot.';
  }
});
$('#btn-reset').addEventListener('click', () => {
  if (!confirm('Clear all test results? Saved clips stay.')) return;
  results = {}; saveResults();
});

// ---------- start ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
collectEnv().then(renderClips);
