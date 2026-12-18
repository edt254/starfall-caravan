'use strict';
/* Starfall Caravan — a deckbuilding card duel aboard a flying night market.
   One canvas, painted art sheets, synthesised sound, no network.
   Screens: title -> voyage map -> duels / markets / rests -> the Starfall.
   Mouse plays everything; 1-7 play hand cards, Space ends the turn,
   D opens the deck, H help, M mute. Deep links: ?seed=7, ?screen=duel */

const W = 1280, H = 800;
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SERIF = "Georgia, 'Noto Serif', 'DejaVu Serif', serif";
const SANS  = "'Noto Sans', 'DejaVu Sans', Helvetica, sans-serif";
const GOLD = '#f0c76e', PALE = '#f7ead0', INK = '#141a33';

function fitCanvas() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
addEventListener('resize', fitCanvas); fitCanvas();

/* ---------- seeded randomness, so a seed is a whole voyage ---------- */
let rngState = 1;
function seedRng(n) { rngState = (n >>> 0) || 1; }
function rnd() {
  rngState |= 0; rngState = (rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = n => Math.floor(rnd() * n);
const pick = a => a[ri(a.length)];
function shuffled(a) { const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = ri(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- art ---------- */
const ART = {};
let artReady = 0;
for (const name of ['ship', 'islands', 'cards', 'cast']) {
  const img = new Image();
  img.onload = () => { artReady++; };
  img.src = 'art/' + name + '.jpg';
  ART[name] = img;
}
/* one cell of a painted sheet, cover-fitted into a box (with a small inset
   so neighbouring paintings never bleed across the seam) */
function sheetCell(img, cols, rows, cell, x, y, w, h, focusY = 0.42) {
  if (!img.complete || !img.naturalWidth) { ctx.fillStyle = '#22305e'; ctx.fillRect(x, y, w, h); return; }
  const cw = img.naturalWidth / cols, ch = img.naturalHeight / rows;
  const inset = 5;
  let sx = (cell % cols) * cw + inset, sy = Math.floor(cell / cols) * ch + inset;
  let sw = cw - inset * 2, sh = ch - inset * 2;
  const want = w / h, have = sw / sh;
  if (have > want) { const nw = sh * want; sx += (sw - nw) / 2; sw = nw; }
  else { const nh = sw / want; sy += (sh - nh) * focusY; sh = nh; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
function cover(img, x, y, w, h) {
  if (!img.complete || !img.naturalWidth) { ctx.fillStyle = '#101a3d'; ctx.fillRect(x, y, w, h); return; }
  const want = w / h, have = img.naturalWidth / img.naturalHeight;
  let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (have > want) { sw = sh * want; sx = (img.naturalWidth - sw) / 2; }
  else { sh = sw / want; sy = (img.naturalHeight - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/* ---------- drawing kit ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);         ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, colour = PALE, align = 'center', font = SANS, weight = 700, spacing = 0) {
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = spacing + 'px'; } catch (e) {}
  ctx.fillText(str, x, y);
  try { ctx.letterSpacing = '0px'; } catch (e) {}
}
function shadowText(str, x, y, size, colour, align = 'center', font = SERIF, weight = 700, spacing = 0, blur = 14) {
  ctx.save();
  ctx.shadowColor = 'rgba(2,4,18,.92)'; ctx.shadowBlur = blur; ctx.shadowOffsetY = 3;
  text(str, x, y, size, colour, align, font, weight, spacing);
  ctx.restore();
}
function panel(x, y, w, h, r = 16, fill = 'rgba(10,14,36,.86)', rim = 'rgba(240,199,110,.75)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 6;
  rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(x, y, w, h, r); ctx.strokeStyle = rim; ctx.lineWidth = 1.6; ctx.stroke();
  rr(x + 4, y + 4, w - 8, h - 8, Math.max(4, r - 4));
  ctx.strokeStyle = 'rgba(240,199,110,.22)'; ctx.lineWidth = 1; ctx.stroke();
  for (const [cx, cy] of (h < 52 ? [] : [[x + 11, y + 11], [x + w - 11, y + 11], [x + 11, y + h - 11], [x + w - 11, y + h - 11]])) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = GOLD; ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore();
  }
}
function vignette(strength = .5) {
  const g = ctx.createRadialGradient(W/2, H/2, H * .34, W/2, H/2, H * .95);
  g.addColorStop(0, 'rgba(4,6,20,0)'); g.addColorStop(1, 'rgba(4,6,20,' + strength + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function shade(y0, y1, a0, a1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(5,8,24,' + a0 + ')'); g.addColorStop(1, 'rgba(5,8,24,' + a1 + ')');
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}
function bar(x, y, w, h, frac, c0, c1, label) {
  rr(x, y, w, h, h / 2); ctx.fillStyle = 'rgba(5,8,22,.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,110,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 4) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, c1); g.addColorStop(.5, c0); g.addColorStop(1, c0);
    rr(x + 2, y + 2, fw, h - 4, (h - 4) / 2); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    rr(x + 4, y + 3.5, Math.max(0, fw - 4), 4, 2); ctx.fill();
  }
  if (label) shadowText(label, x + w / 2, y + h / 2 + .5, 15, '#fff6e2', 'center', SANS, 800, .5, 5);
}
function orb(x, y, r, c0, c1, label, size = 20, colour = '#fff8e8') {
  ctx.save();
  ctx.shadowColor = c0; ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(x - r*.35, y - r*.4, r*.1, x, y, r);
  g.addColorStop(0, '#fff3d0'); g.addColorStop(.35, c1); g.addColorStop(1, c0);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.strokeStyle = 'rgba(255,226,160,.95)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 3.5, 0, 7);
  ctx.strokeStyle = 'rgba(60,35,5,.45)'; ctx.lineWidth = 1; ctx.stroke();
  if (label !== undefined) shadowText(label, x, y + 1, size, colour, 'center', SERIF, 700, 0, 4);
}
function diamond(x, y, s, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = colour; ctx.fillRect(-s/2, -s/2, s, s);
  ctx.strokeStyle = 'rgba(255,230,170,.9)'; ctx.lineWidth = 1.2; ctx.strokeRect(-s/2, -s/2, s, s);
  ctx.restore();
}
function wrap(str, maxChars) {
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if ((line + ' ' + word).trim().length > maxChars && line) { out.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    }
    out.push(line);
  }
  return out;
}

/* ---------- sound: plucked strings and lantern chimes ---------- */
let audio = null, muted = false;
function tone(freq, dur = .22, type = 'triangle', vol = .12, when = 0) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime + when;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(audio.destination); o.start(t0); o.stop(t0 + dur + .02);
  } catch (e) {}
}
const sfx = {
  play:  n => { tone(392 * Math.pow(1.122, n || 0), .3, 'triangle', .14); tone(784 * Math.pow(1.122, n || 0), .4, 'sine', .07, .02); },
  hurt:  () => { tone(130, .25, 'sawtooth', .08); tone(87, .35, 'triangle', .12, .02); },
  block: () => tone(262, .2, 'sine', .12),
  coin:  () => { tone(1319, .18, 'sine', .1); tone(1976, .3, 'sine', .08, .06); },
  turn:  () => tone(330, .18, 'triangle', .09),
  win:   () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .7, 'triangle', .12, i * .11)),
  lose:  () => [392, 330, 262, 196].forEach((f, i) => tone(f, .8, 'triangle', .11, i * .16)),
};

/* ---------- the card itself ---------- */
const CARD_W = 176, CARD_H = 252;
function upgradedText(card, up) {
  if (!up) return card.text;
  return card.text.replace(/\d+/g, (m, off, s) =>
    /Energy|card|times|twice|Strength/.test(s.slice(off, off + 14)) ? m : String(+m + 3));
}
function drawCard(inst, x, y, opts = {}) {
  const card = typeof inst === 'string' ? CARD_BY_ID[inst] : CARD_BY_ID[inst.id];
  const up = !!(inst && inst.up);
  const s = opts.scale || 1, w = CARD_W * s, h = CARD_H * s;
  const suit = SUITS[card.suit], rare = RARITY[card.rarity];
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(s, s);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);
  /* drop shadow and foil glow for rares / the favoured suit */
  ctx.save();
  ctx.shadowColor = opts.glow ? suit.main : 'rgba(0,0,0,.65)';
  ctx.shadowBlur = opts.glow ? 30 : 18; ctx.shadowOffsetY = 8;
  rr(0, 0, CARD_W, CARD_H, 15);
  const body = ctx.createLinearGradient(0, 0, 0, CARD_H);
  body.addColorStop(0, suit.deep); body.addColorStop(.52, '#171d3d'); body.addColorStop(1, '#0d1229');
  ctx.fillStyle = body; ctx.fill();
  ctx.restore();
  /* gilded frame: three rules and corner diamonds */
  rr(0, 0, CARD_W, CARD_H, 15);
  ctx.strokeStyle = opts.glow ? '#ffe29a' : rare.frame; ctx.lineWidth = opts.glow ? 3.4 : 2.4; ctx.stroke();
  rr(5, 5, CARD_W - 10, CARD_H - 10, 11);
  ctx.strokeStyle = suit.rim; ctx.globalAlpha = .55; ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalAlpha = 1;
  for (const [cx, cy] of [[13,13],[CARD_W-13,13],[13,CARD_H-13],[CARD_W-13,CARD_H-13]]) diamond(cx, cy, 7, suit.main);
  /* name plate */
  const plate = ctx.createLinearGradient(0, 8, 0, 42);
  plate.addColorStop(0, 'rgba(255,236,190,.96)'); plate.addColorStop(1, 'rgba(222,190,128,.96)');
  rr(38, 9, CARD_W - 46, 30, 8); ctx.fillStyle = plate; ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,20,.8)'; ctx.lineWidth = 1; ctx.stroke();
  let nameSize = 16;
  ctx.font = '700 ' + nameSize + 'px ' + SERIF;
  while (ctx.measureText(card.name + (up ? ' +' : '')).width > CARD_W - 58 && nameSize > 10.5) {
    nameSize -= .5; ctx.font = '700 ' + nameSize + 'px ' + SERIF;
  }
  text(card.name + (up ? ' +' : ''), 103, 24.5, nameSize, '#2a1c08', 'center', SERIF, 700);
  /* painted art in an arched window */
  ctx.save();
  rr(12, 44, CARD_W - 24, 116, 10); ctx.clip();
  sheetCell(ART.cards, 4, 3, card.art, 12, 44, CARD_W - 24, 116, .38);
  const sheen = ctx.createLinearGradient(0, 44, CARD_W, 160);
  sheen.addColorStop(0, 'rgba(255,255,255,.20)'); sheen.addColorStop(.38, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(5,8,26,.28)');
  ctx.fillStyle = sheen; ctx.fillRect(12, 44, CARD_W - 24, 116);
  ctx.restore();
  rr(12, 44, CARD_W - 24, 116, 10);
  ctx.strokeStyle = 'rgba(255,226,160,.9)'; ctx.lineWidth = 1.6; ctx.stroke();
  /* suit ribbon */
  rr(38, 152, CARD_W - 76, 21, 10);
  ctx.fillStyle = suit.deep; ctx.fill();
  ctx.strokeStyle = suit.rim; ctx.lineWidth = 1.2; ctx.stroke();
  text(suit.glyph + '  ' + suit.name + '  ' + suit.glyph, CARD_W / 2, 163, 12.5, suit.soft, 'center', SANS, 800, 2);
  /* rules text on parchment */
  const parch = ctx.createLinearGradient(0, 178, 0, 240);
  parch.addColorStop(0, '#f6e7c6'); parch.addColorStop(1, '#e2c99a');
  rr(12, 178, CARD_W - 24, 62, 9); ctx.fillStyle = parch; ctx.fill();
  ctx.strokeStyle = 'rgba(110,80,35,.55)'; ctx.lineWidth = 1; ctx.stroke();
  const lines = wrap(upgradedText(card, up), 19).slice(0, 3);
  lines.forEach((line, i) =>
    text(line, CARD_W / 2, 209 + (i - (lines.length - 1) / 2) * 17.5, 14, '#2c2110', 'center', SANS, 700));
  /* cost orb, rarity gem, and big corner numbers a thumbnail can read */
  orb(24, 24, 19, '#8a4d05', '#f0a83c', String(card.cost), 23, '#fff3d0');
  const fx = card.fx || {};
  if (fx.dmg) orb(22, CARD_H - 22, 20, '#7a1420', '#e04a3c', String(fx.dmg * (fx.hits || 1) + (up ? 3 : 0)), 20, '#fff3d0');
  if (fx.block) orb(CARD_W - 22, CARD_H - 22, 20, '#123a6e', '#3c8ae0', String(fx.block + (up ? 3 : 0)), 20, '#eaf6ff');
  if (fx.heal && !fx.block) orb(CARD_W - 22, CARD_H - 22, 20, '#14532d', '#3cb371', String(fx.heal + (up ? 2 : 0)), 20, '#eafff2');
  diamond(CARD_W / 2, CARD_H - 6, 11, rare.gem);
  if (opts.dim) { rr(0, 0, CARD_W, CARD_H, 15); ctx.fillStyle = 'rgba(6,9,26,.58)'; ctx.fill(); }
  if (opts.price !== undefined) {
    rr(CARD_W / 2 - 42, CARD_H - 16, 84, 30, 15);
    ctx.fillStyle = 'rgba(10,14,36,.94)'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
    text('◎ ' + opts.price, CARD_W / 2, CARD_H - .5, 17, '#ffd873', 'center', SANS, 800);
  }
  ctx.restore();
  return { x: x - w / 2, y: y - h / 2, w, h };
}
function drawCardBack(x, y, scale = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  rr(0, 0, CARD_W, CARD_H, 15);
  const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  g.addColorStop(0, '#2b1a5e'); g.addColorStop(.5, '#16265c'); g.addColorStop(1, '#0b3a4a');
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  ctx.save(); rr(8, 8, CARD_W - 16, CARD_H - 16, 11); ctx.clip();
  ctx.globalAlpha = .5; sheetCell(ART.cast, 3, 2, 5, 8, 8, CARD_W - 16, CARD_H - 16, .5); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10,14,44,.45)'; ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.restore();
  rr(0, 0, CARD_W, CARD_H, 15); ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  rr(8, 8, CARD_W - 16, CARD_H - 16, 11); ctx.strokeStyle = 'rgba(240,199,110,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(CARD_W/2, CARD_H/2, 46, 0, 7);
  ctx.fillStyle = 'rgba(8,11,32,.82)'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(CARD_W/2, CARD_H/2, 39, 0, 7);
  ctx.strokeStyle = 'rgba(240,199,110,.45)'; ctx.lineWidth = 1; ctx.stroke();
  shadowText('☾', CARD_W/2 - 4, CARD_H/2 - 4, 52, '#ffe29a', 'center', SERIF, 700, 0, 10);
  text('✦', CARD_W/2 + 22, CARD_H/2 - 24, 18, '#ffd873');
  SUIT_KEYS.forEach((k, i) => {
    const a = i * Math.PI / 2 + Math.PI / 4;
    text(SUITS[k].glyph, CARD_W/2 + Math.cos(a) * 66, CARD_H/2 + Math.sin(a) * 84, 19, SUITS[k].rim);
  });
  ctx.restore();
}
/* an arched portrait with a gilded frame, like a cabin window */
function portrait(cast, x, y, w, h, rim = GOLD) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath();
  ctx.fillStyle = '#101736'; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.clip();
  sheetCell(ART.cast, 3, 2, cast, x, y, w, h, .18);
  const g = ctx.createLinearGradient(0, y + h * .55, 0, y + h);
  g.addColorStop(0, 'rgba(6,9,26,0)'); g.addColorStop(1, 'rgba(6,9,26,.55)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath();
  ctx.strokeStyle = rim; ctx.lineWidth = 3; ctx.stroke();
  diamond(x + w / 2, y - 2, 13, '#ffcf5e');
}

/* ---------- state ---------- */
let G = null;              // the voyage
let screen = 'title';      // title | map | duel | reward | market | rest | end
let overlay = null;        // help | deck
let buttons = [], mouse = { x: -99, y: -99 }, floaters = [], sparks = [];
const FROZEN = params.has('shot');
let clock = FROZEN ? 3.2 : 0, shake = 0, flash = null;

function newVoyage(seed) {
  seedRng(seed);
  G = {
    seed, night: 0, visited: [], hp: 72, maxHp: 72, gold: 120, score: 0,
    deck: STARTER_DECK.map(id => ({ id, up: false })),
    relics: ['compass'], duelsWon: 0, cardsPlayed: 0, bestChain: 0,
    duel: null, offer: [], shop: null, won: false, place: '',
    mode: 'voyage', loop: 0, rush: 0,
  };
}
const hasRelic = id => G && G.relics.includes(id);
function addScore(n, why) { G.score += n; if (why) floater(W - 150, 84, '+' + n + '  ' + why, '#ffd873', 17); }
function floater(x, y, str, colour = '#fff3d0', size = 30) {
  floaters.push({ x, y, str, colour, size, born: FROZEN ? clock - .28 : clock });
  if (floaters.length > 14) floaters.shift();
}
function burst(x, y, colour, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 260;
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
                  born: FROZEN ? clock - .22 : clock, life: .6 + Math.random() * .7, colour, r: 1.6 + Math.random() * 3 });
  }
}

