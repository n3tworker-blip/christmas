# Holiday Movie Trivia

A party game played on one big screen and everyone's phones. An AI-generated scene hints at a movie, clues appear one at a time, and teams race to type the title. The earlier you answer, the more points you get.

**Status:** the core game works, with one movie to develop against. Play at <https://n3tworker-blip.github.io/christmas/host.html>.

Items marked _(proposed)_ are built as described but have not been confirmed.

## How it plays

1. The host opens the **admin page** on the big screen. It shows a QR code and the teams that have joined.
2. Players scan the code with their phones, enter a **team name**, and land in a waiting room. Each phone is one team _(proposed)_.
3. The host starts the game.
4. Each round, the image appears first, then a new clue every 4 seconds. Clues go from hardest to easiest.
5. Teams type their guess on their phones at any time during the round.
6. The round ends with the movie title, who got it, and the leaderboard.
7. After the last movie, the final standings are shown.

## Round timing and scoring

The 4-second interval and four clues come from the original idea. The points and end time are proposed.

| Time | On screen | Points for a correct answer _(proposed)_ |
| --- | --- | --- |
| 0s | Image only | 1000 |
| 4s | Clue 1 (hardest) | 800 |
| 8s | Clue 2 | 600 |
| 12s | Clue 3 | 400 |
| 16s | Clue 4 (easiest) | 200 |
| 30s | Round ends, answer revealed | 0 |

Proposed rules:

- Teams can keep guessing until they are right. Wrong guesses cost nothing.
- Points depend on when the server receives the answer, not on the phone's clock.
- Matching ignores capitalization, punctuation, and a leading "The" or "A". It accepts small typos and listed alternate titles.
- A round ends early once every team has the answer. A phone that drops out counts as playing for 15 more seconds.
- The host can change the number of movies, the clue interval, and the time after the last clue in the lobby.
- With more or fewer than four clues, the points spread evenly from 1000 down to 200.

## Screens

| Screen | Device | Shows |
| --- | --- | --- |
| Lobby | Big screen | QR code, joined teams, Start button |
| Round | Big screen | Image on the left, clues appearing on the right, countdown |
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

The plan is 12 to 15 movies, supplied by the project owner. The game plays however many are in `data/movies.json`, in that order. To add one, put its image in `images/` and add an entry:

```json
{
  "id": "001",
  "title": "Example Movie",
  "alternateTitles": [],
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
| `js/net.js` | All networking, kept apart so it can be replaced |
| `data/movies.json`, `images/` | Movies |
| `vendor/` | PeerJS 1.5.4 and qrcode-generator 1.4.4, both MIT licensed |

Good to know:

- The host tab must stay open. Refreshing it keeps the room and scores, but a round in progress has to be replayed. Closing it ends the game.
- Phones that disconnect rejoin with their team and score.
- Phones are never sent clues, and only get the title at the reveal. However, `data/movies.json` is a public file on the site, so a determined player could look up the answers.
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
- Tests: <http://localhost:8000/tests/> checks the rules, then plays full games with a real host page and two phone pages. It needs internet access. Add `?part=rules`, `?part=game`, or `?part=reconnect` to run one part.

## Open questions

- Which movies?
- About how many teams will play?
- Which image generation tool will be used? The first image is a drawn illustration standing in for an AI-generated scene.
