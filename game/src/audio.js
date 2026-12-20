// Procedural Web Audio sound: a twin-engine hum, wind noise, gate chimes, warning beeps and landing
// chords. No audio files are loaded, so the game stays a self-contained set of static files.

export function createAudio() {
  let context = null;
  let master = null;
  let engineLow = null;
  let engineHigh = null;
  let engineGain = null;
  let windGain = null;
  let windFilter = null;
  let started = false;

  function safeStart() {
    if (started) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);

      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain.connect(engineFilter);
      engineFilter.connect(master);

      engineLow = context.createOscillator();
      engineLow.type = 'sawtooth';
      engineLow.frequency.value = 62;
      engineLow.connect(engineGain);
      engineLow.start();

      engineHigh = context.createOscillator();
      engineHigh.type = 'triangle';
      engineHigh.frequency.value = 124;
      const highGain = context.createGain();
      highGain.gain.value = 0.35;
      engineHigh.connect(highGain);
      highGain.connect(engineGain);
      engineHigh.start();

      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let index = 0; index < length; index += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.72 + white * 0.28;
        data[index] = last;
      }
      const wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.55;
      windGain = context.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      wind.start();
      started = true;
    } catch {
      context = null;
      started = false;
    }
  }

  function tone(frequency, startOffset, duration, type = 'sine', volume = 0.16) {
    if (!context || !master) return;
    const now = context.currentTime + startOffset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  function noiseBurst(duration, volume = 0.2) {
    if (!context || !master) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  return {
    start() {
      safeStart();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    update(aircraft, active) {
      if (!context || !started || !aircraft) return;
      try {
        const now = context.currentTime;
        const speed = aircraft.speed || 0;
        const throttle = aircraft.throttle || 0;
        const engineFrequency = 52 + throttle * 76 + speed * 0.32 + (aircraft.boost ? 26 : 0);
        engineLow.frequency.setTargetAtTime(engineFrequency, now, 0.08);
        engineHigh.frequency.setTargetAtTime(engineFrequency * 2.01, now, 0.08);
        engineGain.gain.setTargetAtTime(active ? 0.035 + throttle * 0.055 + (aircraft.boost ? 0.02 : 0) : 0.012, now, 0.12);
        windFilter.frequency.setTargetAtTime(320 + speed * 7.5, now, 0.15);
        windGain.gain.setTargetAtTime(active ? 0.02 + (speed / 125) * 0.035 : 0.008, now, 0.18);
      } catch {
        // Audio is decorative; a browser audio quirk must never stop the game loop.
      }
    },
    ring() {
      tone(660, 0, 0.18, 'sine', 0.16);
      tone(880, 0.07, 0.24, 'sine', 0.14);
      tone(1175, 0.14, 0.3, 'triangle', 0.1);
    },
    land() {
      tone(392, 0, 0.3, 'triangle', 0.12);
      tone(523, 0.08, 0.36, 'sine', 0.15);
      tone(659, 0.16, 0.42, 'sine', 0.13);
      tone(784, 0.24, 0.58, 'sine', 0.12);
    },
    crash() {
      noiseBurst(0.55, 0.3);
      tone(86, 0, 0.6, 'sawtooth', 0.16);
    },
    alarm() {
      tone(920, 0, 0.09, 'square', 0.07);
      tone(690, 0.13, 0.09, 'square', 0.07);
    },
    storm() {
      noiseBurst(0.18, 0.08);
      tone(72, 0, 0.28, 'sawtooth', 0.08);
    },
  };
}
