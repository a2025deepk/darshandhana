export type BhaktiSoundId =
  | 'bell'
  | 'shankh'
  | 'flute'
  | 'manjira'
  | 'om'
  | 'tanpura'
  | 'beep';

export interface BhaktiSoundMeta {
  id: BhaktiSoundId;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
}

export const BHAKTI_SOUNDS: BhaktiSoundMeta[] = [
  {
    id: 'bell',
    nameHi: 'मंदिर घंटी',
    nameEn: 'Temple Bell',
    descHi: 'शांत व पवित्र पीतल की घंटी की गूंज',
    descEn: 'Warm resonant brass temple bell chime',
  },
  {
    id: 'shankh',
    nameHi: 'शंख नाद',
    nameEn: 'Shankh Naad',
    descHi: 'सुबह की पूजा जैसा मंगल शंख स्वर',
    descEn: 'Auspicious morning conch tone',
  },
  {
    id: 'flute',
    nameHi: 'प्रभात बांसुरी धुन',
    nameEn: 'Morning Flute Dhun',
    descHi: 'मन को शांत करने वाली राग भूपाली धुन',
    descEn: 'Peaceful pentatonic morning flute melody',
  },
  {
    id: 'manjira',
    nameHi: 'आरती मंजीरा ताल',
    nameEn: 'Aarti Manjira Rhythm',
    descHi: 'आरती के साथ बजने वाली मधुर मंजीरा लय',
    descEn: 'Gentle devotional manjira chime rhythm',
  },
  {
    id: 'om',
    nameHi: 'ॐ नाद ध्यान',
    nameEn: 'Om Drone (Meditation)',
    descHi: 'गहरा शांत ध्यान व जाप के लिए ॐ स्वर',
    descEn: 'Deep soothing meditation drone',
  },
  {
    id: 'tanpura',
    nameHi: 'तानपुरा धुन (सा-पा)',
    nameEn: 'Tanpura Sa-Pa Drone',
    descHi: 'शास्त्रीय भजन व अभ्यास के लिए तानपुरा',
    descEn: 'Classical Sa-Pa plucked tanpura cycle',
  },
  {
    id: 'beep',
    nameHi: 'अलार्म घड़ी बीप',
    nameEn: 'Classic Alarm Beep',
    descHi: 'साफ़ सुबह जगाने वाली घड़ी की घंटी',
    descEn: 'Clear gentle digital alarm clock tone',
  },
];

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTempleBell(ctx: AudioContext, master: GainNode, time: number, baseFreq = 528) {
  const partials = [
    { ratio: 1, gain: 0.45, dur: 2.8 },
    { ratio: 2.0, gain: 0.24, dur: 2.1 },
    { ratio: 2.756, gain: 0.14, dur: 1.5 },
    { ratio: 4.07, gain: 0.08, dur: 1.0 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * p.ratio, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(p.gain, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + p.dur);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + p.dur + 0.05);
  }
}

function playManjira(ctx: AudioContext, master: GainNode, time: number) {
  const freqs = [2450, 3680, 5120];
  for (const f of freqs) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.12, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + 0.6);
  }
}

function playShankhBurst(ctx: AudioContext, master: GainNode, time: number, dur = 3.2) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(220, time);
  osc1.frequency.linearRampToValueAtTime(236, time + dur * 0.5);
  osc1.frequency.linearRampToValueAtTime(218, time + dur);
  osc2.frequency.setValueAtTime(440, time);
  osc2.frequency.linearRampToValueAtTime(472, time + dur * 0.5);

  lfo.frequency.setValueAtTime(4.2, time);
  lfoGain.gain.setValueAtTime(3.2, time);
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(520, time);
  filter.Q.setValueAtTime(2.6, time);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.32, time + 0.65);
  g.gain.setValueAtTime(0.28, time + dur - 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(g);
  g.connect(master);

  osc1.start(time);
  osc2.start(time);
  lfo.start(time);
  osc1.stop(time + dur + 0.08);
  osc2.stop(time + dur + 0.08);
  lfo.stop(time + dur + 0.08);
}

function playFluteNote(ctx: AudioContext, master: GainNode, time: number, freq: number, dur = 0.72) {
  const osc = ctx.createOscillator();
  const vib = ctx.createOscillator();
  const vibGain = ctx.createGain();
  const g = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  vib.frequency.setValueAtTime(5.2, time);
  vibGain.gain.setValueAtTime(freq * 0.009, time);
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.26, time + 0.12);
  g.gain.setValueAtTime(0.22, time + dur * 0.65);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(g);
  g.connect(master);
  osc.start(time);
  vib.start(time);
  osc.stop(time + dur + 0.06);
  vib.stop(time + dur + 0.06);
}

function playPluck(ctx: AudioContext, master: GainNode, time: number, freq: number, dur = 2.6) {
  const osc = ctx.createOscillator();
  const harm = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = 'sawtooth';
  harm.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  harm.frequency.setValueAtTime(freq * 2, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1100, time);
  filter.frequency.exponentialRampToValueAtTime(340, time + dur);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.22, time + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(filter);
  harm.connect(filter);
  filter.connect(g);
  g.connect(master);

  osc.start(time);
  harm.start(time);
  osc.stop(time + dur + 0.08);
  harm.stop(time + dur + 0.08);
}

