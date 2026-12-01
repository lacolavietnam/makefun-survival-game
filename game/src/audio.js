// Mosslight Hollow — every sound is a small WebAudio recipe, no audio files:
// a hatchet's knock, a berry's pop, the pack's growl, the long howl that
// opens each night, the bright chime of a quest errand closing, a gulp at
// the pond, and the storm's far thunder. The night drone is two detuned
// sines faded with the dark.
export function createAudio() {
  let ctx = null;
  let bus = null;
  let drone = null;
  let muted = false;

  function open() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      ctx = new Ctor();
      bus = ctx.createGain();
      bus.gain.value = 0.32;
      bus.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Browsers start audio only after a gesture; the loop calls this on input. */
  function unlock() {
    open();
  }

  function tone(freq, seconds, wave, volume, glideTo, delay = 0) {
    if (!open() || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, glideTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + seconds + 0.03);
  }

  function noiseBurst(seconds, volume, cutoff, delay = 0) {
    if (!open() || muted) return;
    const start = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(bus);
    source.start(start);
  }

  const sounds = {
    chop() { noiseBurst(0.08, 0.3, 850); tone(150, 0.07, 'square', 0.1, 80); },
    crack() { noiseBurst(0.1, 0.32, 1400); tone(240, 0.06, 'square', 0.08, 120); },
    pluck() { tone(540, 0.11, 'triangle', 0.22, 810); },
    swing() { noiseBurst(0.13, 0.13, 1700); },
    hit() { noiseBurst(0.11, 0.34, 650); tone(105, 0.13, 'sawtooth', 0.15, 55); },
    hurt() { tone(210, 0.22, 'sawtooth', 0.18, 105); },
    eat() { tone(590, 0.09, 'sine', 0.18, 880); tone(740, 0.1, 'sine', 0.14, 990, 0.07); },
    cook() { tone(392, 0.12, 'triangle', 0.16); tone(523, 0.16, 'triangle', 0.16, null, 0.1); },
    build() { tone(330, 0.1, 'triangle', 0.2); tone(440, 0.12, 'triangle', 0.2, null, 0.09); tone(587, 0.2, 'triangle', 0.18, null, 0.18); },
    growl() { tone(68, 0.65, 'sawtooth', 0.13, 46); noiseBurst(0.55, 0.07, 280); },
    howl() { tone(392, 1.1, 'sine', 0.12, 587); tone(415, 1.2, 'sine', 0.07, 622, 0.12); },
    daybreak() { tone(392, 0.3, 'sine', 0.16); tone(523, 0.34, 'sine', 0.16, null, 0.15); tone(659, 0.5, 'sine', 0.14, null, 0.3); },
    victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.16, null, i * 0.14)); },
    caught() { tone(880, 0.1, 'triangle', 0.16, 660); },
    // An errand closed: two bright notes and a shimmer above them.
    quest() { tone(784, 0.16, 'triangle', 0.18); tone(1047, 0.24, 'triangle', 0.18, null, 0.1); tone(1568, 0.3, 'sine', 0.08, null, 0.16); },
    // The beacon catches: a flare's rising whoosh into a held, hopeful chord.
    beacon() { noiseBurst(0.5, 0.16, 2400); tone(262, 0.7, 'triangle', 0.14, 523); tone(392, 0.7, 'triangle', 0.1, 784, 0.12); },
    // A gulp at the pond: two low swallows and a splash.
    drink() { tone(300, 0.1, 'sine', 0.16, 190); tone(340, 0.1, 'sine', 0.14, 210, 0.13); noiseBurst(0.12, 0.1, 900, 0.02); },
    // The Thornback's squeal when it is struck, and its heavy snort of warning.
    squeal() { tone(620, 0.28, 'sawtooth', 0.12, 1180); },
    snort() { noiseBurst(0.18, 0.2, 420); tone(120, 0.16, 'square', 0.08, 70); },
    // Far thunder: a long low rumble that arrives after the flash.
    thunder() { noiseBurst(1.4, 0.22, 160); tone(48, 1.2, 'sine', 0.16, 34); },
  };

  /** The night drone: started once, its gain follows how deep the dark is. */
  function setDrone(depth) {
    if (!open() || muted) {
      if (drone) drone.gain.gain.value = 0;
      return;
    }
    if (!drone) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(bus);
      const low = ctx.createOscillator();
      low.type = 'sine';
      low.frequency.value = 54;
      const high = ctx.createOscillator();
      high.type = 'sine';
      high.frequency.value = 54.6;
      low.connect(gain);
      high.connect(gain);
      low.start();
      high.start();
      drone = { gain };
    }
    drone.gain.gain.setTargetAtTime(depth * 0.11, ctx.currentTime, 1.4);
  }

  function toggleMute() {
    muted = !muted;
    if (bus) bus.gain.value = muted ? 0 : 0.32;
    return muted;
  }

  return { unlock, setDrone, toggleMute, ...sounds };
}
