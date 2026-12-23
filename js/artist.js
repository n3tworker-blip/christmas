// The painting round's picture: an elf at an easel, painting the movie's image.
// Drawn in SVG and canvas in a 1600 x 800 space, like Santa's table in santa.js.
import { BRUSH, brushPath, paintProgress } from './paint.js';
import { seeded } from './puzzle.js';

const BOARD = { x: 54, y: 34, w: 920, h: 690 };
const SHARP = 1440 / BOARD.w; // canvas pixels per unit
const SHOULDER = { x: 1192, y: 432 };
const REST = { x: 1018, y: 378, turn: 1.1 }; // brush held upright beside the canvas
const BRISTLES = 15;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const f = (n) => n.toFixed(1);
const ease = (t) => t * t * (3 - 2 * t);
const layer = (name, body) => `<svg class="layer ${name}" viewBox="0 0 1600 800" aria-hidden="true">${body}</svg>`;

// ---------- Artwork ----------

function studio() {
  const random = seeded(31);
  let snow = '';
  for (let i = 0; i < 70; i++) snow += `<circle cx="${f(1080 + random() * 440)}" cy="${f(-60 + random() * 420)}" r="${f(1.5 + random() * 3.5)}" fill="#fff" opacity="${f(0.4 + random() * 0.5)}"/>`;
  const fir = (x, y, s) => `<path d="M${x} ${y - 150 * s}L${x + 34 * s} ${y - 92 * s}H${x + 18 * s}L${x + 52 * s} ${y - 42 * s}H${x + 28 * s}L${x + 70 * s} ${y}H${x - 70 * s}L${x - 28 * s} ${y - 42 * s}H${x - 52 * s}L${x - 18 * s} ${y - 92 * s}H${x - 34 * s}Z"/>`;
  let bulbs = '';
  const colors = ['#ff6b57', '#ffd27a', '#7fd492', '#7db9ff'];
  for (let i = 0; i < 17; i++) {
    const x = 985 + i * 40;
    const y = 30 + 34 * Math.sin(Math.PI * ((i % 8) / 8));
    bulbs += `<g><circle cx="${x}" cy="${f(y + 10)}" r="24" fill="${colors[i % 4]}" opacity=".22"/><ellipse cx="${x}" cy="${f(y + 10)}" rx="7" ry="11" fill="${colors[i % 4]}"/><rect x="${x - 4}" y="${f(y - 6)}" width="8" height="8" rx="2" fill="#23352c"/></g>`;
  }
  let boards = '';
  for (let x = -1500; x < 3100; x += 92) boards += `<path d="M${x} -1500V2300" stroke="#0c241c" stroke-width="3" opacity=".5"/><path d="M${x + 3} -1500V2300" stroke="#5f9a80" stroke-width="1.5" opacity=".22"/>`;
  const jar = (x, y, color, tall = 62) => `<g><path d="M${x} ${y - tall}h46v${tall - 8}q0 8 -8 8h-30q-8 0 -8 -8z" fill="${color}"/><path d="M${x} ${y - tall}h12v${tall}h-4q-8 0 -8 -8z" fill="#fff" opacity=".25"/><rect x="${x - 3}" y="${y - tall - 9}" width="52" height="13" rx="4" fill="#d9c8a8"/></g>`;
  return layer('room', `<defs>
    <linearGradient id="sWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c6650"/><stop offset="1" stop-color="#163c2f"/></linearGradient>
    <radialGradient id="sGlow" gradientUnits="userSpaceOnUse" cx="760" cy="250" r="1000"><stop offset="0" stop-color="#ffe0a6" stop-opacity=".42"/><stop offset=".55" stop-color="#ffb45e" stop-opacity=".08"/><stop offset="1" stop-color="#04120d" stop-opacity=".55"/></radialGradient>
    <linearGradient id="sSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#142a55"/><stop offset="1" stop-color="#6f86b8"/></linearGradient>
    <linearGradient id="sWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d09a5c"/><stop offset=".5" stop-color="#b57b40"/><stop offset="1" stop-color="#875426"/></linearGradient>
    <linearGradient id="sLedge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8a468"/><stop offset="1" stop-color="#7d4c22"/></linearGradient>
    <clipPath id="sPane"><rect x="1072" y="84" width="456" height="300" rx="6"/></clipPath>
    <filter id="sBlur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="sDrop" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="9" dy="14" stdDeviation="12" flood-color="#04100b" flood-opacity=".7"/></filter></defs>
    <rect x="-1500" y="-1500" width="4600" height="3800" fill="url(#sWall)"/>${boards}
    <g filter="url(#sBlur)"><rect x="1050" y="62" width="500" height="344" rx="10" fill="#e8dcc2"/><rect x="1072" y="84" width="456" height="300" fill="url(#sSky)"/>
      <g clip-path="url(#sPane)"><circle cx="1450" cy="140" r="27" fill="#fdf3cf"/><path d="M1040 340Q1180 280 1310 330T1560 310V420H1040Z" fill="#dfe9f7"/><g fill="#1d3f4a">${fir(1110, 345, 0.9)}${fir(1498, 350, 1.15)}${fir(1420, 335, 0.6)}</g>${snow}</g>
      <path d="M1300 84V384M1072 232H1528" stroke="#e8dcc2" stroke-width="15"/><rect x="1032" y="398" width="536" height="22" rx="5" fill="#f4ead3"/></g>
    <path d="M985 26Q1145 92 1305 26T1640 26" fill="none" stroke="#14271f" stroke-width="4"/>${bulbs}
    <g filter="url(#sBlur)"><rect x="1420" y="640" width="400" height="22" fill="url(#sLedge)"/>${jar(1452, 640, '#b3202a')}${jar(1512, 640, '#2d6fb0', 74)}${jar(1570, 640, '#e0a92f', 56)}</g>
    <rect x="-1500" y="-1500" width="4600" height="3800" fill="url(#sGlow)"/>
    <g filter="url(#sDrop)"><path d="M470 -200H510L500 1200H480Z" fill="url(#sWood)"/><path d="M190 1200L330 -40H362L232 1200Z" fill="url(#sWood)"/><path d="M838 1200L698 -40H666L796 1200Z" fill="url(#sWood)"/></g>
    <g filter="url(#sDrop)"><rect x="${BOARD.x - 9}" y="${BOARD.y - 9}" width="${BOARD.w + 18}" height="${BOARD.h + 18}" rx="5" fill="#cfc3ab"/><rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" fill="#f8f3e7"/></g>`);
}

