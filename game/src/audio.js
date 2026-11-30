// All sound is synthesized with WebAudio — no audio files, no network.
// The context starts on the first key press (browsers forbid sound before a
// gesture), and every call is guarded, so a headless run never throws.
let context = null;
let master = null;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
}

function tone(freq, duration, type, slideTo, when) {
  if (!context || !master) return;
  try {
    const t0 = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noise(duration, filterFreq, when) {
  if (!context || !master) return;
  try {
    const t0 = context.currentTime + (when || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.7, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** One named sound effect. Unknown names are silent. */
export function playSound(name) {
  if (!context) return;
  switch (name) {
    case 'gather':
      tone(520, 0.09, 'triangle');
      tone(780, 0.12, 'triangle', null, 0.05);
      break;
    case 'chop':
      noise(0.08, 900);
      tone(160, 0.08, 'square', 90);
      break;
    case 'craft':
      tone(523, 0.12, 'sine');
      tone(659, 0.12, 'sine', null, 0.08);
      tone(784, 0.2, 'sine', null, 0.16);
      break;
    case 'fire':
      noise(0.35, 500);
      tone(220, 0.25, 'sawtooth', 110);
      break;
    case 'eat':
      tone(440, 0.1, 'triangle');
      tone(330, 0.14, 'triangle', null, 0.09);
      break;
    case 'hurt':
      tone(180, 0.25, 'sawtooth', 60);
      noise(0.15, 400);
      break;
    case 'swing':
      noise(0.14, 2400);
      break;
    case 'wolfDie':
      tone(320, 0.3, 'sawtooth', 70);
      noise(0.2, 700, 0.05);
      break;
    case 'howl':
      tone(420, 0.7, 'sine', 640);
      tone(420, 0.5, 'sine', 300, 0.15);
      break;
    case 'day':
      tone(523, 0.15, 'sine');
      tone(659, 0.15, 'sine', null, 0.1);
      tone(880, 0.3, 'sine', null, 0.2);
      break;
    case 'win':
      tone(523, 0.2, 'sine');
      tone(659, 0.2, 'sine', null, 0.15);
      tone(784, 0.2, 'sine', null, 0.3);
      tone(1047, 0.45, 'sine', null, 0.45);
      break;
    case 'over':
      tone(392, 0.3, 'sine', 370);
      tone(311, 0.4, 'sine', 280, 0.25);
      tone(233, 0.7, 'sine', 180, 0.55);
      break;
    default:
      break;
  }
}
