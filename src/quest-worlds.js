// quest-worlds.js — pure data and functions only. No DOM, no storage, no audio.
// The mazes she can pick on the games shelf: each its own place, someone lost to
// find, someone to help on the way (a different one each play), a word to collect
// and a friend's home to reach. src/quest.js has the steps, src/quest-game.js plays them.
//
//   place   its painting (assets/art/scenes/scene-<place>.webp)
//   look    the word index.html styles the painting's evening light by (data-look)
//   dark    what covers the maze until the hero's light reaches it
//   walls   the maze's walls in clay: their dark edge, color and light
//   lost    who she looks for; faces: the way that picture walks
//   name    the lost one's name; where: where they are lost
//   helps   who may need help, and how: 'back' (rolled over) or 'net' (caught in a net)
//   word    the letters she finds on the way home
//   goal    where the way home ends; goalName: its name in the line
//   pack    a round of Sort it before the way home

export const WORLDS = {
  'quest-duck': {
    place: 'garden', look: 'jungle', dark: 'rgba(12, 30, 34, 0.9)', walls: ['#27502F', '#4B8F4A', '#83C274'],
    lost: 'duck', faces: 'left', name: 'Duck', where: 'in the dark jungle',
    helps: { tortoise: 'back', parrot: 'net', frog: 'net' },
    word: 'DUCK', goal: 'homes/home-pond', goalName: 'the pond', pack: true,
  },
  'quest-fish': {
    place: 'sea', look: 'sea', dark: 'rgba(8, 40, 74, 0.86)', walls: ['#8E3F56', '#E0708A', '#FFC0CC'],
    lost: 'fish', faces: 'left', name: 'Fish', where: 'in the deep blue sea',
    helps: { octopus: 'net', jellyfish: 'net' },
    word: 'FISH', goal: 'objects/whale', goalName: 'Big Whale', pack: false,
  },
  'quest-elephant': {
    place: 'zoo', look: 'zoo', dark: 'rgba(58, 34, 66, 0.86)', walls: ['#6B4423', '#B07A42', '#DDB07A'],
    lost: 'elephant', faces: 'right', name: 'Elephant', where: 'at the zoo at sunset',
    helps: { lion: 'net', zebra: 'net', tiger: 'net' },
    word: 'HOME', goal: 'objects/giraffe', goalName: 'Giraffe', pack: false,
  },
  'quest-chick': {
    place: 'garden', look: 'mist', dark: 'rgba(222, 232, 238, 0.93)', walls: ['#6A3A7C', '#A765BC', '#DDB4EA'],
    lost: 'chick', faces: 'left', name: 'Chick', where: 'in the morning mist',
    helps: { butterfly: 'net', bee: 'back', tortoise: 'back' },
    word: 'BARN', goal: 'homes/home-barn', goalName: 'the barn', pack: false,
  },
};
export const QUEST_IDS = Object.keys(WORLDS);
export const helpersOf = (game) => Object.keys(WORLDS[game].helps);
export const stuckHow = (game, who) => WORLDS[game].helps[who];

const capital = (who) => who[0].toUpperCase() + who.slice(1);
const listed = (word) => `${[...word].slice(0, -1).join(', ')} and ${word.at(-1)}`;

// The lines, one at a time, for a grown-up to read aloud. A list is one line in
// parts: a small phone, where it does not fit, shows them in turn.
// stuck: who needs help in this play.
export function questNotes(game, stuck) {
  const { name, where, word, goalName, pack } = WORLDS[game];
  const Stuck = capital(stuck);
  const back = stuckHow(game, stuck) === 'back';
  return {
    friend: 'Who comes with you?',
    lost: [`Little ${name} is lost ${where}.`, `Can you find Little ${name}?`],
    dragon: ['Dragon puffs out a warm little light.', `Slide your finger to find ${name}.`],
    rabbit: [`Slide your finger to find ${name}.`, 'Tap Rabbit to hop over one wall.'],
    meet: [back ? `${Stuck} has rolled over and is stuck.` : `${Stuck} is caught in a net.`, 'Will you stop and help?'],
    rock: back ? `Tap ${Stuck} to rock back up.` : `Tap ${Stuck} to take off the net.`,
    thanks: [`“Thank you!” says ${Stuck}.`, `Now, where is ${name}?`],
    found: [`“You found me!” says ${name}.`, pack ? '“Let’s pack and go home.”' : '“Let’s go home.”'],
    pack: ['Pack for the trip.', 'Drag each thing into its basket.'],
    home: [`Take ${name} to ${goalName}.`, `Find ${listed(word)} on the way.`],
    gate: [`${Stuck} holds the gate open.`, '“You helped me, so I came to help you.”'],
    back: [`You made it! Look, ${Stuck} is still stuck.`, 'Let’s go and help together.'],
    cheer: ['You made it!', `Thank you for finding Little ${name}.`],
    cheerToo: [`You made it! ${Stuck} came too!`, `Thank you for finding Little ${name}.`],
  };
}
