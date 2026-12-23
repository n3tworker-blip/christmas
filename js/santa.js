// The puzzle round's picture: Santa at a holiday table, putting the jigsaw together.
// Everything is drawn here in SVG and canvas. All positions are in a 1600 x 800 space;
// CSS turns one unit into var(--u) pixels, so the scene stays sharp at any size.
import { COLS, ROWS, PIECES, cutPieces, outlinePath, placementOrder, piecesShown, seeded } from './puzzle.js';

const BOARD = { x: 36, y: 70, w: 920, h: 690 };
const CELL = BOARD.w / COLS;
const SHARP = 1440 / BOARD.w;    // canvas pixels per unit
const SPAN = CELL * 1.6;         // a piece with room for its tabs
const SHOULDER = { x: 1140, y: 300 };
const REST = { x: 1030, y: 500, grip: 100 };
const PILE_SCALE = 0.5;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const f = (n) => n.toFixed(1);

// ---------- Artwork ----------

const layer = (name, body) =>
  `<svg class="layer ${name}" viewBox="0 0 1600 800" aria-hidden="true">${body}</svg>`;

/** A sprig of fir: a curved stem with layers of needles. */
function sprig(x, y, angle, length, random) {
  const shades = ['#16402c', '#1f5a3b', '#2f7a4c', '#4c9a63'];
  let needles = '';
  const branch = (bx, by, turn, len) => {
    const at = (d, side) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return [bx + d * c - side * s, by + d * s + side * c];
    };
    const [ex, ey] = at(len, 0);
    needles += `<path d="M${f(bx)} ${f(by)}L${f(ex)} ${f(ey)}" stroke="#5b4027" stroke-width="4"/>`;
    for (let layerNo = 0; layerNo < 4; layerNo++) {
      let d = '';
      for (let p = 0; p < len; p += 4.2) {
        for (const side of [-1, 1]) {
          const reach = (26 - layerNo * 3) * (1 - 0.55 * (p / len)) * (0.8 + random() * 0.4);
          const [ax, ay] = at(p, 0);
          const [tx, ty] = at(p + reach * (0.65 + random() * 0.3), side * reach * (1 - layerNo * 0.2));
          d += `M${f(ax)} ${f(ay)}L${f(tx)} ${f(ty)}`;
        }
      }
      needles += `<path d="${d}" stroke="${shades[layerNo]}" stroke-width="${2.6 - layerNo * 0.35}"/>`;
    }
  };
  for (const [from, turn, size] of [[0.12, -0.75, 0.5], [0.2, 0.7, 0.55], [0.45, -0.6, 0.42], [0.5, 0.65, 0.38]]) {
    branch(x + Math.cos(angle) * length * from, y + Math.sin(angle) * length * from, angle + turn, length * size);
  }
  branch(x, y, angle, length);
  return `<g fill="none" stroke-linecap="round" filter="url(#tShadow)">${needles}</g>`;
}

