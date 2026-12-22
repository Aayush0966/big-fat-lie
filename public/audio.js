// Sound effects and background music, synthesised with Web Audio (no files).
const sound = (() => {
  const MUTE_KEY = 'snd';
  const BASS_LINE = [110, 110, 165, 110, 147, 110, 165, 196];
  const BEAT_MS = 230;

  let context = null;
  let output = null;
  let musicTimer = null;
  let musicWanted = false;
  let enabled = true;
  try { enabled = localStorage[MUTE_KEY] !== '0'; } catch {}

  function getContext() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      output = context.createGain();
      output.connect(context.destination);
    }
    return context;
  }

  // One note that fades out. `slideTo` bends the pitch over its length.
  function tone(frequency, seconds, { type = 'square', volume = 0.07, delay = 0, slideTo } = {}) {
    if (!enabled) return;
    try {
      const ctx = getContext();
      const start = ctx.currentTime + delay;
      const end = start + seconds;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, end);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain);
      gain.connect(output);
      oscillator.start(start);
      oscillator.stop(end);
    } catch {} // Audio is optional: a browser that blocks it still plays the game.
  }

  const arpeggio = (notes, step, options) =>
    notes.forEach((frequency, i) => tone(frequency, step * 1.6, { ...options, delay: i * step }));

  function playMusic() {
    clearInterval(musicTimer);
    if (!enabled || !musicWanted) return;
    let beat = 0;
    musicTimer = setInterval(() => {
      const frequency = BASS_LINE[beat % BASS_LINE.length];
      beat++;
      tone(frequency, 0.2, { type: 'triangle', volume: 0.05 });
      if (beat % 2) tone(frequency * 4, 0.04, { volume: 0.012 });
    }, BEAT_MS);
  }

  const pop = () => tone(520, 0.12, { type: 'sine', volume: 0.12, slideTo: 900 });

  return {
    get on() { return enabled; },

    // Browsers only allow audio after a tap, so every tap calls this.
    unlock() {
      try {
        const ctx = getContext();
        if (ctx.state !== 'running') ctx.resume();
      } catch {}
    },
    toggle() {
      enabled = !enabled;
      try { localStorage[MUTE_KEY] = enabled ? '1' : '0'; } catch {}
      if (enabled) {
        playMusic();
        pop();
      } else {
        clearInterval(musicTimer);
      }
      return enabled;
    },

    music() { musicWanted = true; playMusic(); },
    stop() { musicWanted = false; clearInterval(musicTimer); },

    pop,
    tick: () => tone(1200, 0.04, { volume: 0.04 }),
    ding: () => arpeggio([660, 990], 0.09, { type: 'triangle', volume: 0.12 }),
    win: () => arpeggio([523, 659, 784, 1047], 0.08, { type: 'triangle', volume: 0.13 }),
    truth: () => arpeggio([392, 523, 659, 784, 1047], 0.09, { type: 'triangle', volume: 0.14 }),
    fan: () => arpeggio([392, 392, 523, 659, 784, 659, 784, 1047], 0.13, { volume: 0.08 }),
    stamp() {
      tone(110, 0.25, { type: 'sawtooth', volume: 0.15, slideTo: 40 });
      tone(1800, 0.05, { volume: 0.05 });
    },
  };
})();
