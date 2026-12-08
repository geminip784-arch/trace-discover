// src/art-review-page.js — the art review page, art-review.html (Slice A1). Dev only:
// never published (tools/build-site.js leaves it out) and never shown to her.
// Shows every processed asset on a checkerboard and on a scene, with its name,
// size, budget and source; the grid sheets with their numbered boxes; the
// scenes with focal points and a 2:1 crop; Jugnu's rig. Approvals are kept in
// this browser (localStorage) and can be copied as a list.
//
// URL parameters (for screenshots): ?view=hard|placement|sheets|scenes|jugnu,
// ?only=cup,egg  ?scene=garden  ?filter=0  ?sheet=grid-b22

import { SCENE_OBJECT_FILTER, HARD_CASES, JUGNU_RIG, CATEGORIES } from '../data/art-assets.js';

const APPROVED_KEY = 'art-review.approved';
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Placement checks: objects on scenes where they could blend in. x: centre,
// y: where the object's base sits, w: its width; all as shares of the scene.
const PLACEMENTS = [
  { name: 'frog', scene: 'scene-garden', x: 0.62, y: 0.86, w: 0.1, note: 'green frog on the green lawn' },
  { name: 'egg', scene: 'scene-living', x: 0.31, y: 0.36, w: 0.06, note: 'white egg on the white shelf' },
  { name: 'egg', scene: 'scene-study', x: 0.73, y: 0.31, w: 0.06, note: 'white egg on the white bookshelf' },
  { name: 'milk', scene: 'scene-kitchen', x: 0.5, y: 0.47, w: 0.05, note: 'white milk on the white counter' },
  { name: 'igloo', scene: 'scene-bedroom', x: 0.42, y: 0.8, w: 0.12, note: 'white igloo on the pale floor' },
  { name: 'furniture-bathtub', scene: 'scene-bedroom', x: 0.72, y: 0.82, w: 0.14, note: 'white bathtub on the pale floor' },
  { name: 'tree', scene: 'scene-garden', x: 0.85, y: 0.78, w: 0.09, note: 'green tree against the green hedge' },
  { name: 'pear', scene: 'scene-zoo', x: 0.35, y: 0.88, w: 0.08, note: 'green pear on the green grass' },
];

let build = null;
const approved = new Set(JSON.parse(localStorage.getItem(APPROVED_KEY) || '[]'));

async function load() {
  const res = await fetch('art/art-build.json', { cache: 'no-store' });
  if (!res.ok) { $('main').textContent = 'No art/art-build.json yet: run npm run art.'; return; }
  build = await res.json();
  const scenes = build.assets.filter((a) => a.category === 'scene');
  $('scene').innerHTML = scenes.map((s) => `<option value="${s.name}">${s.name.replace('scene-', '')}</option>`).join('');
  $('scene').value = params.get('scene') ? (params.get('scene').startsWith('scene-') || params.get('scene') === 'home-background' ? params.get('scene') : `scene-${params.get('scene')}`) : 'scene-living';
  const cats = [...new Set(build.assets.map((a) => a.category))];
  $('category').innerHTML += cats.map((c) => `<option value="${c}">${c}</option>`).join('');
  if (params.get('view')) $('view').value = params.get('view');
  if (params.get('filter') === '0') $('filter').checked = false;
  const t = build.totals;
  $('totals').textContent = `${t.count} assets · ${(t.bytes / 1048576).toFixed(2)} MB · model ${build.model.name} (${build.model.license})`;
  for (const id of ['view', 'category', 'scene', 'filter']) $(id).addEventListener('change', render);
  $('copy').addEventListener('click', async () => {
    const list = [...approved].sort().join('\n');
    try { await navigator.clipboard.writeText(list); $('copy').textContent = 'Copied'; } catch { prompt('Approved assets:', list); }
    setTimeout(() => { $('copy').textContent = 'Copy approved list'; }, 1500);
  });
  render();
}

const sceneUrl = () => build.assets.find((a) => a.name === $('scene').value)?.file;
const filterCss = () => ($('filter').checked ? `filter:${SCENE_OBJECT_FILTER}` : '');