const berry = (x, y, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#tBerry)" filter="url(#tShadow)"/>`;

function room() {
  const random = seeded(7);
  const colors = ['#ffd27a', '#ff9d5c', '#ff6b57', '#8fd6a0', '#ffe7b0'];
  let lights = '';
  for (let i = 0; i < 70; i++) {
    const x = 860 + random() * 1100;
    lights += `<circle cx="${f(x)}" cy="${f(-420 + random() * 900)}" r="${f(7 + random() * 17)}" fill="${colors[i % 5]}" opacity="${f(0.25 + random() * 0.45)}"/>`;
  }
  return layer('room', `<defs>
    <radialGradient id="rWall" cx=".55" cy=".35" r=".75"><stop offset="0" stop-color="#8a4a2a"/><stop offset=".5" stop-color="#4c2a1f"/><stop offset="1" stop-color="#1f1614"/></radialGradient>
    <linearGradient id="rChair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f7a5c"/><stop offset="1" stop-color="#143528"/></linearGradient>
    <filter id="rBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="rSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5"/></filter></defs>
    <rect x="-1500" y="-1500" width="4600" height="3800" fill="url(#rWall)"/>
    <g filter="url(#rBlur)">${lights}</g>
    <g filter="url(#rSoft)"><path d="M1085 420C1040 200 1060 30 1130 -30C1210 -85 1440 -80 1520 -10C1600 60 1610 260 1590 520Z" fill="url(#rChair)"/>
    <path d="M1118 400C1080 200 1095 60 1155 10C1230 -35 1420 -30 1490 30C1555 90 1562 260 1548 480" fill="none" stroke="#c9a04e" stroke-width="5" stroke-dasharray="2 15" stroke-linecap="round"/></g>`);
}

function table() {
  const random = seeded(21);
  let seams = '';
  for (let y = -10; y < 2200; y += 118) seams += `<path d="M-800 ${y}H2000" stroke="#2c1408" stroke-width="3" opacity=".6"/><path d="M-800 ${y + 3}H2000" stroke="#f0b87a" stroke-width="1.5" opacity=".28"/>`;
  const edge = 'cx="560" cy="1056" rx="1250" ry="1090"';
  const cookie = (x, y, r) => {
    let chips = '';
    for (let i = 0; i < 9; i++) {
      const [a, d] = [random() * 6.3, Math.sqrt(random()) * r * 0.74];
      chips += `<circle cx="${f(x + Math.cos(a) * d)}" cy="${f(y + Math.sin(a) * d)}" r="${f(3 + random() * 2.5)}" fill="#4a2413"/>`;
    }
    return `<g filter="url(#tShadow)"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#tCookie)"/>${chips}</g>`;
  };
  return layer('table', `<defs>
    <clipPath id="tClip"><ellipse ${edge}/></clipPath>
    <linearGradient id="tWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d5128"/><stop offset=".55" stop-color="#a5632f"/><stop offset="1" stop-color="#7a4321"/></linearGradient>
    <filter id="tGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".0035 .085" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .16  0 0 0 0 .06  0 0 0 0 .02  2.4 0 0 0 -.92"/></filter>
    <filter id="tFelt" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 .05  0 0 0 0 .02  .9 0 0 0 -.28"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <filter id="tShadow" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="5" dy="8" stdDeviation="6" flood-color="#1a0a03" flood-opacity=".6"/></filter>
    <filter id="tBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
    <radialGradient id="tLight" gradientUnits="userSpaceOnUse" cx="700" cy="330" r="1150"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".34"/><stop offset=".5" stop-color="#ffb466" stop-opacity=".05"/><stop offset="1" stop-color="#120500" stop-opacity=".6"/></radialGradient>
    <linearGradient id="tMat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#23614a"/><stop offset="1" stop-color="#123c2d"/></linearGradient>
    <radialGradient id="tBerry" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8b7a"/><stop offset=".35" stop-color="#d2222d"/><stop offset="1" stop-color="#6d0a14"/></radialGradient>
    <radialGradient id="tMug" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#cbb698"/></radialGradient>
    <radialGradient id="tCocoa" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#9a5b36"/><stop offset="1" stop-color="#4b2412"/></radialGradient>
    <radialGradient id="tCookie" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#eebb74"/><stop offset=".7" stop-color="#cf8d45"/><stop offset="1" stop-color="#9c5f28"/></radialGradient>
    <radialGradient id="tFlame"><stop offset="0" stop-color="#fffbe0"/><stop offset=".25" stop-color="#ffd56b"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient>
    <radialGradient id="tWax" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0b8"/><stop offset=".7" stop-color="#f3d9a2"/><stop offset="1" stop-color="#d9b678"/></radialGradient></defs>
    <ellipse cx="560" cy="1078" rx="1256" ry="1094" fill="#2a1207"/>
    <ellipse ${edge} fill="url(#tWood)"/>
    <g clip-path="url(#tClip)"><rect x="-700" y="-40" width="2540" height="1500" filter="url(#tGrain)"/>${seams}
    <rect x="-700" y="-40" width="2540" height="2200" fill="url(#tLight)"/></g>
    <ellipse ${edge} fill="none" stroke="#e0a566" stroke-width="5" opacity=".7"/>
    <ellipse cx="560" cy="1056" rx="1234" ry="1074" fill="none" stroke="#3a1a0a" stroke-width="3" opacity=".5"/>
    <g filter="url(#tShadow)"><rect x="8" y="42" width="976" height="746" rx="22" fill="url(#tMat)"/></g>
    <rect x="8" y="42" width="976" height="746" rx="22" fill="#fff" filter="url(#tFelt)"/>
    <rect x="19" y="53" width="954" height="724" rx="14" fill="none" stroke="#e3bd66" stroke-width="3" stroke-dasharray="13 8" stroke-linecap="round"/>
    <rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" fill="#0a261c" opacity=".5"/>
    ${sprig(-62, 20, 0.5, 120, random)}${sprig(-70, 790, -0.6, 120, random)}
    ${sprig(1600, 800, -2.55, 175, random)}${sprig(1605, 690, 2.95, 130, random)}${berry(1548, 748)}${berry(1566, 768)}${berry(1541, 772, 9)}
    <g filter="url(#tShadow)"><path d="M1462 742c34 4 44 40 14 56" fill="none" stroke="#b3202a" stroke-width="15" stroke-linecap="round"/><circle cx="1420" cy="724" r="58" fill="#b3202a"/></g>
    <circle cx="1420" cy="724" r="55" fill="url(#tMug)"/><circle cx="1420" cy="724" r="46" fill="url(#tCocoa)"/>
    <g fill="#fff6e6" stroke="#dcc3a2" stroke-width="1.5"><rect x="1395" y="700" width="25" height="24" rx="8" transform="rotate(18 1407 712)"/><rect x="1424" y="710" width="25" height="24" rx="8" transform="rotate(-24 1436 722)"/><rect x="1402" y="731" width="25" height="24" rx="8" transform="rotate(48 1414 743)"/></g>
    ${cookie(1522, 640, 31)}${cookie(1487, 602, 29)}
    <circle class="glow" cx="1558" cy="560" r="150" fill="url(#tFlame)" opacity=".5"/>
    <g filter="url(#tShadow)"><circle cx="1558" cy="560" r="38" fill="#b98a3a"/><circle cx="1558" cy="560" r="33" fill="#7d5a20"/><circle cx="1558" cy="560" r="27" fill="url(#tWax)"/></g>`);
}

// The flame is a layer of its own, so flickering does not redraw the table.
const flame = () => layer('flames', '<g class="flame"><circle cx="1558" cy="556" r="26" fill="url(#tFlame)"/><path d="M1558 530c9 12 11 19 9 26a9 9 0 0 1-18 0c-1-7 3-14 9-26Z" fill="#fff4bf"/></g>');

const FUR = `<filter id="NAME" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter>`;

function cuff(id) {
  return `<g filter="url(#${id}Fur)"><rect x="-27" y="-56" width="50" height="112" rx="24" fill="#cdbfae"/><rect x="-25" y="-55" width="44" height="104" rx="21" fill="#f7efe3"/><rect x="-18" y="-50" width="22" height="78" rx="11" fill="#fff"/></g>`;
}

/** A leather glove seen from above, wrist at 0,0 and fingertips near x = 122. */
function glove(id) {
  const fingers = [['M58 -27C82 -36 98 -33 112 -26', 22], ['M62 -10C88 -15 106 -12 121 -8', 23], ['M62 9C88 8 106 10 119 11', 22], ['M56 26C78 29 94 29 107 28', 20]];
  const lines = (color, extra, move = '') => fingers.map(([d, w]) => `<path d="${d}" stroke="${color}" stroke-width="${w * extra}" ${move}/>`).join('');
  return `<defs>${FUR.replace('NAME', `${id}Fur`)}
    <radialGradient id="${id}Hand" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#6b5248"/><stop offset=".55" stop-color="#3b2a25"/><stop offset="1" stop-color="#1c1210"/></radialGradient>
    <filter id="${id}Soft"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M28 -30C44 -58 66 -68 88 -62" stroke="#150d0b" stroke-width="27"/><path d="M30 -31C46 -57 66 -66 87 -61" stroke="#3f2d27" stroke-width="22"/><path d="M42 -50C54 -64 70 -70 86 -67" stroke="#8a6d60" stroke-width="5" filter="url(#${id}Soft)"/>
    ${lines('#150d0b', 1.18)}${lines('#3b2a25', 0.96)}<g filter="url(#${id}Soft)">${lines('#8a6d60', 0.22, 'transform="translate(2 -5)"')}</g></g>
    <path d="M-6 -36C20 -45 54 -44 72 -34C84 -22 86 16 72 32C54 43 20 42 -6 36Z" fill="url(#${id}Hand)"/>
    <g fill="none" stroke="#1a110e" stroke-width="2.5" opacity=".7" stroke-linecap="round"><path d="M30 -18L58 -17M30 0L62 0M30 17L58 17"/></g>${cuff(id)}`;
}

/** A soft red sleeve along a bent arm, thick at the shoulder and narrower at the wrist. */
function sleeve(from, to, bend, id) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const mid = { x: lerp(from.x, to.x, 0.48) - dy * bend * 2, y: lerp(from.y, to.y, 0.48) + dx * bend * 2 };
  const point = (t) => {
    const u = 1 - t;
    return [u * u * from.x + 2 * u * t * mid.x + t * t * to.x, u * u * from.y + 2 * u * t * mid.y + t * t * to.y];
  };
  const shape = (grow, ox = 0, oy = 0, t0 = 0, t1 = 1) => {
    const [left, right] = [[], []];
    for (let i = 0; i <= 16; i++) {
      const t = lerp(t0, t1, i / 16);
      const [x, y] = point(t);
      const [ax, ay] = point(t - 0.01);
      const [bx, by] = point(t + 0.01);
      const size = Math.hypot(bx - ax, by - ay) || 1;
      const half = (lerp(80, 47, Math.min(1, t * 1.25)) + 6 * Math.sin(t * Math.PI)) * grow;
      const [nx, ny] = [(-(by - ay) / size) * half, ((bx - ax) / size) * half];
      left.push(`${f(x + nx + ox)} ${f(y + ny + oy)}`);
      right.unshift(`${f(x - nx + ox)} ${f(y - ny + oy)}`);
    }
    // Rounded at the shoulder, so the sleeve melts into the coat.
    const cap = f(80 * grow);
    return `M${left.join('L')}L${right.join('L')}A${cap} ${cap} 0 0 0 ${left[0]}Z`;
  };
  const crease = (t, side) => {
    const [x, y] = point(t);
    const [bx, by] = point(t + 0.05);
    const turn = Math.atan2(by - y, bx - x) * 180 / Math.PI;
    return `<path d="M-14 ${side * 48}C2 ${side * 30} 4 ${side * 14} -6 ${side * 2}" transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)})"/>`;
  };
  const end = point(0.98);
  const last = point(1);
  return {
    angle: Math.atan2(last[1] - end[1], last[0] - end[0]),
    shadow: shape(0.95, 16, 26),
    svg: `<path d="${shape(1)}" fill="#7c0f19"/><path d="${shape(0.86, -4, -6)}" fill="#a81a25"/>
      <path d="${shape(0.5, -11, -16, 0.02, 0.97)}" fill="#d63a3c" filter="url(#${id}Glow)"/>
      <g fill="none" stroke="#6a0b15" stroke-width="5" stroke-linecap="round" opacity=".55">${crease(0.42, 1)}${crease(0.5, 1)}${crease(0.6, -1)}${crease(0.82, 1)}</g>`,
  };
}

