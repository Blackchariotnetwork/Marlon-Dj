import { DjTrack, WaveformPeaks } from '../types/dj';

const COVER_MIDNIGHT = '/src/assets/images/cover_midnight_house_1796116483210.jpg';
const COVER_TECHNO = '/src/assets/images/cover_berlin_techno_1796116482891.jpg';
const COVER_DNB = '/src/assets/images/cover_liquid_dnb_1796116482947.jpg';
const COVER_AFRO = '/src/assets/images/cover_afro_groove_1796116484010.jpg';

function generateSyntheticPeaks(
  bpm: number,
  durationSec: number,
  energyProfile: 'steady' | 'driving' | 'broken' | 'warm'
): WaveformPeaks {
  const bins = 240;
  const low: number[] = [];
  const mid: number[] = [];
  const high: number[] = [];
  const beatsTotal = (bpm / 60) * durationSec;

  for (let i = 0; i < bins; i++) {
    const norm = i / bins;
    const beatPos = (norm * beatsTotal) % 1;
    const phraseSection = Math.floor(norm * 4); // 0 intro, 1 build, 2 peak, 3 outro
    const sectionGain =
      phraseSection === 0 ? 0.58 : phraseSection === 1 ? 0.84 : phraseSection === 2 ? 1.0 : 0.7;

    const kickPulse = Math.exp(-beatPos * 7.5);
    const offbeat = Math.exp(-Math.abs(beatPos - 0.5) * 10);

    let l = kickPulse * 0.85 * sectionGain;
    let m = (0.3 + 0.45 * offbeat + 0.2 * Math.sin(i * 0.45)) * sectionGain;
    let h = (0.25 + 0.55 * Math.abs(Math.sin(i * 1.15))) * sectionGain;

    if (energyProfile === 'driving') {
      l = Math.min(1, l * 1.12);
      h = Math.min(1, h * 1.1);
    } else if (energyProfile === 'broken') {
      l = Math.min(1, (kickPulse * 0.65 + Math.exp(-Math.abs(beatPos - 0.375) * 12) * 0.7) * sectionGain);
      m = Math.min(1, m * 1.15);
    } else if (energyProfile === 'warm') {
      m = Math.min(1, m * 1.12);
      h *= 0.82;
    }

    low.push(Number(Math.max(0.08, Math.min(1, l)).toFixed(3)));
    mid.push(Number(Math.max(0.08, Math.min(1, m)).toFixed(3)));
    high.push(Number(Math.max(0.06, Math.min(1, h)).toFixed(3)));
  }

  return { low, mid, high };
}

