// Small WebAudio synth for Dustline Survey: engine hum, scan blips,
// discovery chimes and a rescue alarm. No audio files, no network.
export function makeSound() {
  let ctx = null;
  let hum = null;
  let humGain = null;
  let enabled = true;
  const state = { enabled: true };

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 42;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      hum.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      hum.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, vol, when) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  return {
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      state.enabled = enabled;
      if (humGain) humGain.gain.value = 0;
      return enabled;
    },
    unlock() {
      ensure();
    },
    // speed 0..1 sets the engine hum level.
    engine(speed, driving) {
      if (!enabled || !ctx || !humGain) return;
      const target = driving ? 0.03 + speed * 0.05 : 0.015;
      humGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      if (hum) hum.frequency.setTargetAtTime(38 + speed * 40, ctx.currentTime, 0.1);
    },
    scanTick() {
      blip(880, 0.07, 'sine', 0.08);
    },
    discovery() {
      blip(523, 0.16, 'sine', 0.14);
      blip(659, 0.16, 'sine', 0.14, 0.09);
      blip(784, 0.3, 'sine', 0.16, 0.18);
    },
    region() {
      blip(392, 0.2, 'triangle', 0.12);
      blip(587, 0.35, 'triangle', 0.12, 0.12);
    },
    rescue() {
      blip(220, 0.25, 'square', 0.07);
      blip(220, 0.25, 'square', 0.07, 0.3);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.35, 'sine', 0.14, i * 0.13));
    },
    lose() {
      blip(330, 0.4, 'sine', 0.12);
      blip(262, 0.6, 'sine', 0.12, 0.25);
    },
  };
}
