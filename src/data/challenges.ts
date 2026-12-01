import { ConsoleSnapshot, DailyChallenge } from '../types/dj';

export const RANK_LADDER = [
  { minLevel: 1, title: 'Bedroom Selector' },
  { minLevel: 3, title: 'Crate Digger' },
  { minLevel: 5, title: 'Warm-Up Resident' },
  { minLevel: 8, title: 'Club Tactician' },
  { minLevel: 12, title: 'Peak-Time Headliner' },
  { minLevel: 18, title: 'Master Selector' },
];

export function computeLevelFromXp(xp: number): number {
  return Math.min(50, Math.max(1, Math.floor(xp / 250) + 1));
}

export function getRankTitle(level: number): string {
  let current = RANK_LADDER[0].title;
  for (const r of RANK_LADDER) {
    if (level >= r.minLevel) current = r.title;
  }
  return current;
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DAILY_CHALLENGES: DailyChallenge[] = [
  {
    id: 'challenge-manual-lock',
    title: 'Zero-Sync Beatmatch Lock',
    description:
      'Match Deck A (124 BPM) and Deck B (130 BPM) within ±0.20 BPM and ±25 ms phase offset with Sync OFF, holding lock for 3 seconds.',
    xpReward: 250,
    metricLabel: 'Target: ±0.20 BPM · ≤25 ms phase · 3.0s hold',
    setupDeckATrackId: 'cf-midnight-concrete',
    setupDeckBTrackId: 'cf-warehouse-turbine',
    verify: (s: ConsoleSnapshot, holdMs: number) => {
      const bpmDiff = Math.abs(s.bpmA - s.bpmB);
      const phaseAbs = Math.abs(s.phaseOffsetMs);
      const condition =
        s.deckA.isPlaying &&
        s.deckB.isPlaying &&
        !s.deckA.syncEnabled &&
        !s.deckB.syncEnabled &&
        bpmDiff <= 0.2 &&
        phaseAbs <= 25;
      const pct = condition ? Math.min(100, Math.round((holdMs / 3000) * 100)) : 0;
      return {
        passed: condition && holdMs >= 3000,
        progressPct: pct,
        liveStatus: `Δ ${bpmDiff.toFixed(2)} BPM · Phase ${phaseAbs} ms${s.deckB.syncEnabled ? ' (Turn Sync OFF)' : ''}`,
      };
    },
  },
  {
    id: 'challenge-clean-blend',
    title: '3-Band Clean Blend',
    description:
      'Blend both channels near center crossfader (-0.2 to +0.2) while keeping Deck A Low EQ cut (≤ -14 dB) and Deck B High EQ boosted (≥ +2 dB) for 3 seconds.',
    xpReward: 200,
    metricLabel: 'Target: Center XF · Low A ≤ -14 dB · High B ≥ +2 dB',
    setupDeckATrackId: 'cf-berlin-monolith',
    setupDeckBTrackId: 'cf-east-london-skip',
    verify: (s: ConsoleSnapshot, holdMs: number) => {
      const condition =
        s.deckA.isPlaying &&
        s.deckB.isPlaying &&
        Math.abs(s.mixer.crossfader) <= 0.2 &&
        s.mixer.channelA.fader >= 0.7 &&
        s.mixer.channelB.fader >= 0.7 &&
        s.mixer.channelA.eqLow <= -14 &&
        s.mixer.channelB.eqHigh >= 2;
      const pct = condition ? Math.min(100, Math.round((holdMs / 3000) * 100)) : 0;
      return {
        passed: condition && holdMs >= 3000,
        progressPct: pct,
        liveStatus: `XF ${s.mixer.crossfader.toFixed(2)} · Low A ${s.mixer.channelA.eqLow.toFixed(1)} dB · Hi B +${s.mixer.channelB.eqHigh.toFixed(1)} dB`,
      };
    },
  },
  {
    id: 'challenge-loop-filter-drop',
    title: 'Loop & Filter Drop',
    description:
      'Engage a 4-beat or 8-beat loop on Deck A, apply a High-Pass Filter sweep (≥ +0.4) on Deck A, and bring Deck B fader to 100% for 2.5 seconds.',
    xpReward: 220,
    metricLabel: 'Target: Loop ≥4B · Filter A ≥ +0.40 · CH B 100%',
    setupDeckATrackId: 'cf-brass-ancestry',
    setupDeckBTrackId: 'cf-subterranean-pulse',
    verify: (s: ConsoleSnapshot, holdMs: number) => {
      const condition =
        s.deckA.isPlaying &&
        s.deckB.isPlaying &&
        s.deckA.loopBeats >= 4 &&
        s.mixer.channelA.filter >= 0.4 &&
        s.mixer.channelB.fader >= 0.98;
      const pct = condition ? Math.min(100, Math.round((holdMs / 2500) * 100)) : 0;
      return {
        passed: condition && holdMs >= 2500,
        progressPct: pct,
        liveStatus: `Loop ${s.deckA.loopBeats || 0}B · Filter A ${s.mixer.channelA.filter.toFixed(2)} · CH B ${Math.round(s.mixer.channelB.fader * 100)}%`,
      };
    },
  },
];

export function getTodaysChallenge(): DailyChallenge {
  const dayNum = Math.floor(Date.now() / 86400000);
  return DAILY_CHALLENGES[dayNum % DAILY_CHALLENGES.length];
}
