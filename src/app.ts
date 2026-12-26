import { moreView, moreAction, stopMirror } from './extras';
import { gymView, gymAction, stopGym } from './gym';
import { gameView, gameAction } from './game';
type Move = [name: string, how: string];
interface Friend { name: string; steps: number; last: string }
interface State { goal?: string; name: string; mins: number; level: number; log: Record<string, number>; steps: number; friends: Friend[]; cheers: number; chat: [string, string][]; relay?: { raw: string; name: string; reps: number; done: boolean } }

const MOVES: Move[][] = [
  [['March in place', 'Lift knees gently and swing your arms.'], ['Wall push-up', 'Hands on a wall, bend elbows, push back.'], ['Chair sit-to-stand', 'Sit back to a sturdy chair, then stand tall.'], ['Calf raise', 'Hold a wall, rise onto your toes, lower slowly.'], ['Arm circles', 'Arms out, draw small slow circles.']],
  [['Bodyweight squat', 'Hips back, chest up, stand again.'], ['Incline push-up', 'Hands on a sturdy table, body straight.'], ['Glute bridge', 'Lie down, knees bent, lift your hips.'], ['Reverse lunge', 'Step back, lower gently, switch legs.'], ['Dead bug', 'On your back, extend opposite arm and leg.']],
];
const PLACES: [number, string][] = [[0, 'Trailhead'], [100, 'Palm Grove'], [300, 'Old Bridge'], [700, 'Lantern Hill'], [1500, 'Summit']];
const KEY = 'forward-v1';
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T;

let S: State = { name: '', mins: 10, level: 0, log: {}, steps: 0, friends: [], cheers: 0, chat: [] };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };

let tab = 'today', timer = 0, offset = 0;
let run: { moves: Move[]; i: number; reps: number; left: number; len: number; back: boolean } | null = null;

const comeback = () => { const days = Object.keys(S.log).sort(); return days.length > 0 && days[days.length - 1] < day(1); };
const total = () => S.steps + S.friends.reduce((a, f) => a + f.steps, 0);

function relayBonus() { const r = S.relay; if (r && !r.done && (S.log[day()] || 0) >= r.reps) { r.done = true; S.steps += 50; save(); } }
function accept(raw: string) {
  try {
    const code = raw.split('#r=')[1], r = JSON.parse(decodeURIComponent(atob(code)));
    if (typeof r.name !== 'string' || !(r.reps > 0 && r.reps <= 500)) throw 0;
    if (S.relay?.raw === code || r.name === S.name) return;
    S.relay = { raw: code, name: r.name.slice(0, 20), reps: Math.floor(r.reps), done: false }; save(); tab = 'today'; render();
  } catch { toast('That relay link did not work'); }
}
// The goal decides which moves come first.
function plan(): Move[] {
  const set = MOVES[S.level];
  if (S.goal === 'energy') return [['Step side to side', 'Step out and back at a comfortable pace.'], ['March in place', 'Lift knees gently and swing your arms.'], ...set.filter(m => m[0] !== 'March in place')];
  if (S.goal === 'strength' && S.level === 0) return [...set.slice(1), set[0]];
  return set;
}
function start(mins: number) {
  gameView([{ name: S.name, steps: S.steps }, ...S.friends]); // record this week's starting point
  const set = plan(), n = mins <= 2 ? 2 : mins <= 3 ? 3 : 5;
  const len = Math.round(mins * 60 / n);
  run = { moves: Array.from({ length: n }, (_, i) => set[(i + offset) % set.length]), i: 0, reps: 0, left: len, len, back: comeback() };
  clearInterval(timer);
  timer = window.setInterval(() => { if (!run) return; if (run.left > 0) run.left--; const t = $('#t'); if (t) t.textContent = `${run.left}s`; }, 1000);
  render();
}
function finish() {
  if (!run) return;
  const earned = run.reps * (run.back ? 2 : 1);
  if (run.reps) { S.log[day()] = (S.log[day()] || 0) + run.reps; S.steps += earned; relayBonus(); save(); }
  clearInterval(timer); run = null; tab = 'trail'; render();
  toast(earned ? `You moved the squad ${earned} steps` : 'No reps logged. Come back any time.');
}
function toast(m: string) { const el = $('#toast'); el.textContent = m; el.className = 'on'; setTimeout(() => el.className = '', 2600); }