export const BUILTIN_TRACKS: DjTrack[] = [
  {
    id: 'cf-midnight-concrete',
    title: 'Concrete Horizon',
    artist: 'Klangwerk Collective',
    genre: 'Deep House',
    bpm: 124,
    musicalKey: '8A',
    durationSec: 62,
    coverUrl: COVER_MIDNIGHT,
    sourceType: 'builtin',
    synthPreset: 'midnight-house',
    peaks: generateSyntheticPeaks(124, 62, 'warm'),
  },
  {
    id: 'cf-subterranean-pulse',
    title: 'Subterranean Pulse',
    artist: 'Nora Vane',
    genre: 'Deep House',
    bpm: 126,
    musicalKey: '8A',
    durationSec: 61,
    coverUrl: COVER_MIDNIGHT,
    sourceType: 'builtin',
    synthPreset: 'dub-minimal',
    peaks: generateSyntheticPeaks(126, 61, 'steady'),
  },
  {
    id: 'cf-berlin-monolith',
    title: 'Monolith 04',
    artist: 'Stahl & Kraft',
    genre: 'Techno',
    bpm: 132,
    musicalKey: '6A',
    durationSec: 58.18,
    coverUrl: COVER_TECHNO,
    sourceType: 'builtin',
    synthPreset: 'berlin-techno',
    peaks: generateSyntheticPeaks(132, 58.18, 'driving'),
  },
  {
    id: 'cf-warehouse-turbine',
    title: 'Turbine Shift',
    artist: 'Marek Solis',
    genre: 'Techno',
    bpm: 130,
    musicalKey: '6A',
    durationSec: 59.08,
    coverUrl: COVER_TECHNO,
    sourceType: 'builtin',
    synthPreset: 'melodic-breaks',
    peaks: generateSyntheticPeaks(130, 59.08, 'driving'),
  },
  {
    id: 'cf-solaris-drift',
    title: 'Solaris Drift',
    artist: 'Tidewater Audio',
    genre: 'Drum & Bass',
    bpm: 172,
    musicalKey: '11A',
    durationSec: 55.8,
    coverUrl: COVER_DNB,
    sourceType: 'builtin',
    synthPreset: 'liquid-dnb',
    peaks: generateSyntheticPeaks(172, 55.8, 'broken'),
  },
  {
    id: 'cf-brass-ancestry',
    title: 'Brass & Clay',
    artist: 'Kofi Mensah Ensemble',
    genre: 'Afro House',
    bpm: 122,
    musicalKey: '5A',
    durationSec: 62.95,
    coverUrl: COVER_AFRO,
    sourceType: 'builtin',
    synthPreset: 'afro-groove',
    peaks: generateSyntheticPeaks(122, 62.95, 'warm'),
  },
  {
    id: 'cf-vinyl-tape-94',
    title: 'Tape Study 94',
    artist: 'Southbank Crate',
    genre: 'Lo-Fi Breaks',
    bpm: 94,
    musicalKey: '9A',
    durationSec: 61.28,
    coverUrl: COVER_AFRO,
    sourceType: 'builtin',
    synthPreset: 'lofi-beats',
    peaks: generateSyntheticPeaks(94, 61.28, 'broken'),
  },
  {
    id: 'cf-east-london-skip',
    title: 'Brixton Skip',
    artist: 'Two-Step Syndicate',
    genre: 'UK Garage',
    bpm: 130,
    musicalKey: '7A',
    durationSec: 59.08,
    coverUrl: COVER_DNB,
    sourceType: 'builtin',
    synthPreset: 'uk-garage',
    peaks: generateSyntheticPeaks(130, 59.08, 'broken'),
  },
];

/**
 * Extracts 3-band approximate RMS peaks from a real decoded AudioBuffer
 */
export function extractWaveformPeaksFromBuffer(buffer: AudioBuffer, bins = 240): WaveformPeaks {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(ch0.length / bins));

  const low: number[] = [];
  const mid: number[] = [];
  const high: number[] = [];

  for (let b = 0; b < bins; b++) {
    const start = b * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    let lp = 0;
    let prev = 0;
    let sumSq = 0;
    let lowSumSq = 0;
    let highSumSq = 0;
    const step = Math.max(1, Math.floor((end - start) / 256));
    let count = 0;

    for (let i = start; i < end; i += step) {
      const sample = (ch0[i] + ch1[i]) * 0.5;
      lp = lp * 0.88 + sample * 0.12;
      const hp = sample - prev;
      prev = sample;
      sumSq += sample * sample;
      lowSumSq += lp * lp;
      highSumSq += hp * hp;
      count++;
    }

    const rmsTotal = Math.sqrt(sumSq / Math.max(1, count));
    const rmsLow = Math.sqrt(lowSumSq / Math.max(1, count));
    const rmsHigh = Math.sqrt(highSumSq / Math.max(1, count));

    low.push(Number(Math.min(1, rmsLow * 3.4).toFixed(3)));
    mid.push(Number(Math.min(1, rmsTotal * 2.4).toFixed(3)));
    high.push(Number(Math.min(1, rmsHigh * 3.1).toFixed(3)));
  }

  return { low, mid, high };
}

/**
 * Lightweight onset-energy autocorrelation BPM estimator (range 80-175 BPM)
 */