function body() {
  const other = { x: 1508, y: 476 };
  const arm = sleeve({ x: 1462, y: 330 }, other, -0.16, 'b');
  return layer('body', `<defs>${FUR.replace('NAME', 'bFur')}
    <radialGradient id="bCoat" cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="#d8393b"/><stop offset=".5" stop-color="#b01c27"/><stop offset="1" stop-color="#5d0913"/></radialGradient>
    <filter id="bGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="bShade" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="15"/></filter></defs>
    <g filter="url(#bShade)" fill="#170802" opacity=".62"><path d="M1075 330C1090 430 1210 478 1330 474C1460 470 1560 440 1580 380L1500 200H1100Z"/><path d="${arm.shadow}"/><ellipse cx="1500" cy="545" rx="50" ry="60" opacity=".7"/></g>
    <path d="M1066 330C1052 238 1096 158 1180 132C1250 110 1390 116 1450 148C1532 186 1560 280 1545 380C1500 436 1400 452 1300 450C1190 450 1095 424 1066 330Z" fill="url(#bCoat)"/>
    <path d="M1100 250C1120 190 1160 165 1205 158" fill="none" stroke="#f0665f" stroke-width="16" stroke-linecap="round" opacity=".5" filter="url(#bGlow)"/>
    ${arm.svg}
    <g transform="translate(${other.x} ${other.y}) rotate(${f(arm.angle * 180 / Math.PI - 6)}) scale(.94 -.94)">${glove('o')}</g>`);
}

