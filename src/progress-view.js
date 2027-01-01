// progress-view.js — one child's progress, for a parent, over the children page (src/setup.js).
// From the Progress button on the child's row: the days played, the letters worth practicing
// again, every letter with how far it is, where strokes began week by week, and the games.
// A tap on a letter tells more about it and writes it again the way the child last did.
// What it says is worked out in src/progress-report.js. Nothing here changes what is saved.

import { readReport, MAX_ATTEMPTS } from './storage.js';
import { localDay, BOARDS } from './session.js';
import { LINES, URDU_LINES } from './render.js';
import { unpackTry } from './last-tries.js';
import {
  letterSections, letterLines, practiceAgain, weekDays, lastDay, startWeeks, gameRows, signOf, tryLine, shortDate, STATE_NAMES,
} from './progress-report.js';

export const PROGRESS_CSS = `
  .kids .report .top { display: flex; align-items: center; gap: 16px; margin-bottom: 8px; }
  .kids .report h1 { margin: 0; min-width: 0; overflow-wrap: anywhere; }
  .kids .report h2 { margin: 36px 0 8px; }
  .kids .report h3 { font-size: 20px; margin: 22px 0 10px; display: flex; justify-content: space-between; gap: 12px; }
  .kids .report h3 span { color: #b8bdd6; font-weight: 400; }
  .kids .report .week { display: flex; gap: 8px; margin: 0 0 12px; padding: 0; }
  .kids .report .week li { flex: 1; max-width: 64px; background: none; padding: 0; text-align: center; font-size: 15px; color: #b8bdd6; }
  .kids .report .week i { display: grid; place-items: center; height: 36px; margin-bottom: 4px; border-radius: 8px; border: 2px solid #5a6088; box-sizing: border-box; font-style: normal; font-weight: 700; }
  .kids .report .week .on i { background: #FFD43B; border-color: #FFD43B; color: #1B1F3B; }
  .kids .report .again { margin: 0; }
  .kids .report .again button { width: 100%; display: flex; align-items: center; gap: 14px; text-align: left; background: #2a2f52; color: #e8ecff; }
  .kids .report .again li { padding: 0; }
  .kids .report .again b { flex: none; min-width: 44px; font-size: 26px; text-align: center; }
  .kids .report .key { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 0; font-size: 16px; }
  .kids .report .key span { display: flex; align-items: center; gap: 8px; }
  .kids .report .key .cell { width: 30px; height: 30px; font-size: 16px; }
  .kids .report .cells { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 8px; }
  .kids .report .cell { position: relative; display: grid; place-items: center; box-sizing: border-box; min-height: 0; height: 52px; padding: 0;
    border-radius: 8px; border: 2px solid #454b75; background: none; color: #b8bdd6; font: 700 24px/1 Fredoka, system-ui, sans-serif; }
  .kids .report .cell.urdu { font-family: 'Noto Naskh Arabic', serif; }
  .kids .report .cell.word { font-size: 17px; }
  .kids .report .cell.is-started { border-color: #FFD43B; color: #fff; }
  .kids .report .cell.is-star, .kids .report .cell.is-kept { border-color: #FFD43B; background: #FFD43B; color: #1B1F3B; }
  .kids .report .cell.is-kept::after { content: '✓'; position: absolute; right: -6px; bottom: -6px; width: 22px; height: 22px; line-height: 22px;
    border-radius: 50%; background: #fff; color: #1B1F3B; font: 700 14px/22px system-ui, sans-serif; text-align: center; }
  .kids .report .cell.again::before { content: ''; position: absolute; right: -5px; top: -5px; width: 16px; height: 16px; box-sizing: border-box;
    border-radius: 50%; background: #CE93D8; border: 3px solid #1b1f3a; }
  .kids .report .cell[aria-expanded=true] { outline: 3px solid #fff; outline-offset: 2px; }
  .kids .report .letter { display: flex; flex-wrap: wrap; gap: 16px 24px; margin-top: 14px; padding: 16px; border-radius: 12px; background: #2a2f52; }
  .kids .report .letter .say { flex: 1 1 240px; min-width: 0; }
  .kids .report .letter .say b { font-size: 24px; }
  .kids .report .letter p { margin: 0 0 8px; font-size: 17px; }
  .kids .report .letter .show { flex: 1 1 240px; min-width: 0; }
  .kids .report .letter svg { display: block; width: 100%; height: 220px; margin-bottom: 10px; border-radius: 8px; background: #1b1f3a; }
  .kids .report .letter .row button[aria-pressed=true] { background: #FFD43B; }
  .kids .report table { width: 100%; border-collapse: collapse; font-size: 17px; }
  .kids .report td { padding: 8px 12px 8px 0; border-bottom: 1px solid #454b75; }
  .kids .report td:last-child { padding-right: 0; text-align: right; color: #b8bdd6; }
  .kids .report td small { display: block; color: #b8bdd6; font-size: 15px; }
  .kids .report .bar { display: block; width: 100%; min-width: 60px; height: 8px; border-radius: 4px; background: #454b75; overflow: hidden; }
  .kids .report .bar i { display: block; height: 100%; border-radius: 4px; background: #FFD43B; }
  .kids .report td.wide { width: 34%; }
`;

