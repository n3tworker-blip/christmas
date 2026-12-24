import { createHost } from './net.js';
import { isCorrect, cluesShown, pointsFor, roundLengthMs, rankTeams, shuffle } from './game.js';
import { PIECES, MODES, chooseRoundType, piecesShown, puzzlePoints, puzzleLengthMs } from './puzzle.js';
import { BUZZ_SECONDS, BUZZ_GRACE_MS, WRONG_BUZZ, paintStep, paintPoints, paintLengthMs } from './paint.js';
import { createSantaTable } from './santa.js';
import { createEasel } from './artist.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'holiday-trivia-host';
const NAME_MAX = 24;
const REJOIN_MS = 15000; // a dropped phone still counts as playing for this long

const movies = await loadMovies();
const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null');

// Teams: { token, name, score, roundPoints, clientId }. clientId is null while disconnected.
const state = {
  room: saved?.room || makeRoomCode(),
  phase: saved?.phase || 'lobby',
  index: saved?.index || 0,
  settings: {
    rounds: movies.length, movies: 'all', mode: 'mix', firstClue: 8, clueInterval: 4, paintSeconds: 30, finalSeconds: 14,
    ...saved?.settings,
  },
  order: savedOrder(), // which movie each round uses, as positions in the movie list
  // One { type, seed } per round started, so replaying a round after a refresh repeats it exactly.
  plan: saved?.plan || [],
  teams: (saved?.teams || []).map((t) => ({ ...t, clientId: null })),
};
if (!['all', 'holiday'].includes(state.settings.movies)) state.settings.movies = 'all';
state.settings.rounds = clamp(state.settings.rounds, 1, playing().length);
state.index = clamp(state.index, 0, state.settings.rounds - 1);
if (!MODES.includes(state.settings.mode)) state.settings.mode = 'mix';
if (state.phase === 'round' || state.phase === 'loading') {
  // The page was refreshed mid-round: offer to play that round again.
  state.phase = 'lobby';
  state.teams.forEach((t) => { t.roundPoints = 0; });
}

let startedAt = 0;
let shown = 0;
let ticker = null;
let run = 0; // goes up with every round start and restart, so a slow picture cannot start an abandoned round
let table = null; // Santa's table, drawn the first time it is needed
let easel = null; // and the elf's easel
let buzz = null;  // { token, name, at } while a team that buzzed in is answering
let flash = '';   // short news on the painting, such as a wrong answer
let flashTimer = 0;

const net = createHost(state.room, {
  onReady() { notice(''); showQr(); },
  onMessage: handleMessage,
  onLeave(clientId) {
    const team = state.teams.find((t) => t.clientId === clientId);
    if (!team) return;
    team.clientId = null;
    team.leftAt = Date.now();
    render();
  },
  onProblem: notice,
});

async function loadMovies() {
  try {
    const response = await fetch('data/movies.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const list = await response.json();
    if (!list.length) throw new Error('the list is empty');
    return list;
  } catch (error) {
    notice(`Could not load data/movies.json: ${error.message}`);
    throw error;
  }
}

/** Positions in the movie list, in playing order, for the chosen set of movies. */
function playing() {
  return state.settings.movies === 'holiday' ? state.order.filter((i) => movies[i].holiday) : state.order;
}

function savedOrder() {
  const inOrder = movies.map((_, i) => i);
  // Keep the saved order only if it still covers every movie exactly once.
  if (saved?.order?.length === movies.length && inOrder.every((i) => saved.order.includes(i))) return saved.order;
  // A game already under way in an older version was playing the list from the top.
  return saved?.index ? inOrder : shuffle(inOrder);
}

function makeRoomCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  return Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => letters[n % letters.length]).join('');
}

function clamp(value, min, max) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
}

function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

