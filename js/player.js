import { createClient } from './net.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'holiday-trivia-team';

const urlRoom = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
const token = saved?.token || Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');

let net = null;
let joined = false;
let round = null;

$('room').value = urlRoom;
if (saved && (!urlRoom || saved.room === urlRoom)) {
  $('room').value = saved.room;
  $('name').value = saved.name;
  // Same phone, same room: go straight back in.
  if (urlRoom) join();
}

function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

function show(id) {
  for (const section of ['join', 'wait', 'play']) $(section).hidden = section !== id;
}

function join() {
  const room = $('room').value.trim().toUpperCase();
  const name = $('name').value.trim();
  if (!room || !name) return;
  $('joinError').textContent = '';
  $('joinButton').disabled = true;
  $('joinButton').textContent = 'Joining…';
  net?.stop();
  net = createClient(room, {
    onOpen() { net.send({ type: 'join', name, token }); },
    onMessage(message) {
      if (message.type === 'joined') {
        joined = true;
        notice('');
        localStorage.setItem(SAVE_KEY, JSON.stringify({ token, room, name: message.name }));
        document.querySelectorAll('.teamName').forEach((el) => { el.textContent = message.name; });
      } else if (message.type === 'refused') leave(message.text);
      else if (message.type === 'removed') {
        localStorage.removeItem(SAVE_KEY);
        leave('The host removed your team.');
      } else if (message.type === 'wrong') {
        $('feedback').textContent = `Not “${message.text}”. Try again!`;
      } else if (message.type === 'state') draw(message);
    },
    onLost(reason) {
      if (joined) notice('Connection lost. Reconnecting…');
      else if (reason === 'no-room') leave('No game found with that room code.');
      else $('joinError').textContent = 'Still trying to connect…';
    },
  });
}

function leave(text) {
  net.stop();
  joined = false;
  round = null;
  notice('');
  $('joinButton').disabled = false;
  $('joinButton').textContent = 'Join game';
  $('joinError').textContent = text;
  show('join');
}

function wait(title, text, scores = []) {
  $('waitTitle').textContent = title;
  $('waitText').textContent = text;
  $('phoneBoard').hidden = !scores.length;
  $('phoneBoard').replaceChildren(...scores.map((team) => {
    const item = document.createElement('li');
    item.classList.toggle('leader', team.rank === 1 && team.score > 0);
    item.append(...[team.rank, team.name, team.roundPoints ? `+${team.roundPoints}` : '', team.score].map((value) => {
      const cell = document.createElement('span');
      cell.textContent = value;
      return cell;
    }));
    return item;
  }));
  show('wait');
}

function draw(s) {
  const standing = `${s.score} points, place ${s.rank} of ${s.teams}`;
  if (s.phase !== 'round') round = null;
  if (s.phase === 'lobby') wait('Get ready!', 'Watch the big screen. The game starts soon.');
  else if (s.phase === 'loading') wait('Next movie coming up', 'Eyes on the big screen.');
  else if (s.phase === 'reveal') {
    wait(s.roundPoints ? `+${s.roundPoints} points!` : 'No points this time', `It was ${s.title}. You have ${standing}.`, s.scores);
  } else if (s.phase === 'final') wait(s.rank === 1 && s.score ? 'You won!' : 'Game over', `You finished with ${standing}.`, s.scores);
  else if (s.roundPoints) wait(`Correct! +${s.roundPoints}`, 'Waiting for the other teams.');
  else {
    if (round !== s.round) {
      round = s.round;
      $('guess').value = '';
      $('feedback').textContent = '';
    }
    $('playRound').textContent = `Movie ${s.round + 1} of ${s.rounds}`;
    $('playWorth').textContent = `Worth ${s.worth} points`;
    if ($('play').hidden) { show('play'); $('guess').focus(); }
  }
}

$('joinForm').onsubmit = (event) => { event.preventDefault(); join(); };
$('guessForm').onsubmit = (event) => {
  event.preventDefault();
  const text = $('guess').value.trim();
  if (!text || round === null) return;
  const sent = net.send({ type: 'guess', round, text });
  $('feedback').textContent = sent ? '' : 'Not sent. Reconnecting…';
  if (sent) $('guess').select();
};