/* ---------- duels ---------- */
function startDuel(rivalIdx, kind, place) {
  const base = RIVALS[rivalIdx];
  const scale = (kind === 'elite' ? 1.18 : 1) * (1 + (G.loop || 0) * .3);
  G.place = place;
  G.duel = {
    rival: base, rivalIdx, kind, hp: Math.round(base.hp * scale), maxHp: Math.round(base.hp * scale),
    block: 0, burn: 0, frost: 0, vuln: 0, strength: 0, moveIdx: ri(base.moves.length),
    turn: 0, energy: 3, blockP: 0, strengthP: 0, vulnP: 0,
    draw: shuffled(G.deck), hand: [], discard: [], chain: 0, lastSuit: null,
    favoured: 'ember', busy: false, log: [], enemyHand: 4, played: null,
  };
  if (hasRelic('compass')) G.duel.blockP = 8;
  screen = 'duel';
  beginTurn(true);
}
function intent() { const d = G.duel; return d.rival.moves[d.moveIdx % d.rival.moves.length]; }
function drawCards(n) {
  const d = G.duel;
  for (let i = 0; i < n; i++) {
    if (!d.draw.length) { d.draw = shuffled(d.discard); d.discard = []; }
    if (d.draw.length && d.hand.length < 8) d.hand.push(d.draw.pop());
  }
}
function beginTurn(first = false) {
  const d = G.duel;
  d.turn++; d.chain = 0; d.lastSuit = null; d.busy = false;
  d.favoured = SUIT_KEYS[(d.turn + ri(4)) % 4];
  if (!first) d.blockP = 0;
  d.energy = 3 + (first && hasRelic('gear') ? 1 : 0);
  drawCards(5 + (hasRelic('seed') ? 1 : 0));
  d.enemyHand = 3 + ri(3);
}
function chainBonus() { return G.duel.chain * (2 + (hasRelic('pearl') ? 1 : 0)); }
function hurtRival(amount, colour) {
  const d = G.duel;
  let dmg = Math.max(0, Math.round(amount * (d.vuln > 0 ? 1.5 : 1)));
  const absorbed = Math.min(d.block, dmg);
  d.block -= absorbed; dmg -= absorbed; d.hp -= dmg;
  floater(930 + (Math.random() * 70 - 35), 250 + Math.random() * 60,
          dmg ? '−' + dmg : 'BLOCKED', dmg ? (colour || '#ffdf9a') : '#a8c8ff', dmg >= 18 ? 46 : 34);
  burst(930, 290, colour || '#ffcf5e', dmg >= 18 ? 44 : 24);
  shake = Math.min(14, 4 + dmg * .4);
  return dmg;
}
function playCard(index) {
  const d = G.duel;
  if (!d || d.busy || screen !== 'duel') return;
  const inst = d.hand[index]; if (!inst) return;
  const card = CARD_BY_ID[inst.id];
  if (card.cost > d.energy) { floater(640, 520, 'Not enough Energy', '#ff9a8a', 20); return; }
  d.energy -= card.cost;
  d.hand.splice(index, 1); d.discard.push(inst); d.played = { inst, at: clock };
  G.cardsPlayed++;
  /* the Lantern Chain: favoured or matching suits keep it lit */
  if (card.suit === d.favoured || card.suit === d.lastSuit) d.chain++;
  else d.chain = 0;
  d.lastSuit = card.suit;
  G.bestChain = Math.max(G.bestChain, d.chain);
  const bonus = chainBonus(), up = inst.up ? 3 : 0, fx = card.fx;
  if (d.chain >= 2) floater(640, 452, '✦ LANTERN CHAIN ×' + d.chain + '   +' + bonus, SUITS[card.suit].rim, 24);
  if (fx.dmg) for (let i = 0; i < (fx.hits || 1); i++)
    hurtRival(fx.dmg + up + d.strengthP + (i === 0 ? bonus : 0), SUITS[card.suit].rim);
  if (fx.block) { d.blockP += fx.block + up + (fx.dmg ? 0 : bonus); floater(180, 330, '⛨ +' + (fx.block + up), '#a8e0ff', 26); sfx.block(); }
  if (fx.burn) d.burn += fx.burn;
  if (fx.frost) d.frost += fx.frost;
  if (fx.vuln) d.vuln += fx.vuln;
  if (fx.heal) { G.hp = Math.min(G.maxHp, G.hp + fx.heal + up); floater(180, 280, '♥ +' + (fx.heal + up), '#93e39a', 26); }
  if (fx.strength) d.strengthP += fx.strength;
  if (fx.gold) { G.gold += fx.gold; sfx.coin(); }
  if (fx.energy) d.energy += fx.energy;
  if (fx.draw) drawCards(fx.draw);
  sfx.play(d.chain);
  if (d.hp <= 0) winDuel();
}
function endTurn() {
  const d = G.duel;
  if (!d || d.busy) return;
  d.busy = true; d.discard.push(...d.hand); d.hand = [];
  sfx.turn();
  setTimeout(() => {
    if (screen !== 'duel' || !G.duel) return;
    if (d.burn > 0) { d.hp -= d.burn; floater(930, 210, '✹ −' + d.burn + ' Burn', '#ff9a5e', 24); d.burn = Math.max(0, d.burn - 1); }
    if (d.hp <= 0) return winDuel();
    const move = intent();
    d.block = 0;
    if (move.block) d.block += move.block;
    if (move.strength) d.strength += move.strength;
    if (move.vuln) d.vulnP += move.vuln;
    if (move.dmg) {
      let total = 0;
      for (let i = 0; i < (move.hits || 1); i++) {
        let dmg = Math.max(0, move.dmg + d.strength - d.frost * 2);
        if (d.vulnP > 0) dmg = Math.round(dmg * 1.5);
        const absorbed = Math.min(d.blockP, dmg);
        d.blockP -= absorbed; dmg -= absorbed; G.hp -= dmg; total += dmg;
      }
      floater(185, 250, total ? '−' + total : 'BLOCKED', total ? '#ff8a7a' : '#a8c8ff', 38);
      burst(185, 300, '#ff8a5e', 30); shake = 10; sfx.hurt();
      flash = { at: clock, colour: '255,90,70' };
    }
    d.log.unshift(d.rival.short + ' — ' + move.name);
    d.moveIdx++; d.vuln = Math.max(0, d.vuln - 1); d.frost = Math.max(0, d.frost - 1);
    d.vulnP = Math.max(0, d.vulnP - 1);
    if (G.hp <= 0) return finishVoyage(false);
    setTimeout(() => { if (screen === 'duel') beginTurn(); }, 420);
  }, 480);
}
function winDuel() {
  const d = G.duel;
  G.duelsWon++;
  const gold = (d.kind === 'boss' ? 0 : 45 + ri(35) + (d.kind === 'elite' ? 40 : 0)) + (hasRelic('coin') ? 20 : 0);
  G.gold += gold;
  addScore(d.kind === 'boss' ? 1500 : d.kind === 'elite' ? 650 : 400, d.rival.short);
  if (hasRelic('kettle')) G.hp = Math.min(G.maxHp, G.hp + 6);
  sfx.win(); burst(640, 320, '#ffd873', 90);
  if (G.mode === 'bossrush') {
    if (d.rivalIdx >= RIVALS.length - 1) return finishVoyage(true);
    G.rush = d.rivalIdx + 1; G.night = G.rush;
    G.hp = Math.min(G.maxHp, G.hp + 14);
    const rare = pick(CARDS.filter(c => c.rarity !== 'common'));
    G.deck.push({ id: rare.id, up: false });
    return startDuel(G.rush, G.rush === 4 ? 'boss' : 'elite', 'Boss Rush · ' + RIVALS[G.rush].short);
  }
  if (d.kind === 'boss') return finishVoyage(true);
  const pool = CARDS.filter(c => !STARTER_DECK.includes(c.id) || c.rarity !== 'common');
  G.offer = shuffled(pool).slice(0, 3).map(c => ({ id: c.id, up: false }));
  G.lastGold = gold;
  screen = 'reward';
}
function finishVoyage(won) {
  G.won = won;
  G.score += Math.max(0, G.hp) * 12 + G.gold * 2 + G.deck.length * 35 + G.bestChain * 120;
  screen = 'end';
  won ? sfx.win() : sfx.lose();
}
function enterNode(node) {
  G.visited.push(node); G.place = node.place;
  if (node.kind === 'market') {
    G.shop = {
      cards: shuffled(CARDS).slice(0, 4).map(c => ({ inst: { id: c.id, up: false },
        price: c.rarity === 'rare' ? 150 : c.rarity === 'uncommon' ? 95 : 60, sold: false })),
      relic: RELICS.find(r => !G.relics.includes(r.id)) || null, relicSold: false, healed: false,
    };
    screen = 'market';
  } else if (node.kind === 'rest') screen = 'rest';
  else startDuel(node.rival, node.kind, node.place);
}
function leaveNode() { G.night++; G.duel = null; screen = G.night >= ROUTE.length ? 'end' : 'map'; }