function card(a) {
  const over = a.bytes > a.budgetKB * 1024;
  const src = a.slot !== undefined && a.cell ? `${a.source} #${a.slot + 1}` : a.source;
  const color = a.color ? `<div>colour <span class="swatch" style="background:${a.color.after}"></span> ${a.color.after} → target <span class="swatch" style="background:${a.color.target}"></span> ${a.color.target} (distance ${a.color.distance}${a.color.before ? `; raw ${a.color.before}` : ''})</div>` : '';
  const matte = a.matte ? Object.entries(a.matte).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ') : '';
  const on = approved.has(a.name);
  return `<div class="card${on ? ' approved' : ''}" data-name="${esc(a.name)}">
    <h3><span>${esc(a.name)}</span><span class="tag">${a.category}</span></h3>
    <div class="previews">
      <div class="pv checker"><img src="${a.file}" alt="${esc(a.name)} on a checkerboard" loading="lazy"></div>
      <div class="pv on-scene" style="background-image:url('${sceneUrl()}')"><img src="${a.file}" alt="${esc(a.name)} on a scene" style="${filterCss()}" loading="lazy"></div>
    </div>
    <div class="meta">
      <div><b class="${over ? 'over' : ''}">${kb(a.bytes)}</b> of ${a.budgetKB} KB · ${a.width}×${a.height}px · q${a.quality} · shown up to ${a.css}px</div>
      <div>from <b>${esc(src)}</b> (${a.sourceFormat}, ${a.sourceSize.join('×')})</div>
      <div>used in: ${a.usedIn.length ? esc(a.usedIn.join('; ')) : '—'}</div>
      ${color}
      ${matte ? `<div>clean-up: ${esc(matte)}</div>` : ''}
    </div>
    <label class="approve"><input type="checkbox" ${on ? 'checked' : ''}> approved</label>
  </div>`;
}

