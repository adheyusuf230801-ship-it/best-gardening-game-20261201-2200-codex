// A small acoustic garden: synthesis only, initialized by ensure() during a user gesture.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  function ensure() {
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return false;
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = muted ? 0 : 0.22;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume()?.catch(() => {});
      return true;
    } catch { return false; }
  }
  function tone(frequency, start, duration, type = 'sine', volume = 0.4, end = frequency) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, end), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain); gain.connect(master);
    oscillator.start(start); oscillator.stop(start + duration + 0.01);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
  function play(name) {
    // play deliberately never creates or resumes a context.
    if (!context || context.state !== 'running' || muted) return;
    try {
      const t = context.currentTime + 0.005;
      const melody = (notes, gap, duration, type = 'sine') => notes.forEach((f, i) => tone(f, t + i * gap, duration, type));
      switch (name) {
        case 'plant': tone(540, t, 0.14, 'sine', 0.5, 220); break;
        case 'water': {
          const count = Math.ceil(context.sampleRate * 0.32);
          const buffer = context.createBuffer(1, count, context.sampleRate);
          const samples = buffer.getChannelData(0);
          for (let i = 0; i < count; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / count);
          const source = context.createBufferSource();
          const filter = context.createBiquadFilter();
          const gain = context.createGain();
          filter.type = 'lowpass'; filter.frequency.value = 2200; gain.gain.value = 0.55;
          source.buffer = buffer; source.connect(filter); filter.connect(gain); gain.connect(master);
          source.start(t); source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
          tone(1100, t, 0.1, 'sine', 0.14, 500); break;
        }
        case 'harvest': melody([523.25, 659.25, 783.99, 1046.5], 0.065, 0.3); break;
        case 'coin': melody([1568, 2093], 0.055, 0.17, 'triangle'); break;
        case 'day':
          for (let i = 0; i < 4; i++) tone(1250 + i * 130, t + i * 0.11, 0.09, 'sine', 0.25, 2400 - i * 120);
          break;
        case 'season': melody([392, 523.25, 659.25, 783.99, 1046.5], 0.13, 0.4, 'triangle'); break;
        case 'quest': melody([659.25, 783.99, 1046.5, 783.99, 1318.5], 0.09, 0.28); break;
        case 'click': tone(700, t, 0.055, 'triangle', 0.2, 500); break;
        case 'error': tone(125, t, 0.2, 'sawtooth', 0.15, 75); break;
      }
    } catch { /* Audio devices may disappear while the page is running. */ }
  }
  return { ensure, play, get muted() { return muted; }, toggleMute() {
    muted = !muted;
    if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.22, context.currentTime, 0.015);
    return muted;
  } };
}
