export type DeckId = 'A' | 'B';

export type AppView = 'studio' | 'academy' | 'crate' | 'social' | 'leaderboard';

export interface WaveformPeaks {
  low: number[];
  mid: number[];
  high: number[];
}

export interface DjTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  coverUrl: string;
  sourceType: 'builtin' | 'upload';
  synthPreset?:
    | 'midnight-house'
    | 'berlin-techno'
    | 'liquid-dnb'
    | 'afro-groove'
    | 'melodic-breaks'
    | 'lofi-beats'
    | 'uk-garage'
    | 'dub-minimal';
  peaks: WaveformPeaks;
  createdAt?: number;
}

export interface DeckState {
  trackId: string | null;
  isPlaying: boolean;
  positionSec: number;
  pitchPercent: number; // -16 to +16
  pitchRange: 8 | 16;
  hotCues: (number | null)[]; // 4 hot cues in seconds
  loopBeats: 0 | 1 | 2 | 4 | 8;
  loopStartSec: number | null;
  syncEnabled: boolean;
  cueMonitor: boolean;
  jogAngleDeg: number;
  isScratching: boolean;
  scratchVelocity: number;
}

export interface ChannelMixerState {
  trim: number; // -12 to +12 dB
  eqHigh: number; // -26 to +6 dB
  eqMid: number; // -26 to +6 dB
  eqLow: number; // -26 to +6 dB
  filter: number; // -1 (LPF) to +1 (HPF), 0 = bypass
  fader: number; // 0 to 1
}

export interface MixerState {
  channelA: ChannelMixerState;
  channelB: ChannelMixerState;
  crossfader: number; // -1 (Deck A) to +1 (Deck B)
  masterGain: number; // 0 to 1
  headphoneMix: number; // 0 (Cue) to 1 (Master)
}

export interface ConsoleSnapshot {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  vuA: number;
  vuB: number;
  vuMaster: number;
  phaseOffsetMs: number;
  bpmA: number;
  bpmB: number;
}

export type ControlSpotlightId =
  | 'deckA-play'
  | 'deckA-cue'
  | 'deckA-hotcue'
  | 'deckA-loop'
  | 'deckA-pitch'
  | 'deckA-jog'
  | 'deckB-play'
  | 'deckB-cue'
  | 'deckB-hotcue'
  | 'deckB-loop'
  | 'deckB-pitch'
  | 'deckB-jog'
  | 'deckB-sync'
  | 'mixer-faderA'
  | 'mixer-faderB'
  | 'mixer-eqLowA'
  | 'mixer-eqLowB'
  | 'mixer-eqMidA'
  | 'mixer-eqHighB'
  | 'mixer-filterA'
  | 'mixer-filterB'
  | 'mixer-crossfader'
  | 'mixer-cueB';

export interface LessonStep {
  id: string;
  instruction: string;
  hint: string;
  spotlight: ControlSpotlightId;
  telemetryLabel: (snap: ConsoleSnapshot) => string;
  check: (snap: ConsoleSnapshot) => boolean;
  holdDurationMs?: number;
}

export interface LessonModule {
  id: string;
  number: number;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  durationLabel: string;
  xpReward: number;
  summary: string;
  setupDeckATrackId: string;
  setupDeckBTrackId: string;
  initialOverrides?: {
    deckAPitch?: number;
    deckBPitch?: number;
    deckBStartOffsetSec?: number;
    crossfader?: number;
    faderA?: number;
    faderB?: number;
    eqLowB?: number;
  };
  steps: LessonStep[];
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  metricLabel: string;
  setupDeckATrackId: string;
  setupDeckBTrackId: string;
  verify: (snap: ConsoleSnapshot, holdMs: number) => {
    passed: boolean;
    progressPct: number;
    liveStatus: string;
  };
}

export interface RemixKeyframe {
  t: number; // seconds from recording start
  ctrl: string; // e.g. 'xf', 'fA', 'fB', 'eqLA', 'eqLB', 'fltA', 'fltB', 'pA', 'pB', 'playA', 'playB'
  v: number;
}

export interface RemixDocument {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL?: string;
  title: string;
  genre: string;
  notes: string;
  deckATrackId: string;
  deckATrackTitle: string;
  deckABpm: number;
  deckBTrackId: string;
  deckBTrackTitle: string;
  deckBBpm: number;
  durationSec: number;
  keyframes: RemixKeyframe[];
  likesCount: number;
  commentsCount: number;
  createdAt: unknown;
}

export interface RemixComment {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL?: string;
  text: string;
  createdAt: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  xp: number;
  level: number;
  rankTitle: string;
  completedLessons: string[];
  completedChallenges: string[];
  streakCount: number;
  lastChallengeDate?: string;
  remixCount: number;
  createdAt: unknown;
  updatedAt: unknown;
}