/* ---------- shared chrome ---------- */
function button(x, y, w, h, label, onClick, opts = {}) {
  const hot = mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + h;
  buttons.push({ x, y, w, h, onClick });
  ctx.save();
  ctx.shadowColor = opts.primary ? 'rgba(240,168,60,.55)' : 'rgba(0,0,0,.5)';
  ctx.shadowBlur = hot ? 26 : 14; ctx.shadowOffsetY = 4;
  rr(x, y, w, h, h / 2);
  if (opts.primary) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hot ? '#ffe6a8' : '#ffd873'); g.addColorStop(.5, '#f0a83c'); g.addColorStop(1, '#c47a18');
    ctx.fillStyle = g;
  } else ctx.fillStyle = hot ? 'rgba(38,48,96,.95)' : 'rgba(12,17,42,.9)';
  ctx.fill(); ctx.restore();
  rr(x, y, w, h, h / 2);
  ctx.strokeStyle = opts.primary ? '#fff0c0' : 'rgba(240,199,110,.85)'; ctx.lineWidth = 1.8; ctx.stroke();
  if (w >= 210) {
    diamond(x + 18, y + h / 2, 8, opts.primary ? '#7a4a08' : GOLD);
    diamond(x + w - 18, y + h / 2, 8, opts.primary ? '#7a4a08' : GOLD);
  }
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 18,
       opts.primary ? '#3a2204' : PALE, 'center', opts.serif ? SERIF : SANS, 800, opts.spacing ?? 2);
  return hot;
}
function relicRow(x, y, ids, r = 17) {
  ids.forEach((id, i) => {
    const relic = RELICS.find(v => v.id === id); if (!relic) return;
    ctx.beginPath(); ctx.arc(x + i * (r * 2 + 9), y, r, 0, 7);
    ctx.fillStyle = 'rgba(12,17,42,.92)'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
    text(relic.glyph, x + i * (r * 2 + 9), y + 1, r * 1.05, relic.colour, 'center', SERIF, 700);
  });
}
function hud() {
  const g = ctx.createLinearGradient(0, 0, 0, 58);
  g.addColorStop(0, 'rgba(7,10,28,.96)'); g.addColorStop(1, 'rgba(7,10,28,.78)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = 'rgba(240,199,110,.85)'; ctx.fillRect(0, 58, W, 2);
  /* captain */
  ctx.save(); ctx.beginPath(); ctx.arc(34, 29, 23, 0, 7); ctx.clip();
  sheetCell(ART.cast, 3, 2, 0, 11, 6, 46, 46, .05); ctx.restore();
  ctx.beginPath(); ctx.arc(34, 29, 23, 0, 7); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  text('CAPTAIN MISO', 66, 20, 14.5, PALE, 'left', SERIF, 700, 1.5);
  text('of the Starfall Caravan', 66, 40, 11.5, '#aebbe0', 'left', SANS, 600);
  bar(238, 17, 190, 25, G.hp / G.maxHp, '#c62f4a', '#ff7a8a', '♥  ' + Math.max(0, G.hp) + ' / ' + G.maxHp);
  orb(462, 29, 15, '#8a5a05', '#f0c76e', '◎', 16);
  text(String(G.gold), 486, 30, 19, '#ffd873', 'left', SANS, 800);
  text('NIGHT  ' + Math.min(8, G.night + 1) + '  OF  8', 640, 20, 15, PALE, 'center', SANS, 800, 2.5);
  for (let i = 0; i < 8; i++) {
    const x = 566 + i * 21;
    ctx.beginPath(); ctx.arc(x, 42, i === G.night ? 6 : 4.2, 0, 7);
    ctx.fillStyle = i < G.night ? '#58e0c0' : i === G.night ? '#ffd873' : 'rgba(170,185,225,.35)';
    ctx.fill();
    if (i === G.night) { ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  relicRow(770, 29, G.relics, 16);
  text('SCORE', 1032, 18, 10.5, '#aebbe0', 'center', SANS, 800, 2.5);
  text(G.score.toLocaleString('en-US'), 1032, 39, 20, '#ffd873', 'center', SERIF, 700);
  button(1102, 11, 76, 36, 'DECK ' + G.deck.length, () => overlay = 'deck', { size: 13, spacing: .5 });
  button(1188, 11, 76, 36, muted ? 'SOUND ✕' : 'HELP', () => overlay = 'help', { size: 13, spacing: .5 });
}
function titleBlock(cy, scale = 1) {
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(scale, scale);
  text('✦   A DECKBUILDING VOYAGE IN EIGHT NIGHTS   ✦', 0, -104, 15, '#ffe2a8', 'center', SANS, 800, 5);
  ctx.strokeStyle = 'rgba(240,199,110,.8)'; ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 300, -104); ctx.lineTo(s * 430, -104); ctx.stroke();
    diamond(s * 442, -104, 8, GOLD);
  }
  const g = ctx.createLinearGradient(0, -86, 0, 22);
  g.addColorStop(0, '#fff6d8'); g.addColorStop(.42, '#ffd873'); g.addColorStop(.72, '#e8a83c'); g.addColorStop(1, '#fff0bc');
  ctx.save();
  ctx.shadowColor = 'rgba(3,5,20,.95)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 5;
  ctx.font = '700 104px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = '6px'; } catch (e) {}
  ctx.strokeStyle = 'rgba(46,28,4,.9)'; ctx.lineWidth = 5;
  ctx.strokeText('STARFALL', 0, -34);
  ctx.fillStyle = g; ctx.fillText('STARFALL', 0, -34);
  ctx.restore();
  try { ctx.letterSpacing = '0px'; } catch (e) {}
  shadowText('C A R A V A N', 0, 42, 46, '#cdeef5', 'center', SERIF, 700, 10, 16);
  ctx.strokeStyle = 'rgba(160,225,240,.75)';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 238, 42); ctx.lineTo(s * 360, 42); ctx.stroke();
    text('☾', s * 382, 42, 22, '#cdeef5', 'center', SERIF);
  }
  ctx.restore();
}
function drawTitle() {
  cover(ART.ship, 0, 0, W, H);
  shade(0, 330, .62, 0); shade(800, 560, .72, 0);
  titleBlock(178);
  shadowText('Duel the keepers of the floating markets. Chain the suits, light the lanterns,',
             W/2, 292, 19, '#f7ead0', 'center', SERIF, 400, 0, 10);
  shadowText('and wake the whale the whole sky is built upon.', W/2, 320, 19, '#f7ead0', 'center', SERIF, 400, 0, 10);
  button(470, 352, 340, 60, '✦  BEGIN THE VOYAGE', () => { newVoyage(G.seed); screen = 'map'; sfx.win(); },
         { primary: true, size: 20, spacing: 2.5, serif: true });
  button(292, 362, 158, 42, 'HOW TO PLAY', () => overlay = 'help', { size: 14 });
  button(830, 362, 158, 42, 'DAILY SEED', () => {
    const d = new Date(); newVoyage(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
    screen = 'map';
  }, { size: 14 });
  button(430, 424, 196, 40, '⚔  BOSS RUSH', () => {
    const d = new Date();
    newVoyage(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
    G.mode = 'bossrush'; G.night = 0;
    G.deck.push({ id:'vine-dragon', up:true }, { id:'aurora-stag', up:false }, { id:'gilded-hour', up:false });
    G.relics = ['compass','pearl','kettle'];
    startDuel(0, 'elite', 'Boss Rush · ' + RIVALS[0].short); sfx.play();
  }, { size: 14.5, spacing: 1.5 });
  button(654, 424, 196, 40, '✦  ALL 32 CARDS', () => { overlay = 'collection'; sfx.play(); },
         { size: 14.5, spacing: 1.5 });
  /* the hand you will sail with, fanned over the bow */
  const fan = ['maple-phoenix', 'lightning-koi', 'star-cat', 'vine-dragon', 'aurora-stag', 'sun-beetle'];
  fan.forEach((id, i) => {
    const t = i - (fan.length - 1) / 2;
    const bob = FROZEN ? 0 : Math.sin(clock * 1.3 + i * .8) * 5;
    drawCard({ id, up: i === 2 }, W/2 + t * 166, 612 + Math.abs(t) * 14 + bob,
             { scale: 1.13, rot: t * .075, glow: i === 2 || i === 5 });
  });
  /* corner promises, all of them kept */
  panel(252, 758, 776, 36, 18, 'rgba(8,11,30,.92)');
  text('64 CARD FORMS  ·  5 RIVALS  ·  6 RELICS  ·  3 MODES  ·  ENDLESS SEEDS',
       W/2, 777, 15, '#ffe2a8', 'center', SANS, 800, 2);
  vignette(.34);
}

/* ---------- the duel table ---------- */
function statusChips(x, y, list, alignRight = false) {
  let cx = x;
  for (const [glyph, label, colour] of list.filter(Boolean)) {
    const w = 34 + label.length * 8.4;
    const bx = alignRight ? cx - w : cx;
    rr(bx, y, w, 30, 15); ctx.fillStyle = 'rgba(9,13,34,.92)'; ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 1.5; ctx.stroke();
    text(glyph, bx + 17, y + 16, 16, colour, 'center', SERIF, 700);
    text(label, bx + 29, y + 16, 13.5, '#f2e8d2', 'left', SANS, 800, .4);
    cx += alignRight ? -(w + 8) : w + 8;
  }
}
function drawDuel() {
  const d = G.duel, rival = d.rival, move = intent();
  cover(ART.ship, 0, 0, W, H);
  ctx.fillStyle = 'rgba(7,10,30,.24)'; ctx.fillRect(0, 0, W, H);
  /* the duelling table: lacquered teal, gilded rim, a painted moon */
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  ctx.beginPath(); ctx.ellipse(640, 560, 520, 252, 0, 0, 7);
  const felt = ctx.createRadialGradient(640, 470, 60, 640, 560, 540);
  felt.addColorStop(0, '#2a9db8'); felt.addColorStop(.55, '#17708c'); felt.addColorStop(1, '#0d4a63');
  ctx.fillStyle = felt; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(640, 560, 520, 252, 0, 0, 7);
  ctx.strokeStyle = '#c99a4a'; ctx.lineWidth = 7; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(640, 560, 502, 238, 0, 0, 7);
  ctx.strokeStyle = 'rgba(240,199,110,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save(); ctx.globalAlpha = .16;
  ctx.beginPath(); ctx.ellipse(640, 500, 300, 128, 0, 0, 7);
  ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 2; ctx.stroke();
  text('☾', 640, 492, 120, '#ffe2a8', 'center', SERIF);
  SUIT_KEYS.forEach((k, i) => {
    const a = i * Math.PI / 2 + .4;
    text(SUITS[k].glyph, 640 + Math.cos(a) * 300, 500 + Math.sin(a) * 128, 30, '#ffe2a8', 'center', SERIF);
  });
  ctx.restore();

  /* --- captain, left --- */
  portrait(0, 34, 84, 200, 322, '#6fe3f0');
  panel(28, 398, 212, 66, 13);
  text('CAPTAIN MISO', 134, 416, 16, PALE, 'center', SERIF, 700, 1.5);
  bar(44, 430, 180, 24, G.hp / G.maxHp, '#c62f4a', '#ff7a8a', '♥ ' + Math.max(0, G.hp) + ' / ' + G.maxHp);
  statusChips(34, 472, [
    d.blockP > 0 && ['⛨', d.blockP + ' BLOCK', '#6fc4f0'],
    d.strengthP > 0 && ['⚔', '+' + d.strengthP + ' STR', '#ffcf5e'],
    d.vulnP > 0 && ['◇', 'VULN ' + d.vulnP, '#ff8a7a'],
  ]);
  /* --- rival, right --- */
  portrait(rival.cast, 1032, 76, 216, 348, rival.boss ? '#ff5e7a' : GOLD);
  panel(1016, 416, 248, 72, 13, 'rgba(16,10,34,.9)', rival.boss ? 'rgba(255,94,122,.85)' : 'rgba(240,199,110,.75)');
  text(rival.short, 1140, 435, rival.short.length > 13 ? 15 : 17, '#ffe2a8', 'center', SERIF, 700, 1.2);
  bar(1034, 450, 212, 26, d.hp / d.maxHp, '#7a1f6e', '#e05ec0', '♥ ' + Math.max(0, d.hp) + ' / ' + d.maxHp);
  statusChips(1246, 496, [
    d.block > 0 && ['⛨', d.block + '', '#6fc4f0'],
    d.burn > 0 && ['✹', 'BURN ' + d.burn, '#ff9a5e'],
    d.frost > 0 && ['❄', 'FROST ' + d.frost, '#a8e0ff'],
    d.vuln > 0 && ['◇', 'VULN ' + d.vuln, '#ffcf5e'],
  ], true);

  /* --- the rival's hand, face down, and what it means to do --- */
  text('THE RIVAL’S HAND', 640, 78, 12, '#c9d4f2', 'center', SANS, 800, 3.5);
  for (let i = 0; i < d.enemyHand; i++) {
    const t = i - (d.enemyHand - 1) / 2;
    drawCardBack(640 + t * 74, 158 + Math.abs(t) * 9, .54, t * .13);
  }
  const dmg = move.dmg ? Math.max(0, move.dmg + d.strength - d.frost * 2) : 0;
  panel(438, 238, 404, 74, 15, 'rgba(24,10,30,.92)', 'rgba(255,138,110,.9)');
  orb(480, 275, 27, '#7a1420', '#e04a3c', move.dmg ? '⚔' : '⛨', 24);
  text('NEXT:  ' + move.name.toUpperCase(), 522, 262, 17, '#ffd9c8', 'left', SANS, 800, 1);
  text(move.dmg ? 'Deals ' + dmg + (move.hits ? ' × ' + move.hits : '') + ' damage' + (d.frost ? '  ·  frost-bitten' : '')
                : 'Gains ' + (move.block || 0) + ' Block' + (move.strength ? ' and Strength' : ''),
       522, 292, 14.5, '#f0b8a8', 'left', SANS, 700);
  if (move.dmg) shadowText(String(dmg * (move.hits || 1)), 806, 276, 40, '#ff9a7a', 'center', SERIF, 700, 0, 10);

  /* --- favoured suit and the lantern chain, the heart of the game --- */
  const fav = SUITS[d.favoured];
  panel(430, 324, 420, 98, 16);
  text('THE MOON FAVOURS', 640, 344, 11.5, '#aebbe0', 'center', SANS, 800, 3.5);
  SUIT_KEYS.forEach((k, i) => {
    const s = SUITS[k], x = 492 + i * 72, on = k === d.favoured;
    if (on) orb(x, 380, 25, s.deep, s.main, s.glyph, 24, '#fff8e8');
    else {
      ctx.beginPath(); ctx.arc(x, 380, 20, 0, 7);
      ctx.fillStyle = 'rgba(20,26,58,.9)'; ctx.fill();
      ctx.strokeStyle = 'rgba(170,185,225,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
      text(s.glyph, x, 381, 18, 'rgba(200,212,242,.65)', 'center', SERIF, 700);
    }
    text(s.name, x, 408, 9.5, on ? s.rim : 'rgba(174,187,224,.7)', 'center', SANS, 800, 1.2);
  });
  ctx.strokeStyle = 'rgba(240,199,110,.35)'; ctx.beginPath(); ctx.moveTo(748, 340); ctx.lineTo(748, 400); ctx.stroke();
  text('CHAIN', 796, 348, 11, '#aebbe0', 'center', SANS, 800, 2.5);
  shadowText('×' + d.chain, 796, 380, 34, d.chain ? '#ffd873' : '#7e8cb5', 'center', SERIF, 700, 0, 10);
  text(d.chain ? '+' + chainBonus() + ' next' : fav.name + ' lights it', 796, 405, 11, d.chain ? '#ffd873' : fav.rim, 'center', SANS, 800);

  /* last card played, still glowing on the felt */
  if (d.played && clock - d.played.at < 6) {
    ctx.save(); ctx.globalAlpha = FROZEN ? 1 : clamp(1.6 - (clock - d.played.at) * .22, 0, 1);
    drawCard(d.played.inst, 330, 360, { scale: .66, rot: -.1, glow: true });
    ctx.restore();
    text('PLAYED', 330, 262, 11, '#ffe2a8', 'center', SANS, 800, 3);
  }
  if (d.chain >= 2) {
    panel(452, 426, 376, 40, 20, 'rgba(122,52,4,.94)');
    text('✦  LANTERN CHAIN ×' + d.chain + '  ·  NEXT +' + chainBonus() + '  ✦',
         640, 447, 19, '#fff3d0', 'center', SANS, 800, 1);
  } else {
    shadowText(G.place.toUpperCase() + '   ·   TURN ' + d.turn, 640, 444, 13.5, '#c9d4f2', 'center', SANS, 800, 3, 8);
  }
  /* the chain itself, strung across the felt as lit lanterns */
  ctx.save();
  ctx.strokeStyle = 'rgba(240,199,110,.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(452, 472);
  ctx.quadraticCurveTo(640, 508, 828, 472); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const t = i / 6, x = lerp(472, 808, t);
    const y = 476 + Math.sin(t * Math.PI) * 17 + 12;
    const lit = i < d.chain;
    ctx.strokeStyle = 'rgba(240,199,110,.65)';
    ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 8); ctx.stroke();
    if (lit) orb(x, y, 21, '#8a4d05', '#ffb02e', '+2', 15, '#fff3d0');
    else {
      ctx.beginPath(); ctx.ellipse(x, y, 10, 13, 0, 0, 7);
      ctx.fillStyle = 'rgba(16,24,52,.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(190,205,240,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  ctx.restore();

  /* --- energy, piles, end turn --- */
  orb(96, 622, 47, '#8a4d05', '#f0a83c', d.energy + '', 46, '#fff3d0');
  text('ENERGY', 96, 686, 12, '#ffd873', 'center', SANS, 800, 3);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(66 + i * 20, 708, 6.5, 0, 7);
    ctx.fillStyle = i < d.energy ? '#ffd873' : 'rgba(170,185,225,.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,170,.7)'; ctx.lineWidth = 1; ctx.stroke();
  }
  panel(30, 736, 104, 34, 17); text('DRAW  ' + d.draw.length, 82, 754, 14, PALE, 'center', SANS, 800, .5);
  button(1096, 586, 162, 62, 'END TURN ▸', endTurn, { primary: true, size: 18, spacing: 1.5, serif: true });
  text('Space', 1177, 664, 12, '#aebbe0', 'center', SANS, 700, 1.5);
  panel(1146, 736, 116, 34, 17); text('DISCARD  ' + d.discard.length, 1204, 754, 13.5, PALE, 'center', SANS, 800, .5);

  /* --- your hand --- */
  const n = d.hand.length;
  const spacing = n > 6 ? 128 : n > 5 ? 155 : 174;
  const scale = n > 6 ? .92 : n > 5 ? .97 : 1.14;
  let hovered = -1;
  const spots = d.hand.map((inst, i) => {
    const t = i - (n - 1) / 2;
    return { x: 640 + t * spacing, y: 648 + Math.abs(t) * 10, rot: t * .04, t };
  });
  spots.forEach((s, i) => {
    if (Math.abs(mouse.x - s.x) < CARD_W * scale / 2 && Math.abs(mouse.y - s.y) < CARD_H * scale / 2) hovered = i;
  });
  const order = spots.map((s, i) => i).sort((a, b) => (a === hovered) - (b === hovered));
  for (const i of order) {
    const inst = d.hand[i], card = CARD_BY_ID[inst.id], s = spots[i];
    const lift = i === hovered && !FROZEN ? 46 : 0;
    const playable = card.cost <= d.energy;
    const box = drawCard(inst, s.x, s.y - lift, {
      scale: i === hovered && !FROZEN ? scale * 1.09 : scale,
      rot: i === hovered ? 0 : s.rot,
      glow: playable,
      dim: !playable,
    });
    buttons.push({ x: box.x + 14, y: box.y, w: box.w - 28, h: box.h, onClick: () => playCard(i), card: true });
    if (playable && card.suit === d.favoured)
      shadowText('✦', s.x, s.y - lift - CARD_H * scale / 2 - 12, 20, fav.rim, 'center', SERIF, 700, 0, 8);
  }
  if (!n && !d.busy) shadowText('Your hand is empty — end the turn.', 640, 640, 20, PALE, 'center', SERIF, 400, 0, 10);
  hud();
}

/* ---------- the voyage map ---------- */
function drawMap() {
  cover(ART.islands, 0, 0, W, H);
  ctx.fillStyle = 'rgba(7,10,30,.20)'; ctx.fillRect(0, 0, W, H);
  shade(800, 640, .82, 0);
  /* the road, in lantern-light */
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < ROUTE.length - 1; i++) {
    for (const a of ROUTE[i]) for (const b of ROUTE[i + 1]) {
      const done = i < G.night - 0 && G.visited.includes(a);
      const live = i === G.night - 1 || (G.night === 0 && i === 0);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 46, b.x, b.y);
      ctx.strokeStyle = 'rgba(6,9,26,.55)'; ctx.lineWidth = 7; ctx.setLineDash([]); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 46, b.x, b.y);
      ctx.strokeStyle = done ? '#58e0c0' : live ? '#ffd873' : 'rgba(230,238,255,.62)';
      ctx.lineWidth = live || done ? 3.4 : 2.4;
      ctx.setLineDash([1, 11]); ctx.stroke();
    }
  }
  ctx.restore(); ctx.setLineDash([]);
  ROUTE.forEach((stage, i) => stage.forEach(node => {
    const st = NODE_STYLE[node.kind];
    const open = i === G.night, done = G.visited.includes(node);
    const pulse = open && !FROZEN ? Math.sin(clock * 3.2) * 3 : 0;
    const r = (node.kind === 'boss' ? 38 : node.kind === 'elite' ? 30 : 27) + pulse;
    if (open) {
      ctx.beginPath(); ctx.arc(node.x, node.y, r + 13, 0, 7);
      ctx.strokeStyle = 'rgba(255,216,115,.85)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.save();
    ctx.shadowColor = open ? st.colour : 'rgba(0,0,0,.6)'; ctx.shadowBlur = open ? 30 : 14; ctx.shadowOffsetY = 4;
    ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, 7);
    const g = ctx.createRadialGradient(node.x - 8, node.y - 10, 4, node.x, node.y, r);
    g.addColorStop(0, done ? '#1d5a50' : '#2a3568'); g.addColorStop(1, '#0b1030');
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, 7);
    ctx.strokeStyle = done ? '#58e0c0' : st.colour; ctx.lineWidth = open ? 3.4 : 2.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(node.x, node.y, r - 5, 0, 7);
    ctx.strokeStyle = 'rgba(240,199,110,.4)'; ctx.lineWidth = 1; ctx.stroke();
    text(done ? '✓' : st.glyph, node.x, node.y + 1, node.kind === 'boss' ? 34 : 25,
         done ? '#58e0c0' : st.colour, 'center', SERIF, 700);
    /* name plate under every harbour */
    const label = node.place, w = Math.max(104, label.length * 8.6 + 22);
    rr(node.x - w / 2, node.y + r + 9, w, 40, 10);
    ctx.fillStyle = open ? 'rgba(20,16,8,.94)' : 'rgba(8,11,30,.88)'; ctx.fill();
    ctx.strokeStyle = open ? '#ffd873' : 'rgba(240,199,110,.5)'; ctx.lineWidth = open ? 1.8 : 1.1; ctx.stroke();
    text(label, node.x, node.y + r + 23, 14, open ? '#ffe2a8' : PALE, 'center', SERIF, 700);
    text('NIGHT ' + (i + 1) + ' · ' + st.label, node.x, node.y + r + 40, 10, st.colour, 'center', SANS, 800, 1.6);
    if (open) buttons.push({ x: node.x - 62, y: node.y - 48, w: 124, h: 128, onClick: () => enterNode(node) });
  }));
  /* where the caravan rides at anchor */
  const anchor = G.visited[G.visited.length - 1] || { x: 66, y: 330 };
  ctx.save(); ctx.translate(anchor.x - 6, anchor.y - 74 + (FROZEN ? 0 : Math.sin(clock * 1.6) * 4));
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.ellipse(0, 0, 44, 30, 0, 0, 7); ctx.clip();
  cover(ART.ship, -58, -42, 116, 84); ctx.restore();
  ctx.beginPath(); ctx.ellipse(anchor.x - 6, anchor.y - 74, 44, 30, 0, 0, 7);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();

  shadowText('THE VOYAGE', 640, 96, 40, '#ffe2a8', 'center', SERIF, 700, 8, 16);
  shadowText(G.night >= ROUTE.length ? 'The sky is quiet at last.'
             : ROUTE[G.night].length > 1 ? 'Two harbours tonight, Captain. Choose one.'
             : 'One road through the clouds tonight.',
             640, 132, 17, '#e6ecff', 'center', SERIF, 400, 0, 10);
  /* caravan tray: deck, relics, and the cards you are carrying */
  panel(24, 676, 1232, 112, 18, 'rgba(8,11,30,.9)');
  text('YOUR CARAVAN', 52, 700, 12.5, '#aebbe0', 'left', SANS, 800, 3);
  text(G.deck.length + ' cards  ·  ' + G.relics.length + ' relics  ·  best chain ×' + G.bestChain,
       52, 728, 16, PALE, 'left', SERIF, 700);
  relicRow(70, 762, G.relics, 15);
  text('◎ ' + G.gold, 52 + G.relics.length * 42 + 34, 763, 17, '#ffd873', 'left', SANS, 800);
  const show = G.deck.slice(-7);
  show.forEach((inst, i) => drawCard(inst, 560 + i * 92, 732, { scale: .42, rot: (i - 3) * .05 }));
  hud();
}

