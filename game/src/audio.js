// Emberfall — all sound is synthesized with WebAudio. No audio files ship
// with the game, so it stays offline and tiny. Every call is guarded: a
// browser without audio (or a headless screenshot run) simply stays silent.
export function createAudio() {
  const audio = { ctx: null, muted: false, fireGain: null, fireSrc: null };
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio.ctx = new AC();
  } catch { audio.ctx = null; }

  function now() { return audio.ctx ? audio.ctx.currentTime : 0; }

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || audio.muted) return;
    try {
      const t = now();
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* silent */ }
  }

  function noise(dur, vol, filterFreq, type) {
    if (!audio.ctx || audio.muted) return;
    try {
      const t = now();
      const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const f = audio.ctx.createBiquadFilter();
      f.type = type || 'lowpass'; f.frequency.value = filterFreq || 800;
      const g = audio.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(audio.ctx.destination);
      src.start(t);
    } catch { /* silent */ }
  }

  return {
    resume() { try { if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume(); } catch { /* silent */ } },
    toggleMute() { audio.muted = !audio.muted; return audio.muted; },
    get muted() { return audio.muted; },
    chop() { noise(0.09, 0.22, 500); tone(140, 0.08, 'triangle', 0.16, 70); },
    mine() { tone(1200, 0.05, 'square', 0.05, 900); noise(0.06, 0.14, 2400, 'highpass'); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
    craft() { tone(520, 0.12, 'triangle', 0.1); setTimeout(() => tone(780, 0.14, 'triangle', 0.1), 90); },
    eat() { tone(300, 0.1, 'sine', 0.12, 180); setTimeout(() => tone(240, 0.12, 'sine', 0.1, 150), 120); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.14, 90); },
    wolfDie() { tone(320, 0.4, 'sawtooth', 0.1, 60); },
    growl() { tone(70, 0.7, 'sawtooth', 0.09, 48); noise(0.6, 0.05, 300); },
    place() { noise(0.12, 0.16, 400); tone(180, 0.1, 'triangle', 0.1, 120); },
    fireIgnite() { noise(0.5, 0.2, 1200, 'bandpass'); tone(90, 0.4, 'sine', 0.1, 160); },
    daySting() { tone(392, 0.3, 'triangle', 0.08); setTimeout(() => tone(523, 0.35, 'triangle', 0.08), 140); },
    nightSting() { tone(330, 0.4, 'triangle', 0.08, 220); setTimeout(() => tone(220, 0.5, 'triangle', 0.07, 165), 160); },
    denied() { tone(160, 0.15, 'square', 0.07, 120); },
    // Looping fire crackle: gain follows the distance to the nearest lit fire.
    setFireLevel(level) {
      if (!audio.ctx || audio.muted) { if (audio.fireGain) audio.fireGain.gain.value = 0; return; }
      try {
        if (!audio.fireSrc) {
          const len = audio.ctx.sampleRate * 2;
          const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
          const src = audio.ctx.createBufferSource();
          src.buffer = buf; src.loop = true;
          const f = audio.ctx.createBiquadFilter();
          f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
          const g = audio.ctx.createGain(); g.gain.value = 0;
          src.connect(f).connect(g).connect(audio.ctx.destination);
          src.start();
          audio.fireSrc = src; audio.fireGain = g;
        }
        audio.fireGain.gain.setTargetAtTime(Math.min(0.12, level * 0.12), now(), 0.4);
      } catch { /* silent */ }
    },
  };
}