function sheetBlock(s) {
  const [W, H] = s.size;
  const fs = Math.round(W / 55);
  const cells = s.cells.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7a6fd0" stroke-width="${fs / 6}" stroke-dasharray="${fs / 2} ${fs / 3}"/>`).join('');
  const boxes = s.objects.map((o) => {
    const [x, y, w, h] = o.box;
    const c = o.name ? '#1b8a3a' : '#d35400';
    const label = `${o.slot + 1} ${o.name ?? 'discarded'}`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${c}" stroke-width="${fs / 4}" rx="${fs / 3}"/>
      <rect x="${x}" y="${y - fs * 1.35}" width="${label.length * fs * 0.62 + fs}" height="${fs * 1.35}" fill="${c}" rx="${fs / 4}"/>
      <text x="${x + fs / 2}" y="${y - fs * 0.32}" font-size="${fs}" font-family="system-ui, sans-serif" font-weight="700" fill="#fff">${esc(label)}</text>`;
  }).join('');
  const kept = s.objects.filter((o) => o.name).length;
  return `<div class="sheet"><h2>${esc(s.sheet)} <small>${esc(s.source)} · ${s.format} · ${W}×${H} · layout ${esc(s.layout)} · ${s.objects.length} found, ${kept} kept${s.gutters ? `, ${s.cells.length} cells from the gutters` : ', no gutters'}</small></h2>
    <div class="frame"><img src="art/incoming/${encodeURIComponent(s.source)}" alt="${esc(s.sheet)}" loading="lazy"><svg viewBox="0 -${fs * 1.4} ${W} ${H + fs * 1.4}" preserveAspectRatio="none" style="top:-${(fs * 1.4 / H) * 100}%;height:${((H + fs * 1.4) / H) * 100}%">${cells}${boxes}</svg></div></div>`;
}

function scenesBlock() {
  return build.assets.filter((a) => a.category === 'scene').map((a) => `<div class="scene-row">
    <figure><div class="scene-full"><img src="${a.file}" alt="${a.name}"><span class="focal" style="left:${a.focal.x * 100}%;top:${a.focal.y * 100}%"></span></div>
      <figcaption><b>${a.name}</b> · ${a.width}×${a.height} (16:9, uncropped) · ${kb(a.bytes)} of ${a.budgetKB} KB · focal ${a.focal.x}, ${a.focal.y} (red ring)</figcaption></figure>
    <figure><img class="crop21" src="${a.file}" alt="${a.name} cropped to 2:1" style="object-position:${a.focal.x * 100}% ${a.focal.y * 100}%">
      <figcaption>What the app's 2:1 scene area shows: <code>object-fit: cover; object-position: ${a.focal.x * 100}% ${a.focal.y * 100}%</code></figcaption></figure>
  </div>`).join('');
}

function placementBlock() {
  const by = (n) => build.assets.find((a) => a.name === n);
  return `<div class="places">${PLACEMENTS.map((p) => {
    const a = by(p.name), s = by(p.scene);
    if (!a || !s) return '';
    return `<figure><div class="place" style="background-image:url('${s.file}')"><img src="${a.file}" alt="${p.name}" style="left:${p.x * 100}%;top:${p.y * 100}%;width:${p.w * 100}%;${filterCss()}"></div>
      <figcaption><b>${esc(p.name)}</b> on ${esc(p.scene)}: ${esc(p.note)} · outline + shadow ${$('filter').checked ? 'on' : 'off'}</figcaption></figure>`;
  }).join('')}</div>`;
}

function jugnuBlock() {
  const by = (n) => build.assets.find((a) => a.name === n);
  const body = by('jugnu-body'), wl = by('jugnu-wing-left'), wr = by('jugnu-wing-right');
  let rig = '';
  if (body && wl && wr) {
    const H = 220, bw = (body.width / body.height) * H;
    const wh = H * 0.62, wlw = (wl.width / wl.height) * wh, wrw = (wr.width / wr.height) * wh;
    const ox = 130 - bw / 2, oy = 40;
    const L = JUGNU_RIG.body.wingLeftAt, R = JUGNU_RIG.body.wingRightAt;
    const pl = JUGNU_RIG['wing-left'].pivot, pr = JUGNU_RIG['wing-right'].pivot;
    rig = `<div class="stage">
      <div class="glow" style="left:${130 - 60}px;top:${oy + H * 0.62}px;width:120px;height:120px"></div>
      <img src="${wl.file}" alt="left wing" style="width:${wlw}px;left:${ox + L.x * bw - pl.x * wlw}px;top:${oy + L.y * H - pl.y * wh}px;transform-origin:${pl.x * 100}% ${pl.y * 100}%;animation:flapL .18s ease-in-out infinite alternate">
      <img src="${wr.file}" alt="right wing" style="width:${wrw}px;left:${ox + R.x * bw - pr.x * wrw}px;top:${oy + R.y * H - pr.y * wh}px;transform-origin:${pr.x * 100}% ${pr.y * 100}%;animation:flapR .18s ease-in-out infinite alternate">
      <img src="${body.file}" alt="body" style="height:${H}px;left:${ox}px;top:${oy}px">
    </div>`;
  }
  return `<h2>Jugnu's flying rig <small>body + two wings (pivots from JUGNU_RIG, suggested), glow drawn in code</small></h2><div class="rig">${rig}
    <div class="meta">${esc(JUGNU_RIG.glow)}.<br>Poses for reactions: wave, cheer, point, think, sleep. Turnaround: front, side, back.</div></div>`;
}

function render() {
  const view = $('view').value;
  const cat = $('category').value;
  const only = params.get('only') ? new Set(params.get('only').split(',')) : null;
  let assets = build.assets.filter((a) => a.category !== 'scene');
  if (cat) assets = assets.filter((a) => a.category === cat);
  if (only) assets = assets.filter((a) => only.has(a.name));
  const hard = assets.filter((a) => HARD_CASES.includes(a.name)).sort((x, y) => HARD_CASES.indexOf(x.name) - HARD_CASES.indexOf(y.name));
  const sheetFilter = params.get('sheet');
  const parts = [];
  if (view === 'all' || view === 'hard') parts.push(`<h2>Hard cases <small>trapped cream, white or cream objects, recoloured variants</small></h2><div class="grid">${hard.map(card).join('')}</div>`);
  if (view === 'all' || view === 'placement') parts.push(`<h2>On scenes <small>the one outline + shadow (SCENE_OBJECT_FILTER) on objects that match their backdrop</small></h2>${placementBlock()}`);
  if (view === 'all') {
    for (const c of Object.keys(CATEGORIES).filter((k) => k !== 'scene')) {
      const list = assets.filter((a) => a.category === c);
      if (list.length) parts.push(`<h2>${c} <small>${list.length} · ${CATEGORIES[c].note}</small></h2><div class="grid">${list.map(card).join('')}</div>`);
    }
  }
  if (view === 'all' || view === 'jugnu') {
    if (view === 'jugnu') parts.push(`<div class="grid">${assets.filter((a) => a.category === 'jugnu').map(card).join('')}</div>`);
    parts.push(jugnuBlock());
  }
  if (view === 'all' || view === 'scenes') parts.push(`<h2>Scenes <small>exported whole at 16:9; the app crops on screen</small></h2>${scenesBlock()}`);
  if (view === 'all' || view === 'sheets') {
    const sheets = build.sheets.filter((s) => !sheetFilter || sheetFilter.split(',').includes(s.sheet));
    parts.push(`<h2>Sheets <small>green: kept, numbered in reading order with its name · orange: discarded · dashed: cells found from the gutters</small></h2>${sheets.map(sheetBlock).join('')}`);
  }
  $('main').innerHTML = parts.join('');
  for (const el of document.querySelectorAll('.card input[type=checkbox]')) {
    el.addEventListener('change', () => {
      const name = el.closest('.card').dataset.name;
      if (el.checked) approved.add(name); else approved.delete(name);
      localStorage.setItem(APPROVED_KEY, JSON.stringify([...approved]));
      el.closest('.card').classList.toggle('approved', el.checked);
      $('approvedCount').textContent = `${approved.size} approved`;
    });
  }
  $('approvedCount').textContent = `${approved.size} approved`;
}

load();