/* ---------- spoils, markets, rests ---------- */
function sceneHead(title, sub, colour = '#ffe2a8') {
  shadowText(title, W/2, 104, 46, colour, 'center', SERIF, 700, 6, 18);
  shadowText(sub, W/2, 146, 18, '#e6ecff', 'center', SERIF, 400, 0, 10);
  ctx.strokeStyle = 'rgba(240,199,110,.8)'; ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(W/2 + s * 70, 172); ctx.lineTo(W/2 + s * 260, 172); ctx.stroke();
  }
  diamond(W/2, 172, 10, GOLD);
}
function drawReward() {
  cover(ART.ship, 0, 0, W, H);
  ctx.fillStyle = 'rgba(7,10,30,.58)'; ctx.fillRect(0, 0, W, H);
  sceneHead('DUEL WON', G.place + ' bows to the caravan.  ◎ +' + (G.lastGold || 0) + ' gold — and one card, Captain.');
  G.offer.forEach((inst, i) => {
    const x = 340 + i * 300, hot = Math.abs(mouse.x - x) < 120 && Math.abs(mouse.y - 420) < 170;
    ctx.save(); ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.ellipse(x, 596, 118, 20, 0, 0, 7);
    ctx.fillStyle = 'rgba(255,200,90,.22)'; ctx.fill(); ctx.restore();
    drawCard(inst, x, 416 - (hot && !FROZEN ? 14 : 0), { scale: 1.24, glow: true });
    const card = CARD_BY_ID[inst.id];
    shadowText('“' + card.flavour + '”', x, 622, 14.5, '#d7def5', 'center', SERIF, 400, 0, 8);
    buttons.push({ x: x - 112, y: 256, w: 224, h: 330, onClick: () => {
      G.deck.push(inst); sfx.coin(); burst(x, 400, SUITS[card.suit].rim, 50); leaveNode();
    }});
  });
  button(530, 680, 220, 50, 'TAKE NONE  ·  ◎ +25', () => { G.gold += 25; leaveNode(); }, { size: 15 });
  hud();
}
function drawMarket() {
  cover(ART.ship, 0, 0, W, H);
  ctx.fillStyle = 'rgba(10,7,30,.66)'; ctx.fillRect(0, 0, W, H);
  portrait(1, 36, 92, 238, 430, '#c4a4ff');
  panel(28, 512, 254, 118, 15, 'rgba(16,10,38,.94)', 'rgba(196,164,255,.8)');
  text('VESPER’S STALL', 155, 536, 17, '#e2d4ff', 'center', SERIF, 700, 1.5);
  wrap('“Moonlight, slightly used. Cards, barely cursed. Almost honest prices.”', 30)
    .slice(0, 3).forEach((l, i) => text(l, 155, 568 + i * 19, 13.5, '#cdbcf0', 'center', SERIF, 400));
  shadowText('THE NIGHT MARKET', 790, 100, 42, '#ffe2a8', 'center', SERIF, 700, 5, 16);
  shadowText(G.place + '   ·   you carry  ◎ ' + G.gold + ' gold', 790, 140, 17, '#e6ecff', 'center', SERIF, 400, 0, 10);
  G.shop.cards.forEach((item, i) => {
    const x = 428 + i * 222;
    if (item.sold) {
      ctx.save(); ctx.globalAlpha = .35; drawCardBack(x, 340, 1.08, .04); ctx.restore();
      shadowText('SOLD', x, 340, 30, '#ffd873', 'center', SERIF, 700, 4, 12);
      return;
    }
    const afford = G.gold >= item.price;
    drawCard(item.inst, x, 338, { scale: 1.17, price: item.price, dim: !afford, glow: afford });
    buttons.push({ x: x - 98, y: 200, w: 196, h: 290, onClick: () => {
      if (G.gold < item.price) return floater(x, 180, 'Not enough gold', '#ff9a8a', 19);
      G.gold -= item.price; item.sold = true; G.deck.push(item.inst); sfx.coin(); burst(x, 340, '#ffd873', 40);
    }});
  });
  /* relic, tea, and a card burned politely away */
  const relic = G.shop.relic;
  panel(330, 540, 880, 128, 18);
  if (relic && !G.shop.relicSold) {
    orb(396, 604, 34, '#2c1854', '#a678ff', relic.glyph, 32);
    text(relic.name.toUpperCase(), 448, 582, 16, '#ffe2a8', 'left', SANS, 800, 1);
    text(relic.text, 448, 608, 14.5, '#d7def5', 'left', SANS, 600);
    button(448, 622, 132, 36, 'BUY  ◎ 140', () => {
      if (G.gold < 140) return floater(520, 520, 'Not enough gold', '#ff9a8a', 19);
      G.gold -= 140; G.shop.relicSold = true; G.relics.push(relic.id); sfx.coin();
    }, { size: 13.5 });
  } else text(relic ? 'The relic is yours.' : 'No relics left in the sky.', 500, 604, 16, '#aebbe0', 'center', SERIF, 400);
  ctx.strokeStyle = 'rgba(240,199,110,.3)';
  ctx.beginPath(); ctx.moveTo(730, 562); ctx.lineTo(730, 646); ctx.stroke();
  orb(786, 604, 34, '#14401f', '#58c96b', '♥', 30);
  text('HUNDRED-YEAR TEA', 838, 582, 16, '#ffe2a8', 'left', SANS, 800, 1);
  text(G.shop.healed ? 'The pot is empty.' : 'Heal 18, and hear one secret.', 838, 608, 14.5, '#d7def5', 'left', SANS, 600);
  if (!G.shop.healed) button(838, 622, 132, 36, 'DRINK  ◎ 55', () => {
    if (G.gold < 55) return floater(900, 520, 'Not enough gold', '#ff9a8a', 19);
    G.gold -= 55; G.shop.healed = true; G.hp = Math.min(G.maxHp, G.hp + 18); sfx.coin();
  }, { size: 13.5 });
  button(1010, 690, 220, 54, 'SAIL ON ▸', leaveNode, { primary: true, size: 17, serif: true });
  hud();
}
function drawRest() {
  cover(ART.islands, 0, 0, W, H);
  ctx.fillStyle = 'rgba(7,10,30,.5)'; ctx.fillRect(0, 0, W, H);
  sceneHead('A QUIET HARBOUR', G.place + '. The lanterns are low, the tea is hot. Choose one kindness.');
  const options = [
    { glyph:'☾', title:'SLEEP UNDER THE SAILS', body:'Heal ' + Math.round(G.maxHp * .32) + ' — the crew\ntakes the watch.', art:2,
      go: () => { G.hp = Math.min(G.maxHp, G.hp + Math.round(G.maxHp * .32)); leaveNode(); } },
    { glyph:'✦', title:'GILD A CARD', body:'Upgrade a random card:\n+3 to its numbers, forever.', art:6,
      go: () => { const c = pick(G.deck.filter(v => !v.up)) || G.deck[0]; c.up = true; leaveNode(); } },
    { glyph:'◎', title:'TELL THE STORY', body:'The harbour pays ◎ 70\nfor the whale parts.', art:11,
      go: () => { G.gold += 70; sfx.coin(); leaveNode(); } },
  ];
  options.forEach((o, i) => {
    const x = 168 + i * 330;
    panel(x, 232, 296, 392, 20);
    ctx.save(); rr(x + 16, 248, 264, 196, 13); ctx.clip();
    sheetCell(ART.cards, 4, 3, o.art, x + 16, 248, 264, 196, .4); ctx.restore();
    rr(x + 16, 248, 264, 196, 13); ctx.strokeStyle = 'rgba(255,226,160,.9)'; ctx.lineWidth = 1.6; ctx.stroke();
    orb(x + 148, 444, 27, '#16265c', '#3c5aa8', o.glyph, 26);
    text(o.title, x + 148, 492, 17, '#ffe2a8', 'center', SANS, 800, 1);
    o.body.split('\n').forEach((l, j) => text(l, x + 148, 528 + j * 22, 15.5, '#d7def5', 'center', SERIF, 400));
    buttons.push({ x, y: 232, w: 296, h: 392, onClick: o.go });
  });
  hud();
}

