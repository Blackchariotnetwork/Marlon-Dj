import React from 'react';
import { Headphones } from 'lucide-react';
import { ChannelMixerState, ControlSpotlightId, DeckId, MixerState } from '../../types/dj';
import { FaderControl } from './FaderControl';
import { RotaryKnob } from './RotaryKnob';

interface ClubMixerProps {
  mixer: MixerState;
  cueA: boolean;
  cueB: boolean;
  vuA: number;
  vuB: number;
  vuMaster: number;
  activeSpotlight: ControlSpotlightId | null;
  onChannelChange: (deckId: DeckId, param: keyof ChannelMixerState, value: number) => void;
  onGlobalChange: (param: 'crossfader' | 'masterGain' | 'headphoneMix', value: number) => void;
  onToggleCue: (deckId: DeckId) => void;
}

const VuMeterLadder: React.FC<{ level: number; label: string }> = ({ level, label }) => {
  const segments = 10;
  const activeCount = Math.round(Math.max(0, Math.min(1, level)) * segments);
  return (
    <div className="flex flex-col items-center gap-1" title={`${label} VU Meter`}>
      <div className="flex flex-col-reverse gap-[3px] bg-[#07090D] p-1 rounded border border-slate-800/80">
        {Array.from({ length: segments }).map((_, idx) => {
          const lit = idx < activeCount;
          const color =
            idx >= 8
              ? lit
                ? 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]'
                : 'bg-rose-950/50'
              : idx >= 6
              ? lit
                ? 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.7)]'
                : 'bg-amber-950/50'
              : lit
              ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.6)]'
              : 'bg-emerald-950/40';
          return <span key={idx} className={`w-2.5 h-1.5 rounded-[1px] transition-colors duration-75 ${color}`} />;
        })}
      </div>
      <span className="text-[9px] font-mono text-slate-500">{label}</span>
    </div>
  );
};