function save() {
  sessionStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

const movie = () => movies[playing()[state.index]];
const isPuzzle = () => state.plan[state.index]?.type === 'puzzle';
const isPaint = () => state.plan[state.index]?.type === 'paint';
const total = (team) => team.score + team.roundPoints;
const standings = () => rankTeams(state.teams.map((t) => ({ ...t, score: total(t) })));

// ---------- Messages from phones ----------

function handleMessage(clientId, message) {
  if (message.type === 'join') return join(clientId, message);
  const team = state.teams.find((t) => t.clientId === clientId);
  if (team && message.type === 'guess') guess(team, message);
  if (team && message.type === 'buzz') buzzIn(team, message);
}

function join(clientId, message) {
  const token = String(message.token || '').slice(0, 64);
  const name = String(message.name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  const refuse = (text) => net.send(clientId, { type: 'refused', text });
  if (!token || !name) return refuse('Enter a team name.');

  let team = state.teams.find((t) => t.token === token);
  if (!team) {
    if (state.teams.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      return refuse('That team name is taken. Try another.');
    }
    team = { token, name, score: 0, roundPoints: 0, clientId };
    state.teams.push(team);
  }
  team.clientId = clientId;
  net.send(clientId, { type: 'joined', name: team.name });
  render();
}

/** The first buzz stops the painting. Each team gets one try per round. */
function buzzIn(team, message) {
  if (state.phase !== 'round' || !isPaint() || message.round !== state.index) return;
  tick(); // settle the clock, which may also end the round
  if (state.phase !== 'round') return;
  if (!buzz && !team.roundPoints) {
    buzz = { token: team.token, name: team.name, at: Date.now() };
    setFlash('');
  }
  render(); // also tells a team that was too late
}

function closeBuzz() {
  // The painting carries on from where it stopped.
  startedAt += Date.now() - buzz.at;
  buzz = null;
}

function wrongBuzz() {
  const team = state.teams.find((t) => t.token === buzz.token);
  closeBuzz();
  if (team) {
    team.roundPoints = WRONG_BUZZ;
    setFlash(`Not this time, ${team.name}! ${WRONG_BUZZ} points`);
  }
  render();
  endIfEveryoneSolved();
}

function setFlash(text) {
  clearTimeout(flashTimer);
  flash = text;
  if (text) flashTimer = setTimeout(() => { flash = ''; if (state.phase === 'round') renderRound(); }, 3000);
}

function guess(team, message) {
  if (isPaint() && buzz?.token !== team.token) return;
  if (state.phase !== 'round' || message.round !== state.index || team.roundPoints) return;
  // Settle the clock first so the points match this exact moment.
  tick();
  if (state.phase !== 'round' || team.roundPoints) return;
  const text = String(message.text || '').slice(0, 80);
  if (!isCorrect(text, movie())) {
    if (isPaint()) return wrongBuzz();
    net.send(team.clientId, { type: 'wrong', text });
    return;
  }
  team.roundPoints = worthNow();
  if (isPaint()) return endRound(); // only one team can win a painting
  render();
  endIfEveryoneSolved();
}

// ---------- Game flow ----------

/** Picks clues or puzzle for this round, keeping an earlier choice if the round is replayed. */
function planRound() {
  const { mode } = state.settings;
  const planned = state.plan[state.index];
  if (planned && (mode === 'mix' || mode === planned.type)) return;
  const [seed, coin] = crypto.getRandomValues(new Uint32Array(2));
  state.plan = state.plan.slice(0, state.index);
  const type = chooseRoundType(mode, state.plan.filter(Boolean).map((round) => round.type), () => coin / 2 ** 32);
  // By position, not push: a game saved by an older version has no plan for its earlier rounds.
  state.plan[state.index] = { type, seed };
}

/** How far this round has got: clues or pieces showing, what an answer is worth, and its length. */
function shownAt(elapsed) {
  if (isPaint()) return paintStep(elapsed, state.settings);
  return isPuzzle() ? piecesShown(elapsed, PIECES)
    : cluesShown(elapsed, movie().clues.length, state.settings);
}
function worthNow() {
  if (isPaint()) return paintPoints(shown);
  return isPuzzle() ? puzzlePoints(shown, PIECES) : pointsFor(shown, movie().clues.length);
}
function roundLength() {
  if (isPaint()) return paintLengthMs(state.settings);
  return isPuzzle() ? puzzleLengthMs(PIECES, state.settings) : roundLengthMs(movie().clues.length, state.settings);
}

/** The round's own clock, which stands still while a team that buzzed in is answering. */
const roundTime = () => (buzz ? buzz.at : Date.now()) - startedAt;

async function startRound() {
  const thisRun = ++run;
  state.teams.forEach((t) => { t.roundPoints = 0; });
  planRound();
  shown = 0;
  buzz = null;
  setFlash('');
  state.phase = 'loading';
  render();
  // The clock only starts once the picture is ready to show.
  // The picture stays off the page in puzzles and paintings, which only draw the parts already shown.
  const scene = isPuzzle() || isPaint() ? new Image() : $('scene');
  scene.src = `images/${movie().image}`;
  let loaded = false;
  try { await scene.decode(); loaded = true; notice(''); }
  catch { notice(`Could not load images/${movie().image}`); }
  if (thisRun !== run) return;
  startedAt = Date.now();
  shown = shownAt(0);
  state.phase = 'round';
  if (isPuzzle() && loaded) table.start(scene, state.plan[state.index].seed, roundTime);
  if (isPaint() && loaded) easel.start(scene, state.plan[state.index].seed, state.settings, roundTime, () => buzz !== null);
  render();
  clearInterval(ticker);
  ticker = setInterval(tick, 100);
}

function tick() {
  if (state.phase !== 'round') return;
  if (buzz) {
    const wait = Date.now() - buzz.at;
    $('buzzCount').textContent = secondsLeft();
    if (wait >= BUZZ_SECONDS * 1000 + BUZZ_GRACE_MS) wrongBuzz();
    return;
  }
  const elapsed = roundTime();
  const length = roundLength();
  if (elapsed >= length) return endRound();
  $('timerFill').style.width = `${100 - (elapsed / length) * 100}%`;
  const now = shownAt(elapsed);
  if (now !== shown) { shown = now; render(); }
  endIfEveryoneSolved();
}

const secondsLeft = () => Math.max(0, Math.ceil(BUZZ_SECONDS - (Date.now() - buzz.at) / 1000));

function endIfEveryoneSolved() {
  const playing = state.teams.filter((t) => t.clientId !== null || Date.now() - t.leftAt < REJOIN_MS);
  if (state.phase === 'round' && playing.length && playing.every((t) => t.roundPoints)) endRound();
}

function endRound() {
  if (state.phase !== 'round') return;
  clearInterval(ticker);
  table?.stop();
  easel?.stop();
  buzz = null;
  state.phase = 'reveal';
  render();
}

function next() {
  state.teams.forEach((t) => { t.score += t.roundPoints; t.roundPoints = 0; });
  if (state.index + 1 >= state.settings.rounds) {
    state.phase = 'final';
    render();
  } else {
    state.index++;
    startRound();
  }
}

/** Back to the lobby with the same teams, scores at zero, and a new movie order. */
function newGame() {
  run++;
  clearInterval(ticker);
  table?.stop();
  easel?.stop();
  buzz = null;
  state.teams.forEach((t) => { t.score = 0; t.roundPoints = 0; });
  state.index = 0;
  state.order = shuffle(state.order);
  state.plan = [];
  state.phase = 'lobby';
  render();
}

// ---------- Drawing ----------

function render() {
  save();
  const visible = state.phase === 'loading' ? 'round' : state.phase;
  for (const id of ['lobby', 'round', 'reveal', 'final']) $(id).hidden = id !== visible;
  $('roomLabel').textContent = `Room ${state.room}`;
  $('roundLabel').textContent = state.phase === 'final' ? '' : `Movie ${state.index + 1} of ${state.settings.rounds}`;
  // Nothing to restart before the first round, and the final screen has its own button.
  $('restart').hidden = state.phase === 'final' || (state.phase === 'lobby' && state.index === 0 && !state.plan.length);
  if (visible === 'lobby') renderLobby();
  if (visible === 'round') renderRound();
  if (visible === 'reveal') renderReveal();
  if (visible === 'final') renderFinal();
  sendStates();
}

function renderLobby() {
  $('roomCode').textContent = state.room;
  $('teamCount').textContent = state.teams.length || '';
  $('noTeams').hidden = state.teams.length > 0;
  $('teamList').replaceChildren(...state.teams.map((team) => {
    const item = document.createElement('li');
    item.classList.toggle('away', team.clientId === null);
    const remove = document.createElement('button');
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${team.name}`);
    remove.onclick = () => {
      state.teams = state.teams.filter((t) => t !== team);
      if (team.clientId !== null) net.send(team.clientId, { type: 'removed' });
      render();
    };
    item.append(team.name, remove);
    return item;
  }));
  const { rounds, mode, firstClue, clueInterval, paintSeconds, finalSeconds } = state.settings;
  $('setMovies').value = state.settings.movies;
  $('setMovies').disabled = state.index > 0;
  $('setRounds').max = playing().length;
  $('setRounds').value = rounds;
  $('setRounds').disabled = state.index > 0;
  $('setMode').value = mode;
  $('setFirst').value = firstClue;
  $('setInterval').value = clueInterval;
  $('setPaint').value = paintSeconds;
  $('setFinal').value = finalSeconds;
  $('start').disabled = !state.teams.some((t) => t.clientId !== null);
  $('start').textContent = state.index > 0 ? `Resume at movie ${state.index + 1}` : 'Start game';
}

function renderRound() {
  const puzzle = isPuzzle();
  const paint = isPaint();
  $('clueView').hidden = puzzle || paint;
  $('timer').hidden = puzzle || paint;
  $('paintView').hidden = !paint;
  if (paint) {
    easel ||= createEasel($('paintStage'));
    easel.setPoints(worthNow());
    $('buzzBox').hidden = !buzz && !flash;
    $('buzzBox').classList.toggle('answering', buzz !== null);
    $('buzzText').textContent = buzz ? `${buzz.name} buzzed in!` : flash;
    $('buzzCount').textContent = buzz ? secondsLeft() : '';
  }
  $('puzzleView').hidden = !puzzle;
  if (puzzle) {
    table ||= createSantaTable($('puzzleView'));
    table.setPoints(worthNow());
  }
  const { clues } = movie();
  const count = state.phase === 'round' && !puzzle && !paint ? shown : 0;
  $('scene').style.visibility = state.phase === 'round' ? '' : 'hidden';
  const list = $('clues');
  while (list.children.length > count) list.lastChild.remove();
  while (list.children.length < count) {
    const item = document.createElement('li');
    item.textContent = clues[list.children.length];
    list.append(item);
  }
  $('worth').textContent = worthNow();
  const solved = state.teams.filter((t) => t.roundPoints).length;
  $('solvedCount').textContent = paint
    ? `Hit the buzzer when you know it!${solved ? ` ${solved} of ${state.teams.length} teams out` : ''}`
    : `${solved} of ${state.teams.length} teams have it`;
}

const signed = (points) => (points > 0 ? `+${points}` : points || '');

function board() {
  return standings().map((team) => {
    const item = document.createElement('li');
    item.classList.toggle('leader', team.rank === 1 && team.score > 0);
    item.classList.toggle('lost', team.roundPoints < 0);
    const cells = [team.rank, team.name, signed(team.roundPoints), team.score];
    item.append(...cells.map((text) => {
      const cell = document.createElement('span');
      cell.textContent = text;
      return cell;
    }));
    return item;
  });
}

function renderReveal() {
  $('answer').textContent = movie().title;
  $('revealScene').src = `images/${movie().image}`;
  $('boardLabel').textContent = `After movie ${state.index + 1} of ${state.settings.rounds}`;
  $('board').replaceChildren(...board());
  $('next').textContent = state.index + 1 >= state.settings.rounds ? 'Show final standings' : 'Next movie';
}

function renderFinal() {
  const winners = standings().filter((t) => t.rank === 1 && t.score > 0).map((t) => t.name);
  $('winner').textContent = winners.length === 0 ? 'Nobody scored this time'
    : winners.length === 1 ? `${winners[0]} wins!` : `It's a tie: ${winners.join(' and ')}`;
  $('finalBoard').replaceChildren(...board());
}

/** Phones only learn what they need. The title goes out at the reveal, clues never do. */
function sendStates() {
  const ranked = standings();
  const scores = ['reveal', 'final'].includes(state.phase)
    ? ranked.map(({ rank, name, roundPoints, score }) => ({ rank, name, roundPoints, score })) : [];
  for (const team of ranked) {
    if (team.clientId === null) continue;
    net.send(team.clientId, {
      type: 'state',
      phase: state.phase,
      round: state.index,
      rounds: state.settings.rounds,
      worth: state.phase === 'round' ? worthNow() : 0,
      roundPoints: team.roundPoints,
      score: team.score,
      rank: team.rank,
      teams: ranked.length,
      title: state.phase === 'reveal' ? movie().title : '',
      scores,
      // Only painting rounds need the buzzer. ms is what is left of the answering time.
      ...(isPaint() && state.phase === 'round' && {
        buzzer: buzz ? { yours: buzz.token === team.token, name: buzz.name, ms: Math.max(0, BUZZ_SECONDS * 1000 - (Date.now() - buzz.at)) } : { open: true, seconds: BUZZ_SECONDS },
      }),
    });
  }
}

function showQr() {
  const url = new URL('./', location.href);
  url.search = `?room=${state.room}`;
  const code = qrcode(0, 'M');
  code.addData(url.href);
  code.make();
  $('qr').innerHTML = code.createSvgTag({ scalable: true, margin: 8 });
  $('joinUrl').textContent = url.href;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    notice('Local preview: phones cannot open this address. Use the published site to play.');
  }
}

$('setRounds').onchange = (e) => { state.settings.rounds = clamp(e.target.value, 1, playing().length); render(); };
$('setMovies').onchange = (e) => {
  // Playing every movie stays "every movie" when the set changes size.
  const everyMovie = state.settings.rounds === playing().length;
  state.settings.movies = e.target.value;
  state.settings.rounds = everyMovie ? playing().length : Math.min(state.settings.rounds, playing().length);
  render();
};
$('setMode').onchange = (e) => { state.settings.mode = e.target.value; render(); };
$('setFirst').onchange = (e) => { state.settings.firstClue = clamp(e.target.value, 2, 60); render(); };
$('setInterval').onchange = (e) => { state.settings.clueInterval = clamp(e.target.value, 2, 60); render(); };
$('setPaint').onchange = (e) => { state.settings.paintSeconds = clamp(e.target.value, 10, 120); render(); };
$('setFinal').onchange = (e) => { state.settings.finalSeconds = clamp(e.target.value, 3, 120); render(); };
$('start').onclick = startRound;
$('endRound').onclick = endRound;
$('next').onclick = next;
$('again').onclick = newGame;
$('restart').onclick = () => { $('restartDialog').returnValue = ''; $('restartDialog').showModal(); };
$('restartDialog').onclose = () => { if ($('restartDialog').returnValue === 'restart') newGame(); };

render();