/* ---------- the chronicle: a win, or a loss, written down ---------- */
function drawEnd() {
  const won = G.won;
  /* the whale fills the sky either way */
  sheetCell(ART.cast, 3, 2, 5, 0, 0, W, H, .5);
  ctx.fillStyle = won ? 'rgba(7,10,30,.34)' : 'rgba(10,6,26,.68)'; ctx.fillRect(0, 0, W, H);
  shade(0, 260, .72, 0); shade(800, 520, .88, 0);
  text(won ? '✦   THE EIGHTH NIGHT   ✦' : '☾   THE VOYAGE ENDS   ☾', W/2, 56, 14.5, '#ffe2a8', 'center', SANS, 800, 5);
  const g = ctx.createLinearGradient(0, 66, 0, 168);
  if (won) { g.addColorStop(0, '#fff6d8'); g.addColorStop(.5, '#ffd873'); g.addColorStop(1, '#e8a83c'); }
  else { g.addColorStop(0, '#e6ecff'); g.addColorStop(.5, '#a8c8ff'); g.addColorStop(1, '#6f86c8'); }
  ctx.save();
  ctx.shadowColor = 'rgba(3,5,20,.95)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 5;
  ctx.font = '700 96px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = '10px'; } catch (e) {}
  ctx.strokeStyle = 'rgba(30,20,4,.9)'; ctx.lineWidth = 5;
  ctx.strokeText(won ? 'VICTORY' : 'DEFEAT', W/2, 122);
  ctx.fillStyle = g; ctx.fillText(won ? 'VICTORY' : 'DEFEAT', W/2, 122);
  ctx.restore(); try { ctx.letterSpacing = '0px'; } catch (e) {}
  shadowText(won ? 'The Starfall Whale bows its great head, and every lantern in the sky answers.'
                 : 'The caravan drifts home on a slow wind. The markets will still be there tomorrow.',
             W/2, 192, 19, '#f7ead0', 'center', SERIF, 400, 0, 12);
  /* winner and loser, side by side in the chronicle */
  const sides = [
    { x: 64, cast: 0, name: 'CAPTAIN MISO', verdict: won ? '✦  VICTOR' : 'DEFEATED',
      colour: won ? '#ffd873' : '#a8c8ff', hp: Math.max(0, G.hp) + ' / ' + G.maxHp, frac: G.hp / G.maxHp },
    { x: 1016, cast: 5, name: 'THE STARFALL WHALE', verdict: won ? 'DEFEATED' : '♛  STILL DREAMING',
      colour: won ? '#a8c8ff' : '#ff9ab0', hp: won ? '0 / 148' : '148 / 148', frac: won ? 0 : 1 },
  ];
  sides.forEach(s => {
    portrait(s.cast, s.x, 232, 200, 300, s.colour);
    panel(s.x - 8, 522, 216, 84, 14);
    text(s.name, s.x + 100, 542, s.name.length > 15 ? 13.5 : 15.5, PALE, 'center', SERIF, 700, .8);
    text(s.verdict, s.x + 100, 566, 15, s.colour, 'center', SANS, 800, 2);
    bar(s.x + 14, 580, 172, 18, s.frac, '#c62f4a', '#ff7a8a', '♥ ' + s.hp);
  });
  shadowText('⚔', 640, 372, 44, 'rgba(255,226,168,.9)', 'center', SERIF, 700, 0, 14);
  /* the numbers a captain is remembered by */
  panel(372, 228, 536, 268, 20, 'rgba(8,11,30,.9)');
  text('THE CAPTAIN’S CHRONICLE', 640, 262, 15, '#aebbe0', 'center', SANS, 800, 3.5);
  shadowText(G.score.toLocaleString('en-US'), 640, 310, 58, '#ffd873', 'center', SERIF, 700, 0, 14);
  text('FINAL SCORE   ·   SEED ' + G.seed, 640, 350, 12, '#aebbe0', 'center', SANS, 800, 3);
  const stats = [
    ['Nights sailed', Math.min(8, G.night + (won ? 1 : 0)) + ' / 8'],
    ['Duels won', G.duelsWon], ['Cards played', G.cardsPlayed],
    ['Best lantern chain', '×' + G.bestChain], ['Deck', G.deck.length + ' cards'],
    ['Gold in the hold', '◎ ' + G.gold],
  ];
  stats.forEach(([k, v], i) => {
    const x = 448 + (i % 3) * 192, y = 396 + Math.floor(i / 3) * 58;
    text(String(v), x, y, 24, '#f7ead0', 'center', SERIF, 700);
    text(k.toUpperCase(), x, y + 24, 9.5, '#93a3cc', 'center', SANS, 800, 1.2);
  });
  relicRow(640 - (G.relics.length - 1) * 21, 508, G.relics, 16);
  /* the deck that did it */
  text('THE DECK THAT SAILED', 640, 546, 12.5, '#aebbe0', 'center', SANS, 800, 3.5);
  const show = G.deck.slice(-6);
  show.forEach((inst, i) => {
    const t = i - (show.length - 1) / 2;
    drawCard(inst, 640 + t * 118, 650 + Math.abs(t) * 8, { scale: .8, rot: t * .06, glow: Math.abs(t) < 1 });
  });
  button(330, 748, 290, 46, '✦  SAIL AGAIN', () => { newVoyage((Math.random() * 90000 + 1000) | 0); screen = 'map'; },
         { primary: true, size: 17, serif: true, spacing: 2.5 });
  if (won) button(660, 748, 290, 46, '∞  ENDLESS VOYAGE', () => {
    G.loop = (G.loop || 0) + 1; G.mode = 'endless'; G.night = 0; G.visited = [];
    G.hp = G.maxHp; screen = 'map'; sfx.win();
  }, { size: 16, serif: true, spacing: 2 });
  vignette(.3);
}