const code = () => btoa(encodeURIComponent(JSON.stringify({ name: S.name, steps: S.steps, last: day() })));
function join(raw: string) {
  try {
    const f = JSON.parse(decodeURIComponent(atob(raw.trim().split('#f=').pop()!))) as Friend;
    if (typeof f.name !== 'string' || !Number.isFinite(f.steps)) throw 0;
    if (f.name === S.name) return toast('That is your own code. Send it to a friend.');
    S.friends = [...S.friends.filter(x => x.name !== f.name), { name: f.name.slice(0, 20), steps: Math.max(0, f.steps), last: String(f.last) }];
    save(); render(); toast(`${f.name.slice(0, 20)} is on your trail`);
  } catch { toast('That code did not work. Ask your friend to copy it again.'); }
}

function reply(q: string): string {
  const t = q.toLowerCase();
  if (/pain|hurt|dizzy|chest|faint|injur|pregnan/.test(t)) return 'Please stop exercising. Speak to a doctor before you continue. If it is chest pain, fainting or trouble breathing, call emergency services now.';
  if (/tired|busy|no time|lazy|can.t|skip/.test(t)) return 'That is normal. Tap "Just 2 minutes" on Today. Small still counts. Resting is fine too.';
  if (/bored|boring|new|different/.test(t)) { offset++; return 'I shuffled your moves. Open Today and see the new mix.'; }
  if (/start|begin|where|nervous|scared|gym/.test(t)) return 'You can start at home with no equipment. Press Start on Today; each move has a plain instruction.';
  if (/miss|broke|streak|back/.test(t)) return 'Nothing is lost. Your trail stays, and your first session back earns double steps.';
  if (/eat|food|diet|calorie/.test(t)) return 'I do not give diet plans. A dietitian or doctor can give advice that fits you.';
  if (/hard|easy|level/.test(t)) return 'Change your level or minutes under Squad, in Your plan.';
  if (/friend|squad|invite/.test(t)) return 'On Squad, copy your invite link. When friends send theirs back, their steps join your trail.';
  return 'I am a simple built-in coach. Ask me about starting, being tired, boredom, a missed day or friends.';
}

