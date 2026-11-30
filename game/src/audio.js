// Mosslight Hollow — sound: every noise is synthesised with WebAudio, no audio files.
// A soft pluck for gathering, a thud for a hit, a low growl when wolves close in,
// and a slow two-note drone that drifts through the night.
export function createAudio() {
  let context = null;
  let master = null;
  let droneNodes = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture: browsers only allow audio after one. */
  function unlock() {
    ensure();
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, volume, lowpass) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function pluck() {
    tone(520, 0.12, 'triangle', 0.25, 780);
  }

  function chop() {
    noise(0.09, 0.3, 900);
    tone(160, 0.08, 'square', 0.12, 90);
  }

  function hit() {
    noise(0.12, 0.35, 700);
    tone(110, 0.14, 'sawtooth', 0.16, 60);
  }

  /** The whoosh of a swing that meets only air. */
  function whoosh() {
    noise(0.14, 0.14, 1600);
  }

  function hurt() {
    tone(220, 0.25, 'sawtooth', 0.2, 110);
  }

  function build() {
    tone(330, 0.1, 'triangle', 0.22);
    setTimeout(() => tone(440, 0.14, 'triangle', 0.22), 90);
    setTimeout(() => tone(550, 0.18, 'triangle', 0.2), 180);
  }

  function eat() {
    tone(600, 0.08, 'sine', 0.2, 900);
  }

  function growl() {
    tone(70, 0.7, 'sawtooth', 0.14, 48);
    noise(0.6, 0.08, 300);
  }

  function daybreak() {
    tone(392, 0.3, 'sine', 0.18);
    setTimeout(() => tone(523, 0.4, 'sine', 0.18), 160);
  }

  /** The night drone: two detuned sines, started once, faded with the dark. */
  function setDrone(level) {
    if (!ensure() || muted) {
      if (droneNodes) droneNodes.gain.gain.value = 0;
      return;
    }
    if (!droneNodes) {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      const oscA = context.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 55;
      const oscB = context.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.value = 55.7;
      oscA.connect(gain);
      oscB.connect(gain);
      oscA.start();
      oscB.start();
      droneNodes = { gain, oscA, oscB };
    }
    droneNodes.gain.gain.setTargetAtTime(level * 0.12, context.currentTime, 1.5);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.35;
    return muted;
  }

  return { unlock, pluck, chop, hit, whoosh, hurt, build, eat, growl, daybreak, setDrone, toggleMute };
}
