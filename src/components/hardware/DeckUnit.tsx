import React, { useRef, useState } from 'react';
import { Disc3, Pause, Play, RotateCcw } from 'lucide-react';
import { ControlSpotlightId, DeckId, DeckState, DjTrack } from '../../types/dj';
import { FaderControl } from './FaderControl';

interface DeckUnitProps {
  deckId: DeckId;
  deck: DeckState;
  track: DjTrack | null;
  effectiveBpm: number;
  activeSpotlight: ControlSpotlightId | null;
  onTogglePlay: () => void;
  onCue: () => void;
  onHotCue: (index: number, clear?: boolean) => void;
  onSetLoop: (beats: 0 | 1 | 2 | 4 | 8) => void;
  onPitchChange: (pct: number) => void;
  onPitchRangeToggle: () => void;
  onSyncToggle: () => void;
  onScratch: (active: boolean, deltaDeg?: number) => void;
  onNudge: (deltaMs: number) => void;
  onOpenCrateForDeck: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const DeckUnit: React.FC<DeckUnitProps> = ({
  deckId,
  deck,
  track,
  effectiveBpm,
  activeSpotlight,
  onTogglePlay,
  onCue,
  onHotCue,
  onSetLoop,
  onPitchChange,
  onPitchRangeToggle,
  onSyncToggle,
  onScratch,
  onNudge,
  onOpenCrateForDeck,
}) => {
  const isA = deckId === 'A';
  const accentText = isA ? 'text-sky-400' : 'text-amber-400';
  const accentRing = isA ? 'rgba(56, 189, 248, 0.72)' : 'rgba(245, 158, 11, 0.72)';
  const accentSoft = isA ? 'bg-sky-500/20 border-sky-400/50 text-sky-300' : 'bg-amber-500/20 border-amber-400/50 text-amber-300';

  const platterRef = useRef<HTMLDivElement | null>(null);
  const lastAngleRef = useRef<number | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const prefix = isA ? 'deckA' : 'deckB';
  const isSpotlight = (suffix: string) => activeSpotlight === `${prefix}-${suffix}`;

  const computePointerAngle = (clientX: number, clientY: number): number => {
    const el = platterRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePlatterDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lastAngleRef.current = computePointerAngle(e.clientX, e.clientY);
    onScratch(true, 0);
  };

  const handlePlatterMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastAngleRef.current === null) return;
    const nextAngle = computePointerAngle(e.clientX, e.clientY);
    let delta = nextAngle - lastAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastAngleRef.current = nextAngle;
    onScratch(true, delta);
  };

  const handlePlatterUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastAngleRef.current !== null) {
      lastAngleRef.current = null;
      onScratch(false, 0);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const remainingSec = track ? Math.max(0, track.durationSec - deck.positionSec) : 0;

  return (
    <section
      aria-label={`Deck ${deckId}`}
      className="hw-chassis rounded-2xl border border-slate-800/90 p-3.5 landscape:max-xl:p-2 flex flex-col justify-between gap-3 landscape:max-xl:gap-2 relative min-w-0"
    >
      {/* Brushed Hardware Corner Rivets & Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-slate-700 border border-slate-900 shadow-inner shrink-0" />
          <span className={`font-display text-xs landscape:max-xl:text-[10px] font-bold tracking-widest uppercase truncate ${accentText}`}>
            CDJ-3000X · DECK {deckId}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenCrateForDeck}
          className="px-2.5 py-1 landscape:max-xl:px-2 landscape:max-xl:py-0.5 text-[11px] landscape:max-xl:text-[10px] font-medium bg-[#1C212B] hover:bg-[#252C39] text-slate-200 border border-slate-700/80 rounded transition-colors whitespace-nowrap shrink-0"
        >
          Load Track
        </button>
      </div>

      {/* OLED Track Readout Screen */}
      <div className="hw-oled rounded-lg p-2.5 landscape:max-xl:p-1.5 border border-slate-800/90">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {track ? track.title : 'Empty Platter'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {track ? `${track.artist} · ${track.genre} · Key ${track.musicalKey}` : 'Select a track from Crate'}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className={`font-mono tabular-nums text-lg font-bold leading-none ${accentText}`}>
              {effectiveBpm > 0 ? effectiveBpm.toFixed(2) : '000.00'}
            </div>
            <div className="text-[9px] font-mono tracking-wider text-slate-500 mt-0.5">BPM</div>
          </div>
        </div>

        <div className="mt-2 landscape:max-xl:mt-1 pt-2 landscape:max-xl:pt-1 border-t border-slate-800/80 flex items-center justify-between gap-1 text-[11px] landscape:max-xl:text-[9px] font-mono tabular-nums">
          <span className="text-slate-300 truncate">
            {formatTime(deck.positionSec)}{' '}
            <span className="text-slate-500 landscape:max-xl:hidden">/ -{formatTime(remainingSec)}</span>
          </span>
          <span className={Math.abs(deck.pitchPercent) < 0.05 ? 'text-emerald-400' : 'text-slate-300'}>
            {deck.pitchPercent >= 0 ? '+' : ''}
            {deck.pitchPercent.toFixed(1)}%
          </span>
          <span className={deck.loopBeats > 0 ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
            {deck.loopBeats > 0 ? `LP ${deck.loopBeats}B` : 'LP OFF'}
          </span>
        </div>
      </div>

      {/* Platter + Pitch Fader Row */}
      <div className="flex items-center justify-between gap-3 landscape:max-xl:gap-1.5">
        {/* Motorized Vinyl Jog Wheel */}
        <div className="flex-1 flex flex-col items-center min-w-0">
          <div
            ref={platterRef}
            onPointerDown={handlePlatterDown}
            onPointerMove={handlePlatterMove}
            onPointerUp={handlePlatterUp}
            title="Grab & drag platter to scratch or nudge beatgrid phase"
            className={`relative w-44 h-44 sm:w-48 sm:h-48 landscape:max-xl:w-28 landscape:max-xl:h-28 rounded-full hw-platter-rim p-2.5 landscape:max-xl:p-1.5 flex items-center justify-center cursor-grab active:cursor-grabbing select-none touch-none ${
              isSpotlight('jog') ? 'hw-spotlight-ring' : ''
            }`}
          >
            {/* Illuminated Status LED Ring */}
            <div
              className="absolute inset-[5px] rounded-full pointer-events-none transition-opacity"
              style={{
                border: `2px solid ${accentRing}`,
                opacity: deck.isPlaying ? 0.95 : 0.3,
                boxShadow: deck.isPlaying ? `0 0 14px ${accentRing}` : 'none',
              }}
            />

            {/* Rotating Vinyl Disc + Strobe Dots */}
            <div
              className="w-full h-full rounded-full hw-vinyl-grooves border border-slate-800 relative flex items-center justify-center"
              style={{ transform: `rotate(${deck.jogAngleDeg}deg)` }}
            >
              {/* Vinyl Reflection Sheen */}
              <div
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                  background:
                    'conic-gradient(from 40deg, transparent 0deg, rgba(255,255,255,0.08) 35deg, transparent 70deg, transparent 180deg, rgba(255,255,255,0.06) 215deg, transparent 250deg)',
                }}
              />
              {/* Platter Marker Line */}
              <div
                className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-4 landscape:max-xl:h-2.5 rounded-full"
                style={{ backgroundColor: isA ? '#38BDF8' : '#F59E0B' }}
              />

              {/* Central Platter OLED Album Art Display */}
              <div className="w-20 h-20 landscape:max-xl:w-12 landscape:max-xl:h-12 rounded-full overflow-hidden border-2 border-slate-700 bg-[#0A0C10] relative flex items-center justify-center shadow-inner">
                {track && !imgFailed ? (
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Disc3 className={`w-9 h-9 ${accentText} opacity-75`} />
                )}
                {/* Center Spindle */}
                <div className="absolute w-3.5 h-3.5 rounded-full bg-slate-200 border-2 border-slate-800 shadow" />
              </div>
            </div>
          </div>

          {/* Precision Rim Pitch-Bend Nudge Buttons */}
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={() => onNudge(-15)}
              className="px-2.5 py-1 text-[10px] font-mono font-semibold bg-[#1A1E26] hover:bg-[#242936] text-slate-300 border border-slate-700/80 rounded active:scale-95 transition-transform"
            >
              -15ms
            </button>
            <span className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">
              Nudge
            </span>
            <button
              type="button"
              onClick={() => onNudge(15)}
              className="px-2.5 py-1 text-[10px] font-mono font-semibold bg-[#1A1E26] hover:bg-[#242936] text-slate-300 border border-slate-700/80 rounded active:scale-95 transition-transform"
            >
              +15ms
            </button>
          </div>
        </div>

        {/* Tempo / Pitch Control Column */}
        <div className="flex flex-col items-center gap-2 bg-[#101318] border border-slate-800/80 rounded-xl py-2 px-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPitchRangeToggle}
              className="px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-[#1B202A] hover:bg-[#252B38] text-slate-300 border border-slate-700 rounded"
              title="Toggle pitch range ±8% / ±16%"
            >
              ±{deck.pitchRange}%
            </button>
            <button
              type="button"
              onClick={onSyncToggle}
              className={`px-1.5 py-0.5 text-[9px] font-bold tracking-wider rounded border transition-colors ${
                deck.syncEnabled
                  ? accentSoft
                  : 'bg-[#1B202A] text-slate-400 border-slate-700 hover:text-slate-200'
              } ${isSpotlight('sync') ? 'hw-spotlight-ring' : ''}`}
            >
              SYNC
            </button>
          </div>

          <FaderControl
            label="TEMPO"
            orientation="vertical"
            invertVertical={true}
            value={deck.pitchPercent}
            min={-deck.pitchRange}
            max={deck.pitchRange}
            defaultValue={0}
            length={134}
            accent={isA ? 'sky' : 'amber'}
            spotlight={isSpotlight('pitch')}
            onChange={onPitchChange}
            formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`}
          />
        </div>
      </div>

      {/* Auto-Loop + Hot Cue Pads */}
      <div className="grid grid-cols-2 gap-2.5 landscape:max-xl:gap-1.5">
        <div
          className={`bg-[#101318] border border-slate-800/80 rounded-xl p-2 landscape:max-xl:p-1.5 ${
            isSpotlight('loop') ? 'hw-spotlight-ring' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-1.5 landscape:max-xl:mb-1">
            <span className="text-[10px] landscape:max-xl:text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Loop
            </span>
            {deck.loopBeats > 0 && (
              <button
                type="button"
                onClick={() => onSetLoop(0)}
                className="text-[9px] font-semibold text-emerald-400 hover:underline"
              >
                EXIT
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {([1, 2, 4, 8] as const).map((b) => {
              const active = deck.loopBeats === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => onSetLoop(b)}
                  className={`py-1.5 landscape:max-xl:py-1 text-[11px] landscape:max-xl:text-[10px] font-mono font-semibold rounded border transition-colors ${
                    active
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                      : 'bg-[#191D26] hover:bg-[#222834] border-slate-700/80 text-slate-300'
                  }`}
                >
                  {b}B
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`bg-[#101318] border border-slate-800/80 rounded-xl p-2 landscape:max-xl:p-1.5 ${
            isSpotlight('hotcue') ? 'hw-spotlight-ring' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-1.5 landscape:max-xl:mb-1">
            <span className="text-[10px] landscape:max-xl:text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Hot Cues
            </span>
            <span className="text-[9px] text-slate-500 hidden xl:inline">Shift+Click clear</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {deck.hotCues.map((hc, idx) => {
              const isSet = hc !== null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => onHotCue(idx, e.shiftKey)}
                  title={isSet ? `Jump to ${hc?.toFixed(1)}s (Shift+Click to clear)` : 'Set Hot Cue'}
                  className={`py-1.5 landscape:max-xl:py-1 text-[11px] landscape:max-xl:text-[10px] font-mono font-bold rounded border transition-colors ${
                    isSet
                      ? isA
                        ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                        : 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.28)]'
                      : 'bg-[#191D26] hover:bg-[#222834] border-slate-700/80 text-slate-500'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Heavy-Duty Circular Transport Buttons (CUE & PLAY/PAUSE) */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3 landscape:max-xl:gap-2">
          <button
            type="button"
            onClick={onCue}
            aria-label={`Deck ${deckId} Cue`}
            className={`w-14 h-14 landscape:max-xl:w-11 landscape:max-xl:h-11 rounded-full bg-[#171B23] border-2 flex flex-col items-center justify-center transition-all active:scale-95 ${
              !deck.isPlaying && track
                ? 'border-amber-500/80 text-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                : 'border-slate-700 text-slate-400 hover:border-amber-500/50'
            } ${isSpotlight('cue') ? 'hw-spotlight-ring' : ''}`}
          >
            <RotateCcw className="w-4 h-4 landscape:max-xl:w-3.5 landscape:max-xl:h-3.5 mb-0.5" />
            <span className="text-[9px] font-bold tracking-wider">CUE</span>
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={`Deck ${deckId} Play or Pause`}
            className={`w-16 h-16 landscape:max-xl:w-12 landscape:max-xl:h-12 rounded-full bg-[#171B23] border-2 flex flex-col items-center justify-center transition-all active:scale-95 ${
              deck.isPlaying
                ? 'border-emerald-400 text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.4)]'
                : 'border-slate-600 text-slate-200 hover:border-emerald-400/60'
            } ${isSpotlight('play') ? 'hw-spotlight-ring' : ''}`}
          >
            {deck.isPlaying ? (
              <Pause className="w-6 h-6 landscape:max-xl:w-4 landscape:max-xl:h-4" />
            ) : (
              <Play className="w-6 h-6 landscape:max-xl:w-4 landscape:max-xl:h-4 ml-0.5" />
            )}
            <span className="text-[9px] font-bold tracking-wider mt-0.5">
              {deck.isPlaying ? 'PAUSE' : 'PLAY'}
            </span>
          </button>
        </div>

        <div className="text-right text-[10px] text-slate-500 font-mono">
          <div>KEY {track?.musicalKey || '—'}</div>
          <div>{track ? `${track.bpm} ORIG` : 'NO MEDIA'}</div>
        </div>
      </div>
    </section>
  );
};
