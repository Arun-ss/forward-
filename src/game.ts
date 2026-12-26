// Quest: weekly squad boss, map and chests. One rep = one step = one hit.
interface Player { name: string; steps: number }
const KEY = 'forward-boss';
let Q: { week: string; base: Record<string, number>; opened: number[] } = { week: '', base: {}, opened: [] };
try { Q = { ...Q, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Q)); } catch { /* private mode */ } };
const NODES: [number, number, number, string][] = [[0, 50, 370, 'Trailhead'], [100, 250, 300, 'Palm Grove'], [300, 80, 215, 'Old Bridge'], [700, 255, 130, 'Lantern Hill'], [1500, 110, 40, 'Summit']];
const DARES = ['Do your next set in slow motion.', 'Put on a song and march until the chorus ends.', 'Send a friend the relay link today.', 'Teach someone one move from your plan.'];
const BOSSES = ['Sofa Blob', 'Snooze Slime', 'Maybe-Later Monster'];

export function gameView(players: Player[]): string {
  const monday = new Date(); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const week = monday.toLocaleDateString('en-CA');
  if (Q.week !== week) { Q.week = week; Q.base = {}; }
  players.forEach(p => { if (!(p.name in Q.base)) Q.base[p.name] = p.steps; });
  save();
  const hits = players.reduce((a, p) => a + Math.max(0, p.steps - Q.base[p.name]), 0), hp = 100 * players.length, left = Math.max(0, hp - hits);
  const boss = BOSSES[Math.floor(monday.getTime() / 6048e5) % BOSSES.length];
  const total = players.reduce((a, p) => a + p.steps, 0);
  let i = 0; while (i < NODES.length - 2 && total >= NODES[i + 1][0]) i++;
  const a = NODES[i], b = NODES[i + 1], f = Math.min(1, (total - a[0]) / (b[0] - a[0]));
  const x = a[1] + (b[1] - a[1]) * f, y = a[2] + (b[2] - a[2]) * f;
  return `<h1>${left ? `Beat the ${boss}` : `${boss} defeated`}</h1><p>${left ? `Every rep is a hit. Your squad needs ${left} more this week. A comeback session hits twice as hard.` : 'Your squad did it together. A new one arrives Monday.'}</p>
  <svg class="boss" viewBox="0 0 120 90" width="160" aria-hidden="true"><path d="M10 85Q5 15 60 12T110 85Z" fill="${left ? '#151F16' : '#0E1410'}" stroke="#B7FF00" stroke-width="3"/><path d="${left ? 'M35 45l14 6M85 45l-14 6M45 70q15-10 30 0' : 'M35 45l12 12M47 45L35 57M73 45l12 12M85 45L73 57M48 70h24'}" stroke="#F4F7F2" stroke-width="5" stroke-linecap="round" fill="none"/></svg>
  <div class="hp" role="img" aria-label="${left} of ${hp} health left"><i style="width:${100 * left / hp}%"></i></div>
  ${left ? '<button class="main" data-a="start">Attack with a workout</button>' : ''}
  <h2>Your squad map</h2><p>${total} steps together</p><svg viewBox="0 0 320 400" width="100%"><polyline points="${NODES.map(n => `${n[1]},${n[2]}`).join(' ')}" fill="none" stroke="#A4AEA5" stroke-width="4" stroke-dasharray="4 10" stroke-linecap="round"/>
  ${NODES.map(n => `<circle cx="${n[1]}" cy="${n[2]}" r="11" fill="${total >= n[0] ? '#B7FF00' : '#151F16'}" stroke="#A4AEA5"/><text x="${n[1]}" y="${n[2] + 28}" text-anchor="middle" fill="#F4F7F2" font-size="13">${n[3]}</text>`).join('')}
  <g class="hop"><circle cx="${x}" cy="${y - 20}" r="9" fill="#F4F7F2" stroke="#B7FF00" stroke-width="4"/></g></svg>
  <h2>Treasure chests</h2>${NODES.slice(1).map((n, k) => Q.opened.includes(k) ? `<div class="card">${n[3]} dare<small>${DARES[k]}</small></div>` : total >= n[0] ? `<button class="main" data-a="chest" data-v="${k}">Open the ${n[3]} chest</button>` : `<div class="card">Locked chest<small>${n[0] - total} steps to ${n[3]}</small></div>`).join('')}`;
}
export function gameAction(a: string, v: string, render: () => void) {
  if (a === 'chest' && !Q.opened.includes(+v)) { Q.opened.push(+v); save(); render(); navigator.vibrate?.([30, 40, 80]); }
}