export function estimateBpmFromBuffer(buffer: AudioBuffer): number {
  const sr = buffer.sampleRate;
  const ch = buffer.getChannelData(0);
  const maxSamples = Math.min(ch.length, sr * 25); // analyze first 25s
  const frameSize = Math.floor(sr * 0.02); // 20ms windows -> 50 Hz envelope
  const env: number[] = [];

  for (let i = 0; i + frameSize < maxSamples; i += frameSize) {
    let energy = 0;
    for (let j = 0; j < frameSize; j += 4) {
      const s = ch[i + j];
      energy += s * s;
    }
    env.push(energy);
  }

  // Onset diff
  const onset: number[] = [];
  for (let i = 1; i < env.length; i++) {
    onset.push(Math.max(0, env[i] - env[i - 1]));
  }

  const fps = sr / frameSize;
  let bestBpm = 124;
  let bestScore = -1;

  for (let bpm = 85; bpm <= 174; bpm += 1) {
    const lag = Math.round((60 / bpm) * fps);
    if (lag <= 0 || lag >= onset.length) continue;
    let score = 0;
    for (let i = 0; i < onset.length - lag; i++) {
      score += onset[i] * onset[i + lag];
    }
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  return bestBpm;
}

/**
 * Synthesizes a multi-layered, copyright-free DJ track into a stereo AudioBuffer
 * with authentic club structure (intro, build, main groove, outro) locked to BPM.
 */
export function synthesizeBuiltinTrackBuffer(ctx: AudioContext, track: DjTrack): AudioBuffer {
  const sr = ctx.sampleRate;
  const beatSec = 60 / track.bpm;
  const totalBeats = Math.round(track.durationSec / beatSec);
  const exactDuration = totalBeats * beatSec;
  const length = Math.floor(exactDuration * sr);
  const buffer = ctx.createBuffer(2, length, sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const preset = track.synthPreset || 'midnight-house';

  // Deterministic pseudo-random for crisp hi-hat/snare noise
  let seed = 1337;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 1073741823.5 - 1;
  };

  // Scale notes in Hz
  const rootMidi =
    preset === 'midnight-house'
      ? 45 // A2
      : preset === 'berlin-techno'
      ? 41 // F2
      : preset === 'liquid-dnb'
      ? 49 // C#3
      : preset === 'afro-groove'
      ? 43 // G2
      : preset === 'lofi-beats'
      ? 48 // C3
      : 46; // Bb2

  const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const minorIntervals = [0, 3, 7, 10, 12, 15];

  const kickHits = new Set<number>();
  const snareHits = new Set<number>();
  const hatSubdivisions = preset === 'berlin-techno' ? 4 : preset === 'liquid-dnb' ? 4 : 2;

  for (let b = 0; b < totalBeats; b++) {
    if (preset === 'liquid-dnb') {
      if (b % 4 === 0 || b % 4 === 2.5) kickHits.add(b);
      if (b % 4 === 1 || b % 4 === 3) snareHits.add(b);
    } else if (preset === 'lofi-beats') {
      if (b % 4 === 0 || b % 4 === 2) kickHits.add(b);
      if (b % 4 === 1 || b % 4 === 3) snareHits.add(b);
    } else {
      // Four-on-the-floor club groove
      kickHits.add(b);
      if (b % 2 === 1) snareHits.add(b);
    }
  }

  for (let i = 0; i < length; i++) {
    const t = i / sr;
    const beatFloat = t / beatSec;
    const beatIdx = Math.floor(beatFloat);
    const beatFrac = beatFloat - beatIdx;
    const barIdx = Math.floor(beatIdx / 4);
    const totalBars = Math.max(1, Math.floor(totalBeats / 4));
    const phraseNorm = barIdx / totalBars;

    // Arrangement energy envelope (intro -> build -> drop -> outro)
    const bassEnabled = phraseNorm >= 0.12 && phraseNorm <= 0.9;
    const leadEnabled = phraseNorm >= 0.25 && phraseNorm <= 0.85;
    const hatEnergy = phraseNorm >= 0.08 ? 1.0 : 0.45;

    let sampleL = 0;
    let sampleR = 0;

    // 1. Punchy Analog Kick
    if (kickHits.has(beatIdx)) {
      const kt = beatFrac * beatSec;
      if (kt < 0.28) {
        const pitchSweep =
          preset === 'berlin-techno'
            ? 48 + 140 * Math.exp(-kt * 42)
            : 44 + 115 * Math.exp(-kt * 36);
        const kickAmp = Math.exp(-kt * (preset === 'berlin-techno' ? 11 : 13));
        const body = Math.sin(2 * Math.PI * pitchSweep * kt) * kickAmp;
        const click = Math.exp(-kt * 180) * 0.28;
        const k = Math.tanh((body + click) * 1.35) * 0.58;
        sampleL += k;
        sampleR += k;
      }
    }

    // 2. Crisp Clap / Snare on 2 & 4
    if (snareHits.has(beatIdx)) {
      const st = beatFrac * beatSec;
      if (st < 0.19) {
        const env = Math.exp(-st * 24);
        const tone = Math.sin(2 * Math.PI * 195 * st) * Math.exp(-st * 38) * 0.25;
        const n = noise() * env * 0.34;
        sampleL += (n + tone) * 0.72;
        sampleR += (n * 0.92 + tone) * 0.72;
      }
    }

    // 3. Offbeat Open / Closed Hi-Hats + Shaker
    const subFloat = (beatFloat * hatSubdivisions) % 1;
    const subIdx = Math.floor(beatFloat * hatSubdivisions) % hatSubdivisions;
    const ht = subFloat * (beatSec / hatSubdivisions);
    if (ht < 0.09) {
      const isOffbeat = hatSubdivisions === 2 ? subIdx === 1 : subIdx === 2;
      const decay = isOffbeat ? 28 : 65;
      const hatAmp = (isOffbeat ? 0.2 : 0.09) * hatEnergy * Math.exp(-ht * decay);
      const hatSig = noise() * hatAmp;
      sampleL += hatSig * (isOffbeat ? 0.85 : 1.1);
      sampleR += hatSig * (isOffbeat ? 1.1 : 0.85);
    }

    // 4. Rolling Sub & Bassline (16th-note groove)
    if (bassEnabled) {
      const sixteenthIdx = Math.floor(beatFloat * 4) % 16;
      const sixteenthFrac = (beatFloat * 4) % 1;
      const bassStepActive =
        preset === 'berlin-techno'
          ? sixteenthIdx % 2 === 1 || sixteenthIdx % 4 === 2
          : preset === 'afro-groove'
          ? [0, 3, 6, 8, 11, 14].includes(sixteenthIdx)
          : [2, 6, 10, 14, 15].includes(sixteenthIdx);

      if (bassStepActive) {
        const noteOffset = minorIntervals[(barIdx + sixteenthIdx) % 3];
        const bassHz = midiToHz(rootMidi + noteOffset);
        const bt = sixteenthFrac * (beatSec / 4);
        const bassEnv = Math.exp(-bt * 12);
        const saw = ((bassHz * t) % 1) * 2 - 1;
        const sub = Math.sin(2 * Math.PI * bassHz * t);
        const bassSig = (sub * 0.7 + saw * 0.22) * bassEnv * 0.32;
        sampleL += bassSig;
        sampleR += bassSig;
      }
    }

    // 5. Warm Rhodes / Synth Stab Chords & Arpeggios
    if (leadEnabled) {
      const chordBar = barIdx % 4;
      const chordRoot = rootMidi + 12 + (chordBar === 0 ? 0 : chordBar === 1 ? 5 : chordBar === 2 ? 7 : 3);
      const chordEnv = 0.4 + 0.6 * Math.exp(-((beatFloat % 2) * beatSec) * 3.5);

      const f1 = midiToHz(chordRoot);
      const f2 = midiToHz(chordRoot + 3);
      const f3 = midiToHz(chordRoot + 7);
      const padL =
        (Math.sin(2 * Math.PI * f1 * t) +
          0.7 * Math.sin(2 * Math.PI * f2 * t + 0.4) +
          0.5 * Math.sin(2 * Math.PI * f3 * t)) *
        0.065 *
        chordEnv;
      const padR =
        (Math.sin(2 * Math.PI * f1 * t + 0.2) +
          0.7 * Math.sin(2 * Math.PI * f2 * t) +
          0.5 * Math.sin(2 * Math.PI * f3 * t + 0.6)) *
        0.065 *
        chordEnv;

      sampleL += padL;
      sampleR += padR;

      if (preset !== 'lofi-beats') {
        const arpStep = Math.floor(beatFloat * 2) % 8;
        const arpHz = midiToHz(chordRoot + 12 + minorIntervals[arpStep % minorIntervals.length]);
        const at = ((beatFloat * 2) % 1) * (beatSec / 2);
        const arpEnv = Math.exp(-at * 14);
        const arpSig = Math.sin(2 * Math.PI * arpHz * t) * arpEnv * 0.085;
        const pan = arpStep % 2 === 0 ? 0.75 : 1.25;
        sampleL += arpSig * (2 - pan);
        sampleR += arpSig * pan;
      }
    }

    left[i] = Math.max(-0.95, Math.min(0.95, sampleL));
    right[i] = Math.max(-0.95, Math.min(0.95, sampleR));
  }

  return buffer;
}
