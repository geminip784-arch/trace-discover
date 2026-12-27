// maze-view.js — one maze of an adventure, on screen. src/maze.js makes
// it and decides where the hero may walk; this file draws it and plays it.
// The hero follows her finger along the paths, never through a hedge. It is dark:
// he carries a light (a wider one with Dragon), and where he has been stays
// lit a little. With Rabbit he may hop over one hedge: she taps Rabbit, the
// hedges he can hop glow, and she taps the other side.
// A dead end is not a mistake: nothing sounds, nothing is taken back. After a long
// wait, or a long walk that comes no closer, Jugnu flies the next squares of the
// way and they stay lit; he never moves the hero for her.

import {
  MAZE, mazeLayout, centerOf, cellAt, wallLines, follow, hops, wayTo, distances, shining, targetOf, searchMaze, homeMaze,
} from './maze.js';
import { storyArt, castArt, goalArt, gateArt, netArt } from './quest-art.js';
import { WORLDS, stuckHow } from './quest-worlds.js';
import { createStage, picture, smooth } from './quest-stage.js';
import { svgEl, replay } from './match.js';
import { trackSinglePointer } from './input.js';
import { chime, letterChime, popSound, twinkleSound } from './audio.js';

const STEP_MS = 120;     // one square's walk
const HOP_MS = 520;      // over a hedge
const FLY_MS = 420;      // Jugnu flies one square
const ARRIVE_MS = 1300;  // found, or home: a happy hop, then on
const DUCK = 0.62;       // the found one behind him, in squares
const GRAIN = 6;         // the dark is painted at 1/6 size and stretched: soft and quick

