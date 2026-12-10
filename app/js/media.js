// Voice cues and the camera. Clips are recorded in the app and kept on this device.
import { state } from './state.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- voice ----------
export function speak(text) {
  return new Promise((resolve) => {
    if (!state.settings.voice || !('speechSynthesis' in window)) { resolve(); return; }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0; u.pitch = 1.05;
      const done = () => resolve();
      u.onend = done; u.onerror = done;
      window.speechSynthesis.speak(u);
      setTimeout(done, 1200 + text.length * 90);
    } catch (e) { resolve(); }
  });
}
export function stopSpeaking() {
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
}
export async function speakSteps(steps) {
  stopSpeaking();
  for (const s of steps) { await speak(s); }
}

// ---------- camera ----------
export const canRecordInApp = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

export async function openCamera(videoEl, { facing = 'environment', sound = true } = {}) {
  const constraints = { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: !!sound };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    if (!sound) throw e;
    stream = await navigator.mediaDevices.getUserMedia({ video: constraints.video, audio: false });
  }
  videoEl.srcObject = stream;
  videoEl.muted = true;
  await videoEl.play().catch(() => {});
  const end = Date.now() + 3000;
  while (!videoEl.videoWidth && Date.now() < end) await sleep(100);
  return stream;
}

export function closeCamera(stream) {
  if (stream) stream.getTracks().forEach((t) => t.stop());
}

function pickMime(withAudio) {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
  const prefs = withAudio
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return prefs.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
}

// Records `seconds` of video. method 'canvas' redraws the preview into a canvas first,
// a workaround if clips come out sideways on some iPads.
export async function recordClip(stream, videoEl, { seconds = 6, method = 'direct', onTick } = {}) {
  let recStream = stream;
  let raf = 0;
  if (method === 'canvas') {
    const c = document.createElement('canvas');
    c.width = videoEl.videoWidth || 1280; c.height = videoEl.videoHeight || 720;
    const ctx = c.getContext('2d');
    const draw = () => { ctx.drawImage(videoEl, 0, 0, c.width, c.height); raf = requestAnimationFrame(draw); };
    draw();
    recStream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]);
  }
  const mime = pickMime(recStream.getAudioTracks().length > 0);
  const rec = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise((r) => { rec.onstop = r; });
  rec.start(1000);
  for (let s = seconds; s > 0; s -= 1) {
    if (onTick) onTick(s);
    await sleep(1000);
  }
  rec.stop();
  await Promise.race([stopped, sleep(4000)]);
  cancelAnimationFrame(raf);
  const blob = new Blob(chunks, { type: rec.mimeType || mime || 'video/mp4' });
  if (!blob.size) throw new Error('The recording came out empty.');
  return blob;
}

// The device's own camera app, as a backup.
export function pickFromCameraApp() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    input.setAttribute('capture', 'environment');
    input.style.position = 'fixed'; input.style.left = '-1000px';
    input.addEventListener('change', () => { resolve(input.files && input.files[0] ? input.files[0] : null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}
