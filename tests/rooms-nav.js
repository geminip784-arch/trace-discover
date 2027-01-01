// A helper for the tests (not a test file): open a book the way she does since
// Slice H2: from home, into the room that holds it, then tap its object.
import { navigate } from '../src/session.js';

export const OBJECT_OF = {
  abc: ['learn', 'blackboard'], urdu: ['learn', 'takhti'], num: ['learn', 'abacus'], name: ['learn', 'desk'],
  shapes: ['learn', 'shapes'], flip: ['learn', 'blocks'], games: ['play', 'chest'], drawing: ['play', 'easel'],
  world: ['explore', 'frame'], surprise: ['explore', 'globe'], finds: ['explore', 'map'], everyday: ['explore', 'shelf'],
};
// The room's state, then the book's (extra: e.g. { ready: true } for her name).
export function openFromHome(book, extra = {}) {
  // The everyday shelf's topics are tiles on its page.
  if (['days', 'skies', 'weather', 'seasons'].includes(book)) return navigate(openFromHome('everyday'), { type: 'openTopic', game: book });
  const [room, object] = OBJECT_OF[book];
  const inRoom = navigate({ screen: 'shelf' }, { type: 'openRoom', room });
  return navigate(inRoom, { type: 'openObject', object, ...extra });
}