const WEAVE = layer('weave', `<defs><pattern id="wCloth" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 1.2H7M0 4.7H7" stroke="#6b5b3e" stroke-width=".9" opacity=".16"/><path d="M1.2 0V7M4.7 0V7" stroke="#fff" stroke-width=".9" opacity=".16"/></pattern></defs>
  <rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" fill="url(#wCloth)"/>
  <path d="M96 733H932L944 762H84Z" fill="#c98f50"/><rect x="84" y="760" width="860" height="17" rx="4" fill="#7d4c22"/>
  <g><rect x="140" y="722" width="150" height="17" rx="8" fill="#8f1e28"/><rect x="286" y="725" width="34" height="11" fill="#d9d4c8"/><path d="M320 724q34 0 46 7q-12 7 -46 7z" fill="#3b2b1c"/></g>
  <g><rect x="640" y="716" width="72" height="24" rx="6" fill="#e9e3d6"/><rect x="654" y="716" width="42" height="24" fill="#2d6fb0"/><rect x="712" y="721" width="13" height="14" fill="#8b8b8b"/></g>
  <g><rect x="750" y="716" width="72" height="24" rx="6" fill="#e9e3d6"/><rect x="764" y="716" width="42" height="24" fill="#d9a02e"/><rect x="822" y="721" width="13" height="14" fill="#8b8b8b"/></g>`);

