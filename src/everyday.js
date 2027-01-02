// everyday.js — pure functions only. No DOM, no storage, no audio.
// The Explore room's everyday shelf: a page with one tile a topic. A tile opens its game at
// once; back and the end of a game lead to the page, and back again to the room. Never locked.
// No imports: src/session.js needs this file before the games' own modules are ready.
// A new topic gets a line in TOPICS and its picture in src/everyday-menu.js.

export const EVERYDAY = 'everyday';
export const TOPICS = [
  { game: 'days', name: 'Days of the week' },
  { game: 'skies', name: 'Day and night' },
  { game: 'weather', name: 'The weather' },
  { game: 'seasons', name: 'The seasons' },
];
export const isTopic = (game) => TOPICS.some((t) => t.game === game);

// The next state, or null when the event is not one of its own.
export function everydayNavigate(state, event) {
  if (state.screen === EVERYDAY) {
    if (event.type === 'openTopic' && isTopic(event.game)) return { screen: 'play', game: event.game };
    if (event.type === 'back') return { screen: 'room', room: 'explore' };
    return null;
  }
  return state.screen === 'play' && isTopic(state.game) && ['back', 'gameDone'].includes(event.type) ? { screen: EVERYDAY } : null;
}
