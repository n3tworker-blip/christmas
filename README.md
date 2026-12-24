# Holiday Movie Trivia

A party game played on one big screen and everyone's phones. An AI-generated scene hints at a movie, clues appear one at a time, and teams race to type the title. The earlier you answer, the more points you get.

**Status:** the core game works, with 23 movies, 15 of them holiday. Play at <https://n3tworker-blip.github.io/christmas/host.html>.

Items marked _(proposed)_ are built as described but have not been confirmed.

## How it plays

1. The host opens the **admin page** on the big screen. It shows a QR code and the teams that have joined.
2. Players scan the code with their phones, enter a **team name**, and land in a waiting room. Each phone is one team _(proposed)_.
3. The host starts the game. Movies come up in a new random order each game, with no repeats.
4. Each round is one of three types, picked at random:
   - **Clues:** the image appears alone for 8 seconds, then a new clue appears every 4 seconds. Clues go from hardest to easiest.
   - **Puzzle:** Santa sits at a holiday table, putting together a jigsaw of the image. One piece is in place at the start, and he adds another every 4 seconds. There are no clues and no countdown.
   - **Painting:** An elf paints the image on a blank canvas over 30 seconds while the points drop. Phones show a red buzzer. The first team to hit it stops the painting and has 10 seconds to name the movie.
5. Teams type their guess on their phones at any time during the round.
6. The round ends with the movie title, who got it, and the leaderboard. Phones show the leaderboard too.
7. After the last movie, the final standings are shown.

The host can press **Restart game** at any time. After a confirmation, scores go back to zero, the movies are reshuffled, and the teams stay connected.

## Round timing and scoring

### Clues round

The 4-second interval and four clues come from the original idea. The points and end time are proposed.

| Time | On screen | Points for a correct answer _(proposed)_ |
| --- | --- | --- |
| 0s | Image only | 1000 |
| 8s | Clue 1 (hardest) | 800 |
| 12s | Clue 2 | 600 |
| 16s | Clue 3 | 400 |
| 20s | Clue 4 (easiest) | 200 |
| 34s | Round ends, answer revealed | 0 |

### Puzzle round

The first piece comes from the original idea, and the 4-second interval was chosen by the project owner. It is fixed: the lobby cannot change it. The 12 pieces (4 across, 3 down), the points, and the end time are proposed.

| Time | On screen | Points for a correct answer _(proposed)_ |
| --- | --- | --- |
| 0s | 1 piece | 1000 |
| 4s | 2 pieces | 927 |
| 8s | 3 pieces | 855 |
| … | One more piece every 4 seconds | About 73 fewer each time |
| 44s | All 12 pieces | 200 |
| 58s | Round ends, answer revealed | 0 |

Pieces are cut and placed in a different random order each round. Each one lands just as the points drop.

### Painting round

The 30 seconds, the buzzer, the 10 seconds to answer, and the 250-point penalty come from the project owner. The rest is proposed.

- Points fall from 1000 on a blank canvas to 200 when the painting is finished, 10 at a time. The round ends 14 seconds after that.
- Buzzing in stops the painting and the points. A right answer earns the points showing and ends the round.
- A wrong answer, or no answer in time, costs 250 points. The painting then carries on. Scores can go below zero.
- Each team gets one try per round. If every team misses, the round ends.
- When time runs out, whatever the team has typed is sent as its answer.

### Rules for all types

Proposed rules:

- The first three rounds are one of each type, in random order. After that the type is random, but never the same more than twice in a row.
- In clues and puzzle rounds, teams can keep guessing until they are right, and wrong guesses cost nothing.
- Points depend on when the server receives the answer, not on the phone's clock.
- Matching ignores capitalization, punctuation, and a leading "The" or "A". It accepts small typos and listed alternate titles.
- A round ends early once every team has the answer. A phone that drops out counts as playing for 15 more seconds.
- The host can choose all movies or holiday movies only, and change the number of movies, the time before the first clue, the clue interval, the painting time, and the extra time once everything is shown in the lobby.
- The host can also choose "Mix at random" (the default), "Clues only", or "Puzzle only".
- With more or fewer than four clues, the points spread evenly from 1000 down to 200.

## Screens