function elf() {
  const random = seeded(8);
  let splats = '';
  const paints = ['#c8323a', '#2f74b5', '#e3ad35', '#3f9a5d', '#f08a3c'];
  for (let i = 0; i < 26; i++) splats += `<ellipse cx="${f(1225 + random() * 190)}" cy="${f(520 + random() * 260)}" rx="${f(3 + random() * 9)}" ry="${f(3 + random() * 7)}" fill="${paints[i % 5]}" opacity=".85"/>`;
  const eye = (x) => `<g transform="translate(${x} -2)"><path d="M-20 3C-13 -17 13 -17 20 3C12 16 -12 16 -20 3Z" fill="#fff"/><circle cx="-5" cy="1" r="11" fill="#3f8a55"/><circle cx="-5" cy="1" r="6" fill="#13211a"/><circle cx="-9" cy="-4" r="3.6" fill="#fff"/><path d="M-22 3C-14 -19 14 -19 22 3" fill="none" stroke="#4a2416" stroke-width="4.5" stroke-linecap="round"/><path d="M${x < 0 ? -21 : 21} 1l${x < 0 ? -9 : 9} -7" stroke="#4a2416" stroke-width="3.5" stroke-linecap="round"/><path d="M-19 -27Q0 -39 19 -29" fill="none" stroke="#8a3d1c" stroke-width="6" stroke-linecap="round"/></g>`;
  const ear = (side) => `<g transform="scale(${side} 1)"><path d="M78 -14C104 -38 142 -52 172 -50C158 -14 126 22 82 26Z" fill="url(#eSkin)"/><path d="M92 -6C112 -24 134 -34 152 -36C140 -12 118 8 94 12Z" fill="#d97f66" opacity=".55"/></g>`;
  return layer('elf', `<defs>
    <radialGradient id="eSkin" cx=".42" cy=".38" r=".75"><stop offset="0" stop-color="#ffdcc0"/><stop offset=".65" stop-color="#f3b594"/><stop offset="1" stop-color="#cf8263"/></radialGradient>
    <linearGradient id="eHair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9692d"/><stop offset="1" stop-color="#8a3515"/></linearGradient>
    <radialGradient id="eHat" cx=".35" cy=".25" r=".95"><stop offset="0" stop-color="#e2474a"/><stop offset=".5" stop-color="#b3202a"/><stop offset="1" stop-color="#650a15"/></radialGradient>
    <linearGradient id="eShirt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#58a878"/><stop offset="1" stop-color="#1c5638"/></linearGradient>
    <linearGradient id="eApron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf4e4"/><stop offset="1" stop-color="#cdbb99"/></linearGradient>
    <linearGradient id="ePal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dba767"/><stop offset="1" stop-color="#96602c"/></linearGradient>
    <filter id="eSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="eDrop" x="-25%" y="-25%" width="160%" height="160%"><feDropShadow dx="6" dy="11" stdDeviation="9" flood-color="#04100b" flood-opacity=".55"/></filter></defs>
    <g filter="url(#eDrop)"><path d="M1160 860C1150 640 1140 470 1196 408C1240 372 1400 372 1444 408C1500 470 1490 640 1484 860Z" fill="url(#eShirt)"/></g>
    <path d="M1282 352H1360V412Q1320 444 1282 412Z" fill="#d98f70"/>
    <path d="M1252 382Q1320 446 1390 382L1412 398Q1322 480 1230 398Z" fill="#f7efe0"/>
    <path d="M1238 470C1290 492 1352 492 1404 470L1440 860H1202Z" fill="url(#eApron)"/><path d="M1238 470L1246 396M1404 470L1396 396" stroke="#e6d8ba" stroke-width="15"/>${splats}
    <path d="M1270 640H1372V720Q1321 742 1270 720Z" fill="none" stroke="#a8926a" stroke-width="3.5" stroke-dasharray="8 6"/>
    <g transform="translate(1320 252) rotate(-5)">
      <g filter="url(#eDrop)"><circle cx="70" cy="-122" r="0"/><path d="M-104 14C-124 -84 -64 -140 0 -140C66 -140 124 -84 104 14C116 70 104 112 84 130C92 84 82 40 76 4H-76C-84 42 -92 84 -86 128C-108 108 -114 66 -104 14Z" fill="url(#eHair)"/></g>
      ${ear(-1)}${ear(1)}
      <path d="M-84 -30C-88 60 -46 106 0 108C46 106 88 60 84 -30C78 -92 -78 -92 -84 -30Z" fill="url(#eSkin)"/>
      <g filter="url(#eSoft)"><ellipse cx="-50" cy="38" rx="21" ry="14" fill="#ee6a5a" opacity=".6"/><ellipse cx="50" cy="38" rx="21" ry="14" fill="#ee6a5a" opacity=".55"/></g>
      ${eye(-35)}${eye(35)}
      <path d="M-7 26Q0 37 9 27" fill="none" stroke="#c4694f" stroke-width="4.5" stroke-linecap="round"/><path d="M-29 53Q0 82 30 52Q0 61 -29 53Z" fill="#8c2f2c"/><path d="M-22 57Q0 64 23 56L20 61Q0 70 -18 62Z" fill="#fff"/>
      <g fill="#c9704c" opacity=".6"><circle cx="-20" cy="24" r="2"/><circle cx="-29" cy="30" r="2"/><circle cx="-37" cy="23" r="2"/><circle cx="22" cy="24" r="2"/><circle cx="31" cy="30" r="2"/><circle cx="39" cy="23" r="2"/></g>
      <path d="M-90 -14C-84 -76 -30 -92 28 -84C64 -78 88 -54 92 -10C70 -44 40 -58 6 -58C-30 -60 -62 -48 -90 -14Z" fill="url(#eHair)"/><path d="M-70 -44Q-20 -80 40 -68M-50 -66Q0 -88 56 -70" fill="none" stroke="#f2965a" stroke-width="3.5" opacity=".6" stroke-linecap="round"/>
      <g filter="url(#eDrop)"><path d="M-112 -72C-134 -140 -60 -184 24 -178C112 -172 162 -126 124 -84C94 -62 -84 -44 -112 -72Z" fill="url(#eHat)"/><path d="M-92 -112C-66 -150 -14 -164 38 -160" fill="none" stroke="#ff9d92" stroke-width="13" stroke-linecap="round" opacity=".4" filter="url(#eSoft)"/><path d="M22 -178Q20 -204 38 -212" fill="none" stroke="#7d101b" stroke-width="11" stroke-linecap="round"/>
      <g transform="translate(84 -92) rotate(12)"><path d="M0 0C-26 -30 -40 -10 -36 6C-22 16 -10 10 0 0C14 -30 34 -22 36 -4C28 12 12 10 0 0Z" fill="#2f7a4c" stroke="#174a2c" stroke-width="2.5"/><circle r="8" fill="#ffd27a"/><circle cx="-11" cy="9" r="7" fill="#f2c14e"/><circle cx="10" cy="10" r="7" fill="#f2c14e"/></g></g>
    </g>
    <g filter="url(#eDrop)"><path d="M1424 420C1500 440 1532 520 1512 592C1500 622 1462 622 1450 596C1450 556 1440 520 1404 500Z" fill="url(#eShirt)"/>
      <path d="M1380 566C1444 520 1580 540 1592 606C1600 660 1500 690 1440 676C1424 672 1430 650 1412 648C1370 644 1346 596 1380 566Z" fill="url(#ePal)"/>
      <ellipse cx="1436" cy="652" rx="15" ry="9" fill="#5d3917"/><circle cx="1414" cy="582" r="18" fill="#c8323a"/><circle cx="1460" cy="562" r="17" fill="#e3ad35"/><circle cx="1510" cy="566" r="18" fill="#3f9a5d"/><circle cx="1552" cy="592" r="17" fill="#2f74b5"/><circle cx="1540" cy="632" r="15" fill="#f8f3e7"/>
      <path d="M1452 616C1440 606 1444 592 1458 592L1500 596C1520 602 1520 628 1500 632L1462 634C1444 634 1440 620 1452 616Z" fill="url(#eSkin)"/></g>`);
}