// game: which maze (src/quest-worlds.js WORLDS); stuck: who needs help in it.
// kind: 'search' (find the lost one) or 'home' (collect the word, then the goal).
// friend: 'dragon' or 'rabbit'; helped: she helped them (null: not met yet);
// hero: his picture. onMeet(resume): he reached the stuck animal; the maze waits
// for resume(helped). onGate(): he went through the gate they hold.
// onHint(): Jugnu had to help. onDone(): the lost one is found, or everyone is home.
export function playMaze(view, { game, stuck, kind, level, friend, helped = null, hero, onMeet, onGate = () => {}, onHint = () => {}, onDone, rand = Math.random }) {
  const world = WORLDS[game];
  const { lost: who, walls } = world;
  const word = kind === 'home' ? world.word : '';
  const how = stuckHow(game, stuck);
  const stage = createStage(view, { look: world.look, night: true });
  const L = mazeLayout(stage, level);
  const spec = kind === 'search' ? searchMaze(L, rand) : homeMaze(L, word, { helped: helped === true, off: level === 1 ? 0 : 2, rand });
  const { maze } = spec;
  const cell = L.cell;
  const at = (c) => centerOf(L, c);

  // ---- the ground and the hedges ----
  const floor = document.createElement('div');
  floor.className = 'qm-floor';
  Object.assign(floor.style, { left: `${L.x}px`, top: `${L.y}px`, width: `${cell * L.cols}px`, height: `${cell * L.rows}px` });
  stage.el.prepend(floor);
  const thick = cell * 0.17;
  const lines = wallLines(maze, L, spec.gate && [spec.gate.a, spec.gate.b]).map(([a, b, c, d]) => `M${a.toFixed(1)} ${b.toFixed(1)} L${c.toFixed(1)} ${d.toFixed(1)}`).join(' ');
  walls.forEach((color, i) => svgEl('path', {
    d: lines, fill: 'none', stroke: color, 'stroke-width': [thick + 6, thick, thick * 0.3][i], 'stroke-linecap': 'round',
    transform: i === 2 ? `translate(0 ${-thick * 0.18})` : '',
  }, stage.svg));
  if (spec.gate) {
    const { a, b, open } = spec.gate;
    const [p, q] = [at(a), at(b)];
    const g = svgEl('g', { transform: `translate(${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2}) rotate(${p[1] === q[1] ? 90 : 0}) scale(${cell / 100})` }, stage.svg);
    g.innerHTML = gateArt(open);
  }

  // ---- what stands in it ----
  const put = (cls, src, c, size, [dx, dy] = [0, 0]) => stage.add(`qm-thing ${cls}`, picture(src), [at(c)[0] + dx * cell, at(c)[1] + dy * cell], cell * size);
  const goalEl = put('qm-goal', kind === 'search' ? castArt(who, 2) : goalArt(world), spec.goal, 0.78);
  const letterEls = spec.letters.map(({ ch, cell: c }) => {
    const el = stage.add('qm-thing qm-letter', `<span>${ch}</span>`, at(c), cell * 0.62);
    el.style.setProperty('--u', `${cell * 0.62}px`);
    return el;
  });
  let tortoiseEl = null;
  if (spec.tortoise !== null) {
    tortoiseEl = put(helped ? '' : `qm-stuck ${how}`, castArt(stuck, helped ? 5 : 2), spec.tortoise, 0.62);
    if (!helped && how === 'net') tortoiseEl.insertAdjacentHTML('beforeend', netArt());
  }
  // The helped one at the open gate: beside its free post, in the square it swings into.
  const upright = spec.gate && spec.gate.b === spec.gate.a + 1; // the gate stands in a wall between left and right
  if (spec.gate?.open) put('qm-keeper', castArt(stuck, 1), upright ? spec.gate.b : spec.gate.a, 0.5, upright ? [-0.2, 0.22] : [0.24, 0.2]);
  const duckEl = kind === 'home' ? put('qm-duck', castArt(who, 4), spec.start, DUCK) : null;
  const heroEl = stage.add('qm-thing qm-hero', picture(hero), at(spec.start), cell * 0.74);

  // ---- the dark ----
  const dark = document.createElement('canvas');
  dark.className = 'qm-dark';
  const rim = thick;
  dark.width = Math.ceil((cell * L.cols + 2 * rim) / GRAIN);
  dark.height = Math.ceil((cell * L.rows + 2 * rim) / GRAIN);
  Object.assign(dark.style, { left: `${L.x - rim}px`, top: `${L.y - rim}px`, width: `${dark.width * GRAIN}px`, height: `${dark.height * GRAIN}px`, borderRadius: `${rim * 1.4}px` });
  stage.el.appendChild(dark);
  const pen = dark.getContext('2d');
  const over = svgEl('svg', { class: 'gm-svg qm-over', viewBox: stage.svg.getAttribute('viewBox') }, stage.el); // over the dark: the hedges Rabbit can hop
  const walked = new Set([spec.start]);
  const shown = new Set();   // the squares Jugnu showed
  let pos = at(spec.start);
  let lift = 0;              // 0..1: the light grows as the maze opens
  function hole([x, y], r, strength) {
    const X = (x - L.x + rim) / GRAIN, Y = (y - L.y + rim) / GRAIN, R = (r * cell) / GRAIN;
    const g = pen.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.85})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = g;
    pen.fillRect(X - R, Y - R, 2 * R, 2 * R);
  }
  function paintDark() {
    pen.globalCompositeOperation = 'source-over';
    pen.clearRect(0, 0, dark.width, dark.height);
    pen.fillStyle = world.dark;
    pen.fillRect(0, 0, dark.width, dark.height);
    pen.globalCompositeOperation = 'destination-out';
    for (const c of walked) hole(at(c), 0.85, 0.3);
    for (const c of shown) hole(at(c), 0.8, 0.6);
    for (const c of shining(spec, level, found)) hole(at(c), 0.7, 0.8);
    if (spec.gate?.open) for (const c of [spec.gate.a, spec.gate.b]) hole(at(c), 0.7, 0.6);
    hole(pos, lift * (friend === 'dragon' ? MAZE.dragonLight : MAZE.light), 1);
  }

  // ---- the strip: what she looks for, and her friend ----
  const S = L.strip;
  const pad = S.w * 0.06;
  const cardH = Math.min(S.w * 1.02, S.h * 0.46);
  const card = stage.add('qm-card', `${picture(kind === 'search' ? castArt(who, 1) : goalArt(world))}${word ? `<b>${[...word].map((ch) => `<i>${ch}</i>`).join('')}</b>` : ''}`,
    [S.x + S.w / 2, S.y + pad + cardH / 2], S.w - 2 * pad, cardH);
  card.style.setProperty('--u', `${S.w}px`);
  const slots = [...card.querySelectorAll('i')];
  const fh = Math.min(S.w * 1.15, S.h - cardH - 3 * pad);
  const friendBox = { x: S.x + S.w / 2, y: S.y + S.h - pad - fh / 2, w: S.w - 2 * pad, h: fh };
  const friendEl = stage.add('qm-friend', picture(storyArt(friend, 1)), [friendBox.x, friendBox.y], friendBox.w, friendBox.h);
  let hopLeft = friend === 'rabbit';
  friendEl.classList.toggle('ready', hopLeft);

  // ---- playing ----
  let found = 0;            // letters collected
  let now = spec.start;     // the square he stands on (or walks to)
  let path = [];            // the squares still to walk
  let walking = false;
  let hold = false;         // the tortoise's question, a hop, or the end: her finger waits
  let armed = false;        // Rabbit is ready to hop
  let met = helped !== null || spec.tortoise === null;
  let ended = false;
  let idle = 0;
  let lost = 0;
  let nearest = Infinity;
  let lastFinger = null;
  let flying = false;

  const move = (el, [x, y], size) => { el.style.left = `${x - (cell * size) / 2}px`; el.style.top = `${y - (cell * size) / 2}px`; };
  const target = () => targetOf(spec, found);

  async function walkOn() {
    if (walking) return;
    walking = true;
    while (path.length && stage.alive) {
      const from = now;
      const to = path.shift();
      const [p, q] = [at(from), at(to)];
      const duckFrom = duckEl && [parseFloat(duckEl.style.left) + (cell * DUCK) / 2, parseFloat(duckEl.style.top) + (cell * DUCK) / 2];
      if (q[0] !== p[0]) duckEl?.classList.toggle('flip', (q[0] > p[0]) === (world.faces === 'left'));
      now = to;
      const ok = await stage.tween(STEP_MS, (f) => {
        pos = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        move(heroEl, pos, 0.74);
        if (duckEl) move(duckEl, [duckFrom[0] + (p[0] - duckFrom[0]) * f, duckFrom[1] + (p[1] - duckFrom[1]) * f], DUCK);
        paintDark();
      });
      if (!ok) return;
      enter(from, to);
    }
    walking = false;
  }

  function enter(from, c) {
    walked.add(c);
    shown.delete(c);
    idle = 0;
    const d = distances(maze, target())[c];
    if (d < nearest) { nearest = d; lost = 0; }
    if (spec.gate?.open && [from, c].includes(spec.gate.a) && [from, c].includes(spec.gate.b)) { twinkleSound(); onGate(); }
    const k = spec.letters.findIndex((l) => l.cell === c);
    if (k === found && k >= 0) collect(k);
    else if (k > found) replay(letterEls[k], 'wig'); // its turn comes later
    if (!met && c === spec.tortoise) meet();
    if (c === spec.goal) {
      if (found === spec.letters.length) arrive();
      else replay(letterEls[found], 'wig');
    }
    paintDark();
  }

  function collect(k) {
    found += 1;
    nearest = Infinity;
    lost = 0;
    shown.clear();
    chime();
    letterEls[k].classList.add('got');
    slots[k].classList.add('on');
    replay(card, 'pop');
  }

  function meet() {
    met = true;
    hold = true;
    path = [];
    setArmed(false);
    onMeet((didHelp) => {
      hold = false;
      idle = 0;
      if (didHelp) {
        tortoiseEl.classList.remove('qm-stuck');
        tortoiseEl.innerHTML = picture(castArt(stuck, 5));
      }
    });
  }

  async function arrive() {
    ended = true;
    hold = true;
    path = [];
    letterChime();
    if (kind === 'search') goalEl.innerHTML = picture(castArt(who, 5));
    for (const el of [goalEl, heroEl, duckEl]) el?.classList.add('happy');
    friendEl.innerHTML = picture(storyArt(friend, 5));
    if (await stage.tween(ARRIVE_MS, (f) => { lift = 1 + 2 * smooth(f); paintDark(); })) onDone();
  }

  // ---- Rabbit's hop ----
  function setArmed(on) {
    armed = on;
    friendEl.classList.toggle('armed', on);
    over.replaceChildren();
    if (!on) return;
    for (const h of hops(maze, now)) {
      const [p, q] = [at(now), at(h)];
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const side = p[1] === q[1] ? [0, cell / 2] : [cell / 2, 0];
      svgEl('path', { class: 'qm-hop', d: `M${m[0] - side[0]} ${m[1] - side[1]} L${m[0] + side[0]} ${m[1] + side[1]}`, 'stroke-width': thick }, over);
    }
  }
  function tapFriend() {
    if (walking) return;
    if (!hopLeft || !hops(maze, now).length) return replay(friendEl, 'wig'); // no hop left, or no hedge beside him here
    popSound();
    setArmed(!armed);
  }
  async function hop(to) {
    hold = true;
    hopLeft = false;
    setArmed(false);
    friendEl.classList.remove('ready');
    friendEl.innerHTML = picture(storyArt('rabbit', 4));
    popSound();
    const from = now;
    const [p, q] = [at(from), at(to)];
    const ok = await stage.tween(HOP_MS, (f) => {
      const e = smooth(f);
      pos = [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e];
      move(heroEl, [pos[0], pos[1] - Math.sin(Math.PI * f) * cell * 0.45], 0.74);
      if (duckEl) move(duckEl, [pos[0] - cell * 0.1, pos[1] - Math.sin(Math.PI * f) * cell * 0.25], DUCK);
      paintDark();
    });
    if (!ok) return;
    friendEl.innerHTML = picture(storyArt('rabbit', 5));
    now = to;
    hold = false;
    enter(from, to);
  }

  // ---- her finger ----
  function toward(c, first) {
    if (hold || c === null) return;
    const end = path.at(-1) ?? now;
    if (armed && c !== now && hops(maze, now).includes(c)) return void hop(c);
    const steps = follow(maze, end, c);
    if (steps) {
      if (armed) setArmed(false);
      path.push(...steps);
      walkOn();
    } else if (first && c !== end) replay(heroEl, 'wig'); // here he is: put your finger near him
  }
  const inBox = ([x, y], b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2;
  const stopTracking = trackSinglePointer(stage.el, {
    onStart: (p) => {
      if (stage.paused || ended) return;
      idle = 0;
      const u = stage.board.toUnits(p);
      lastFinger = null;
      if (!hold && inBox(u, friendBox)) return tapFriend();
      lastFinger = u;
      toward(cellAt(L, u), true);
    },
    onMove: (points) => {
      if (stage.paused || ended || !lastFinger) return;
      idle = 0;
      for (const p of points) {
        const u = stage.board.toUnits(p);
        const n = Math.max(1, Math.ceil(Math.hypot(u[0] - lastFinger[0], u[1] - lastFinger[1]) / (cell / 3)));
        const [x, y] = lastFinger;
        for (let i = 1; i <= n; i++) toward(cellAt(L, [x + ((u[0] - x) * i) / n, y + ((u[1] - y) * i) / n]), false);
        lastFinger = u;
      }
    },
    onEnd: () => { lastFinger = null; },
  });

  // ---- Jugnu shows the next turn ----
  async function showWay() {
    if (flying || hold || stage.paused || ended) return false;
    flying = true;
    idle = 0;
    lost = 0;
    const way = wayTo(maze, now, target()).slice(0, MAZE.hintSteps + 1);
    const size = Math.max(cell * 0.6, 48);
    const j = stage.add('gm-jugnu qm-jugnu', picture('assets/jugnu.svg'), at(now), size);
    stage.buddy.classList.add('away');
    for (let i = 1; i < way.length; i++) {
      const [p, q] = [at(way[i - 1]), at(way[i])];
      const ok = await stage.tween(FLY_MS, (f) => {
        j.style.left = `${p[0] + (q[0] - p[0]) * f - size / 2}px`;
        j.style.top = `${p[1] + (q[1] - p[1]) * f - size * 0.7}px`;
      });
      if (!ok) return false;
      shown.add(way[i]);
      paintDark();
    }
    j.classList.add('gm-fading');
    await stage.wait(450);
    j.remove();
    stage.buddy.classList.remove('away');
    flying = false;
    return stage.alive;
  }
  const hint = async () => {
    const ok = await showWay();
    if (ok) onHint();
    return ok;
  };
  const watch = setInterval(() => {
    if (stage.paused || hold || ended || document.hidden) return;
    idle += 1000;
    lost += 1000;
    if (idle >= MAZE.waitMs || lost >= MAZE.lostMs) hint();
  }, 1000);

  stage.tween(700, (f) => { lift = smooth(f); paintDark(); });

  // For the browser check (tools/quest-shots.cjs): where he is and the way on, in units.
  stage.el.questProbe = () => ({ now, way: wayTo(maze, now, target()).map(at), hops: hops(maze, now).map(at), scale: stage.board.s });

  return {
    showMe: hint,
    demo: showWay, // the first time: not counted as a hint
    stage,
    pause() { stage.paused = true; lastFinger = null; },
    resume() { stage.paused = false; idle = 0; },
    stop() { if (!stage.alive) return; clearInterval(watch); stopTracking(); stage.stop(); },
  };
}
