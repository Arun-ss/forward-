interface Gym { spot: [number, number] | null; visits: string[]; promise: string; lifts: { d: string; ex: string; kg: number; reps: number }[] }
const KEY = 'forward-gym';
let G: Gym = { spot: null, visits: [], promise: '', lifts: [] };
try { G = { ...G, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { /* private mode */ } };
const today = () => new Date().toLocaleDateString('en-CA');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const el = <T = HTMLInputElement>(id: string) => document.getElementById(id) as unknown as T;
const btn = (a: string, t: string, c = 'ghost') => `<button class="${c}" data-a="${a}">${t}</button>`;
const PLAN: [string, string][] = [['Treadmill walk, 5 min', 'Start slow. You should be able to talk.'], ['Leg press, 2 × 10', 'Feet shoulder width. Do not lock your knees.'], ['Chest press machine, 2 × 10', 'Handles at chest height. Push, then return slowly.'], ['Lat pulldown, 2 × 10', 'Pull the bar to your upper chest, not behind your neck.'], ['Seated row, 2 × 10', 'Sit tall and draw your elbows back.']];
let stream: MediaStream | null = null, frame = 0, count = 0, running = 0, model: any = null;
export const stopGym = () => { running++; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()); stream = null; };

export function gymView(): string {
  const from = new Date(Date.now() - 6 * 864e5).toLocaleDateString('en-CA'), week = G.visits.filter(d => d >= from).length;
  return `<h1>Gym</h1><p>${week} of 3 visits in the last 7 days. ${G.visits.length} all time.</p>
  <div class="card">Gym promise<small>${G.promise ? `You promised: ${esc(G.promise.replace('T', ' at '))}` : 'Pick a time and tell a friend. Keeping it earns 50 extra steps.'}</small></div>
  <label>When<input id="when" type="datetime-local"></label>${btn('gpromise', 'Promise and invite a friend')}
  ${G.spot ? btn('gin', 'I’m at the gym: check in', 'main') : '<p>Stand at your gym once and save it.</p>'}${btn('gset', G.spot ? 'Change my gym to here' : 'Save this place as my gym')}
  <h2>First gym session</h2>${PLAN.map(([n, how]) => `<details class="card"><summary>${n}</summary><small>${how}</small></details>`).join('')}<p>Choose a light weight. Ask gym staff to show you any machine.</p>
  <h2>Lift log</h2><label>Exercise<select id="ex">${PLAN.slice(1).map(p => `<option>${p[0].split(',')[0]}</option>`).join('')}</select></label><label>Weight in kg<input id="kg" type="number" min="0"></label><label>Reps<input id="rp" type="number" min="1"></label>${btn('glift', 'Save set', 'main')}
  ${G.lifts.slice(0, 6).map(l => `<div class="card">${esc(l.ex)}<small>${l.kg} kg × ${l.reps}, ${l.d}</small></div>`).join('')}
  <h2>AI form counter</h2><label>Move<select id="move"><option value="squat">Squat</option><option value="push">Push-up</option></select></label><p>Stand side-on with your whole body in view. Video stays on your phone. Needs internet.</p><video id="pose" autoplay playsinline muted></video><b id="n">0</b><p id="tip" role="status"></p>${btn('gpose', 'Start counting')}${btn('gdone', 'Stop and add reps')}`;
}

async function watch(toast: (m: string) => void) {
  const push = el<HTMLSelectElement>('move').value === 'push', lowAt = push ? 100 : 110, highAt = push ? 150 : 160;
  stopGym(); const id = running; count = 0; toast('Loading the pose model');
  try {
    if (!model) {
      const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
      const lib: any = await import(`${base}/vision_bundle.mjs`);
      model = await lib.PoseLandmarker.createFromOptions(await lib.FilesetResolver.forVisionTasks(`${base}/wasm`), { runningMode: 'VIDEO', baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' } });
    }
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    const v = el<HTMLVideoElement>('pose');
    if (id !== running || !v) return s.getTracks().forEach(t => t.stop());
    stream = s; v.srcObject = s; await v.play(); let down = false, low = 180;
    const loop = () => {
      if (id !== running) return;
      const p = model.detectForVideo(v, performance.now()).landmarks[0];
      const side = p && (push ? [[11, 13, 15], [12, 14, 16]] : [[23, 25, 27], [24, 26, 28]]).find(ix => ix.every((i: number) => p[i].visibility > 0.6));
      if (side) {
        const [a, b, c] = side.map((i: number) => ({ x: p[i].x * v.videoWidth, y: p[i].y * v.videoHeight }));
        let deg = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)) * 180 / Math.PI; if (deg > 180) deg = 360 - deg;
        low = Math.min(low, deg);
        const tip = (m: string) => el<HTMLElement>('tip').textContent = m;
        if (deg > highAt) { if (!down && low < highAt - 20) tip('Try going a little lower, if comfortable'); low = 180; }
        if (deg < lowAt) { down = true; tip('Good depth. Come back up'); } else if (deg > highAt && down) { down = false; tip('Nice rep'); el<HTMLElement>('n').textContent = String(++count); navigator.vibrate?.(30); }
      }
      frame = requestAnimationFrame(loop);
    };
    loop();
  } catch { toast('Could not start. Use an https link, allow the camera and check your internet.'); }
}

export function gymAction(a: string, render: () => void, toast: (m: string) => void, award: (reps: number, steps: number) => void) {
  const locate = (ok: (c: GeolocationCoordinates) => void) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => toast('Allow location to use this'), { enableHighAccuracy: true, timeout: 10000 }) : toast('Location is not supported');
  if (a === 'gset') locate(c => { G.spot = [c.latitude, c.longitude]; save(); render(); toast('Gym saved'); });
  if (a === 'gin') locate(c => {
    const r = Math.PI / 180, [la, lo] = G.spot!, m = 6371000 * Math.hypot((c.latitude - la) * r, (c.longitude - lo) * r * Math.cos(la * r));
    if (m > 200) return toast(`You are about ${Math.round(m)} m from your gym`);
    if (G.visits.includes(today())) return toast('Already checked in today');
    const kept = G.promise.startsWith(today()); G.visits.push(today()); if (kept) G.promise = ''; save();
    const steps = kept ? 100 : 50; award(1, steps); render(); toast(`Checked in: ${steps} steps`);
  });
  if (a === 'gpromise') {
    const w = el('when').value; if (!w || new Date(w) < new Date()) return toast('Pick a time in the future');
    G.promise = w; save(); render(); const text = `I’m going to the gym on ${w.replace('T', ' at ')}. Come with me?`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => toast('Invite copied'), () => toast('Promise saved'));
  }
  if (a === 'glift') { const kg = +el('kg').value, reps = +el('rp').value; if (!el('kg').value || kg < 0 || reps < 1) return toast('Add weight and reps'); G.lifts.unshift({ d: today(), ex: el<HTMLSelectElement>('ex').value, kg, reps }); G.lifts = G.lifts.slice(0, 100); save(); award(reps, reps); render(); toast('Set saved'); }
  if (a === 'gpose') watch(toast);
  if (a === 'gdone') { const n = count; count = 0; stopGym(); if (n) award(n, n); render(); toast(n ? `${n} reps added` : 'No reps counted'); }
}