function playBeepPair(ctx: AudioContext, master: GainNode, time: number) {
  [0, 0.22].forEach((offset) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, time + offset);
    g.gain.setValueAtTime(0.0001, time + offset);
    g.gain.exponentialRampToValueAtTime(0.28, time + offset + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + offset + 0.16);
    osc.connect(g);
    g.connect(master);
    osc.start(time + offset);
    osc.stop(time + offset + 0.18);
  });
}

export function playSingleBhaktiChime(soundId: BhaktiSoundId, volume = 0.7): void {
  const ctx = getCtx();
  if (!ctx) return;
  const master = ctx.createGain();
  master.gain.value = Math.max(0.05, Math.min(1, volume)) * 0.7;
  master.connect(ctx.destination);
  const now = ctx.currentTime + 0.02;

  switch (soundId) {
    case 'bell':
      playTempleBell(ctx, master, now, 528);
      break;
    case 'shankh':
      playShankhBurst(ctx, master, now, 2.2);
      break;
    case 'flute':
      playFluteNote(ctx, master, now, 523.25, 0.55);
      playFluteNote(ctx, master, now + 0.55, 659.25, 0.65);
      break;
    case 'manjira':
      playManjira(ctx, master, now);
      playManjira(ctx, master, now + 0.35);
      break;
    case 'om':
      playPluck(ctx, master, now, 136.1, 2.4);
      break;
    case 'tanpura':
      playPluck(ctx, master, now, 196, 2.2);
      break;
    case 'beep':
    default:
      playBeepPair(ctx, master, now);
      break;
  }
}

export interface RunningSoundHandle {
  stop: () => void;
  setVolume: (vol: number) => void;
}

export function startBhaktiSoundLoop(
  soundId: BhaktiSoundId,
  volume = 0.7
): RunningSoundHandle {
  const ctx = getCtx();
  if (!ctx) {
    return { stop: () => {}, setVolume: () => {} };
  }

  const master = ctx.createGain();
  master.gain.value = Math.max(0.02, Math.min(1, volume)) * 0.72;
  master.connect(ctx.destination);

  let stopped = false;
  let intervalId: number | null = null;
  const droneNodes: OscillatorNode[] = [];

  if (soundId === 'om') {
    const freqs = [136.1, 272.2, 204.15];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      g.gain.setValueAtTime(f === 136.1 ? 0.24 : 0.08, ctx.currentTime);
      osc.connect(g);
      g.connect(master);
      osc.start();
      droneNodes.push(osc);
    }
    playTempleBell(ctx, master, ctx.currentTime + 0.05, 272.2);
    intervalId = window.setInterval(() => {
      if (stopped) return;
      playTempleBell(ctx, master, ctx.currentTime + 0.02, 272.2);
    }, 6500);
  } else if (soundId === 'bell') {
    playTempleBell(ctx, master, ctx.currentTime + 0.02, 528);
    intervalId = window.setInterval(() => {
      if (stopped) return;
      playTempleBell(ctx, master, ctx.currentTime + 0.02, 528);
    }, 2400);
  } else if (soundId === 'shankh') {
    playShankhBurst(ctx, master, ctx.currentTime + 0.02, 3.2);
    intervalId = window.setInterval(() => {
      if (stopped) return;
      playShankhBurst(ctx, master, ctx.currentTime + 0.02, 3.2);
    }, 3900);
  } else if (soundId === 'flute') {
    // Peaceful Raag Bhupali inspired sequence (Sa Re Ga Pa Dha Sa')
    const melody = [523.25, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33];
    let step = 0;
    const playNext = () => {
      if (stopped) return;
      playFluteNote(ctx, master, ctx.currentTime + 0.02, melody[step % melody.length], 0.85);
      step += 1;
    };
    playNext();
    intervalId = window.setInterval(playNext, 860);
  } else if (soundId === 'manjira') {
    let beat = 0;
    const tick = () => {
      if (stopped) return;
      playManjira(ctx, master, ctx.currentTime + 0.02);
      if (beat % 4 === 0) {
        playTempleBell(ctx, master, ctx.currentTime + 0.02, 587.33);
      }
      beat += 1;
    };
    tick();
    intervalId = window.setInterval(tick, 700);
  } else if (soundId === 'tanpura') {
    // Classical Pa - Sa' - Sa' - Sa cycle
    const notes = [196, 261.63, 261.63, 130.81];
    let idx = 0;
    const pluckNext = () => {
      if (stopped) return;
      playPluck(ctx, master, ctx.currentTime + 0.02, notes[idx % notes.length], 2.8);
      idx += 1;
    };
    pluckNext();
    intervalId = window.setInterval(pluckNext, 1150);
  } else {
    playBeepPair(ctx, master, ctx.currentTime + 0.02);
    intervalId = window.setInterval(() => {
      if (stopped) return;
      playBeepPair(ctx, master, ctx.currentTime + 0.02);
    }, 1100);
  }

  return {
    stop: () => {
      stopped = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      for (const osc of droneNodes) {
        try {
          osc.stop();
        } catch {
          // ignore already stopped
        }
      }
      try {
        master.disconnect();
      } catch {
        // ignore
      }
    },
    setVolume: (vol: number) => {
      master.gain.value = Math.max(0.02, Math.min(1, vol)) * 0.72;
    },
  };
}
