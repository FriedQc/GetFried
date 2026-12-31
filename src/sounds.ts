let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  volume = 0.08
) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, c.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, c.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    volume,
    c.currentTime + startOffset + 0.012
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    c.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(c.currentTime + startOffset);
  osc.stop(c.currentTime + startOffset + duration + 0.02);
}

export const sfx = {
  join: () => {
    playTone(440, 0, 0.11, 0.07);
    playTone(620, 0.09, 0.14, 0.07);
  },
  leave: () => {
    playTone(540, 0, 0.11, 0.06);
    playTone(360, 0.09, 0.15, 0.06);
  },
  mute: () => {
    playTone(420, 0, 0.08, 0.06);
    playTone(300, 0.06, 0.09, 0.05);
  },
  unmute: () => {
    playTone(330, 0, 0.08, 0.05);
    playTone(490, 0.06, 0.09, 0.06);
  },
  deafen: () => {
    playTone(360, 0, 0.09, 0.06);
    playTone(240, 0.07, 0.12, 0.06);
  },
  undeafen: () => {
    playTone(280, 0, 0.09, 0.05);
    playTone(460, 0.07, 0.11, 0.06);
  },
};