/* ---------- overlays ---------- */
function drawHelp() {
  ctx.fillStyle = 'rgba(4,6,18,.78)'; ctx.fillRect(0, 0, W, H);
  panel(240, 78, 800, 644, 22, 'rgba(10,14,38,.97)');
  text('HOW TO SAIL', 640, 126, 34, '#ffe2a8', 'center', SERIF, 700, 5);
  const rows = [
    ['✦', 'The Lantern Chain', 'Each turn the moon favours one suit. Play favoured cards — or keep\nmatching the last suit — and every lantern you light adds +2 to the\nnext card. A chain of four turns a lantern into a comet.'],
    ['⚔', 'Read the rival', 'Their next move is always shown, damage and all. Block it, frost it\nweaker, or finish them first. Burn ticks, Vulnerable multiplies.'],
    ['☾', 'Eight nights', 'Duels, markets and quiet harbours, with a choice of harbours on\nsome nights. Elites pay better and hit harder. The whale is waiting.'],
    ['◎', 'Build the deck', 'Win cards, buy relics, gild favourites at rest. 32 cards × gilded forms\n= 64 card forms, four suits, six relics, three modes, endless seeds.'],
    ['★', 'Keywords & honours', 'Burn · Frost · Vulnerable · Block · Strength. Earn honours: Chain ×5,\nWhale Waker, Rich Captain, Untouched, Boss Rush Champion.'],
    ['⌨', 'Controls', 'Click cards, or press 1–7. Space ends the turn. D deck · H help ·\nM mute. ?seed=1234 replays a voyage exactly.'],
  ];
  rows.forEach(([glyph, title, body], i) => {
    const y = 188 + i * 79;
    orb(330, y + 18, 27, '#16265c', '#3c5aa8', glyph, 25);
    text(title.toUpperCase(), 384, y, 17, '#ffe2a8', 'left', SANS, 800, 1.5);
    body.split('\n').forEach((l, j) => text(l, 384, y + 28 + j * 21, 15, '#d7def5', 'left', SANS, 600));
  });
  button(530, 656, 220, 46, 'BACK TO THE SKY', () => overlay = null, { primary: true, size: 14.5 });
}
function drawDeck() {
  ctx.fillStyle = 'rgba(4,6,18,.84)'; ctx.fillRect(0, 0, W, H);
  shadowText('YOUR DECK  ·  ' + G.deck.length + ' CARDS', W/2, 58, 32, '#ffe2a8', 'center', SERIF, 700, 4, 14);
  const per = 8, scale = G.deck.length > 16 ? .72 : .82;
  G.deck.forEach((inst, i) => {
    const col = i % per, row = Math.floor(i / per);
    drawCard(inst, 110 + col * 152, 218 + row * 224, { scale });
  });
  relicRow(640 - (G.relics.length - 1) * 24, 742, G.relics, 18);
  button(1080, 722, 160, 46, 'CLOSE', () => overlay = null, { primary: true, size: 15 });
  buttons.push({ x: 0, y: 0, w: 0, h: 0, onClick: () => {} });
}
function drawFx() {
  if (flash && clock - flash.at < .35) {
    ctx.fillStyle = 'rgba(' + flash.colour + ',' + (.22 * (1 - (clock - flash.at) / .35)) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  sparks = sparks.filter(s => clock - s.born < s.life);
  for (const s of sparks) {
    const t = clock - s.born;
    ctx.save(); ctx.globalAlpha = 1 - t / s.life;
    ctx.shadowColor = s.colour; ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(s.x + s.vx * t, s.y + s.vy * t + 190 * t * t, s.r, 0, 7);
    ctx.fillStyle = s.colour; ctx.fill(); ctx.restore();
  }
  floaters = floaters.filter(f => clock - f.born < 1.7);
  for (const f of floaters) {
    const t = clock - f.born;
    ctx.save();
    ctx.globalAlpha = t < .12 ? t / .12 : clamp(1.7 - t, 0, 1);
    const pop = 1 + Math.max(0, .35 - t * 1.6);
    shadowText(f.str, f.x, f.y - t * 46, f.size * pop, f.colour, 'center', SERIF, 700, 0, 12);
    ctx.restore();
  }
  /* drifting lantern motes, always */
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const x = ((i * 173.3 + clock * (6 + i % 5 * 3)) % (W + 60)) - 30;
    const y = (i * 97.7) % H + Math.sin(clock * .8 + i) * 14;
    ctx.globalAlpha = .25 + (i % 4) * .14;
    ctx.shadowColor = '#ffcf7a'; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + i % 3, 0, 7);
    ctx.fillStyle = '#ffd98a'; ctx.fill();
  }
  ctx.restore();
}

