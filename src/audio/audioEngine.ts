import {
  ChannelMixerState,
  ConsoleSnapshot,
  DeckId,
  DeckState,
  DjTrack,
  MixerState,
} from '../types/dj';
import { getUploadedAudioBuffer } from './localAudioStorage';
import {
  estimateBpmFromBuffer,
  extractWaveformPeaksFromBuffer,
  synthesizeBuiltinTrackBuffer,
} from './trackLibrary';

function dbToGain(db: number): number {
  if (db <= -25.5) return 0.0001;
  return Math.pow(10, db / 20);
}

interface DeckDspNodes {
  trimGain: GainNode;
  lowEQ: BiquadFilterNode;
  midEQ: BiquadFilterNode;
  highEQ: BiquadFilterNode;
  colorFilter: BiquadFilterNode;
  analyser: AnalyserNode;
  channelGain: GainNode;
  xfGain: GainNode;
  cueGain: GainNode;
  source: AudioBufferSourceNode | null;
  lastStartCtxTime: number;
  lastStartTrackPos: number;
  lastRate: number;
}

const DEFAULT_CHANNEL: ChannelMixerState = {
  trim: 0,
  eqHigh: 0,
  eqMid: 0,
  eqLow: 0,
  filter: 0,
  fader: 1,
};

function createInitialDeckState(): DeckState {
  return {
    trackId: null,
    isPlaying: false,
    positionSec: 0,
    pitchPercent: 0,
    pitchRange: 8,
    hotCues: [null, null, null, null],
    loopBeats: 0,
    loopStartSec: null,
    syncEnabled: false,
    cueMonitor: false,
    jogAngleDeg: 0,
    isScratching: false,
    scratchVelocity: 0,
  };
}

class DjAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGainNode: GainNode | null = null;
  private masterMixBus: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private nodes: Record<DeckId, DeckDspNodes | null> = { A: null, B: null };
  private buffers = new Map<string, AudioBuffer>();
  private tracks = new Map<string, DjTrack>();

  private deckStates: Record<DeckId, DeckState> = {
    A: createInitialDeckState(),
    B: createInitialDeckState(),
  };

  private mixerState: MixerState = {
    channelA: { ...DEFAULT_CHANNEL, fader: 1 },
    channelB: { ...DEFAULT_CHANNEL, fader: 0.85 },
    crossfader: -1,
    masterGain: 0.85,
    headphoneMix: 0.5,
  };

  private vuLevels = { A: 0, B: 0, master: 0 };
  private timeDataBuf = new Float32Array(256);
  private lastTickMs = performance.now();

  public registerTracks(list: DjTrack[]) {
    for (const t of list) {
      this.tracks.set(t.id, t);
    }
  }

  public getTrack(trackId: string | null): DjTrack | null {
    if (!trackId) return null;
    return this.tracks.get(trackId) ?? null;
  }

  public isAudioUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.setupMasterGraph(this.ctx);
      this.nodes.A = this.createDeckNodes(this.ctx);
      this.nodes.B = this.createDeckNodes(this.ctx);
      this.applyMixerParams();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private setupMasterGraph(ctx: AudioContext) {
    this.masterMixBus = ctx.createGain();
    this.masterGainNode = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -6;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.15;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;

    this.masterMixBus.connect(this.masterGainNode);
    this.masterGainNode.connect(this.compressor);
    this.compressor.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);
  }

  private createDeckNodes(ctx: AudioContext): DeckDspNodes {
    const trimGain = ctx.createGain();

    const lowEQ = ctx.createBiquadFilter();
    lowEQ.type = 'lowshelf';
    lowEQ.frequency.value = 240;

    const midEQ = ctx.createBiquadFilter();
    midEQ.type = 'peaking';
    midEQ.frequency.value = 1000;
    midEQ.Q.value = 1.05;

    const highEQ = ctx.createBiquadFilter();
    highEQ.type = 'highshelf';
    highEQ.frequency.value = 3200;

    const colorFilter = ctx.createBiquadFilter();
    colorFilter.type = 'allpass';
    colorFilter.frequency.value = 1000;
    colorFilter.Q.value = 2.4;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    const channelGain = ctx.createGain();
    const xfGain = ctx.createGain();
    const cueGain = ctx.createGain();
    cueGain.gain.value = 0;

    trimGain.connect(lowEQ);
    lowEQ.connect(midEQ);
    midEQ.connect(highEQ);
    highEQ.connect(colorFilter);
    colorFilter.connect(analyser);
    analyser.connect(channelGain);

    channelGain.connect(xfGain);
    if (this.masterMixBus) {
      xfGain.connect(this.masterMixBus);
    }

    // Pre-fader Cue PFL tap
    analyser.connect(cueGain);
    if (this.masterGainNode) {
      cueGain.connect(this.masterGainNode);
    }

    return {
      trimGain,
      lowEQ,
      midEQ,
      highEQ,
      colorFilter,
      analyser,
      channelGain,
      xfGain,
      cueGain,
      source: null,
      lastStartCtxTime: 0,
      lastStartTrackPos: 0,
      lastRate: 1,
    };
  }

  public async decodeUploadedFile(file: File): Promise<{ track: DjTrack; arrayBuffer: ArrayBuffer }> {
    const ctx = await this.ensureContext();
    const rawBuf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(rawBuf.slice(0));
    const bpm = estimateBpmFromBuffer(audioBuffer);
    const peaks = extractWaveformPeaksFromBuffer(audioBuffer);

    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Uploaded Track';
    const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const track: DjTrack = {
      id,
      title: cleanName.slice(0, 64),
      artist: 'Personal Crate',
      genre: 'Custom Upload',
      bpm,
      musicalKey: '—',
      durationSec: Number(audioBuffer.duration.toFixed(2)),
      coverUrl: '/src/assets/images/cover_midnight_house_1796116483210.jpg',
      sourceType: 'upload',
      peaks,
      createdAt: Date.now(),
    };

    this.buffers.set(id, audioBuffer);
    this.tracks.set(id, track);
    return { track, arrayBuffer: rawBuf };
  }

  private async ensureBufferForTrack(track: DjTrack): Promise<AudioBuffer> {
    const existing = this.buffers.get(track.id);
    if (existing) return existing;

    const ctx = await this.ensureContext();
    if (track.sourceType === 'upload') {
      const raw = await getUploadedAudioBuffer(track.id);
      if (raw) {
        const decoded = await ctx.decodeAudioData(raw);
        this.buffers.set(track.id, decoded);
        return decoded;
      }
    }

    const synthesized = synthesizeBuiltinTrackBuffer(ctx, track);
    this.buffers.set(track.id, synthesized);
    return synthesized;
  }

  public async loadTrack(deckId: DeckId, track: DjTrack, startPosSec = 0): Promise<void> {
    this.tracks.set(track.id, track);
    this.stopSource(deckId);
    const deck = this.deckStates[deckId];
    deck.trackId = track.id;
    deck.isPlaying = false;
    deck.positionSec = Math.max(0, Math.min(track.durationSec - 0.1, startPosSec));
    deck.hotCues = [null, null, null, null];
    deck.loopBeats = 0;
    deck.loopStartSec = null;
    deck.jogAngleDeg = 0;

    if (this.ctx) {
      await this.ensureBufferForTrack(track);
    }
  }

  public getEffectiveBpm(deckId: DeckId): number {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return 0;
    return track.bpm * (1 + deck.pitchPercent / 100);
  }

  private getEffectiveRate(deckId: DeckId): number {
    const deck = this.deckStates[deckId];
    const baseRate = Math.max(0.5, 1 + deck.pitchPercent / 100);
    if (deck.isScratching) {
      return Math.max(0.05, Math.min(3, deck.scratchVelocity));
    }
    return Math.max(0.25, Math.min(2.5, baseRate + deck.scratchVelocity));
  }

  private stopSource(deckId: DeckId) {
    const node = this.nodes[deckId];
    if (node && node.source) {
      try {
        node.source.onended = null;
        node.source.stop();
        node.source.disconnect();
      } catch {
        // ignore already stopped
      }
      node.source = null;
    }
  }

  private startSourceAt(deckId: DeckId, posSec: number) {
    if (!this.ctx) return;
    const node = this.nodes[deckId];
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!node || !track) return;

    const buffer = this.buffers.get(track.id);
    if (!buffer) return;

    this.stopSource(deckId);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    if (deck.loopBeats > 0 && deck.loopStartSec !== null) {
      const beatSec = 60 / track.bpm;
      const loopLen = deck.loopBeats * beatSec;
      src.loopStart = Math.max(0, deck.loopStartSec);
      src.loopEnd = Math.min(buffer.duration, deck.loopStartSec + loopLen);
    } else {
      src.loopStart = 0;
      src.loopEnd = buffer.duration;
    }

    const rate = this.getEffectiveRate(deckId);
    src.playbackRate.value = rate;
    src.connect(node.trimGain);

    const safePos = ((posSec % buffer.duration) + buffer.duration) % buffer.duration;
    src.start(0, safePos);

    node.source = src;
    node.lastStartCtxTime = this.ctx.currentTime;
    node.lastStartTrackPos = safePos;
    node.lastRate = rate;
  }

  public async togglePlay(deckId: DeckId): Promise<void> {
    await this.ensureContext();
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;

    await this.ensureBufferForTrack(track);

    if (deck.isPlaying) {
      this.syncDeckPosition(deckId);
      deck.isPlaying = false;
      this.stopSource(deckId);
    } else {
      deck.isPlaying = true;
      this.startSourceAt(deckId, deck.positionSec);
    }
  }

  public async setPlaying(deckId: DeckId, play: boolean): Promise<void> {
    if (this.deckStates[deckId].isPlaying === play) return;
    await this.togglePlay(deckId);
  }

  public async cueDeck(deckId: DeckId): Promise<void> {
    await this.ensureContext();
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;

    deck.isPlaying = false;
    this.stopSource(deckId);
    deck.positionSec = deck.hotCues[0] ?? 0;
  }

  public async seekTo(deckId: DeckId, posSec: number): Promise<void> {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;
    const clamped = ((posSec % track.durationSec) + track.durationSec) % track.durationSec;
    deck.positionSec = clamped;
    if (deck.isPlaying) {
      await this.ensureContext();
      await this.ensureBufferForTrack(track);
      this.startSourceAt(deckId, clamped);
    }
  }

  public async triggerHotCue(deckId: DeckId, index: number, clear = false): Promise<void> {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;
    if (clear) {
      deck.hotCues[index] = null;
      return;
    }
    this.syncDeckPosition(deckId);
    const existing = deck.hotCues[index];
    if (existing === null) {
      deck.hotCues[index] = Number(deck.positionSec.toFixed(3));
    } else {
      deck.positionSec = existing;
      if (!deck.isPlaying) {
        await this.togglePlay(deckId);
      } else {
        await this.ensureContext();
        this.startSourceAt(deckId, existing);
      }
    }
  }

  public setLoop(deckId: DeckId, beats: 0 | 1 | 2 | 4 | 8): void {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;
    this.syncDeckPosition(deckId);

    if (beats === 0 || deck.loopBeats === beats) {
      deck.loopBeats = 0;
      deck.loopStartSec = null;
    } else {
      const beatSec = 60 / track.bpm;
      const quantizedBeat = Math.floor(deck.positionSec / beatSec) * beatSec;
      deck.loopBeats = beats;
      deck.loopStartSec = quantizedBeat;
    }

    if (deck.isPlaying) {
      this.startSourceAt(deckId, deck.positionSec);
    }
  }

  public setPitchPercent(deckId: DeckId, percent: number): void {
    const deck = this.deckStates[deckId];
    const max = deck.pitchRange;
    deck.pitchPercent = Math.max(-max, Math.min(max, percent));
    if (Math.abs(deck.pitchPercent) < 0.08) {
      deck.pitchPercent = 0;
    }
    this.updatePlaybackRate(deckId);
  }

  public setPitchRange(deckId: DeckId, range: 8 | 16): void {
    const deck = this.deckStates[deckId];
    deck.pitchRange = range;
    deck.pitchPercent = Math.max(-range, Math.min(range, deck.pitchPercent));
    this.updatePlaybackRate(deckId);
  }

  public toggleSync(deckId: DeckId): void {
    const otherId: DeckId = deckId === 'A' ? 'B' : 'A';
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    const otherTrack = this.getTrack(this.deckStates[otherId].trackId);
    if (!track || !otherTrack) return;

    deck.syncEnabled = !deck.syncEnabled;
    if (deck.syncEnabled) {
      const targetBpm = this.getEffectiveBpm(otherId);
      const neededPct = ((targetBpm / track.bpm) - 1) * 100;
      deck.pitchRange = Math.abs(neededPct) > 8 ? 16 : deck.pitchRange;
      deck.pitchPercent = Math.max(-deck.pitchRange, Math.min(deck.pitchRange, neededPct));
      this.updatePlaybackRate(deckId);
    }
  }

  public setScratchState(deckId: DeckId, active: boolean, deltaDeg = 0): void {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;

    this.syncDeckPosition(deckId);
    deck.isScratching = active;

    if (active) {
      // 1 rotation (360 deg) = 1.8 seconds of vinyl travel
      const deltaSec = (deltaDeg / 360) * 1.8;
      deck.positionSec = ((deck.positionSec + deltaSec) % track.durationSec + track.durationSec) % track.durationSec;
      deck.jogAngleDeg = (deck.jogAngleDeg + deltaDeg) % 360;
      const rateFromSpin = Math.max(0.15, Math.min(2.6, 1 + deltaDeg * 0.04));
      deck.scratchVelocity = rateFromSpin;
      if (deck.isPlaying) {
        this.updatePlaybackRate(deckId);
      }
    } else {
      deck.scratchVelocity = 0;
      if (deck.isPlaying) {
        this.startSourceAt(deckId, deck.positionSec);
      }
    }
  }

  public nudgeDeck(deckId: DeckId, deltaMs: number): void {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    if (!track) return;
    this.syncDeckPosition(deckId);
    deck.positionSec =
      ((deck.positionSec + deltaMs / 1000) % track.durationSec + track.durationSec) % track.durationSec;
    deck.jogAngleDeg = (deck.jogAngleDeg + deltaMs * 0.15) % 360;
    if (deck.isPlaying) {
      this.startSourceAt(deckId, deck.positionSec);
    }
  }

  public toggleCueMonitor(deckId: DeckId): void {
    this.deckStates[deckId].cueMonitor = !this.deckStates[deckId].cueMonitor;
    this.applyMixerParams();
  }

  public updateChannelParam(
    deckId: DeckId,
    param: keyof ChannelMixerState,
    value: number
  ): void {
    const ch = deckId === 'A' ? this.mixerState.channelA : this.mixerState.channelB;
    ch[param] = value;
    this.applyMixerParams();
  }

  public updateMixerGlobal(
    param: 'crossfader' | 'masterGain' | 'headphoneMix',
    value: number
  ): void {
    this.mixerState[param] = value;
    this.applyMixerParams();
  }

  private updatePlaybackRate(deckId: DeckId) {
    const node = this.nodes[deckId];
    if (node && node.source && this.ctx) {
      this.syncDeckPosition(deckId);
      const rate = this.getEffectiveRate(deckId);
      node.source.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.015);
      node.lastRate = rate;
    }
  }

  private applyMixerParams() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = 0.016;

    const xfNorm = (this.mixerState.crossfader + 1) / 2; // 0 = A, 1 = B
    const xfGainA = Math.cos(xfNorm * Math.PI * 0.5);
    const xfGainB = Math.sin(xfNorm * Math.PI * 0.5);

    const anyCueActive = this.deckStates.A.cueMonitor || this.deckStates.B.cueMonitor;

    (['A', 'B'] as DeckId[]).forEach((id) => {
      const node = this.nodes[id];
      const ch = id === 'A' ? this.mixerState.channelA : this.mixerState.channelB;
      const deck = this.deckStates[id];
      if (!node) return;

      node.trimGain.gain.setTargetAtTime(dbToGain(ch.trim), now, tc);
      node.lowEQ.gain.setTargetAtTime(ch.eqLow, now, tc);
      node.midEQ.gain.setTargetAtTime(ch.eqMid, now, tc);
      node.highEQ.gain.setTargetAtTime(ch.eqHigh, now, tc);

      if (Math.abs(ch.filter) < 0.03) {
        node.colorFilter.type = 'allpass';
        node.colorFilter.Q.setTargetAtTime(0.7, now, tc);
      } else if (ch.filter < 0) {
        node.colorFilter.type = 'lowpass';
        const norm = 1 + ch.filter; // 0..1
        const freq = 140 * Math.pow(120, norm);
        node.colorFilter.frequency.setTargetAtTime(freq, now, tc);
        node.colorFilter.Q.setTargetAtTime(2.8, now, tc);
      } else {
        node.colorFilter.type = 'highpass';
        const freq = 60 * Math.pow(120, ch.filter);
        node.colorFilter.frequency.setTargetAtTime(freq, now, tc);
        node.colorFilter.Q.setTargetAtTime(2.8, now, tc);
      }

      node.channelGain.gain.setTargetAtTime(ch.fader, now, tc);
      node.xfGain.gain.setTargetAtTime(id === 'A' ? xfGainA : xfGainB, now, tc);

      const cueTarget = deck.cueMonitor ? (1 - this.mixerState.headphoneMix * 0.65) * 0.75 : 0;
      node.cueGain.gain.setTargetAtTime(cueTarget, now, tc);
    });

    if (this.masterMixBus && this.masterGainNode) {
      const mixBusLevel = anyCueActive ? 0.35 + this.mixerState.headphoneMix * 0.65 : 1;
      this.masterMixBus.gain.setTargetAtTime(mixBusLevel, now, tc);
      this.masterGainNode.gain.setTargetAtTime(this.mixerState.masterGain, now, tc);
    }
  }

  private syncDeckPosition(deckId: DeckId) {
    const deck = this.deckStates[deckId];
    const track = this.getTrack(deck.trackId);
    const node = this.nodes[deckId];
    if (!deck.isPlaying || !track) return;

    if (this.ctx && node && node.source) {
      const elapsedCtx = this.ctx.currentTime - node.lastStartCtxTime;
      let nextPos = node.lastStartTrackPos + elapsedCtx * node.lastRate;
      if (deck.loopBeats > 0 && deck.loopStartSec !== null) {
        const beatSec = 60 / track.bpm;
        const loopLen = deck.loopBeats * beatSec;
        const loopEnd = Math.min(track.durationSec, deck.loopStartSec + loopLen);
        if (nextPos >= loopEnd && loopEnd > deck.loopStartSec) {
          nextPos = deck.loopStartSec + ((nextPos - deck.loopStartSec) % (loopEnd - deck.loopStartSec));
        }
      } else {
        nextPos = ((nextPos % track.durationSec) + track.durationSec) % track.durationSec;
      }
      deck.positionSec = nextPos;
      node.lastStartCtxTime = this.ctx.currentTime;
      node.lastStartTrackPos = nextPos;
    }
  }

  private computeRms(analyser: AnalyserNode | null): number {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(this.timeDataBuf);
    let sum = 0;
    for (let i = 0; i < this.timeDataBuf.length; i++) {
      sum += this.timeDataBuf[i] * this.timeDataBuf[i];
    }
    const rms = Math.sqrt(sum / this.timeDataBuf.length);
    return Math.min(1, rms * 2.9);
  }

  public tick(): ConsoleSnapshot {
    const nowMs = performance.now();
    const dtSec = Math.min(0.1, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;

    (['A', 'B'] as DeckId[]).forEach((id) => {
      const deck = this.deckStates[id];
      this.syncDeckPosition(id);
      if (deck.isPlaying && !deck.isScratching) {
        const rate = this.getEffectiveRate(id);
        // 33.33 RPM platter = 200 deg/sec
        deck.jogAngleDeg = (deck.jogAngleDeg + dtSec * 200 * rate) % 360;
      }
    });

    const rawA = this.nodes.A ? this.computeRms(this.nodes.A.analyser) : 0;
    const rawB = this.nodes.B ? this.computeRms(this.nodes.B.analyser) : 0;
    const rawM = this.computeRms(this.masterAnalyser);

    this.vuLevels.A = this.vuLevels.A * 0.6 + rawA * 0.4;
    this.vuLevels.B = this.vuLevels.B * 0.6 + rawB * 0.4;
    this.vuLevels.master = this.vuLevels.master * 0.6 + rawM * 0.4;

    const bpmA = this.getEffectiveBpm('A');
    const bpmB = this.getEffectiveBpm('B');
    const trackA = this.getTrack(this.deckStates.A.trackId);
    const trackB = this.getTrack(this.deckStates.B.trackId);

    let phaseOffsetMs = 0;
    if (trackA && trackB && bpmA > 0 && bpmB > 0) {
      const beatFracA = ((this.deckStates.A.positionSec / (60 / trackA.bpm)) % 1 + 1) % 1;
      const beatFracB = ((this.deckStates.B.positionSec / (60 / trackB.bpm)) % 1 + 1) % 1;
      let diff = beatFracB - beatFracA;
      if (diff > 0.5) diff -= 1;
      if (diff < -0.5) diff += 1;
      const avgBeatMs = (60 / ((bpmA + bpmB) / 2)) * 1000;
      phaseOffsetMs = Math.round(diff * avgBeatMs);
    }

    return {
      deckA: { ...this.deckStates.A, hotCues: [...this.deckStates.A.hotCues] },
      deckB: { ...this.deckStates.B, hotCues: [...this.deckStates.B.hotCues] },
      mixer: {
        channelA: { ...this.mixerState.channelA },
        channelB: { ...this.mixerState.channelB },
        crossfader: this.mixerState.crossfader,
        masterGain: this.mixerState.masterGain,
        headphoneMix: this.mixerState.headphoneMix,
      },
      vuA: this.vuLevels.A,
      vuB: this.vuLevels.B,
      vuMaster: this.vuLevels.master,
      phaseOffsetMs,
      bpmA,
      bpmB,
    };
  }
}

export const audioEngine = new DjAudioEngine();