const SVG = 'http://www.w3.org/2000/svg';
const SPEED = 1.1;   // line units a second: about as fast as Jugnu shows a stroke
const BETWEEN = 350; // ms between two strokes
const PEN = 0.055;   // line units

// One writing into `svg`, drawn stroke by stroke. script: 'latin', 'urdu' or 'shape' (its guide lines).
function playTry(svg, strokes, script) {
  const xs = strokes.flat().map((p) => p[0]), ys = strokes.flat().map((p) => p[1]);
  const lines = script === 'urdu' ? URDU_LINES : script === 'shape' ? [] : LINES;
  const box = {
    x0: Math.min(...xs) - 0.2, x1: Math.max(...xs) + 0.2,
    y0: Math.min(...ys, ...lines.map((l) => l.y)) - 0.12, y1: Math.max(...ys, ...lines.map((l) => l.y)) + 0.12,
  };
  const w = Math.max(box.x1 - box.x0, (box.y1 - box.y0) * 1.3); // the lines run on past a narrow letter
  const x = (box.x0 + box.x1 - w) / 2;
  svg.setAttribute('viewBox', `${x} ${box.y0} ${w} ${box.y1 - box.y0}`);
  const make = (tag, attrs) => {
    const el = svg.ownerDocument.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.appendChild(el);
    return el;
  };
  svg.replaceChildren();
  for (const l of lines) make('line', { x1: x, x2: x + w, y1: l.y, y2: l.y, stroke: l.color, 'stroke-width': l.width, ...(l.dash ? { 'stroke-dasharray': l.dash.join(' ') } : {}) });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 300;
  for (const pts of strokes) {
    // A dot is a line of no length with round ends.
    const el = make('polyline', {
      points: (pts.length > 1 ? pts : [pts[0], pts[0]]).map((p) => p.join(',')).join(' '),
      fill: 'none', stroke: '#fff', 'stroke-width': pts.length > 1 ? PEN : PEN * 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    });
    if (still) continue;
    const length = pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    const ms = Math.max(120, (length / SPEED) * 1000);
    // Hidden until its turn: a dash of no length still shows its round end.
    el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: at });
    if (length > 0) el.animate([{ strokeDasharray: `0 ${length + 1}` }, { strokeDasharray: `${length} ${length + 1}` }], { duration: ms, delay: at, fill: 'backwards' });
    at += ms + BETWEEN;
  }
}

