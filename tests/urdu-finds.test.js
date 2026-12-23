// Slice 10E: Urdu picture words and find scenes. One picture per letter for
// the 32 letters with an approved word (Slice 10E part 2's table); she finds it
// among 7 Urdu pictures, never with a letter that shares its sound, a picture
// whose word also holds her letter, or two look-alikes. The other 7 letters go
// straight back to the board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OBJECTS, URDU_FINDS, URDU_OBJECTS, URDU_RETIRED, URDU_LOOKALIKES, SAME_SOUND, LOOKALIKES, PLACES } from '../data/finds.js';
import { TWEMOJI } from '../data/twemoji.js';
import {
  letterScene, hasLetterScene, afterWriting, objectsFor, targetsFor, soundsLike, cleanFinds, findArt, ALL_PICTURES, isUrduLetter, alsoAnswers, urduGlyph,
} from '../src/finds.js';
import { URDU } from '../src/session.js';
import { clipById } from '../data/voice-script.js';
import { biggestColor, family } from './art-colors.js';
import { seeded } from './crude-letters.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const GLYPH = Object.fromEntries(URDU.map((t) => [t.id, t.glyph]));
const NO_WORD = ['ur-se', 'ur-bari-he', 'ur-zal', 'ur-zhe', 'ur-zuad', 'ur-zoe', 'ur-hamza'];
const INSIDE = ['ur-rre', 'ur-do-chashmi-he', 'ur-chhoti-ye', 'ur-bari-ye'];
const WITH_WORD = URDU.map((t) => t.id).filter((id) => !NO_WORD.includes(id));
const byId = (id) => URDU_OBJECTS.find((o) => o.id === id);

// The approved table (Slice 10E part 2; جگ and سورج from her school workbook).
const WORDS = {
  'ur-alif-madd': ['آم', 'mango'], 'ur-alif': ['انڈا', 'egg'], 'ur-be': ['بکری', 'goat'], 'ur-pe': ['پتنگ', 'kite'],
  'ur-te': ['تتلی', 'butterfly'], 'ur-tte': ['ٹماٹر', 'tomato'], 'ur-jeem': ['جگ', 'jug'], 'ur-che': ['چاند', 'moon'],
  'ur-khe': ['خرگوش', 'rabbit'], 'ur-dal': ['دروازہ', 'door'], 'ur-ddal': ['ڈھول', 'drum (a dhol)'], 'ur-re': ['ریچھ', 'bear'],
  'ur-rre': ['گاڑی', 'car'], 'ur-ze': ['زرافہ', 'giraffe'], 'ur-seen': ['سورج', 'sun'], 'ur-sheen': ['شیر', 'lion'],
  'ur-suad': ['صوفہ', 'sofa'], 'ur-toe': ['طوطا', 'parrot'], 'ur-ain': ['عینک', 'glasses'], 'ur-ghain': ['غبارہ', 'balloon'],
  'ur-fe': ['فٹ بال', 'football'], 'ur-qaf': ['قینچی', 'scissors'], 'ur-kaf': ['کیلا', 'banana'], 'ur-gaf': ['گائے', 'cow'],
  'ur-lam': ['لیموں', 'lemon'], 'ur-meem': ['مچھلی', 'fish'], 'ur-noon': ['ناک', 'nose'], 'ur-wao': ['وین', 'van'], 'ur-chhoti-he': ['ہاتھی', 'elephant'],
  'ur-do-chashmi-he': ['گھوڑا', 'horse'], 'ur-chhoti-ye': ['کرسی', 'chair'], 'ur-bari-ye': ['چائے', 'tea'],
};

// ---- the words ----

test('the 32 approved words, one per letter, in qaida order; the other 7 letters have none', () => {
  assert.deepEqual(URDU_OBJECTS.map((o) => o.letter), WITH_WORD);
  for (const o of URDU_OBJECTS) assert.deepEqual([o.word, o.meaning], WORDS[o.letter], o.letter);
  assert.equal(WITH_WORD.length, 32);
  assert.equal(NO_WORD.length, 7);
  assert.deepEqual(URDU_OBJECTS.filter((o) => o.inside).map((o) => o.letter), INSIDE);
  for (const id of NO_WORD) assert.deepEqual(objectsFor(id), [], id);
});

test('each word starts with its letter (ڑ ھ ی ے: holds it inside), written with the Urdu letter forms (not the Arabic ک ی ہ look-alikes)', () => {
  for (const o of URDU_OBJECTS) {
    if (o.inside) assert.ok(o.word.slice(1).includes(GLYPH[o.letter]), `${o.word} holds ${GLYPH[o.letter]}`);
    else assert.ok(o.word.startsWith(GLYPH[o.letter]), `${o.word} starts with ${GLYPH[o.letter]}`);
    assert.doesNotMatch(o.word, /[كيهى]/, o.word);
  }
});