export const ClubMixer: React.FC<ClubMixerProps> = ({
  mixer,
  cueA,
  cueB,
  vuA,
  vuB,
  vuMaster,
  activeSpotlight,
  onChannelChange,
  onGlobalChange,
  onToggleCue,
}) => {
  const renderChannelStrip = (deckId: DeckId, ch: ChannelMixerState, isCue: boolean) => {
    const isA = deckId === 'A';
    const accent = isA ? 'sky' : 'amber';

    return (
      <div className="flex flex-col items-center gap-1.5 bg-[#101318] border border-slate-800/80 rounded-xl py-2.5 px-2">
        <span
          className={`text-[10px] font-bold tracking-widest uppercase ${
            isA ? 'text-sky-400' : 'text-amber-400'
          }`}
        >
          CH {isA ? '1' : '2'}
        </span>

        <RotaryKnob
          label="TRIM"
          value={ch.trim}
          min={-12}
          max={12}
          defaultValue={0}
          unit=" dB"
          size={36}
          accentColor={accent}
          onChange={(v) => onChannelChange(deckId, 'trim', v)}
        />

        <RotaryKnob
          label="HI"
          value={ch.eqHigh}
          min={-26}
          max={6}
          defaultValue={0}
          unit=" dB"
          size={40}
          accentColor={accent}
          spotlight={activeSpotlight === `mixer-eqHigh${deckId}`}
          onChange={(v) => onChannelChange(deckId, 'eqHigh', v)}
        />

        <RotaryKnob
          label="MID"
          value={ch.eqMid}
          min={-26}
          max={6}
          defaultValue={0}
          unit=" dB"
          size={40}
          accentColor={accent}
          spotlight={activeSpotlight === `mixer-eqMid${deckId}`}
          onChange={(v) => onChannelChange(deckId, 'eqMid', v)}
        />

        <RotaryKnob
          label="LOW"
          value={ch.eqLow}
          min={-26}
          max={6}
          defaultValue={0}
          unit=" dB"
          size={40}
          accentColor={accent}
          spotlight={activeSpotlight === `mixer-eqLow${deckId}`}
          onChange={(v) => onChannelChange(deckId, 'eqLow', v)}
        />

        <RotaryKnob
          label="FILTER"
          value={ch.filter}
          min={-1}
          max={1}
          defaultValue={0}
          size={42}
          accentColor="emerald"
          spotlight={activeSpotlight === `mixer-filter${deckId}`}
          onChange={(v) => onChannelChange(deckId, 'filter', v)}
          formatValue={(v) =>
            Math.abs(v) < 0.03 ? 'FLAT' : v < 0 ? `LPF ${Math.round((1 + v) * 100)}%` : `HPF ${Math.round(v * 100)}%`
          }
        />

        <button
          type="button"
          onClick={() => onToggleCue(deckId)}
          className={`w-full py-1.5 px-2 rounded border text-[10px] font-bold tracking-wider flex items-center justify-center gap-1 transition-colors ${
            isCue
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
              : 'bg-[#191E28] hover:bg-[#222836] border-slate-700 text-slate-400'
          } ${activeSpotlight === `mixer-cue${deckId}` ? 'hw-spotlight-ring' : ''}`}
        >
          <Headphones className="w-3 h-3" />
          CUE
        </button>

        <FaderControl
          label="LEVEL"
          orientation="vertical"
          value={ch.fader}
          min={0}
          max={1}
          defaultValue={1}
          length={118}
          accent={accent}
          spotlight={activeSpotlight === `mixer-fader${deckId}`}
          onChange={(v) => onChannelChange(deckId, 'fader', v)}
          formatValue={(v) => `${Math.round(v * 100)}%`}
        />
      </div>
    );
  };

  return (
    <section
      aria-label="2-Channel Club Mixer"
      className="hw-chassis rounded-2xl border border-slate-800/90 p-3.5 landscape:max-xl:p-2 flex flex-col justify-between gap-3 landscape:max-xl:gap-1.5 min-w-0"
    >
      <div className="flex items-center justify-between">
        <span className="font-display text-xs landscape:max-xl:text-[10px] font-bold tracking-widest uppercase text-slate-300 truncate">
          DJM-2CH MIXER
        </span>
        <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">ISOLATOR EQ</span>
      </div>

      {/* 3-Column Mixer Matrix: CH 1 | Center VU + Master | CH 2 */}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 landscape:max-xl:gap-1 items-stretch min-w-0">
        {renderChannelStrip('A', mixer.channelA, cueA)}

        {/* Center Master & VU Ladder Column */}
        <div className="flex flex-col items-center justify-between py-2 px-1 landscape:max-xl:py-1 landscape:max-xl:px-0.5 bg-[#0D1015] border border-slate-800/80 rounded-xl">
          <RotaryKnob
            label="MASTER"
            value={mixer.masterGain}
            min={0}
            max={1}
            defaultValue={0.85}
            size={34}
            accentColor="neutral"
            onChange={(v) => onGlobalChange('masterGain', v)}
            formatValue={(v) => `${Math.round(v * 100)}%`}
          />

          <div className="flex items-end gap-1.5 landscape:max-xl:gap-1 my-2 landscape:max-xl:my-1">
            <VuMeterLadder level={vuA} label="A" />
            <VuMeterLadder level={vuMaster} label="MST" />
            <VuMeterLadder level={vuB} label="B" />
          </div>

          <RotaryKnob
            label="CUE MIX"
            value={mixer.headphoneMix}
            min={0}
            max={1}
            defaultValue={0.5}
            size={32}
            accentColor="amber"
            onChange={(v) => onGlobalChange('headphoneMix', v)}
            formatValue={(v) => (v < 0.25 ? 'CUE' : v > 0.75 ? 'MST' : 'BLEND')}
          />
        </div>

        {renderChannelStrip('B', mixer.channelB, cueB)}
      </div>

      {/* Equal-Power Crossfader Bay */}
      <div className="bg-[#0D1015] border border-slate-800/80 rounded-xl px-3 py-2 landscape:max-xl:px-2 landscape:max-xl:py-1 flex flex-col items-center">
        <FaderControl
          label="CROSSFADER"
          orientation="horizontal"
          value={mixer.crossfader}
          min={-1}
          max={1}
          defaultValue={0}
          length={230}
          spotlight={activeSpotlight === 'mixer-crossfader'}
          onChange={(v) => onGlobalChange('crossfader', v)}
        />
      </div>
    </section>
  );
};