/* ---------- a voyage already under way (deep links & the cover) ---------- */
function seasonedVoyage() {
  newVoyage(20261218);
  G.hp = 58; G.gold = 264; G.score = 2850; G.bestChain = 4; G.duelsWon = 3; G.cardsPlayed = 41;
  G.relics = ['compass', 'kettle', 'pearl', 'seed'];
  G.deck.push(...['maple-phoenix','storm-shoal','clockwork-owl','aurora-stag','vine-dragon','star-cat']
    .map((id, i) => ({ id, up: i === 4 })));
}
function openScreen(name) {
  if (name === 'duel' || name === 'boss') {
    seasonedVoyage(); G.night = name === 'boss' ? 7 : 5;
    G.visited = ROUTE.slice(0, G.night).map(s => s[0]);
    startDuel(name === 'boss' ? 4 : 3, name === 'boss' ? 'boss' : 'elite',
              name === 'boss' ? 'The Starfall' : 'Aurora Peak');
    const d = G.duel;
    d.hp = name === 'boss' ? 86 : 34; d.turn = 4; d.energy = 3; d.blockP = 14; d.strengthP = 1;
    d.burn = 5; d.frost = 1; d.vuln = 2; d.chain = 5; d.lastSuit = 'tide'; d.favoured = 'tide';
    d.moveIdx = 0; d.enemyHand = 4;
    d.hand = ['aurora-stag','storm-shoal','maple-phoenix','star-cat','vine-dragon']
      .map((id, i) => ({ id, up: i === 4 }));
    d.draw = G.deck.slice(0, 7); d.discard = G.deck.slice(7, 12);
    d.played = { inst: { id: 'lightning-koi', up: false }, at: clock };
    d.log = ['MOON PRINCESS — Petal Feint'];
    floater(1146, 232, '−38', '#ffdf9a', 56);
    burst(1140, 290, '#6fe3f0', 34);
  } else if (name === 'map') {
    seasonedVoyage(); G.night = 3;
    G.visited = [ROUTE[0][0], ROUTE[1][0], ROUTE[2][0]];
    screen = 'map';
  } else if (name === 'market') {
    seasonedVoyage(); G.night = 4; enterNode(ROUTE[4][0]);
    G.shop.cards = ['sun-beetle','star-cat','aurora-stag','gilded-hour']
      .map((id, i) => ({ inst: { id, up: i === 1 }, price: [150, 150, 135, 120][i], sold: false }));
  } else if (name === 'reward') {
    seasonedVoyage(); G.place = 'Storm Reef'; G.lastGold = 82;
    G.offer = ['maple-phoenix','star-cat','sun-beetle'].map(id => ({ id, up: false }));
    screen = 'reward';
  } else if (name === 'victory' || name === 'defeat') {
    seasonedVoyage();
    G.night = 7; G.hp = name === 'victory' ? 41 : 0; G.gold = 318; G.score = 6940;
    G.duelsWon = 6; G.cardsPlayed = 87; G.bestChain = 5;
    G.relics = ['compass', 'kettle', 'pearl', 'seed', 'gear'];
    G.won = name === 'victory';
    G.score += Math.max(0, G.hp) * 12 + G.bestChain * 120;
    screen = 'end';
  }
}