test('every picture has its art: the library\'s own, a Twemoji, or our sofa', () => {
  const reused = ['mango', 'egg', 'goat', 'kite', 'tomato', 'jug', 'moon', 'rabbit', 'sun', 'lion', 'parrot', 'ball', 'banana', 'lemon', 'fish', 'elephant', 'horse', 'van'];
  for (const f of URDU_FINDS.filter((x) => x.from)) assert.equal(byId(f.from).art, OBJECTS.find((o) => o.id === f.from).art, f.from);
  assert.deepEqual(URDU_FINDS.filter((x) => x.from).map((x) => x.from).sort(), [...reused].sort());
  const twemoji = { butterfly: '1f98b', door: '1f6aa', dhol: '1fa98', bear: '1f43b', car: '1f697', giraffe: '1f992', glasses: '1f453', balloon: '1f388', scissors: '2702', cow: '1f404', nose: '1f443-1f3fd', chair: '1fa91', tea: '2615' };
  for (const [id, code] of Object.entries(twemoji)) {
    assert.equal(byId(id).emoji, code, id);
    assert.ok(TWEMOJI[code], `${id}: Twemoji ${code} copied into data/twemoji.js`);
  }
  for (const id of Object.keys(twemoji).filter((x) => x !== 'tea')) assert.ok(byId(id).art.includes(TWEMOJI[byId(id).emoji]), id);
  // چائے is milky Pakistani chai: Twemoji's dark tea repainted.
  assert.doesNotMatch(byId('tea').art, /#8A4B38/);
  assert.match(byId('tea').art, /fill="#C08A5B"/);
  assert.ok(byId('sofa').art.includes('class="anim"'), 'our drawing moves like the others');
  for (const o of URDU_OBJECTS) {
    assert.ok(o.places.length >= 1 && o.places.every((p) => PLACES[p]), o.id);
    assert.ok(['hop', 'wobble', 'swing'].includes(o.reward) || o.reward === 'tomato' || o.reward === 'egg', `${o.id} has a found move`);
  }
  // ڈھول is a dhol (the long drum), not the library's snare drum.
  assert.notEqual(byId('dhol').art, OBJECTS.find((o) => o.id === 'drum').art);
});

test('the tomato is our redrawn one (round, red, a big green top with a stem), never Twemoji or the old one', () => {
  const t = OBJECTS.find((o) => o.id === 'tomato');
  assert.equal(t.emoji, undefined);
  assert.match(t.art, /<ellipse cx="100" cy="154" rx="80" ry="70" fill="#F23B2B"/, 'round and red');
  assert.match(t.art, /fill="#2E9E4A"/, 'its green star of leaves');
  assert.match(t.art, /<g class="tom"/, 'its found move');
  assert.equal(byId('tomato').art, t.art, 'ٹماٹر is the same picture');
});

test('the new pictures never join English scenes or games: the library is unchanged', () => {
  const ids = new Set(OBJECTS.map((o) => o.id));
  for (const id of ['butterfly', 'cap', 'airplane', 'door', 'dhol', 'bear', 'car', 'giraffe', 'soap', 'sofa', 'glasses', 'balloon', 'scissors', 'cow', 'pomegranate', 'nose', 'chair', 'tea']) {
    assert.equal(ids.has(id), false, id);
  }
  assert.deepEqual(LOOKALIKES, [['apple', 'tomato'], ['mango', 'lemon']], 'the English look-alikes (the mango is yellow now)');
  for (const seed of [1, 2, 3]) {
    const ids7 = letterScene('B', seeded(seed)).items.map((i) => i.id);
    assert.ok(ids7.every((id) => ids.has(id)), 'an English scene shows only library pictures');
  }
});

// ---- the scenes ----

test('a letter with a word opens its scene after the star; a letter without one goes back to the board', () => {
  for (const id of WITH_WORD) {
    assert.ok(hasLetterScene(id), id);
    assert.equal(afterWriting(id), 'openScene', id);
    assert.equal(targetsFor(id), 1, id);
  }
  for (const id of NO_WORD) {
    assert.equal(hasLetterScene(id), false, id);
    assert.equal(afterWriting(id), 'letterDone', id);
  }
  // English is as before.
  assert.equal(afterWriting('B'), 'openScene');
  assert.ok(isUrduLetter('ur-be') && !isUrduLetter('B'));
});

test('every Urdu scene: one picture to find among 7, the others Urdu pictures of other sounds, no look-alikes together', () => {
  const rand = seeded(10);
  for (const id of WITH_WORD) {
    for (let k = 0; k < 60; k++) {
      const s = letterScene(id, rand);
      const ids = s.items.map((i) => i.id);
      assert.equal(s.items.length, 7, id);
      assert.equal(new Set(ids).size, 7, id);
      const right = s.items.filter((i) => i.right);
      assert.equal(right.length, 1, id);
      assert.equal(right[0].letter, id, id);
      for (const o of s.items) {
        assert.ok(URDU_OBJECTS.some((u) => u.id === o.id && u.letter === o.letter), `${id}: ${o.id} is an Urdu picture`);
        if (!o.right) assert.ok(!soundsLike(id).includes(o.letter), `${id}: ${o.id} shares its sound`);
      }
      for (const g of URDU_LOOKALIKES) assert.ok(ids.filter((i) => g.includes(i)).length <= 1, `${id}: ${g.join(' and ')} together`);
      for (const o of s.items.filter((i) => !i.right)) assert.ok(!o.word.startsWith(urduGlyph(id)), `${id}: ${o.word} also starts with it`);
      // Each picture stands on its own spot of the place.
      assert.equal(new Set(s.items.map((i) => `${i.spot.x},${i.spot.bottom}`)).size, 7, id);
      assert.ok(PLACES[s.room], id);
      assert.ok(right[0].places.includes(s.room), `${id}: the scene is in its picture's place`);
    }
  }
});

test('letters that share a sound are never in one scene: ت ط, س ص, ا آ', () => {
  assert.deepEqual(SAME_SOUND, [['ur-te', 'ur-toe'], ['ur-seen', 'ur-suad', 'ur-se'], ['ur-alif', 'ur-alif-madd'], ['ur-ze', 'ur-zal', 'ur-zuad', 'ur-zoe'], ['ur-bari-he', 'ur-chhoti-he']]);
  const rand = seeded(4);
  for (const [a, b] of [['ur-te', 'parrot'], ['ur-toe', 'butterfly'], ['ur-seen', 'sofa'], ['ur-suad', 'sun'], ['ur-alif', 'mango'], ['ur-alif-madd', 'egg']]) {
    for (let k = 0; k < 40; k++) assert.ok(!letterScene(a, rand).items.some((i) => i.id === b), `${a} with ${b}`);
  }
});

test('Slice 10E part 2: a picture whose word also holds her letter never stands in its scene', () => {
  // ھ: ہاتھی مچھلی ڈھول ریچھ hold it too; ڑ: none but its own; ی: بکری تتلی سیب...; ے: گائے.
  assert.ok(alsoAnswers('ur-do-chashmi-he', byId('elephant')));
  assert.ok(alsoAnswers('ur-do-chashmi-he', byId('dhol')));
  assert.ok(alsoAnswers('ur-chhoti-ye', byId('goat')));
  assert.ok(alsoAnswers('ur-bari-ye', byId('cow')));
  // A word that starts with her letter: گاڑی and گھوڑا start with گ, کرسی with ک, چائے with چ.
  assert.ok(alsoAnswers('ur-gaf', byId('car')) && alsoAnswers('ur-gaf', byId('horse')));
  assert.ok(alsoAnswers('ur-kaf', byId('chair')));
  assert.ok(alsoAnswers('ur-che', byId('tea')));
  // Not for a letter that starts its word: سورج ends in ج, yet stands in جگ's scene.
  assert.equal(alsoAnswers('ur-jeem', byId('sun')), false);
  assert.equal(alsoAnswers('B', byId('sun')), false);
  const rand = seeded(7);
  for (const id of [...INSIDE, 'ur-gaf', 'ur-kaf', 'ur-che']) {
    for (let k = 0; k < 60; k++) {
      for (const o of letterScene(id, rand).items.filter((i) => !i.right)) assert.ok(!alsoAnswers(id, o), `${id}: ${o.word}`);
    }
  }
});

test('Dot Detective never takes a letter-inside word as its picture clue (ڑ\'s گاڑی starts with گ)', async () => {
  const { pictureOf } = await import('../src/detective.js');
  assert.equal(pictureOf('ur-rre'), null);
  assert.equal(pictureOf('ur-be').id, 'goat');
});

// ---- the look-alike checks (color and outline) ----

// The main color family of each picture (tests/art-colors.js biggestColor, as
// for English). A pair of the same family was looked at on the outline sheet
// (docs/screenshots/slice-10e/); a changed picture changes this list and asks
// for that check again.
const FAMILIES = {
  mango: 'yellow', egg: 'brown', goat: 'orange', kite: 'blue', butterfly: 'blue', tomato: 'red', jug: 'orange', moon: 'yellow',
  rabbit: 'pink', door: 'brown', dhol: 'red', bear: 'brown', car: 'red', giraffe: 'yellow', sun: 'orange', lion: 'red',
  sofa: null, parrot: 'green', glasses: 'blue', balloon: 'red', ball: null, scissors: 'red', banana: 'yellow', cow: null,
  lemon: 'yellow', fish: 'blue', nose: 'brown', elephant: null, horse: 'brown', van: 'blue', chair: 'brown', tea: 'brown',
};

test('the color check: each Urdu picture\'s main color family is the one reviewed on the sheet', () => {
  const now = Object.fromEntries(URDU_OBJECTS.map((o) => [o.id, family(biggestColor(o.art) ?? '#808080')]));
  assert.deepEqual(now, FAMILIES);
});

test('the look-alike groups from the color and outline checks: pairs that could be confused never share a scene', () => {
  assert.deepEqual(URDU_LOOKALIKES, [
    ['tomato', 'balloon'],
    ['mango', 'lemon'],
    ['moon', 'banana'],
    ['lion', 'bear'],
    ['goat', 'cow'],
    ['car', 'van'],
  ]);
  for (const g of URDU_LOOKALIKES) for (const id of g) assert.ok(byId(id), id);
  // Most share a main color; lion and bear, goat and cow share an outline.
  const sameColor = (g) => new Set(g.map((id) => FAMILIES[id])).size === 1;
  assert.deepEqual(URDU_LOOKALIKES.filter(sameColor).map((g) => g.join(' ')), ['tomato balloon', 'mango lemon', 'moon banana']);
});

// ---- her shelf of finds, the word on screen, the voice pack ----

test('an Urdu find stays on her shelf of finds, with its picture', () => {
  const saved = cleanFinds([{ o: 'butterfly' }, { o: 'sofa' }, { o: 'goat' }, { o: 'unknown' }]);
  assert.deepEqual(saved, [{ o: 'butterfly' }, { o: 'sofa' }, { o: 'goat' }]);
  assert.equal(findArt({ o: 'butterfly' }), byId('butterfly').art);
  assert.equal(findArt({ o: 'sofa' }), byId('sofa').art);
  // Slice 10E part 2: انار ٹوپی صابن left the table, but a find she made keeps its picture.
  assert.deepEqual(cleanFinds([{ o: 'pomegranate' }, { o: 'cap' }, { o: 'soap' }]), [{ o: 'pomegranate' }, { o: 'cap' }, { o: 'soap' }]);
  for (const id of ['pomegranate', 'cap', 'soap']) assert.ok(findArt({ o: id })?.includes('<svg'), id);
  assert.ok(URDU_RETIRED.every((r) => r.finds === false && r.letter === null));
  assert.equal(ALL_PICTURES.length, OBJECTS.length + 1 + 14 + 3);
});

test('the word under a picture is right to left, in Noto Naskh Arabic, for an Urdu picture', () => {
  const scene = read('src/scene.js');
  assert.match(scene, /\$\{o\.letter\?\.startsWith\('ur-'\) \? ' ur' : ''\}/);
  assert.match(scene, /if \(o\.letter\?\.startsWith\('ur-'\)\) label\.dir = 'rtl';/);
  assert.match(read('index.html'), /\.sc-word\.ur \{ font-family: 'Noto Naskh Arabic', serif; font-weight: 700; direction: rtl;/);
});

test('every Urdu find word has its clip in the voice pack, in Urdu', () => {
  for (const o of URDU_OBJECTS) {
    const c = clipById(`find-${o.letter}`);
    assert.ok(c, o.letter);
    assert.equal(c.words, o.word);
    assert.equal(c.category, 'finds');
  }
});

test('finds.html shows every Urdu letter with its picture, word and meaning (the review sheet)', () => {
  const page = read('src/finds-page.js');
  assert.match(page, /for \(const \{ id \} of URDU\)/);
  assert.match(page, /<span class="uw" dir="rtl">\$\{esc\(o\.word\)\}<\/span><span class="mean">\$\{esc\(o\.meaning\)\}<\/span>/);
  assert.match(read('finds.html'), /url\('assets\/fonts\/noto-naskh-arabic-arabic-700-normal\.woff2'\)/);
});