const reachFor = (x, y) => Math.atan2(SHOULDER.y - y, SHOULDER.x - x) - 0.1;

/** Her painting arm and brush, with the brush tip at x, y and the handle turned that many radians. */
function arm(x, y, turn, color) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a, b) => [x + a * c - b * s, y + a * s + b * c];
  const [wx, wy] = at(238, 34);
  const reach = Math.hypot(SHOULDER.x - wx, SHOULDER.y - wy) || 1;
  const [nx, ny] = [-(SHOULDER.y - wy) / reach, (SHOULDER.x - wx) / reach];
  const sag = 34 + 26 * Math.max(0, 1 - reach / 500);
  const edge = (t, side, w0, w1) => {
    const bend = Math.sin(Math.PI * t) * sag;
    const w = side * (w0 + (w1 - w0) * t);
    return `${f(wx + (SHOULDER.x - wx) * t + nx * (bend + w))} ${f(wy + (SHOULDER.y - wy) * t + ny * (bend + w))}`;
  };
  const sleeve = (w0, w1, from = 0) => {
    const ts = [from, 0.2, 0.4, 0.6, 0.8, 1];
    return `M${ts.map((t) => edge(t, -1, w0, w1)).join('L')}A${w1} ${w1} 0 0 1 ${edge(1, 1, w0, w1)}L${ts.reverse().map((t) => edge(t, 1, w0, w1)).join('L')}Z`;
  };
  const deg = f(turn * 180 / Math.PI);
  return `<path d="${sleeve(25, 48)}" transform="translate(12 24)" fill="#04100b" opacity=".28"/>
    <g transform="translate(${f(x)} ${f(y)}) rotate(${deg})"><path d="M66 -6H330Q342 0 330 6H66Z" fill="#8f1e28"/><path d="M66 -5H330V-2H66Z" fill="#e2777a"/></g>
    <path d="${sleeve(25, 48)}" fill="#2a7049" stroke="#1c5638" stroke-width="3" stroke-linejoin="round"/><path d="${sleeve(9, 20)}" fill="#58a878" opacity=".55"/>
    <g transform="translate(${f(x)} ${f(y)}) rotate(${deg})"><path d="M30 -15H72V15H30Z" fill="#d9d4c8"/><path d="M38 -15V15M62 -15V15" stroke="#8f8a7d" stroke-width="3"/><path d="M34 -17C14 -20 -4 -10 -12 0C-4 10 14 20 34 17Z" fill="#4b3421"/><path d="M12 -17C0 -13 -7 -6 -12 0C-7 6 0 13 12 17Q18 0 12 -17Z" fill="${color}"/>
      <path d="M170 -6C196 -34 232 -20 248 6L240 62C206 66 176 52 166 26Z" fill="#f0ad8b"/><g fill="#f8c3a4" stroke="#cf8263" stroke-width="2.5"><path d="M148 -12h34q12 0 12 11t-12 11h-34q-12 0 -12 -11t12 -11z"/><path d="M158 8h34q12 0 12 10t-12 10h-34q-12 0 -12 -10t12 -10z"/><path d="M170 26h30q11 0 11 9t-11 9h-30q-11 0 -11 -9t11 -9z"/><path d="M214 -30C190 -34 164 -28 150 -20C142 -12 150 -4 162 -6L206 -8Z"/></g>
      <path d="M232 -8L258 -2L246 72L218 64Z" fill="#f7efe0" stroke="#d3c4a3" stroke-width="2.5" stroke-linejoin="round"/></g>`;
}

