import { createHost } from './net.js';
import { isCorrect, cluesShown, pointsFor, roundLengthMs, rankTeams } from './game.js';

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
  settings: saved?.settings || { rounds: movies.length, clueInterval: 4, finalSeconds: 14 },
  teams: (saved?.teams || []).map((t) => ({ ...t, clientId: null })),
};
state.settings.rounds = clamp(state.settings.rounds, 1, movies.length);
state.index = clamp(state.index, 0, state.settings.rounds - 1);
if (state.phase === 'round' || state.phase === 'loading') {
  // The page was refreshed mid-round: offer to play that round again.
  state.phase = 'lobby';
  state.teams.forEach((t) => { t.roundPoints = 0; });
}

let startedAt = 0;
let shown = 0;
let ticker = null;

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

const movie = () => movies[state.index];
const total = (team) => team.score + team.roundPoints;
const standings = () => rankTeams(state.teams.map((t) => ({ ...t, score: total(t) })));

// ---------- Messages from phones ----------

function handleMessage(clientId, message) {
  if (message.type === 'join') return join(clientId, message);
  const team = state.teams.find((t) => t.clientId === clientId);
  if (team && message.type === 'guess') guess(team, message);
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

function guess(team, message) {
  if (state.phase !== 'round' || message.round !== state.index || team.roundPoints) return;
  // Settle the clock first so the points match this exact moment.
  tick();
  if (state.phase !== 'round') return;
  const text = String(message.text || '').slice(0, 80);
  if (!isCorrect(text, movie())) {
    net.send(team.clientId, { type: 'wrong', text });
    return;
  }
  team.roundPoints = pointsFor(shown, movie().clues.length);
  render();
  endIfEveryoneSolved();
}

// ---------- Game flow ----------

async function startRound() {
  state.teams.forEach((t) => { t.roundPoints = 0; });
  state.phase = 'loading';
  render();
  // The clock only starts once the picture is ready to show.
  const scene = $('scene');
  scene.src = `images/${movie().image}`;
  try { await scene.decode(); notice(''); }
  catch { notice(`Could not load images/${movie().image}`); }
  shown = 0;
  startedAt = Date.now();
  state.phase = 'round';
  render();
  clearInterval(ticker);
  ticker = setInterval(tick, 100);
}

function tick() {
  if (state.phase !== 'round') return;
  const { clues } = movie();
  const elapsed = Date.now() - startedAt;
  const length = roundLengthMs(clues.length, state.settings);
  if (elapsed >= length) return endRound();
  $('timerFill').style.width = `${100 - (elapsed / length) * 100}%`;
  const now = cluesShown(elapsed, clues.length, state.settings.clueInterval);
  if (now !== shown) { shown = now; render(); }
  endIfEveryoneSolved();
}

function endIfEveryoneSolved() {
  const playing = state.teams.filter((t) => t.clientId !== null || Date.now() - t.leftAt < REJOIN_MS);
  if (state.phase === 'round' && playing.length && playing.every((t) => t.roundPoints)) endRound();
}

function endRound() {
  if (state.phase !== 'round') return;
  clearInterval(ticker);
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

function playAgain() {
  state.teams.forEach((t) => { t.score = 0; t.roundPoints = 0; });
  state.index = 0;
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
  const { rounds, clueInterval, finalSeconds } = state.settings;
  $('setRounds').max = movies.length;
  $('setRounds').value = rounds;
  $('setRounds').disabled = state.index > 0;
  $('setInterval').value = clueInterval;
  $('setFinal').value = finalSeconds;
  $('start').disabled = !state.teams.some((t) => t.clientId !== null);
  $('start').textContent = state.index > 0 ? `Resume at movie ${state.index + 1}` : 'Start game';
}

function renderRound() {
  const { clues } = movie();
  const count = state.phase === 'round' ? shown : 0;
  $('scene').style.visibility = state.phase === 'round' ? '' : 'hidden';
  const list = $('clues');
  while (list.children.length > count) list.lastChild.remove();
  while (list.children.length < count) {
    const item = document.createElement('li');
    item.textContent = clues[list.children.length];
    list.append(item);
  }
  $('worth').textContent = pointsFor(count, clues.length);
  const solved = state.teams.filter((t) => t.roundPoints).length;
  $('solvedCount').textContent = `${solved} of ${state.teams.length} teams have it`;
}

function board() {
  return standings().map((team) => {
    const item = document.createElement('li');
    const cells = [team.rank, team.name, team.roundPoints ? `+${team.roundPoints}` : '', team.score];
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
  for (const team of ranked) {
    if (team.clientId === null) continue;
    net.send(team.clientId, {
      type: 'state',
      phase: state.phase,
      round: state.index,
      rounds: state.settings.rounds,
      worth: state.phase === 'round' ? pointsFor(shown, movie().clues.length) : 0,
      roundPoints: team.roundPoints,
      score: team.score,
      rank: team.rank,
      teams: ranked.length,
      title: state.phase === 'reveal' ? movie().title : '',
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

$('setRounds').onchange = (e) => { state.settings.rounds = clamp(e.target.value, 1, movies.length); render(); };
$('setInterval').onchange = (e) => { state.settings.clueInterval = clamp(e.target.value, 2, 60); render(); };
$('setFinal').onchange = (e) => { state.settings.finalSeconds = clamp(e.target.value, 3, 120); render(); };
$('start').onclick = startRound;
$('endRound').onclick = endRound;
$('next').onclick = next;
$('again').onclick = playAgain;

render();
