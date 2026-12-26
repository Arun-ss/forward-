type Log = Record<string, number>;
const KEY = 'forward-meals';
let meals: [string, string, string?][] = [], stream: MediaStream | null = null, armed = false;
try { meals = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* empty */ }
const day = (back: number) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const btn = (a: string, t: string, c = 'ghost') => `<button class="${c}" data-a="${a}">${t}</button>`;
export const stopMirror = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };

export function moreView(log: Log, steps: number): string {
  const last = Array.from({ length: 14 }, (_, i) => log[day(13 - i)] || 0), max = Math.max(1, ...last);
  const week = last.slice(7).filter(Boolean).length, active = Object.keys(log).length;
  const badges: [string, boolean][] = [['First step', active >= 1], ['Three active days', active >= 3], ['Ten active days', active >= 10], ['100 reps', steps >= 100], ['500 steps', steps >= 500]];
  return `<h1>Your progress</h1><p>Reps in the last 14 days</p><div class="bars">${last.map(n => `<i style="height:${4 + 96 * n / max}px" title="${n} reps"></i>`).join('')}</div>
  <div class="card">Weekly challenge: move on 3 days<small>${Math.min(week, 3)} of 3 in the last 7 days${week >= 3 ? ', complete' : ''}</small></div>
  <h2>Badges</h2>${badges.map(([n, on]) => `<div class="card">${n}<small>${on ? 'Unlocked' : 'Locked'}</small></div>`).join('')}
  <h2>Daily reminder</h2><label>Time<input id="time" type="time" value="18:00"></label>${btn('remind', 'Add to my calendar')}
  <h2>Form mirror</h2><p>Watch your own form. Nothing is recorded or analysed.</p><video id="cam" autoplay playsinline muted></video>${btn('mirror', 'Open camera')}
  <h2>Food notes</h2><p>No calories and no judgement.</p><div class="card">A simple plate idea<small>Some vegetables, a protein such as dal, eggs or chicken, some rice or roti, and water. General information, not a diet plan.</small></div><label>What did you eat?<input id="meal" maxlength="120"></label><label>Photo (optional)<input id="photo" type="file" accept="image/*"></label>${btn('voice', 'Speak it')}${btn('meal', 'Save note', 'main')}
  ${meals.map(([d, m, p]) => `<div class="card">${p ? `<img src="${p}" alt="Meal photo" width="100%">` : ''}${esc(m)}<small>${d}</small></div>`).join('')}
  <h2>Your data</h2>${btn('backup', 'Download a backup')}<label>Restore a backup<input id="file" type="file" accept=".json"></label>${btn('restore', 'Restore')}${btn('reset', 'Delete everything on this device')}`;
}

export function moreAction(a: string, render: () => void, toast: (m: string) => void) {
  const input = (id: string) => document.getElementById(id) as HTMLInputElement;
  if (a === 'meal') { const m = input('meal').value.trim(); const file = input('photo').files?.[0]; if (!m && !file) return toast('Add a note or a photo');
    const add = (p?: string) => { meals = [[day(0), m, p] as [string, string, string?], ...meals].slice(0, 10); try { localStorage.setItem(KEY, JSON.stringify(meals)); } catch { toast('Storage is full, so this note will not be kept'); } render(); };
    if (!file) return add();
    const recognise = (image: string) => fetch('/.netlify/functions/coach', { method: 'POST', body: JSON.stringify({ image }) }).then(r => r.ok ? r.json() : Promise.reject()).then(d => { const meal = meals.find(x => x[2] === image); if (!meal) return; meal[1] = `${meal[1]} AI sees (may be wrong): ${d.text}`.trim(); try { localStorage.setItem(KEY, JSON.stringify(meals)); } catch { /* keep in memory */ } toast('Photo recognised. Open More to see it.'); if (document.getElementById('meal')) render(); }).catch(() => toast('Photo saved. Recognition needs the AI key.'));
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 320 * img.height / img.width; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); const data = c.toDataURL('image/jpeg', 0.7); add(data); recognise(data); }; img.onerror = () => toast('Could not read that photo'); img.src = URL.createObjectURL(file); }
  if (a === 'voice') {
    const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!R) return toast('Voice is not supported here. Type it instead.');
    const r = new R(); r.onresult = (e: any) => input('meal').value = e.results[0][0].transcript; r.onerror = () => toast('Could not hear you'); r.start(); toast('Listening');
  }
  if (a === 'mirror') {
    if (!navigator.mediaDevices) return toast('Camera needs an https link');
    stopMirror();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }).then(s => { const v = document.getElementById('cam') as HTMLVideoElement | null; if (!v) return s.getTracks().forEach(t => t.stop()); stream = s; v.srcObject = s; }, () => toast('Camera permission was not given'));
  }
  if (a === 'remind') {
    const t = (input('time').value || '18:00').replace(':', '') + '00', d = day(0).replace(/-/g, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forward//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@forward`, `DTSTAMP:${d}T000000Z`, `DTSTART:${d}T${t}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:One small step', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:One small step', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); l.download = 'forward.ics'; l.click(); toast('Open the file to add the reminder');
  }
  const keys = ['forward-v1', 'forward-gym', 'forward-boss', KEY];
  if (a === 'backup') { const data = Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])); const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); l.download = 'forward-backup.json'; l.click(); toast('Backup downloaded'); }
  if (a === 'restore') { const f = input('file').files?.[0]; if (!f) return toast('Choose your backup file first'); f.text().then(t => { const data = JSON.parse(t); const s = JSON.parse(data['forward-v1']); if (typeof s.name !== 'string' || typeof s.steps !== 'number') throw 0; keys.forEach(k => { if (typeof data[k] === 'string') localStorage.setItem(k, data[k]); }); location.reload(); }).catch(() => toast('That is not a Forward backup')); }
  if (a === 'reset') { if (!armed) { armed = true; return toast('Tap again to delete everything'); } try { localStorage.removeItem(KEY); localStorage.removeItem('forward-v1'); localStorage.removeItem('forward-gym'); localStorage.removeItem('forward-boss'); } catch { /* nothing stored */ } location.hash = ''; location.reload(); }
}
