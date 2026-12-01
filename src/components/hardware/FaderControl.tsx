import React, { useRef } from 'react';

interface FaderControlProps {
  label: string;
  orientation: 'vertical' | 'horizontal';
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  length?: number;
  invertVertical?: boolean; // e.g., pitch fader: top is negative (-%), bottom is positive (+%)
  spotlight?: boolean;
  accent?: 'sky' | 'amber' | 'neutral';
  onChange: (val: number) => void;
  formatValue?: (val: number) => string;
}

export const FaderControl: React.FC<FaderControlProps> = ({
  label,
  orientation,
  value,
  min,
  max,
  defaultValue = 0,
  length = 136,
  invertVertical = false,
  spotlight = false,
  accent = 'neutral',
  onChange,
  formatValue,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const visualRatio =
    orientation === 'vertical'
      ? invertVertical
        ? norm
        : 1 - norm
      : norm;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let ratio: number;
    if (orientation === 'vertical') {
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const topToBottom = y / rect.height;
      ratio = invertVertical ? topToBottom : 1 - topToBottom;
    } else {
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      ratio = x / rect.width;
    }
    let next = min + ratio * (max - min);
    const range = max - min;
    if (Math.abs(next - defaultValue) < range * 0.025) {
      next = defaultValue;
    }
    onChange(Number(next.toFixed(3)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const tickIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const accentLine =
    accent === 'sky' ? 'bg-sky-400' : accent === 'amber' ? 'bg-amber-400' : 'bg-slate-200';

  if (orientation === 'horizontal') {
    return (
      <div
        className={`flex flex-col items-center w-full select-none p-1.5 transition-shadow ${
          spotlight ? 'hw-spotlight-ring bg-sky-500/10' : ''
        }`}
      >
        <div className="flex items-center justify-between w-full px-1 mb-1">
          <span className="text-[10px] font-bold tracking-wider text-sky-400">A</span>
          <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            {label}
          </span>
          <span className="text-[10px] font-bold tracking-wider text-amber-400">B</span>
        </div>
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDoubleClick={() => onChange(defaultValue)}
          className="relative w-full h-10 flex items-center cursor-ew-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
          style={{ maxWidth: length }}
        >
          {/* Tick marks */}
          <div className="absolute inset-x-2 top-0.5 flex justify-between pointer-events-none">
            {tickIndices.map((i) => (
              <span
                key={i}
                className={`w-[1px] ${i === 4 ? 'h-2 bg-slate-300' : 'h-1.5 bg-slate-600'}`}
              />
            ))}
          </div>
          {/* Recessed slot */}
          <div className="hw-fader-slot w-full h-2 rounded-full border border-black/80" />
          {/* Fader cap */}
          <div
            className="hw-fader-cap absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-8 rounded-[4px] border border-slate-600/80 flex items-center justify-center pointer-events-none"
            style={{ left: `${visualRatio * 100}%` }}
          >
            <div className="w-[2px] h-5 bg-white/90 rounded-full" />
          </div>
        </div>
        {formatValue && (
          <span className="font-mono tabular-nums text-[10px] text-slate-400 mt-0.5">
            {formatValue(value)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center select-none p-1 transition-shadow ${
        spotlight ? 'hw-spotlight-ring bg-sky-500/10' : ''
      }`}
    >
      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5 whitespace-nowrap">
        {label}
      </span>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        className="relative w-12 flex justify-center cursor-ns-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
        style={{ height: length }}
      >
        {/* Left & Right hardware scale ticks */}
        <div className="absolute inset-y-2 left-1 flex flex-col justify-between pointer-events-none">
          {tickIndices.map((i) => (
            <span
              key={i}
              className={`h-[1px] ${i === 4 ? 'w-2.5 bg-slate-300' : 'w-1.5 bg-slate-600'}`}
            />
          ))}
        </div>
        <div className="absolute inset-y-2 right-1 flex flex-col justify-between pointer-events-none">
          {tickIndices.map((i) => (
            <span
              key={i}
              className={`h-[1px] ${i === 4 ? 'w-2.5 bg-slate-300' : 'w-1.5 bg-slate-600'}`}
            />
          ))}
        </div>
        {/* Recessed fader track */}
        <div className="hw-fader-slot w-2 h-full rounded-full border border-black/80" />
        {/* Fader Cap */}
        <div
          className="hw-fader-cap absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-5 rounded-[4px] border border-slate-600/80 flex items-center justify-center pointer-events-none"
          style={{ top: `${visualRatio * 100}%` }}
        >
          <div className={`h-[2px] w-6 rounded-full ${accentLine}`} />
        </div>
      </div>
      {formatValue && (
        <span className="font-mono tabular-nums text-[10px] text-slate-300 mt-1.5">
          {formatValue(value)}
        </span>
      )}
    </div>
  );
};
