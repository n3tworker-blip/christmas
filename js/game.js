// Pure game rules: no DOM and no networking, so they are easy to test.

export const MAX_POINTS = 1000;
export const MIN_POINTS = 200;

/** Lowercase, strip accents, punctuation, a leading article, and spaces. */
export function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|an|a) (?=.)/, '')
    .replace(/ /g, '');
}

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length];
}

const digits = (text) => text.replace(/\D/g, '');

export function isCorrect(guess, movie) {
  const given = normalize(guess);
  if (!given) return false;
  return [movie.title, ...(movie.alternateTitles || [])].some((title) => {
    const wanted = normalize(title);
    if (given === wanted) return true;
    // A typo must never turn one sequel into another.
    if (digits(given) !== digits(wanted)) return false;
    const allowed = wanted.length < 5 ? 0 : wanted.length < 9 ? 1 : 2;
    if (Math.abs(given.length - wanted.length) > allowed) return false;
    return editDistance(given, wanted) <= allowed;
  });
}

/** How many clues are visible after this much time. */
export function cluesShown(elapsedMs, clueCount, { firstClue, clueInterval }) {
  const sinceFirst = elapsedMs - firstClue * 1000;
  return Math.max(0, Math.min(clueCount, Math.floor(sinceFirst / (clueInterval * 1000)) + 1));
}

/** Full points with only the image, dropping evenly to the minimum at the last clue. */
export function pointsFor(shown, clueCount) {
  if (!clueCount) return MAX_POINTS;
  return Math.round(MAX_POINTS - ((MAX_POINTS - MIN_POINTS) * shown) / clueCount);
}

export function roundLengthMs(clueCount, settings) {
  const { firstClue, clueInterval, finalSeconds } = settings;
  const clueTime = clueCount ? firstClue + (clueCount - 1) * clueInterval : 0;
  return (clueTime + finalSeconds) * 1000;
}

/** A new array with the same items in random order. */
export function shuffle(items, random = Math.random) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Highest score first; tied teams share a rank. */
export function rankTeams(teams) {
  const sorted = [...teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return sorted.map((team) => ({
    ...team,
    rank: sorted.findIndex((other) => other.score === team.score) + 1,
  }));
}