function award(reps: number, steps: number) { S.log[day()] = (S.log[day()] || 0) + reps; S.steps += steps; relayBonus(); save(); }
const btn = (a: string, label: string, cls = 'main') => `<button class="${cls}" data-a="${a}">${label}</button>`;
function view(): string {
  if (!S.name) return `<h1>Every rep moves you forward</h1><p>A few minutes at home, on a trail you share with friends.</p>
    <label>Your nickname<input id="name" maxlength="20"></label>
    <label>Time on a normal day<select id="mins"><option value="3">3 minutes</option><option value="10" selected>10 minutes</option><option value="20">20 minutes</option></select></label>
    <label>Right now I am<select id="level"><option value="0">Brand new or nervous</option><option value="1">Moving a little already</option></select></label><label>My goal<select id="goal"><option value="habit">Build a habit</option><option value="strength">Get stronger</option><option value="energy">Feel more energetic</option></select></label><label>I want to train<select id="where"><option value="today">At home</option><option value="gym">At a gym</option></select></label>${btn('begin', 'Make my plan')}`;
  if (run) { const [n, how] = run.moves[run.i]; return `<p>Move ${run.i + 1} of ${run.moves.length}${run.back ? ', double steps' : ''}</p><h1>${n}</h1><p>${how}</p><b id="t">${run.left}s</b>
    <button class="rep" data-a="rep"><strong>${run.reps}</strong>Tap for each rep</button>${btn('next', run.i + 1 < run.moves.length ? 'Next move' : 'Finish workout')}${btn('stop', 'Stop and save', 'ghost')}<p>Go at your own pace. Stop if anything hurts.</p>`; }
  if (tab === 'today') {
    const done = S.log[day()];
    return `<h1>${done ? 'You showed up today' : comeback() ? `Good to see you, ${esc(S.name)}` : 'One small step today'}</h1>
    <p>${done ? `${done} reps done. More is optional.` : comeback() ? 'No catching up needed. Today’s plan is 3 minutes and earns double steps.' : comeback() ? '' : `${S.mins} minutes is enough.`}</p>
    <div class="week">${[6, 5, 4, 3, 2, 1, 0].map(i => `<span class="${S.log[day(i)] ? 'lit' : ''}">${'SMTWTFS'[new Date(day(i) + 'T12:00').getDay()]}</span>`).join('')}</div>
    ${S.relay ? `<div class="card">${esc(S.relay.name)} passed you the baton<small>${S.relay.done ? 'Relay complete: 50 bonus steps' : `Do ${S.relay.reps} reps in one day for 50 bonus steps`}</small></div>` : ''}
    <div class="card">${plan().map((_, i, a) => a[(i + offset) % a.length]).slice(0, S.mins <= 3 ? 3 : 5).map(m => `<div>${m[0]}</div>`).join('')}</div>
    ${btn('start', 'Start')}${btn('tiny', 'Just 2 minutes', 'ghost')}${btn('shuffle', 'Shuffle moves', 'ghost')}${btn('rest', 'Not today', 'ghost')}`;
  }
  if (tab === 'trail') return gameView([{ name: S.name, steps: S.steps }, ...S.friends]);
  if (tab === 'squad') return `<h1>Your squad</h1><p>Friends add steps to one shared trail. No rankings.</p>
    ${[{ name: S.name + ' (you)', steps: S.steps, last: '' }, ...S.friends].map(f => `<div class="card row"><span>${esc(f.name)}<small>${f.steps} steps${f.last ? `, updated ${esc(f.last)}` : ''}</small></span>${f.last ? `<button class="pill" data-a="cheer" data-v="${esc(f.name)}">Cheer</button>` : ''}</div>`).join('')}
    ${btn('invite', 'Copy my invite link')}${btn('relay', 'Pass the baton: challenge a friend', 'ghost')}<label>Friend’s link or code<input id="code"></label>${btn('join', 'Add friend', 'ghost')}
    <h2>Your plan</h2><label>Minutes<select id="m2">${[3, 10, 20].map(m => `<option ${m === S.mins ? 'selected' : ''}>${m}</option>`).join('')}</select></label><label>Level<select id="l2">${['New', 'Moving a little'].map((l, i) => `<option value="${i}" ${i === S.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${btn('plan', 'Save plan', 'ghost')}`;
  if (tab === 'extras') return `<h1>Extras</h1><p>Handy when you want more. Your daily step is on Today.</p>${[['gym', 'Gym tools'], ['coach', 'Coach'], ['more', 'Progress and settings']].map(([v, l]) => `<button class="ghost" data-a="tab" data-v="${v}">${l}</button>`).join('')}`;
  if (tab === 'gym') return gymView();
  if (tab === 'more') return moreView(S.log, S.steps);
  return `<h1>Coach</h1><p>Replies marked (AI) come from a live model. Others are built-in tips. Not medical advice.</p>${S.chat.map(([w, m]) => `<div class="msg ${w}">${esc(m)}</div>`).join('')}
    <div>${['I’m tired', 'Where do I start?', 'I’m bored', 'I missed a day'].map(q => `<button class="pill" data-a="ask" data-v="${q}">${q}</button>`).join(' ')}</div><label>Message<input id="q"></label>${btn('send', 'Send')}`;
}
let shown = '';
function render() {
  const key = !S.name ? 'welcome' : run ? `run${run.i}` : tab;
  if (key !== shown) { shown = key; const sc = $('#screen'); sc.classList.remove('in'); void sc.offsetWidth; sc.classList.add('in'); }
  stopMirror();
  stopGym();
  $('#screen').innerHTML = view();
  document.querySelectorAll('#screen .main').forEach((b, i) => { if (i) b.classList.replace('main', 'ghost'); }); // one main action per screen
  $('nav').hidden = !S.name || !!run;
  $('nav').innerHTML = ['today', 'trail', 'squad', 'extras'].map(t => `<button data-a="tab" data-v="${t}" class="${t === tab ? 'lit' : ''}">${t === 'trail' ? 'Quest' : t[0].toUpperCase() + t.slice(1)}</button>`).join('');
}
const val = (q: string) => $<HTMLInputElement>(q).value;
function ask(q: string) { if (!q.trim()) return; S.chat = [...S.chat, ['me', q], ['bot', reply(q)] as [string, string]].slice(-12) as [string, string][]; save(); render(); window.scrollTo(0, document.body.scrollHeight);
  const mine = S.chat[S.chat.length - 1];
  if (/pain|hurt|dizzy|chest|faint|injur|pregnan/i.test(q)) return;
  fetch('/.netlify/functions/coach', { method: 'POST', body: JSON.stringify({ q: q.slice(0, 300) }) }).then(r => r.ok ? r.json() : Promise.reject()).then(d => { mine[1] = `${d.text} (AI)`; save(); if (tab === 'coach' && !run) render(); }).catch(() => { /* keep the scripted reply */ }); }

document.addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!el) return;
  const a = el.dataset.a!, v = el.dataset.v || '';
  if (a === 'begin') { const n = val('#name').trim(); if (!n) return toast('Add a nickname first'); S.name = n; S.mins = +val('#mins'); S.level = +val('#level'); tab = val('#where'); S.goal = val('#goal'); save(); render(); const h = location.hash; if (h.startsWith('#f=')) join(h); if (h.startsWith('#r=')) accept(h); }
  else if (a === 'tab') { tab = v; render(); window.scrollTo(0, 0); }
  else if (a === 'start') start(comeback() ? Math.min(3, S.mins) : S.mins);
  else if (a === 'relay') { const reps = S.log[day()]; if (!reps) return toast('Do a few reps today, then pass the baton'); const link = `${location.href.split('#')[0]}#r=${btoa(encodeURIComponent(JSON.stringify({ name: S.name, reps: Math.min(reps, 500) })))}`; (navigator.clipboard?.writeText(link) ?? Promise.reject()).then(() => toast('Relay link copied'), () => { $<HTMLInputElement>('#code').value = link; toast('Copy the link from the box'); }); }
  else if (a === 'tiny') start(2);
  else if (a === 'shuffle') { offset++; render(); }
  else if (a === 'rest') toast('Rest is part of it. Your trail stays right here.');
  else if (a === 'rep' && run) { run.reps++; el.querySelector('strong')!.textContent = String(run.reps); navigator.vibrate?.(20); }
  else if (a === 'next' && run) { if (++run.i >= run.moves.length) finish(); else { run.left = run.len; render(); } }
  else if (a === 'stop') finish();
  else if (a === 'invite') { const link = `${location.href.split('#')[0]}#f=${code()}`; (navigator.clipboard?.writeText(link) ?? Promise.reject()).then(() => toast('Invite link copied'), () => { $<HTMLInputElement>('#code').value = link; toast('Copy the link from the box'); }); }
  else if (a === 'join') join(val('#code'));
  else if (a === 'cheer') { const msg = `${v}, cheering you on. One small step today?`; if (navigator.share) navigator.share({ text: msg }).catch(() => {}); else navigator.clipboard?.writeText(msg).then(() => toast('Cheer copied. Paste it to your friend.')); }
  else if (a === 'plan') { S.mins = +val('#m2'); S.level = +val('#l2'); save(); toast('Plan saved'); }
  else if (a === 'ask') ask(v);
  else if (a === 'send') ask(val('#q'));
  else { moreAction(a, render, toast); gymAction(a, render, toast, award); gameAction(a, v, render); }
});
render();
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {});
if (S.name && location.hash.startsWith('#f=')) join(location.hash);
if (S.name && location.hash.startsWith('#r=')) accept(location.hash);
