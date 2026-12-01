import React from 'react';
import { ConsoleSnapshot, DeckId, DjTrack } from '../../types/dj';

interface DualWaveformScopeProps {
  snapshot: ConsoleSnapshot;
  trackA: DjTrack | null;
  trackB: DjTrack | null;
  onSeek: (deckId: DeckId, posSec: number) => void;
}

function renderDeckWaveformRow(
  deckId: DeckId,
  track: DjTrack | null,
  posSec: number,
  effectiveBpm: number,
  isPlaying: boolean,
  loopBeats: number,
  loopStartSec: number | null,
  onSeek: (deckId: DeckId, posSec: number) => void
) {
  const isA = deckId === 'A';
  const accentHex = isA ? '#38BDF8' : '#F59E0B';
  const duration = track?.durationSec || 60;
  const progress = Math.max(0, Math.min(1, posSec / duration));
  const peaks = track?.peaks;

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!track) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(deckId, ratio * track.durationSec);
  };

  let loopLeftPct = 0;
  let loopWidthPct = 0;
  if (track && loopBeats > 0 && loopStartSec !== null) {
    const loopLen = loopBeats * (60 / track.bpm);
    loopLeftPct = (loopStartSec / track.durationSec) * 100;
    loopWidthPct = (loopLen / track.durationSec) * 100;
  }

  return (
    <div className="flex items-center gap-3">
      <div className="w-24 shrink-0 flex flex-col">
        <div className="flex items-center gap-1.5">
          <span
            className={`text-[11px] font-bold tracking-wider px-1.5 py-0.5 rounded ${
              isA ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            DECK {deckId}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-slate-300">
            {effectiveBpm > 0 ? effectiveBpm.toFixed(1) : '--.-'}
          </span>
        </div>
        <span className="text-[11px] text-slate-400 truncate mt-0.5">
          {track ? track.title : 'No Track Loaded'}
        </span>
      </div>

      <div
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (!track) return;
          if (e.key === 'ArrowRight') onSeek(deckId, Math.min(track.durationSec, posSec + 2));
          if (e.key === 'ArrowLeft') onSeek(deckId, Math.max(0, posSec - 2));
        }}
        title={track ? `Click anywhere on Deck ${deckId} waveform to scrub` : undefined}
        className="relative flex-1 h-11 landscape:max-lg:h-8 bg-[#07090D] rounded-md border border-slate-800/90 overflow-hidden cursor-pointer select-none"
      >
        {/* Active Loop Highlight */}
        {loopWidthPct > 0 && (
          <div
            className="absolute inset-y-0 bg-emerald-500/20 border-x border-emerald-400/70 pointer-events-none"
            style={{ left: `${loopLeftPct}%`, width: `${loopWidthPct}%` }}
          />
        )}

        {/* 3-Band RGB Frequency Waveform Bars */}
        {peaks ? (
          <div className="absolute inset-0 flex items-center justify-between px-1 gap-[1px]">
            {peaks.mid.map((mVal, idx) => {
              const lVal = peaks.low[idx] ?? mVal;
              const hVal = peaks.high[idx] ?? mVal;
              const binNorm = idx / peaks.mid.length;
              const played = binNorm <= progress;
              const totalH = Math.max(10, Math.min(100, Math.round((lVal * 0.55 + mVal * 0.45) * 94)));
              const barColor =
                lVal > 0.65
                  ? isA
                    ? '#38BDF8'
                    : '#F59E0B'
                  : hVal > 0.55
                  ? '#E2E8F0'
                  : isA
                  ? '#0284C7'
                  : '#D97706';

              return (
                <div
                  key={idx}
                  className="flex-1 rounded-[1px]"
                  style={{
                    height: `${totalH}%`,
                    backgroundColor: barColor,
                    opacity: played ? 0.95 : 0.36,
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-[11px] text-slate-600">
            Load a track from the Crate to view waveform
          </div>
        )}

        {/* Playhead Needle */}
        {track && (
          <div
            className="absolute inset-y-0 w-[2px] pointer-events-none"
            style={{
              left: `${progress * 100}%`,
              backgroundColor: isPlaying ? '#FFFFFF' : accentHex,
              boxShadow: `0 0 8px ${accentHex}`,
            }}
          />
        )}
      </div>
    </div>
  );
}

export const DualWaveformScope: React.FC<DualWaveformScopeProps> = ({
  snapshot,
  trackA,
  trackB,
  onSeek,
}) => {
  const bpmDiff = Math.abs(snapshot.bpmA - snapshot.bpmB);
  const phaseAbs = Math.abs(snapshot.phaseOffsetMs);
  const bothPlaying = snapshot.deckA.isPlaying && snapshot.deckB.isPlaying;
  const isPhaseLocked = bothPlaying && bpmDiff <= 0.35 && phaseAbs <= 24;

  // Map -250ms..+250ms to 0..100%
  const phaseClamped = Math.max(-250, Math.min(250, snapshot.phaseOffsetMs));
  const phasePct = 50 + (phaseClamped / 250) * 48;

  return (
    <div className="hw-oled rounded-xl border border-slate-800/90 p-3 landscape:max-lg:p-2 space-y-2.5 landscape:max-lg:space-y-1.5">
      {/* Phase & Beatgrid Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 landscape:max-lg:pb-1 border-b border-slate-800/70">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Phase Sync Scope
          </span>
          <div className="relative w-44 h-2.5 bg-[#0C1018] rounded-full border border-slate-800 overflow-hidden">
            <div className="absolute left-1/2 -translate-x-1/2 inset-y-0 w-[2px] bg-slate-500/80" />
            <div
              className={`absolute top-0.5 bottom-0.5 w-2.5 -translate-x-1/2 rounded-full transition-transform duration-75 ${
                isPhaseLocked ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              style={{ left: `${phasePct}%` }}
            />
          </div>
          <span
            className={`font-mono tabular-nums text-[11px] font-medium ${
              isPhaseLocked ? 'text-emerald-400' : 'text-slate-300'
            }`}
          >
            {isPhaseLocked
              ? `LOCKED (${snapshot.phaseOffsetMs > 0 ? '+' : ''}${snapshot.phaseOffsetMs} ms)`
              : `${snapshot.phaseOffsetMs > 0 ? '+' : ''}${snapshot.phaseOffsetMs} ms`}
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums">
          <span className="text-slate-400">
            TEMPO DELTA:{' '}
            <strong className={bpmDiff <= 0.25 ? 'text-emerald-400' : 'text-slate-200'}>
              {snapshot.bpmA > 0 && snapshot.bpmB > 0 ? `±${bpmDiff.toFixed(2)} BPM` : '—'}
            </strong>
          </span>
          <span className="text-slate-500 hidden sm:inline">Click waveforms to scrub</span>
        </div>
      </div>

      {/* Stacked Deck A & Deck B Waveforms */}
      <div className="space-y-2">
        {renderDeckWaveformRow(
          'A',
          trackA,
          snapshot.deckA.positionSec,
          snapshot.bpmA,
          snapshot.deckA.isPlaying,
          snapshot.deckA.loopBeats,
          snapshot.deckA.loopStartSec,
          onSeek
        )}
        {renderDeckWaveformRow(
          'B',
          trackB,
          snapshot.deckB.positionSec,
          snapshot.bpmB,
          snapshot.deckB.isPlaying,
          snapshot.deckB.loopBeats,
          snapshot.deckB.loopStartSec,
          onSeek
        )}
      </div>
    </div>
  );
};