function drawCollection() {
  ctx.fillStyle = 'rgba(4,6,18,.92)'; ctx.fillRect(0, 0, W, H);
  shadowText('THE CARAVAN COLLECTION', 640, 44, 34, '#ffe9b8', 'center', SERIF, 800, 4, 12);
  text('32 cards  ·  4 suits  ·  6 relics  ·  every card can be gilded (+)', 640, 76, 15, '#aebbe0', 'center', SANS, 700, 1);
  CARDS.forEach((card, i) => {
    const x = 108 + (i % 8) * 152, y = 196 + Math.floor(i / 8) * 162;
    drawCard({ id: card.id, up: false }, x, y, { scale: .6, glow: card.rarity === 'rare' });
  });
  button(540, 742, 200, 44, 'CLOSE  ✕', () => { overlay = null; }, { primary: true, size: 15, spacing: 2 });
}

/* ---------- input and the loop ---------- */
function toStage(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', e => mouse = toStage(e));
canvas.addEventListener('click', e => {
  const p = toStage(e);
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) { b.onClick(); return; }
  }
});
addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') muted = !muted;
  else if (e.key === 'h' || e.key === 'H') overlay = overlay === 'help' ? null : 'help';
  else if (e.key === 'd' || e.key === 'D') overlay = overlay === 'deck' ? null : 'deck';
  else if (e.key === 'Escape') overlay = null;
  else if (overlay) return;
  else if (e.code === 'Space') { e.preventDefault(); if (screen === 'duel') endTurn(); }
  else if (/^[1-8]$/.test(e.key) && screen === 'duel') playCard(+e.key - 1);
  else if (e.key === 'Enter' && screen === 'title') { newVoyage(G.seed); screen = 'map'; }
});

newVoyage(+(params.get('seed') || 20261218));
if (params.get('screen')) openScreen(params.get('screen'));
let started = performance.now();
function frame(now) {
  clock = FROZEN ? 3.2 : (now - started) / 1000;
  buttons = [];
  ctx.save();
  if (shake > .3 && !FROZEN) {
    ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    shake *= .82;
  }
  ctx.fillStyle = '#070b1d'; ctx.fillRect(-30, -30, W + 60, H + 60);
  ({ title: drawTitle, map: drawMap, duel: drawDuel, reward: drawReward,
     market: drawMarket, rest: drawRest, end: drawEnd })[screen]();
  ctx.restore();
  drawFx();
  if (overlay) { buttons = [];
    if (overlay === 'help') drawHelp();
    else if (overlay === 'collection') drawCollection();
    else drawDeck(); }
  if (artReady < 4 && !FROZEN) {
    ctx.fillStyle = 'rgba(5,8,22,.55)'; ctx.fillRect(0, 0, W, H);
    shadowText('☾  raising the lanterns…', W/2, H/2, 24, '#ffe2a8', 'center', SERIF, 400, 2, 12);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
