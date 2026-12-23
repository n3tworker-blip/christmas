import { createClient } from './net.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'holiday-trivia-team';

const urlRoom = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
const token = saved?.token || Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');

let net = null;
let joined = false;
let round = null;
let buzzing = 0;     // when the buzzer was hit, until the host answers
let deadline = 0;    // when the answering time runs out
let countdown = null;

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
  for (const section of ['join', 'wait', 'buzz', 'play']) $(section).hidden = section !== id;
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
  stopAnswering();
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
    item.classList.toggle('lost', team.roundPoints < 0);
    item.append(...[team.rank, team.name, signed(team.roundPoints), team.score].map((value) => {
      const cell = document.createElement('span');
      cell.textContent = value;
      return cell;
    }));
    return item;
  }));
  show('wait');
}

const signed = (points) => (points > 0 ? `+${points}` : points || '');

function newRound(s) {
  if (round === s.round) return;
  round = s.round;
  $('guess').value = '';
  $('feedback').textContent = '';
}

function drawBuzzer(s) {
  newRound(s);
  const label = `Movie ${s.round + 1} of ${s.rounds}`;
  if (s.buzzer.yours) {
    buzzing = 0;
    $('playRound').textContent = label;
    if (!countdown) {
      deadline = Date.now() + s.buzzer.ms;
      countdown = setInterval(countDown, 100);
    }
    countDown();
    if ($('play').hidden) { show('play'); $('guess').focus(); }
    return;
  }
  // Point updates can cross with our buzz. Wait for the host's word before giving up the answer box.
  if (buzzing && s.buzzer.open && Date.now() - buzzing < 2000) return;
  stopAnswering();
  $('buzzRound').textContent = label;
  $('buzzWorth').textContent = s.buzzer.open ? `Worth ${s.worth} points` : `${s.buzzer.name} buzzed in!`;
  $('buzzHint').textContent = s.buzzer.open ? `Hit the buzzer to stop the painting. You get ${s.buzzer.seconds} seconds to name the movie. A wrong answer costs 250 points.` : 'Get ready in case they miss.';
  $('buzzer').disabled = !s.buzzer.open;
  show('buzz');
}

function countDown() {
  const left = Math.max(0, deadline - Date.now());
  $('playWorth').textContent = `${Math.ceil(left / 1000)} seconds to answer`;
  // Out of time: whatever has been typed is the answer.
  if (!left && countdown) { sendGuess($('guess').value.trim()); stopAnswering(); }
}

function stopAnswering() {
  clearInterval(countdown);
  countdown = null;
  buzzing = 0;
}

function draw(s) {
  const standing = `${s.score} points, place ${s.rank} of ${s.teams}`;
  if (s.phase !== 'round') { round = null; stopAnswering(); }
  if (s.phase === 'lobby') wait('Get ready!', 'Watch the big screen. The game starts soon.');
  else if (s.phase === 'loading') wait('Next movie coming up', 'Eyes on the big screen.');
  else if (s.phase === 'reveal') {
    wait(s.roundPoints ? `${signed(s.roundPoints)} points!` : 'No points this time', `It was ${s.title}. You have ${standing}.`, s.scores);
  } else if (s.phase === 'final') wait(s.rank === 1 && s.score ? 'You won!' : 'Game over', `You finished with ${standing}.`, s.scores);
  else if (s.roundPoints < 0) { stopAnswering(); wait(`${s.roundPoints} points`, 'That was your try for this round. Watch the big screen.'); }
  else if (s.buzzer) drawBuzzer(s);
  else if (s.roundPoints) wait(`Correct! +${s.roundPoints}`, 'Waiting for the other teams.');
  else {
    newRound(s);
    $('playRound').textContent = `Movie ${s.round + 1} of ${s.rounds}`;
    $('playWorth').textContent = `Worth ${s.worth} points`;
    if ($('play').hidden) { show('play'); $('guess').focus(); }
  }
}

$('joinForm').onsubmit = (event) => { event.preventDefault(); join(); };
$('buzzer').onclick = () => {
  if (round === null || !net.send({ type: 'buzz', round })) return;
  buzzing = Date.now();
  $('guess').value = '';
  $('feedback').textContent = '';
  $('playWorth').textContent = 'Buzzing in…';
  // Phones only open the keyboard straight from a tap, so go to the answer box right away.
  show('play');
  $('guess').focus();
};
function sendGuess(text) {
  const sent = net.send({ type: 'guess', round, text });
  $('feedback').textContent = sent ? '' : 'Not sent. Reconnecting…';
  return sent;
}
$('guessForm').onsubmit = (event) => {
  event.preventDefault();
  const text = $('guess').value.trim();
  if (!text || round === null) return;
  if (sendGuess(text)) $('guess').select();
};
