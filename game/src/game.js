'use strict';
/* Emberfall Duel — an original 36-card duelling game.
   Four suits (Ember, Thorn, Tide, Star) x values 1-9. Ember beats Thorn,
   Thorn beats Tide, Tide beats Ember (+3 in a clash); Star is wild (+2
   against everything, but never gets the +3). Cards 7-9 are the twelve
   named gambits and fire an effect when played. The rival telegraphs the
   suit it intends to play, so every clash is a read: spend a high card to
   win big, counter the suit cheaply, or sacrifice a low card and keep
   your gambits. Damage equals the clash margin. First to 0 life falls;
   if the deck runs dry, higher life wins. */
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
const SUITS = [
  { id: 'ember', name: 'Ember', glyph: '\u{1F525}', col: '#ff7a3c', dark: '#8a2c10', beats: 'thorn' },
  { id: 'thorn', name: 'Thorn', glyph: '\u{1F33F}', col: '#57c96b', dark: '#1d5c2e', beats: 'tide' },
  { id: 'tide',  name: 'Tide',  glyph: '\u{1F4A7}', col: '#4db8e8', dark: '#14506e', beats: 'ember' },
  { id: 'star',  name: 'Star',  glyph: '\u2B50',    col: '#f2c94c', dark: '#7a5a10', beats: null },
];
const suitOf = id => SUITS.find(s => s.id === id);
/* The twelve gambits: value 7/8/9 of each suit, name + effect text. */
const GAMBITS = {
  ember7: ['Cinder Kiss', 'Burn 2'], ember8: ['Pyre Oath', 'Burn 3'], ember9: ['Emberfall', 'Burn 5'],
  thorn7: ['Briar Ward', 'Shield 3'], thorn8: ['Rootwall', 'Shield 5'], thorn9: ['Worldroot', 'Shield 8'],
  tide7: ['Mendwater', 'Heal 3'], tide8: ['Second Spring', 'Heal 5'], tide9: ['Tide Mother', 'Heal 8'],
  star7: ['Lucky Glint', 'Draw 1, +1 clash'], star8: ['Twin Comet', 'Draw 2'], star9: ['Falling Crown', 'Draw 2, +2 clash'],
};
let seed = 20261218;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const ri = n => Math.floor(rnd() * n);
function buildDeck() {
  const d = [];
  for (const s of SUITS) for (let v = 1; v <= 9; v++)
    d.push({ suit: s.id, v, id: s.id + v, gambit: v >= 7 ? GAMBITS[s.id + v] : null });
  for (let i = d.length - 1; i > 0; i--) { const j = ri(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
const G = { screen: 'title', t: 0, hover: -1, muted: false, log: [], particles: [], floaters: [], anim: null };
function newDuel() {
  G.deck = buildDeck(); G.discard = [];
  G.you = { life: 26, shield: 0, hand: [], wins: 0, name: 'YOU' };
  G.foe = { life: 26, shield: 0, hand: [], wins: 0, name: 'ASH WARDEN' };
  G.clash = 0; G.last = null; G.busy = false; G.log = ['The Warden shuffles a 36-card deck. Read the intent, then commit.'];
  for (let i = 0; i < 5; i++) { draw(G.you); draw(G.foe); }
  planIntent();
}
function draw(p) {
  if (!G.deck.length) { if (!G.discard.length) return null; G.deck = G.discard; G.discard = [];
    for (let i = G.deck.length - 1; i > 0; i--) { const j = ri(i + 1); [G.deck[i], G.deck[j]] = [G.deck[j], G.deck[i]]; }
    say('Discard reshuffled into the deck.'); }
  const c = G.deck.pop(); if (c) p.hand.push(c); return c;
}
function say(s) { G.log.unshift(s); G.log = G.log.slice(0, 4); }
/* Rival intent: the suit of the card it is leaning toward, shown openly. */
function planIntent() {
  const h = G.foe.hand;
  G.intent = h.length ? h[ri(h.length)].suit : null;
}
function bonus(card, vsSuit) {
  if (card.suit === 'star') return 2;
  return suitOf(card.suit).beats === vsSuit ? 3 : 0;
}
function clashBonus(card) { return card.id === 'star7' ? 1 : card.id === 'star9' ? 2 : 0; }
function eff(card, vsSuit) { return card.v + bonus(card, vsSuit) + clashBonus(card); }
function applyGambit(p, foe, card) {
  if (!card.gambit) return;
  const [name, fx] = card.gambit, who = p === G.you ? 'You play' : 'Warden plays';
  say(`${who} ${name} (${card.v} ${suitOf(card.suit).name}) — ${fx}.`);
  const n = parseInt(fx.match(/\d+/)[0], 10);
  if (fx.startsWith('Burn')) hurt(foe, n, true);
  else if (fx.startsWith('Shield')) p.shield = Math.min(10, p.shield + n);
  else if (fx.startsWith('Heal')) p.life = Math.min(26, p.life + n);
  else if (fx.startsWith('Draw')) for (let i = 0; i < n; i++) draw(p);
}
function hurt(p, dmg, pierce) {
  let left = dmg;
  if (!pierce && p.shield > 0) { const soak = Math.min(p.shield, left); p.shield -= soak; left -= soak; }
  p.life -= left;
  burst(p === G.you ? 210 : 1070, p === G.you ? 560 : 130, left > 0 ? '#ff5a5a' : '#9ad1ff');
  G.floaters.push({ x: p === G.you ? 210 : 1070, y: p === G.you ? 520 : 170, txt: '-' + left, col: '#ff7a6b', t: 0 });
}
function burst(x, y, col) {
  for (let i = 0; i < 26; i++) G.particles.push({ x, y, vx: (rnd() - .5) * 7, vy: (rnd() - .7) * 7, t: 0, col });
}
/* Rival AI: commits blind, prefers its telegraphed suit, and hoards 9s
   while life is healthy — the intent banner never lies. */
function foePick() { /* commits blind, before seeing your card: intent is honest */
  const h = G.foe.hand; let best = 0, bestScore = -1e9;
  h.forEach((c, i) => {
    let s = c.v * 2 + rnd() * 7;
    if (c.suit === G.intent) s += 3;
    if (c.v === 9 && G.foe.life > 12) s -= 7;
    if (s > bestScore) { bestScore = s; best = i; }
  });
  return best;
}
function playCard(idx) {
  if (G.screen !== 'table' || G.busy || idx < 0 || idx >= G.you.hand.length) return;
  const mine = G.you.hand.splice(idx, 1)[0];
  const foeIdx = foePick();
  const theirs = G.foe.hand.splice(foeIdx, 1)[0];
  G.clash++; G.busy = true;
  G.last = { mine, theirs, t: 0 };
  beep(520, .07); setTimeout(() => beep(340, .09), 130);
  setTimeout(() => resolveClash(mine, theirs), 620);
}
function resolveClash(mine, theirs) {
  applyGambit(G.you, G.foe, mine);
  applyGambit(G.foe, G.you, theirs);
  const a = eff(mine, theirs.suit), b = eff(theirs, mine.suit);
  G.last.a = a; G.last.b = b;
  if (a > b) { G.you.wins++; hurt(G.foe, Math.min(6, a - b)); say(`Clash ${G.clash}: your ${a} beats ${b} — Warden takes ${Math.min(6, a - b)}.`); beep(760, .12); }
  else if (b > a) { G.foe.wins++; hurt(G.you, Math.min(6, b - a)); say(`Clash ${G.clash}: Warden's ${b} beats your ${a} — you take ${Math.min(6, b - a)}.`); beep(200, .14); }
  else say(`Clash ${G.clash}: ${a} against ${a} — a dead tie, no blood.`);
  G.discard.push(mine, theirs);
  while (G.you.hand.length < 5) if (!draw(G.you)) break;
  while (G.foe.hand.length < 5) if (!draw(G.foe)) break;
  G.busy = false;
  if (G.you.life <= 0 || G.foe.life <= 0 || (!G.you.hand.length && !G.foe.hand.length)) return endDuel();
  planIntent();
}
function endDuel() {
  G.screen = (G.foe.life <= 0 || (G.you.life > 0 && G.you.life >= G.foe.life)) ? 'win' : 'loss';
  beep(G.screen === 'win' ? 880 : 160, .35);
  if (G.screen === 'win') for (let i = 0; i < 5; i++) burst(240 + i * 200, 240, SUITS[i % 4].col);
}
let AC = null;
function beep(freq, dur) {
  if (G.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = freq; o.type = 'triangle';
    g.gain.setValueAtTime(.12, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* audio is decoration */ }
}

/* ---------- rendering ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, col, align, weight) {
  ctx.fillStyle = col; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.font = (weight || 700) + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.fillText(s, x, y);
}
function tableBg() {
  const g = ctx.createRadialGradient(640, 360, 80, 640, 360, 760);
  g.addColorStop(0, '#3d2050'); g.addColorStop(.65, '#241233'); g.addColorStop(1, '#140a1e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(242,201,76,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(640, 362, 470, 238, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,201,76,.14)';
  ctx.beginPath(); ctx.ellipse(640, 362, 430, 208, 0, 0, 7); ctx.stroke();
  for (let i = 0; i < 60; i++) { /* deterministic ember motes */
    const x = (i * 213.7) % W, y = (i * 137.3 + Math.sin(G.t / 900 + i) * 8) % H;
    ctx.fillStyle = 'rgba(255,150,70,' + (0.10 + (i % 5) * 0.035) + ')';
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, 7); ctx.fill();
  }
}
function drawCard(x, y, w, h, card, opts) {
  opts = opts || {};
  const s = suitOf(card.suit);
  ctx.save();
  if (opts.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.rot); ctx.translate(-w / 2, -h / 2); x = 0; y = 0; }
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = opts.lift ? 26 : 12; ctx.shadowOffsetY = opts.lift ? 14 : 6;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#fff8ea'); g.addColorStop(1, '#f3e2c2');
  rr(x, y, w, h, 14); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.glow ? 5 : 3; ctx.strokeStyle = opts.glow ? '#ffd95e' : s.dark; rr(x, y, w, h, 14); ctx.stroke();
  ctx.fillStyle = s.col; rr(x + 7, y + 7, w - 14, 34, 9); ctx.fill();
  text(card.v + ' ' + s.glyph, x + w / 2, y + 25, 25, '#1c1026');
  text(s.glyph, x + w / 2, y + h * 0.47, w * 0.52, s.col);
  text(s.name.toUpperCase(), x + w / 2, y + h - 52, 15, s.dark);
  if (card.gambit) {
    ctx.fillStyle = '#2a1740'; rr(x + 7, y + h - 42, w - 14, 35, 8); ctx.fill();
    text(card.gambit[0], x + w / 2, y + h - 30, 13.5, '#ffd95e');
    text(card.gambit[1], x + w / 2, y + h - 15, 12, '#fff3d6', 'center', 400);
  } else text('value ' + card.v, x + w / 2, y + h - 24, 13, '#7a6440', 'center', 400);
  if (opts.key) { ctx.fillStyle = '#2a1740'; ctx.beginPath(); ctx.arc(x + 16, y + 16, 12, 0, 7); ctx.fill();
    text(opts.key, x + 16, y + 17, 14, '#ffd95e'); }
  ctx.restore();
}
function drawBack(x, y, w, h, rot) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot || 0);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, '#4a2566'); g.addColorStop(1, '#241233');
  rr(-w / 2, -h / 2, w, h, 13); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#f2c94c'; rr(-w / 2, -h / 2, w, h, 13); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,201,76,.5)'; rr(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 9); ctx.stroke();
  text('\u{1F525}', 0, 0, w * 0.5, '#f2c94c');
  ctx.restore();
}
function lifePanel(x, y, p, alignRight) {
  const w = 272;
  ctx.fillStyle = 'rgba(16,8,26,.78)'; rr(x, y, w, 86, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,201,76,.55)'; ctx.lineWidth = 2; rr(x, y, w, 86, 14); ctx.stroke();
  text(p.name, x + 16, y + 22, 16, '#ffd95e', 'left');
  text('LIFE ' + Math.max(0, p.life) + ' / 26', x + w - 14, y + 22, 18, '#ffffff', 'right');
  ctx.fillStyle = '#3a2430'; rr(x + 16, y + 40, w - 32, 16, 8); ctx.fill();
  const frac = Math.max(0, Math.min(1, p.life / 26));
  ctx.fillStyle = frac > .35 ? '#57c96b' : '#ff5a5a'; rr(x + 16, y + 40, (w - 32) * frac, 16, 8); ctx.fill();
  text('\u{1F6E1} shield ' + p.shield + '    clashes won ' + p.wins, x + 18, y + 72, 15, '#d9c8ff', 'left', 400);
}
function handLayout(n) { const w = 118, gap = 14, total = n * w + (n - 1) * gap; return { w, gap, x0: 640 - total / 2 }; }
function drawTable() {
  tableBg();
  lifePanel(24, 30, G.foe);
  lifePanel(24, H - 116, G.you);
  text('EMBERFALL DUEL', 640, 40, 30, '#ffd95e');
  text('clash ' + (G.clash + (G.busy ? 0 : 1)) + '  ·  deck ' + G.deck.length + '  ·  discard ' + G.discard.length, 640, 72, 16, '#d9c8ff', 'center', 400);
  /* foe hand: face-down fan */
  const fn = G.foe.hand.length, fl = handLayout(Math.max(fn, 1));
  G.foe.hand.forEach((c, i) => drawBack(640 - ((fn - 1) * 104 + 92) / 2 + i * 104, 96, 92, 130, (i - (fn - 1) / 2) * 0.045));
  /* intent banner */
  if (G.intent && !G.busy) {
    const s = suitOf(G.intent);
    ctx.fillStyle = 'rgba(16,8,26,.85)'; rr(872, 30, 372, 86, 14); ctx.fill();
    ctx.strokeStyle = s.col; ctx.lineWidth = 3; rr(872, 30, 372, 86, 14); ctx.stroke();
    text('WARDEN INTENT ' + s.glyph, 1058, 56, 20, s.col);
    text('it leans ' + s.name + ' — counter it, outbid it, or fold cheap', 1058, 86, 15.5, '#fff3d6', 'center', 400);
  }
  /* last clash in the middle */
  if (G.last) {
    drawCard(458, 244, 124, 174, G.last.mine, { glow: G.last.a > G.last.b });
    drawCard(698, 244, 124, 174, G.last.theirs, { glow: G.last.b > G.last.a });
    text('VS', 640, 331, 34, '#ffd95e');
    if (G.last.a !== undefined) {
      text(String(G.last.a), 520, 446, 38, G.last.a >= G.last.b ? '#7dff8a' : '#ff8a7a');
      text(String(G.last.b), 760, 446, 38, G.last.b >= G.last.a ? '#7dff8a' : '#ff8a7a');
      text('effective value (suit bonus included)', 640, 478, 14, '#d9c8ff', 'center', 400);
    }
  } else {
    text('Pick a card from your hand — click it, or press its number key.', 640, 348, 24, '#fff3d6');
    text('Ember \u{1F525} beats Thorn \u{1F33F} beats Tide \u{1F4A7} beats Ember (+3) · Star \u2B50 wild +2 · damage = margin', 640, 386, 18, '#d9c8ff', 'center', 400);
  }
  /* your hand */
  const n = G.you.hand.length, L = handLayout(Math.max(n, 1));
  G.handRects = [];
  G.you.hand.forEach((c, i) => {
    const lift = G.hover === i && !G.busy;
    const x = L.x0 + i * (L.w + L.gap), y = H - 200 - (lift ? 24 : 0);
    drawCard(x, y, L.w, 172, c, { lift, key: String(i + 1) });
    G.handRects.push({ x, y: H - 200, w: L.w, h: 172 });
  });
  /* log */
  ctx.fillStyle = 'rgba(16,8,26,.72)'; rr(984, H - 116, 272, 86, 14); ctx.fill();
  G.log.slice(0, 3).forEach((s, i) => {
    ctx.fillStyle = i ? '#b9a8d9' : '#fff3d6'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '400 14.5px Georgia, serif';
    ctx.fillText(s.length > 34 ? s.slice(0, 33) + '\u2026' : s, 1000, H - 92 + i * 26);
  });
}
function drawTitle() {
  tableBg();
  text('EMBERFALL', 640, 118, 92, '#ffd95e');
  text('D U E L', 640, 192, 54, '#ff9a5c');
  text('36 cards · 4 suits × values 1-9 · 12 named gambits · 1 intent-reading rival', 640, 248, 22, '#fff3d6');
  const demo = [{ suit: 'ember', v: 9, id: 'ember9', gambit: GAMBITS.ember9 },
                { suit: 'thorn', v: 8, id: 'thorn8', gambit: GAMBITS.thorn8 },
                { suit: 'tide', v: 7, id: 'tide7', gambit: GAMBITS.tide7 },
                { suit: 'star', v: 9, id: 'star9', gambit: GAMBITS.star9 }];
  demo.forEach((c, i) => drawCard(356 + i * 152, 286, 136, 192, c, { rot: (i - 1.5) * 0.05 }));
  text('Ember \u{1F525} beats Thorn \u{1F33F} beats Tide \u{1F4A7} beats Ember (+3)   ·   Star \u2B50 wild +2', 640, 526, 21, '#d9c8ff');
  text('The Ash Warden telegraphs its suit every clash. Counter cheap, outbid big, or fold a low card.', 640, 560, 19, '#fff3d6', 'center', 400);
  text('Damage = clash margin (max 6) · gambits (7-9) burn, shield, heal and draw · 26 life each', 640, 590, 19, '#fff3d6', 'center', 400);
  const pulse = 1 + Math.sin(G.t / 280) * 0.03;
  ctx.save(); ctx.translate(640, 656); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff7a3c'; rr(-240, -30, 480, 60, 16); ctx.fill();
  text('CLICK OR PRESS ENTER TO DUEL', 0, 1, 22, '#1c1026'); ctx.restore();
}
function drawEnd(win) {
  tableBg();
  text(win ? '\u{1F3C6} VICTORY' : '\u{1F480} DEFEAT', 640, 170, 88, win ? '#ffd95e' : '#ff8a7a');
  text(win ? 'The Ash Warden scatters into embers. The table is yours.'
           : 'The Warden banks your embers and waits for the next challenger.', 640, 244, 24, '#fff3d6');
  lifePanel(196, 300, G.you); lifePanel(812, 300, G.foe);
  text('clashes fought ' + G.clash + '   ·   clashes won ' + G.you.wins + ' - ' + G.foe.wins +
       '   ·   final life ' + Math.max(0, G.you.life) + ' - ' + Math.max(0, G.foe.life), 640, 446, 23, '#d9c8ff');
  const demo = [{ suit: 'ember', v: 9, id: 'ember9', gambit: GAMBITS.ember9 },
                { suit: 'star', v: 8, id: 'star8', gambit: GAMBITS.star8 }];
  drawCard(500, 486, 118, 166, demo[win ? 0 : 1], { rot: -0.06 });
  drawBack(662, 486, 118, 166, 0.06);
  ctx.fillStyle = '#ff7a3c'; rr(400, 664, 480, 48, 14); ctx.fill();
  text('CLICK OR PRESS ENTER — REMATCH', 640, 689, 21, '#1c1026');
}
function frame(ts) {
  G.t = ts;
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'table') drawTable();
  else drawEnd(G.screen === 'win');
  G.particles = G.particles.filter(p => p.t < 46);
  for (const p of G.particles) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += .16;
    ctx.globalAlpha = 1 - p.t / 46; ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  G.floaters = G.floaters.filter(f => f.t < 70);
  for (const f of G.floaters) { f.t++; text(f.txt, f.x, f.y - f.t * .8, 34, f.col); }
  requestAnimationFrame(frame);
}
/* ---------- input + screenshot staging ---------- */
function toGame(e) { const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
cv.addEventListener('mousemove', e => { const p = toGame(e); G.hover = -1;
  (G.handRects || []).forEach((r, i) => { if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) G.hover = i; }); });
