import { LessonModule } from '../types/dj';

export const ACADEMY_CURRICULUM: LessonModule[] = [
  {
    id: 'lesson-1-anatomy',
    number: 1,
    title: 'Deck Transport & Signal Flow',
    difficulty: 'Beginner',
    durationLabel: '3 min',
    xpReward: 100,
    summary:
      'Master the core club signal path: start Deck A, open Channel 1 fader, and route output through the crossfader.',
    setupDeckATrackId: 'cf-midnight-concrete',
    setupDeckBTrackId: 'cf-subterranean-pulse',
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: 0,
      crossfader: 1,
      faderA: 0,
      faderB: 0,
      eqLowB: 0,
    },
    steps: [
      {
        id: 'l1-s1',
        instruction: 'Press Play on Deck A to start the platter spinning.',
        hint: 'Click the illuminated Play/Pause button on the bottom-left of Deck A.',
        spotlight: 'deckA-play',
        telemetryLabel: (s) => (s.deckA.isPlaying ? 'Deck A Running' : 'Deck A Stopped'),
        check: (s) => s.deckA.isPlaying,
      },
      {
        id: 'l1-s2',
        instruction: 'Raise Channel A Volume Fader above 80% to send audio to the crossfader.',
        hint: 'Drag the left vertical channel fader upward toward the top.',
        spotlight: 'mixer-faderA',
        telemetryLabel: (s) => `CH A Level: ${Math.round(s.mixer.channelA.fader * 100)}%`,
        check: (s) => s.mixer.channelA.fader >= 0.8,
      },
      {
        id: 'l1-s3',
        instruction: 'Glide the Crossfader fully left to Deck A so the crowd hears Channel 1.',
        hint: 'Drag the horizontal Crossfader all the way to the left (A side).',
        spotlight: 'mixer-crossfader',
        telemetryLabel: (s) => `Crossfader: ${s.mixer.crossfader.toFixed(2)}`,
        check: (s) => s.mixer.crossfader <= -0.8,
      },
    ],
  },
  {
    id: 'lesson-2-bass-swap',
    number: 2,
    title: 'EQ Sculpting & The Bass Swap',
    difficulty: 'Beginner',
    durationLabel: '4 min',
    xpReward: 150,
    summary:
      'Avoid muddy low-end clashes by cutting incoming sub-bass before bringing Deck B in, then swapping the bass cleanly.',
    setupDeckATrackId: 'cf-midnight-concrete',
    setupDeckBTrackId: 'cf-subterranean-pulse',
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: -1.59,
      crossfader: 0,
      faderA: 0.95,
      faderB: 0,
      eqLowB: 0,
    },
    steps: [
      {
        id: 'l2-s1',
        instruction: 'Cut Deck B Low EQ down to at least -14 dB before opening its fader.',
        hint: 'Drag the Channel B LOW knob downward to remove sub-bass frequencies.',
        spotlight: 'mixer-eqLowB',
        telemetryLabel: (s) => `CH B Low EQ: ${s.mixer.channelB.eqLow.toFixed(1)} dB`,
        check: (s) => s.mixer.channelB.eqLow <= -14,
      },
      {
        id: 'l2-s2',
        instruction: 'Start Deck B and raise Channel B Fader to 85% to blend its highs and mids.',
        hint: 'Press Play on Deck B, then raise the Channel B fader.',
        spotlight: 'mixer-faderB',
        telemetryLabel: (s) =>
          `Deck B: ${s.deckB.isPlaying ? 'Playing' : 'Paused'} · Fader ${Math.round(s.mixer.channelB.fader * 100)}%`,
        check: (s) => s.deckB.isPlaying && s.mixer.channelB.fader >= 0.85,
      },
      {
        id: 'l2-s3',
        instruction: 'Execute the Bass Swap: cut Deck A Low EQ (≤ -12 dB) and restore Deck B Low EQ near 0 dB.',
        hint: 'Turn CH A LOW down and double-click (or turn) CH B LOW back to 12 o’clock.',
        spotlight: 'mixer-eqLowA',
        telemetryLabel: (s) =>
          `Low A: ${s.mixer.channelA.eqLow.toFixed(1)} dB · Low B: ${s.mixer.channelB.eqLow.toFixed(1)} dB`,
        check: (s) => s.mixer.channelA.eqLow <= -12 && s.mixer.channelB.eqLow >= -2,
      },
    ],
  },
  {
    id: 'lesson-3-beatmatch-pitch',
    number: 3,
    title: 'Beatmatching by Tempo (Pitch Fader)',
    difficulty: 'Intermediate',
    durationLabel: '5 min',
    xpReward: 220,
    summary:
      'Match two tracks at different native BPMs manually using Deck B’s precision pitch fader without touching Sync.',
    setupDeckATrackId: 'cf-midnight-concrete', // 124 BPM
    setupDeckBTrackId: 'cf-warehouse-turbine', // 130 BPM
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: 0,
      crossfader: -0.3,
      faderA: 0.9,
      faderB: 0.8,
    },
    steps: [
      {
        id: 'l3-s1',
        instruction: 'Start both Deck A (124 BPM) and Deck B (130 BPM) and enable Cue on Deck B.',
        hint: 'Press Play on Deck A and Deck B, and light up the CUE button on Channel B.',
        spotlight: 'mixer-cueB',
        telemetryLabel: (s) =>
          `Playing: ${s.deckA.isPlaying && s.deckB.isPlaying ? 'Both' : 'Waiting'} · Cue B: ${s.deckB.cueMonitor ? 'ON' : 'OFF'}`,
        check: (s) => s.deckA.isPlaying && s.deckB.isPlaying && s.deckB.cueMonitor,
      },
      {
        id: 'l3-s2',
        instruction: 'Slide Deck B’s Pitch Fader upward (negative %) until Deck B matches 124.0 BPM (±0.25 BPM).',
        hint: 'Slow Deck B down around -4.6% until both OLED displays read ~124.0 BPM.',
        spotlight: 'deckB-pitch',
        telemetryLabel: (s) => `Delta: ${Math.abs(s.bpmA - s.bpmB).toFixed(2)} BPM`,
        check: (s) => s.bpmA > 0 && s.bpmB > 0 && Math.abs(s.bpmA - s.bpmB) <= 0.25,
        holdDurationMs: 1200,
      },
    ],
  },
  {
    id: 'lesson-4-phase-jog',
    number: 4,
    title: 'Phase Alignment & Jog Nudging',
    difficulty: 'Intermediate',
    durationLabel: '4 min',
    xpReward: 240,
    summary:
      'Equal BPM is only half the battle—nudge the vinyl platter so both kick drums strike in exact millisecond lock.',
    setupDeckATrackId: 'cf-berlin-monolith',
    setupDeckBTrackId: 'cf-east-london-skip',
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: 1.54, // 130 * 1.0154 ≈ 132
      deckBStartOffsetSec: 0.14,
      crossfader: 0,
      faderA: 0.9,
      faderB: 0.9,
    },
    steps: [
      {
        id: 'l4-s1',
        instruction: 'Start both decks and listen to the slight double-kick flam between beats.',
        hint: 'Press Play on Deck A and Deck B.',
        spotlight: 'deckB-play',
        telemetryLabel: (s) => `Phase Offset: ${s.phaseOffsetMs > 0 ? '+' : ''}${s.phaseOffsetMs} ms`,
        check: (s) => s.deckA.isPlaying && s.deckB.isPlaying,
      },
      {
        id: 'l4-s2',
        instruction: 'Drag Deck B’s Jog Wheel platter (or use nudge) until Phase Offset is within ±22 ms.',
        hint: 'Rotate Deck B’s platter clockwise or counter-clockwise while watching the top Phase Meter lock.',
        spotlight: 'deckB-jog',
        telemetryLabel: (s) => `Phase Error: ${Math.abs(s.phaseOffsetMs)} ms (Target ≤ 22 ms)`,
        check: (s) => s.deckA.isPlaying && s.deckB.isPlaying && Math.abs(s.phaseOffsetMs) <= 22,
        holdDurationMs: 1400,
      },
    ],
  },
  {
    id: 'lesson-5-filter-transition',
    number: 5,
    title: 'Color Filter Sweeps & Crossfade',
    difficulty: 'Advanced',
    durationLabel: '4 min',
    xpReward: 260,
    summary:
      'Carve space in the mix with a resonant High-Pass Filter sweep on Deck A while gliding smoothly into Deck B.',
    setupDeckATrackId: 'cf-brass-ancestry',
    setupDeckBTrackId: 'cf-midnight-concrete',
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: -1.61,
      crossfader: -1,
      faderA: 0.95,
      faderB: 0.9,
    },
    steps: [
      {
        id: 'l5-s1',
        instruction: 'Start both tracks and move the Crossfader into the blend zone (-0.2 to +0.2).',
        hint: 'Play Deck A and Deck B, then bring the Crossfader to center.',
        spotlight: 'mixer-crossfader',
        telemetryLabel: (s) => `Crossfader: ${s.mixer.crossfader.toFixed(2)}`,
        check: (s) =>
          s.deckA.isPlaying &&
          s.deckB.isPlaying &&
          s.mixer.crossfader >= -0.25 &&
          s.mixer.crossfader <= 0.25,
      },
      {
        id: 'l5-s2',
        instruction: 'Sweep Channel A’s Color Filter clockwise into High-Pass (+0.35 or higher) to thin out the outgoing groove.',
        hint: 'Drag Channel A FILTER knob upward past +0.35.',
        spotlight: 'mixer-filterA',
        telemetryLabel: (s) => `Filter A: ${s.mixer.channelA.filter >= 0 ? 'HPF' : 'LPF'} ${s.mixer.channelA.filter.toFixed(2)}`,
        check: (s) => s.mixer.channelA.filter >= 0.35,
      },
      {
        id: 'l5-s3',
        instruction: 'Complete the handoff by gliding the Crossfader cleanly over to Deck B (≥ +0.85).',
        hint: 'Finish the transition all the way to the right.',
        spotlight: 'mixer-crossfader',
        telemetryLabel: (s) => `Crossfader: ${s.mixer.crossfader.toFixed(2)}`,
        check: (s) => s.mixer.crossfader >= 0.85,
      },
    ],
  },
  {
    id: 'lesson-6-loop-hotcue',
    number: 6,
    title: 'Looping & Hot Cue Drops',
    difficulty: 'Advanced',
    durationLabel: '5 min',
    xpReward: 300,
    summary:
      'Extend an outro groove with a locked 4-beat loop on Deck A while setting and firing a Hot Cue drop on Deck B.',
    setupDeckATrackId: 'cf-berlin-monolith',
    setupDeckBTrackId: 'cf-warehouse-turbine',
    initialOverrides: {
      deckAPitch: 0,
      deckBPitch: 1.54,
      crossfader: -0.7,
      faderA: 0.95,
      faderB: 0.9,
    },
    steps: [
      {
        id: 'l6-s1',
        instruction: 'Start Deck A and activate a 4-Beat Loop to hold the groove steady.',
        hint: 'Press Play on Deck A, then click the 4 BEAT loop pad.',
        spotlight: 'deckA-loop',
        telemetryLabel: (s) => `Deck A Loop: ${s.deckA.loopBeats ? `${s.deckA.loopBeats} Beats` : 'Off'}`,
        check: (s) => s.deckA.isPlaying && s.deckA.loopBeats === 4,
      },
      {
        id: 'l6-s2',
        instruction: 'Set a Hot Cue on Deck B (pad A) and trigger it to drop Deck B into the mix.',
        hint: 'Click Hot Cue 1 on Deck B to mark a cue point, then click it again to fire.',
        spotlight: 'deckB-hotcue',
        telemetryLabel: (s) =>
          `Hot Cue 1: ${s.deckB.hotCues[0] !== null ? `${s.deckB.hotCues[0].toFixed(1)}s` : 'Unset'} · ${s.deckB.isPlaying ? 'Playing' : 'Ready'}`,
        check: (s) => s.deckB.hotCues[0] !== null && s.deckB.isPlaying,
      },
    ],
  },
];