/** Santa's head, tilted down towards the table. Drawn around the tip of the nose. */
function head() {
  const random = seeded(12);
  // The beard is built from overlapping curled locks, longest at the back.
  const lock = (angle, reach, width, from) => {
    const a = angle + (random() - 0.5) * 0.12;
    const curl = (angle > Math.PI / 2 ? 1 : -1) * (14 + random() * 14);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (d, o) => `${f(c * d - s * o)} ${f(24 + s * d * 0.95 + c * o)}`;
    const tip = p(reach, curl);
    return `<path d="M${p(from, -width)}C${p(reach * 0.62, -width * 1.25)} ${p(reach * 0.9, -width * 0.5 + curl * 0.2)} ${tip}C${p(reach * 0.98, width * 0.9 + curl * 0.6)} ${p(reach * 0.6, width * 1.35)} ${p(from, width)}Z" fill="url(#hLock)"/>
      <path d="M${p(from + 12, -width * 0.2)}C${p(reach * 0.6, -width * 0.3)} ${p(reach * 0.8, 0)} ${p(reach * 0.93, curl * 0.8)}" fill="none" stroke="#b9a996" stroke-width="1.8" opacity=".55"/>
      <path d="M${p(from + 8, width * 0.45)}C${p(reach * 0.6, width * 0.5)} ${p(reach * 0.75, width * 0.4)} ${p(reach * 0.88, curl * 0.9)}" fill="none" stroke="#fff" stroke-width="2.4" opacity=".9"/>`;
  };
  let beard = '';
  for (const [count, reach, width, spread] of [[13, 176, 24, 1.62], [12, 146, 23, 1.5], [11, 116, 21, 1.4], [9, 88, 19, 1.25]]) {
    for (let i = 0; i < count; i++) {
      // Work from the sides to the middle so the centre locks lie on top.
      const k = i % 2 ? (count - 1 - (i - 1) / 2) : i / 2;
      const off = (k / (count - 1)) * 2 - 1;
      beard += lock(Math.PI / 2 - off * spread, reach * (1 - 0.3 * off * off) * (0.95 + random() * 0.1), width, 30);
    }
  }
  const whisker = (flip) => `<g transform="scale(${flip} 1)"><path d="M0 20C22 8 52 14 74 34C88 47 104 50 116 40C112 66 88 80 62 74C34 68 14 54 0 34Z" fill="url(#hLock)" stroke="#d5c6b4" stroke-width="1.5"/>
    <g fill="none" stroke="#bba994" stroke-width="1.8" opacity=".6" stroke-linecap="round"><path d="M12 28C36 26 54 44 76 56"/><path d="M10 36C30 42 48 58 70 66"/><path d="M34 22C56 28 70 46 96 54"/></g></g>`;
  const eye = (x) => `<g transform="translate(${x} -31)"><ellipse rx="16" ry="11" fill="#b9705a" opacity=".45"/><path d="M-13 1C-7 -8 7 -8 13 1C7 9 -7 9 -13 1Z" fill="#fff"/><circle cx="-3.5" cy="3.5" r="5.6" fill="#3f6f8f"/><circle cx="-3.8" cy="4.6" r="3.2" fill="#14202a"/><circle cx="-5.5" cy="2.4" r="1.4" fill="#fff"/>
    <path d="M-15 1C-8 -13 8 -13 15 1C8 -3 -8 -3 -15 1Z" fill="#e9a88a"/><path d="M-14 1C-7 -4 7 -4 14 1" fill="none" stroke="#6b3527" stroke-width="2.4" stroke-linecap="round"/><path d="M-24 9L-15 5M-23 1L-15 1" transform="scale(${x < 0 ? 1 : -1} 1)" stroke="#b9674f" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>`;
  const brow = (flip) => `<g transform="translate(${34 * flip} -54) scale(${flip} 1) rotate(-6)" filter="url(#hFurS)"><path d="M-20 6C-14 -10 10 -14 26 2C12 0 -4 2 -16 12Z" fill="#fffaf2" stroke="#d9cbb9" stroke-width="1.5"/></g>`;
  return layer('head', `<defs>${FUR.replace('NAME', 'hFur')}${FUR.replace('NAME', 'hFurS').replace('scale="13"', 'scale="5"')}
    <linearGradient id="hLock" x1=".3" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f6eee2"/><stop offset="1" stop-color="#d9cab6"/></linearGradient>
    <radialGradient id="hSkin" cx=".42" cy=".42" r=".65"><stop offset="0" stop-color="#ffd3b5"/><stop offset=".6" stop-color="#f0ab8a"/><stop offset="1" stop-color="#c9775c"/></radialGradient>
    <radialGradient id="hNose" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffc9b0"/><stop offset=".5" stop-color="#ec8a72"/><stop offset="1" stop-color="#bf5648"/></radialGradient>
    <radialGradient id="hHat" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#e64a48"/><stop offset=".5" stop-color="#b91e29"/><stop offset="1" stop-color="#650a15"/></radialGradient>
    <radialGradient id="hPom" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4eadc"/><stop offset="1" stop-color="#bfae9a"/></radialGradient>
    <linearGradient id="hBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f6ecdf"/><stop offset="1" stop-color="#c4b39f"/></linearGradient>
    <filter id="hSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="hDrop" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="4" dy="12" stdDeviation="9" flood-color="#2a0508" flood-opacity=".55"/></filter></defs>
    <g transform="translate(1292 212) rotate(-5) scale(1.04)">
    <g filter="url(#hDrop)">${beard}</g>
    <g filter="url(#hFurS)"><path d="M-74 -66C-104 -46 -108 6 -88 44C-76 34 -66 0 -62 -40Z" fill="#f1e7da"/><path d="M74 -66C104 -46 108 6 88 44C76 34 66 0 62 -40Z" fill="#e3d6c5"/></g>
    <path d="M-76 -40C-78 -84 -44 -96 0 -96C44 -96 78 -84 76 -40C76 6 46 46 0 46C-46 46 -76 6 -76 -40Z" fill="url(#hSkin)"/>
    <g filter="url(#hSoft)"><ellipse cx="-45" cy="2" rx="21" ry="15" fill="#e8584f" opacity=".6"/><ellipse cx="45" cy="2" rx="21" ry="15" fill="#e8584f" opacity=".55"/><path d="M-76 -70C-40 -50 40 -50 76 -70V-90H-76Z" fill="#8a3a2a" opacity=".55"/></g>
    ${eye(-33)}${eye(33)}${brow(-1)}${brow(1)}
    <path d="M-24 50C-8 58 8 58 24 50C18 74 -18 74 -24 50Z" fill="#8c2f2c"/><path d="M-13 65C-5 60 5 60 13 65C6 71 -6 71 -13 65Z" fill="#e07a6e"/>
    <g filter="url(#hDrop)">${whisker(1)}${whisker(-1)}</g>
    <path d="M-21 6C-21 -10 -10 -18 0 -18C10 -18 21 -10 21 6C21 20 10 25 0 25C-10 25 -21 20 -21 6Z" fill="url(#hNose)"/><ellipse cx="-7" cy="-4" rx="6" ry="4.5" fill="#fff" opacity=".55"/>
    <g fill="#ffffff14" stroke="#c99a3f" stroke-width="3.4"><path d="M-58 -16H-13C-12 4 -24 13 -36 13C-48 13 -59 4 -58 -16Z"/><path d="M58 -16H13C12 4 24 13 36 13C48 13 59 4 58 -16Z"/><path d="M-13 -13C-6 -21 6 -21 13 -13M-58 -14L-76 -24M58 -14L76 -24" fill="none"/></g>
    <path d="M-90 -72C-92 -150 -38 -206 36 -200C112 -194 172 -132 166 -52C158 -74 140 -96 112 -104C106 -92 100 -80 92 -68Z" fill="url(#hHat)"/>
    <g fill="none" stroke="#5f0812" stroke-linecap="round" opacity=".5"><path d="M112 -104C102 -132 78 -150 48 -156" stroke-width="6"/><path d="M96 -78C92 -106 80 -122 62 -132" stroke-width="4"/><path d="M-52 -96C-46 -128 -24 -150 4 -160" stroke-width="4"/></g>
    <path d="M-62 -130C-44 -166 -12 -184 28 -184" fill="none" stroke="#ff8f86" stroke-width="13" stroke-linecap="round" opacity=".5" filter="url(#hSoft)"/>
    <g filter="url(#hFur)"><path d="M-104 -66C-108 -88 -94 -102 -76 -104C-30 -114 30 -114 76 -104C94 -102 108 -88 104 -66C102 -50 88 -46 72 -50C28 -62 -28 -62 -72 -50C-88 -46 -102 -50 -104 -66Z" fill="url(#hBand)"/><circle cx="166" cy="-40" r="29" fill="url(#hPom)"/></g></g>`);
}