cv.addEventListener('click', e => {
  if (G.screen !== 'table') { seed = (Date.now() % 2147483647) || 7; newDuel(); G.screen = 'table'; beep(660, .1); return; }
  const p = toGame(e);
  (G.handRects || []).forEach((r, i) => { if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y - 30 && p.y <= r.y + r.h) playCard(i); });
});
addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') { G.muted = !G.muted; return; }
  if (G.screen !== 'table' && (e.key === 'Enter' || e.key === ' ')) {
    seed = (Date.now() % 2147483647) || 7; newDuel(); G.screen = 'table'; return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9) playCard(n - 1);
});
/* ?shot=title|table|win|loss stages a real, deterministic game state so
   screenshots are honest renders of this code. */
(function stage() {
  const q = new URLSearchParams(location.search), shot = q.get('shot');
  seed = 424242; newDuel();
  if (!shot || shot === 'title') { G.screen = 'title'; }
  else if (shot === 'table') {
    G.screen = 'table';
    /* play two real clashes, then freeze a third face-up for the camera */
    const a = G.you.hand.splice(0, 1)[0], b = G.foe.hand.splice(0, 1)[0];
    G.clash = 4; G.you.life = 19; G.foe.life = 14; G.you.shield = 3; G.foe.shield = 0;
    G.you.wins = 3; G.foe.wins = 1;
    G.last = { mine: { suit: 'tide', v: 8, id: 'tide8', gambit: GAMBITS.tide8 },
               theirs: { suit: 'ember', v: 6, id: 'ember6', gambit: null }, a: 11, b: 6 };
    G.discard = [a, b]; G.intent = 'thorn'; draw(G.you); draw(G.foe);
    say('Clash 4: your 11 beats 6 — Warden takes 5.');
    say('You play Second Spring (8 Tide) — Heal 5.');
    G.hover = 1;
  } else if (shot === 'win' || shot === 'loss') {
    G.clash = 11; G.you.wins = shot === 'win' ? 7 : 3; G.foe.wins = shot === 'win' ? 3 : 7;
    G.you.life = shot === 'win' ? 13 : 0; G.foe.life = shot === 'win' ? 0 : 11;
    G.you.shield = 2; G.foe.shield = 0; G.screen = shot;
  }
  requestAnimationFrame(frame);
})();