const scriptOf = (id) => (id.startsWith('shape-') ? 'shape' : BOARDS.urdu.tiles.some((t) => t.id === id) ? 'urdu' : 'latin');
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Child `id`'s progress in place of the children page's own content (`page`, src/setup.js).
// name: the child's name, safe for HTML. onBack(): the children page shows again.
export function showProgress(page, id, { name, onBack = () => {} }) {
  const data = readReport(id);
  const today = localDay(new Date());
  const doc = page.ownerDocument;
  const main = page.querySelector('main');
  const scrolled = page.scrollTop;

  const days = weekDays(data, today);
  const played = days.filter((d) => d.played).length;
  const last = lastDay(data);
  const again = practiceAgain(data);
  const weeks = startWeeks(data, today, MAX_ATTEMPTS).filter((w) => w.known && w.strokes > 0);
  const range = (w) => `${shortDate(w.from)} to ${shortDate(w.to)}`;
  const cell = (l) => `<button type="button" class="cell is-${l.state}${l.again ? ' again' : ''}${scriptOf(l.id) === 'urdu' ? ' urdu' : ''}${l.sign.length > 2 ? ' word' : ''}"
    data-letter="${l.id}" aria-expanded="false" aria-label="${l.sign}: ${STATE_NAMES[l.state]}${l.again ? ', worth practicing again' : ''}">${l.sign}</button>`;
  const key = (cls, text) => `<span><i class="cell is-${cls}" aria-hidden="true"></i>${text}</span>`;

  const view = doc.createElement('main');
  view.className = 'report';
  view.innerHTML = `
    <div class="top"><button type="button" class="back">Back</button><h1 tabindex="-1">${name}'s progress</h1></div>
    <h2>The last 7 days</h2>
    <ul class="week">${days.map((d) => `<li class="${d.played ? 'on' : ''}"><i>${d.played ? '✓' : ''}</i>${d.name}</li>`).join('')}</ul>
    <p>${last === null ? 'Nothing played yet.' : `Played on ${played} of the last 7 days.${played === 0 ? ` The last time was ${shortDate(last)}.` : ''}`}</p>
    ${again.length ? `<h2>Worth practicing again</h2>
    <p>The app brings these back by itself. One clean check takes a letter off this list.</p>
    <ul class="again">${again.map((a) => `<li><button type="button" data-open="${a.id}"><b>${a.sign}</b><span>${a.why}</span></button></li>`).join('')}</ul>` : ''}
    <h2>Letters and numbers</h2>
    <p>Tap one to see more, and to watch how it was last written.</p>
    <div class="key">${key('none', 'Not started')}${key('started', 'Started')}${key('star', 'Has the star')}${key('kept', 'Passed every check')}${again.length ? key('none again', 'Worth practicing again') : ''}</div>
    ${letterSections(data).map((s) => `<section data-section="${s.id}"><h3>${s.title}<span>${s.done} of ${s.total}</span></h3>
      <div class="cells"${s.id === 'urdu' ? ' dir="rtl"' : ''}>${s.letters.map(cell).join('')}</div></section>`).join('')}
    <h2>Where the strokes begin</h2>
    ${weeks.length ? `<p>How many strokes began away from their starting point, each week.</p>
    <table class="starts"><tbody>${weeks.map((w) => `<tr><td>${range(w)}</td><td class="wide"><span class="bar"><i style="width:${(100 * w.wrong) / w.strokes}%"></i></span></td><td>${w.wrong} of ${w.strokes}</td></tr>`).join('')}</tbody></table>`
    : '<p>Nothing to show yet. It counts the strokes of the last four weeks.</p>'}
    <h2>Games</h2>
    <p>How many sets of each game were finished at least once.</p>
    <table class="games"><tbody>${gameRows(data).map((g) => `<tr><td>${g.name}${g.level ? `<small>${g.level}</small>` : ''}</td>
      <td class="wide">${g.total ? `<span class="bar"><i style="width:${(100 * g.done) / g.total}%"></i></span>` : ''}</td><td>${g.total ? `${g.done} of ${g.total}` : g.done}</td></tr>`).join('')}</tbody></table>
    <div class="row done"><button type="button" class="main back">Back to the children</button></div>`;

  // ---- one letter ----
  let box = null;
  function close() {
    box?.remove();
    box = null;
    view.querySelector('.cell[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
  }
  function open(letter) {
    close();
    const tile = view.querySelector(`[data-letter="${letter}"]`);
    tile.setAttribute('aria-expanded', 'true');
    const tries = data.tries[letter] ?? null;
    box = doc.createElement('div');
    box.className = 'letter';
    box.innerHTML = `<div class="say"><p><b>${signOf(letter)}</b></p>${letterLines(letter, data, today).map((t) => `<p>${t}</p>`).join('')}</div>
      <div class="show">${tries ? `<svg role="img" aria-label="How it was written"></svg><p class="which" role="status"></p>
        <div class="row">${tries.miss ? '<button type="button" data-try="last">Newest</button><button type="button" data-try="miss">Earlier try</button>' : '<button type="button" data-try="last">Play again</button>'}</div>`
        : '<p>The next time it is written, you can watch it here.</p>'}</div>`;
    tile.closest('section').appendChild(box);
    const play = (which) => {
      const t = tries[which];
      playTry(box.querySelector('svg'), unpackTry(t.s), scriptOf(letter));
      box.querySelector('.which').innerHTML = esc(tryLine(t, today)) + (t.why ? ` The app said: “${esc(t.why)}”` : '');
      if (tries.miss) for (const b of box.querySelectorAll('[data-try]')) b.setAttribute('aria-pressed', String(b.dataset.try === which));
    };
    for (const b of box.querySelectorAll('[data-try]')) b.addEventListener('click', () => play(b.dataset.try));
    if (tries) play('last');
    box.scrollIntoView({ block: 'nearest' });
  }
  for (const b of view.querySelectorAll('[data-letter]')) b.addEventListener('click', () => (b.getAttribute('aria-expanded') === 'true' ? close() : open(b.dataset.letter)));
  for (const b of view.querySelectorAll('[data-open]')) b.addEventListener('click', () => open(b.dataset.open));

  for (const b of view.querySelectorAll('.back')) b.addEventListener('click', () => {
    view.remove();
    main.hidden = false;
    page.scrollTop = scrolled;
    onBack();
  });
  main.hidden = true;
  page.appendChild(view);
  page.scrollTop = 0;
  view.querySelector('h1').focus({ preventScroll: true });
}