// ---------- The moving scene ----------

export function createSantaTable(root) {
  root.innerHTML = `<div class="stage">${room()}${table()}${flame()}
    <canvas class="jigsaw" width="${COLS * CELL * SHARP}" height="${ROWS * CELL * SHARP}"></canvas>
    ${layer('pile', '')}
    <svg class="layer tag" viewBox="0 0 1600 800"><g filter="drop-shadow(4px 7px 5px #0008)"><path d="M1006 670H1318Q1332 670 1332 684V774Q1332 788 1318 788H1006L978 756V702Z" fill="#f7eedb"/></g>
      <path d="M1012 680H1312Q1322 680 1322 690V768Q1322 778 1312 778H1012L989 751V707Z" fill="none" stroke="#b3202a" stroke-width="2.5" stroke-dasharray="8 5"/>
      <circle cx="1002" cy="729" r="8" fill="#5a3216"/><text class="points" x="1024" y="750"></text><text class="unit" x="1312" y="747" text-anchor="end">points now</text></svg>
    ${body()}
    <svg class="layer shade" viewBox="0 0 1600 800" aria-hidden="true"><path fill="#140703" opacity=".3"/></svg>
    <canvas class="mover" width="${SPAN * SHARP}" height="${SPAN * SHARP}"></canvas>
    ${layer('arm', '<defs><filter id="aGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs><g></g>')}
    <svg class="hand" viewBox="-60 -90 220 180" aria-hidden="true">${glove('g')}</svg>
    ${head()}</div>`;
  const find = (selector) => root.querySelector(selector);
  const board = find('.jigsaw').getContext('2d');
  const mover = find('.mover');
  const pile = find('.pile');
  const shade = find('.shade path');
  const arm = find('.arm g');
  const hand = find('.hand');
  const leaning = [find('.body'), find('.head')];
  const units = (n) => `calc(var(--u) * ${n.toFixed(2)})`;

  let game = null;      // { image, pieces, order, spots, settings, now }
  let placed = 0;
  let moverShows = '';
  let looping = 0;
  let posed = '';

  /** Draws one piece, face up or face down, centred on x, y in canvas pixels. */
  function drawPiece(ctx, piece, x, y, faceUp) {
    const path = new Path2D(outlinePath(piece));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(faceUp ? SHARP : -SHARP, SHARP);
    ctx.translate(-piece.x, -piece.y);
    ctx.lineJoin = 'round';
    if (faceUp) {
      // A hair of overlap, so no table shows through between neighbours.
      const paint = ctx.createPattern(game.image, 'no-repeat');
      paint.setTransform(new DOMMatrix().scale(BOARD.w / game.image.naturalWidth, BOARD.h / game.image.naturalHeight));
      ctx.fillStyle = paint;
      ctx.strokeStyle = paint;
      ctx.lineWidth = 0.9;
      ctx.stroke(path);
    } else {
      ctx.fillStyle = '#b49a78';
    }
    ctx.fill(path);
    // Pressed cardboard edges: lit from the top left.
    ctx.clip(path);
    const lit = faceUp ? 1 : -1;
    for (const [color, shift] of [['rgba(255,255,255,.34)', 1.1], ['rgba(0,0,0,.42)', -1.1]]) {
      ctx.save();
      ctx.translate(shift * lit, shift);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke(path);
      ctx.restore();
    }
    ctx.restore();
  }

  function showPlaced(count) {
    if (count === placed) return;
    if (count < placed) { board.clearRect(0, 0, board.canvas.width, board.canvas.height); placed = 0; }
    for (; placed < count; placed++) {
      const piece = game.pieces[game.order[placed]];
      drawPiece(board, piece, piece.x * SHARP, piece.y * SHARP, true);
    }
  }

  function showMover(number, faceUp) {
    const key = `${number} ${faceUp}`;
    if (key === moverShows) return;
    moverShows = key;
    const ctx = mover.getContext('2d');
    ctx.clearRect(0, 0, mover.width, mover.height);
    drawPiece(ctx, game.pieces[number], mover.width / 2, mover.height / 2, faceUp);
  }

  /** Puts Santa's hand so that whatever it holds is centred on x, y. */
  function pose(x, y, grip, lift = 0) {
    // Nothing to redraw while Santa is resting.
    const key = [x, y, grip, lift].join();
    if (key === posed) return;
    posed = key;
    const reach = Math.hypot(x - SHOULDER.x, y - SHOULDER.y);
    const lean = ease((reach - 330) / 650);
    const shoulder = { x: SHOULDER.x - 135 * lean, y: SHOULDER.y + 38 * lean };
    for (const part of leaning) part.style.transform = `translate(${units(-135 * lean)}, ${units(30 * lean)}) rotate(${(-4 * lean).toFixed(2)}deg)`;
    const far = Math.hypot(x - shoulder.x, y - shoulder.y) || 1;
    const wrist = { x: x - ((x - shoulder.x) / far) * grip, y: y - ((y - shoulder.y) / far) * grip };
    const shape = sleeve(shoulder, wrist, 0.13, 'a');
    arm.innerHTML = shape.svg;
    shade.setAttribute('d', shape.shadow);
    shade.setAttribute('transform', `translate(${f(lift * 14)} ${f(lift * 22)})`);
    const turn = Math.atan2(y - wrist.y, x - wrist.x);
    hand.style.transform = `translate(${units(wrist.x)}, ${units(wrist.y)}) rotate(${turn.toFixed(4)}rad)`;
  }

  /** Everything on screen follows from the round clock, so a slow or hidden tab never drifts. */
  function draw(elapsed) {
    const { order, pieces, spots, settings } = game;
    const step = settings.pieceInterval * 1000;
    const count = piecesShown(elapsed, PIECES, settings);
    showPlaced(count);
    const speed = Math.min(1, step / 2600);
    const [reachMs, carryMs, backMs] = [550 * speed, 1100 * speed, 700 * speed];
    const wait = count < PIECES ? count * step - elapsed : Infinity;
    const since = count > 1 ? elapsed - (count - 1) * step : Infinity;
    const still = reduced.matches;
    const carrying = !still && wait <= carryMs;

    [...pile.children].forEach((item, i) => { item.style.display = i + 1 < count + (carrying ? 1 : 0) ? 'none' : ''; });
    mover.style.visibility = carrying ? 'visible' : 'hidden';

    if (still) return pose(REST.x, REST.y, REST.grip);
    const spot = spots[count - 1];
    if (carrying) {
      const number = order[count];
      const target = { x: BOARD.x + pieces[number].x, y: BOARD.y + pieces[number].y };
      const t = 1 - wait / carryMs;
      const move = ease(t / 0.93);
      const lift = Math.sin(Math.PI * move);
      const flip = Math.cos(Math.PI * (1 - ease((t - 0.08) / 0.34)));
      const x = lerp(spot.x, target.x, move);
      const y = lerp(spot.y, target.y, move) - 34 * lift;
      showMover(number, flip > 0);
      const size = lerp(PILE_SCALE, 1, ease(t / 0.6)) * (1 + 0.07 * lift);
      mover.style.transform = `translate(${units(x)}, ${units(y)}) translate(-50%, -50%) rotate(${(spot.turn * (1 - ease(t / 0.8))).toFixed(2)}deg) scale(${(size * Math.max(0.04, Math.abs(flip))).toFixed(4)}, ${size.toFixed(4)})`;
      mover.style.filter = `drop-shadow(${units(4 + 14 * lift)} ${units(5 + 22 * lift)} ${units(4 + 9 * lift)} rgba(10,4,0,.55))`;
      pose(x, y, lerp(REST.grip, 178, ease(t / 0.6)), lift);
    } else if (since < backMs) {
      const { x, y } = pieces[order[count - 1]];
      const t = ease((since / backMs - 0.12) / 0.88);
      pose(lerp(BOARD.x + x, REST.x, t), lerp(BOARD.y + y, REST.y, t), lerp(178, REST.grip, t), Math.sin(Math.PI * t));
    } else {
      const t = ease(1 - (wait - carryMs) / reachMs);
      pose(lerp(REST.x, spot ? spot.x : REST.x, t), lerp(REST.y, spot ? spot.y : REST.y, t), REST.grip, Math.sin(Math.PI * t) * 0.5);
    }
  }

  function loop() {
    if (!game) return;
    draw(game.now());
    looping = requestAnimationFrame(loop);
  }

  function clear() {
    cancelAnimationFrame(looping);
    game = null;
    placed = 0;
    moverShows = '';
    board.clearRect(0, 0, board.canvas.width, board.canvas.height);
    mover.getContext('2d').clearRect(0, 0, mover.width, mover.height);
    mover.style.visibility = 'hidden';
    pile.replaceChildren();
    pose(REST.x, REST.y, REST.grip);
  }

  clear();
  return {
    /** Starts a puzzle. The image must be loaded; it is only ever drawn piece by piece. */
    start(image, seed, settings, now) {
      clear();
      const random = seeded(seed);
      const pieces = cutPieces(COLS, ROWS, BOARD.w, BOARD.h, random);
      const order = placementOrder(PIECES, random);
      const spots = order.slice(1).map((_, i) => ({
        x: 1058 + (i % 6) * 72 + (random() - 0.5) * 16,
        y: 522 + Math.floor(i / 6) * 88 + (random() - 0.5) * 14,
        turn: (random() - 0.5) * 80,
      }));
      game = { image, pieces, order, spots, settings: { ...settings }, now };
      pile.innerHTML = spots.map((spot, i) => {
        const piece = pieces[order[i + 1]];
        const d = outlinePath(piece);
        const place = (dx, dy) => `translate(${f(spot.x + dx)} ${f(spot.y + dy)}) rotate(${f(spot.turn)}) scale(${-PILE_SCALE} ${PILE_SCALE}) translate(${-piece.x} ${-piece.y})`;
        return `<g><path d="${d}" transform="${place(4, 7)}" fill="#1a0a03" opacity=".45"/><path d="${d}" transform="${place(1, 3)}" fill="#7d6447"/><path d="${d}" transform="${place(0, 0)}" fill="#c4aa86" stroke="#e6d1b0" stroke-width="2.5"/></g>`;
      }).join('');
      loop();
    },
    stop: clear,
    setPoints(points) { find('.points').textContent = points; },
  };
}
