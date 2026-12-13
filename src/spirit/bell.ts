// A singing-bowl bell, made in the browser (no sound file to download).

let ctx: AudioContext | null = null;

/**
 * Call from a tap (phones only allow sound to start from one). Also asks iPhone to play it
 * even with the ring/silent switch on, where that's supported.
 */
export function unlockAudio(): AudioContext | null {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Partials of a bowl: ratio to the fundamental, loudness, and how long each rings (seconds). */
const PARTIALS = [
  { ratio: 1, gain: 0.5, decay: 7 },
  { ratio: 2.71, gain: 0.28, decay: 5 },
  { ratio: 5.15, gain: 0.12, decay: 3 },
  { ratio: 8.17, gain: 0.05, decay: 1.6 },
];

/**
 * Strikes the bell, now or `delaySeconds` from now. Scheduling ahead lets the closing bell ring
 * on time even when the page's timers are slowed down. Returns a function that cancels it.
 */
export function strike(delaySeconds = 0, base = 196): () => void {
  const ac = unlockAudio();
  if (!ac) return () => {};
  const at = ac.currentTime + Math.max(0, delaySeconds) + 0.02;
  const out = ac.createGain();
  out.gain.value = 0.35;
  out.connect(ac.destination);
  const oscs: OscillatorNode[] = [];
  for (const p of PARTIALS) {
    // Two slightly detuned tones per partial give the bowl its slow shimmer.
    for (const detune of [-1.2, 1.2]) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.frequency.value = base * p.ratio + detune;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(p.gain / 2, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + p.decay);
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + p.decay + 0.1);
      oscs.push(osc);
    }
  }
  return () => {
    for (const o of oscs) {
      try {
        o.stop();
      } catch {
        /* already stopped */
      }
    }
    out.disconnect();
  };
}