// ---------- The moving scene ----------

export function createEasel(root) {
  root.innerHTML = `<div class="stage">${studio()}<canvas class="painting" width="${BOARD.w * SHARP}" height="${BOARD.h * SHARP}"></canvas>${WEAVE}${elf()}
    <svg class="layer tag" viewBox="0 0 1600 800"><g filter="drop-shadow(4px 7px 5px #0008)"><path d="M1006 670H1318Q1332 670 1332 684V774Q1332 788 1318 788H1006L978 756V702Z" fill="#f7eedb"/></g>
      <path d="M1012 680H1312Q1322 680 1322 690V768Q1322 778 1312 778H1012L989 751V707Z" fill="none" stroke="#b3202a" stroke-width="2.5" stroke-dasharray="8 5"/>
      <circle cx="1002" cy="729" r="8" fill="#5a3216"/><text class="points" x="1024" y="750"></text><text class="unit" x="1312" y="747" text-anchor="end">points now</text></svg>
    ${layer('arm', '<g></g>')}</div>`;
  const find = (selector) => root.querySelector(selector);
  const canvas = find('.painting').getContext('2d');
  const armGroup = find('.arm g');

  let game = null; // { image, paint, path, hairs, settings, now, paused }
  let done = 0;    // brush positions already painted
  let resting = 1; // 0 while painting, 1 with the brush drawn back
  let last = 0;
  let looping = 0;
  let color = '#c8323a';
  let posed = '';

  /** Paints between two neighbouring brush positions: many bristles, each showing the picture. */
  function dab(a, b) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length = Math.hypot(dx, dy) || 1;
    // The brush is as wide as it is long, so it fills corners when it turns.
    const [ux, uy] = [dx / length, dy / length];
    canvas.save();
    canvas.scale(SHARP, SHARP);
    canvas.lineCap = 'round';
    for (const { side, width, reach, tone } of game.hairs) {
      const [ox, oy] = [-uy * side, ux * side];
      canvas.beginPath();
      canvas.moveTo(a.x + ox - ux * reach, a.y + oy - uy * reach);
      canvas.lineTo(b.x + ox + ux * reach, b.y + oy + uy * reach);
      canvas.strokeStyle = game.paint;
      canvas.lineWidth = width;
      canvas.stroke();
      if (tone) {
        canvas.strokeStyle = tone;
        canvas.lineWidth = 1.6;
        canvas.stroke();
      }
    }
    canvas.restore();
  }

  function paintTo(count) {
    const { path, colors } = game;
    for (; done < count; done++) {
      if (done && path[done].down) dab(path[done - 1], path[done]);
    }
    if (count >= path.length) {
      // Fill any pinholes between strokes once the painting is finished.
      canvas.drawImage(game.image, 0, 0, canvas.canvas.width, canvas.canvas.height);
    }
    const at = path[Math.max(0, count - 1)];
    color = colors(at.x, at.y);
  }

  function pose(x, y, turn) {
    const key = `${f(x)} ${f(y)} ${turn.toFixed(3)} ${color}`;
    if (key === posed) return;
    posed = key;
    armGroup.innerHTML = arm(x, y, turn, color);
  }

  function loop(time) {
    if (!game) return;
    const progress = paintProgress(game.now(), game.settings);
    const { path } = game;
    const exact = progress * path.length;
    const count = Math.floor(exact);
    if (count > done) paintTo(count);
    // The brush draws back while a team answers, so nothing hides the picture.
    const away = reduced.matches || game.paused() || progress >= 1;
    const step = Math.min(0.1, (time - last) / 1000 || 0) / 0.35;
    last = time;
    resting = Math.max(0, Math.min(1, resting + (away ? step : -step)));
    const here = path[Math.min(path.length - 1, count)];
    const back = path[Math.max(0, Math.min(path.length - 1, count) - 1)];
    const part = exact - count;
    const [x, y] = [BOARD.x + back.x + (here.x - back.x) * part, BOARD.y + back.y + (here.y - back.y) * part];
    const t = ease(resting);
    const turn = reachFor(x, y);
    pose(x + (REST.x - x) * t, y + (REST.y - y) * t, turn + (REST.turn - turn) * t);
    looping = requestAnimationFrame(loop);
  }

  function clear() {
    cancelAnimationFrame(looping);
    game = null;
    done = 0;
    resting = 1;
    color = '#c8323a';
    canvas.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
    pose(REST.x, REST.y, REST.turn);
  }

  clear();
  return {
    /** Starts a painting. The image must be loaded; only the painted parts are ever drawn. */
    start(image, seed, settings, now, paused) {
      clear();
      const random = seeded(seed);
      const path = brushPath(BOARD.w, BOARD.h, random);
      const hairs = Array.from({ length: BRISTLES }, (_, i) => {
        const across = (i / (BRISTLES - 1)) * 2 - 1;
        const roll = random();
        return {
          side: across * (BRUSH / 2 - 3) + (random() - 0.5) * 2,
          width: BRUSH / BRISTLES + 3 + random() * 2,
          reach: 4 + random() * random() * 46 + 8 * (1 - across * across),
          tone: roll < 0.3 ? 'rgba(255,255,255,.07)' : roll < 0.6 ? 'rgba(0,0,0,.08)' : '',
        };
      });
      const paint = canvas.createPattern(image, 'no-repeat');
      paint.setTransform(new DOMMatrix().scale(BOARD.w / image.naturalWidth, BOARD.h / image.naturalHeight));
      // A tiny copy of the picture gives the paint on the brush its color.
      const small = new OffscreenCanvas(40, 30).getContext('2d', { willReadFrequently: true });
      small.drawImage(image, 0, 0, 40, 30);
      const colors = (x, y) => {
        const px = small.getImageData(Math.max(0, Math.min(39, Math.floor(x / BOARD.w * 40))), Math.max(0, Math.min(29, Math.floor(y / BOARD.h * 30))), 1, 1).data;
        return `rgb(${px[0]} ${px[1]} ${px[2]})`;
      };
      game = { image, paint, path, hairs, colors, settings: { ...settings }, now, paused };
      last = performance.now();
      looping = requestAnimationFrame(loop);
    },
    stop: clear,
    setPoints(points) { find('.points').textContent = points; },
  };
}