| Screen | Device | Shows |
| --- | --- | --- |
| Lobby | Big screen | QR code, joined teams, Start button |
| Clues round | Big screen | Image on the left, clues appearing on the right, countdown |
| Puzzle round | Big screen | Santa's table with the jigsaw, points now |
| Reveal | Big screen | Movie title, round results, leaderboard, Next button |
| Final | Big screen | Winning teams |
| Join | Phone | Team name entry |
| Play | Phone | Answer box, then correct or try-again feedback |

## Look and feel

- Holiday-themed backgrounds surround the puzzle on every screen: snow, string lights, evergreens, warm colors.
- The theme applies to the interface. The movies themselves can be any genre unless the movie list says otherwise.
- Clue text must be readable from across a room.

The layout follows a similar "guess the song" puzzle: scene on the left, four clues in a panel on the right. This game uses the same layout for movies, with the clues revealed one by one.

## Movie content

The lobby can play all movies or holiday movies only. The game plays however many are in `data/movies.json`, shuffled for each game. To add one, put its image in `images/` and add an entry:

```json
{
  "id": "001",
  "title": "Example Movie",
  "alternateTitles": [],
  "holiday": true,
  "image": "001.jpg",
  "clues": ["Hardest", "Harder", "Easier", "Easiest"]
}
```

**Images**

- Show an original scene that suggests the plot, setting, or theme. Do not recreate a scene from the movie.
- Leave out the title, readable text, logos, and actor likenesses.
- Use neutral filenames such as `001.jpg`, so the file does not reveal the answer.

**Clues**

- Clue 1 is vague, and clue 4 should let most people get it.
- Never include a word from the title.
- Keep each clue to about 15 words so it can be read in 4 seconds.

## How it works

GitHub Pages only serves files and cannot run a game server, so **the host's browser is the server**. Phones connect to it over WebRTC using [PeerJS](https://peerjs.com). There is no build step and no account to set up.

| Path | Purpose |
| --- | --- |
| `host.html`, `js/host.js` | Big screen: lobby, timer, scoring, leaderboard |
| `index.html`, `js/player.js` | Phone: join and answer |
| `js/game.js` | Rules: answer matching, points, ranking |
| `js/puzzle.js` | Puzzle rules: round type, piece timing, points, jigsaw cuts |
| `js/paint.js`, `js/artist.js` | Painting rules, and the elf at the easel |
| `js/santa.js` | Santa's table: the drawing and its animation |
| `js/net.js` | All networking, kept apart so it can be replaced |
| `data/movies.json`, `images/` | Movies |
| `vendor/` | PeerJS 1.5.4 and qrcode-generator 1.4.4, both MIT licensed |

Good to know:

- The host tab must stay open. Refreshing it keeps the room and scores, but a round in progress has to be replayed. The replay has the same type and the same puzzle. Closing it ends the game.
- Phones that disconnect rejoin with their team and score.
- Phones are never sent clues or images, and only get the title at the reveal. However, `data/movies.json` is a public file on the site, so a determined player could look up the answers.
- Connections are set up through PeerJS's free public service, which has no uptime guarantee. If it proves unreliable, `js/net.js` can be moved to a hosted backend.

## Build order

1. ~~Lobby, QR code, and team join~~
2. ~~Round loop with timed clues, answers, and scoring~~
3. ~~Reveal, leaderboard, and final standings~~
4. ~~First version of the holiday theme~~
5. ~~Publish to GitHub Pages~~, then try it with real phones
6. The full set of movies, images, and clues
7. Rehearsal with a full group

## Run and test locally

```sh
python3 -m http.server 8000
```

- Host screen: <http://localhost:8000/host.html>. Phones cannot open a localhost address, so use another browser window as a player.
- Tests: <http://localhost:8000/tests/> checks the rules, then plays full games with a real host page and two phone pages. It needs internet access. Add `?part=rules`, `?part=game`, `?part=puzzle`, `?part=reconnect`, `?part=restart`, `?part=paint`, or `?part=holiday` to run one part.

## Publishing changes

Browsers keep old copies of scripts and styles for a while. When any file in `js/` or `css/` changes, change every `?v=` value in `host.html` and `index.html` to a new one so everyone gets matching files.

## Open questions

- Which movies?
- About how many teams will play?
- Which image generation tool will be used? The images are original 3D renders made to look like photos.
