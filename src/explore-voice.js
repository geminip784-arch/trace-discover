// explore-voice.js — plays Explore's recorded lines (PR K): assets/voice/explore/<id>.mp3,
// a person's voice, never speech made by the device. Only a line on the generated list
// (data/explore/files.js) is asked for, so no request can fail.
// The clip is decoded whole and played through the app's one audio context
// (src/audio.js), which works the same from the offline copy.

import { audioContext } from './audio.js';
import { hasVoice, voiceFile } from './explore.js';

export function createVoice({ onStart, onEnd } = {}) {
  let turn = 0;      // a newer line, or stop(), makes an older one that is still loading stay silent
  let source = null;
  function stop() {
    turn += 1;
    const was = source;
    source = null;
    if (!was) return;
    was.onended = null;
    try { was.stop(); } catch { /* already over */ }
    onEnd?.();
  }
  async function play(id) {
    stop();
    const mine = turn;
    const ctx = audioContext();
    if (!ctx || !hasVoice(id)) return;
    try {
      const clip = await ctx.decodeAudioData(await (await fetch(voiceFile(id))).arrayBuffer());
      if (mine !== turn) return;
      source = ctx.createBufferSource();
      source.buffer = clip;
      source.connect(ctx.destination);
      source.onended = () => { source = null; onEnd?.(); };
      onStart?.();
      source.start();
    } catch { /* the line's text is on the screen: stay silent */ }
  }
  return { play, stop };
}
