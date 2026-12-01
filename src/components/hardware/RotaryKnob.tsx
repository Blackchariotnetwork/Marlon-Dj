import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  unit?: string;
  size?: number;
  accentColor?: 'sky' | 'amber' | 'emerald' | 'neutral';
  spotlight?: boolean;
  onChange: (val: number) => void;
  formatValue?: (val: number) => string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue = 0,
  unit = '',
  size = 46,
  accentColor = 'sky',
  spotlight = false,
  onChange,
  formatValue,
}) => {
  const dragStartRef = useRef<{ y: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -135 + norm * 270;

  const zeroNorm = (defaultValue - min) / (max - min);
  const isCentered = Math.abs(value - defaultValue) < (max - min) * 0.025;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, startVal: value };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dy = dragStartRef.current.y - e.clientY;
    const range = max - min;
    let next = dragStartRef.current.startVal + (dy / 130) * range;
    next = Math.max(min, Math.min(max, next));

    // Gentle center detent snap
    if (Math.abs(next - defaultValue) < range * 0.03) {
      next = defaultValue;
    }
    onChange(Number(next.toFixed(2)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      dragStartRef.current = null;
      setDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = (max - min) * 0.04;
    const next = Math.max(min, Math.min(max, value + (e.deltaY < 0 ? step : -step)));
    onChange(Number(next.toFixed(2)));
  };

  const ringStroke =
    accentColor === 'amber'
      ? '#F59E0B'
      : accentColor === 'emerald'
      ? '#10B981'
      : accentColor === 'neutral'
      ? '#94A3B8'
      : '#38BDF8';

  const displayText = formatValue
    ? formatValue(value)
    : `${value > 0 && min < 0 ? '+' : ''}${value.toFixed(1)}${unit}`;

  // Tick marks around -135 to +135 deg
  const ticks = [-135, -90, -45, 0, 45, 90, 135];

  return (
    <div
      className={`flex flex-col items-center select-none p-1 transition-shadow ${
        spotlight ? 'hw-spotlight-ring bg-sky-500/10' : ''
      }`}
    >
      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mb-1 whitespace-nowrap">
        {label}
      </span>
      <div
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
        onWheel={handleWheel}
        onKeyDown={(e) => {
          const step = (max - min) * 0.05;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(max, Number((value + step).toFixed(2))));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(min, Number((value - step).toFixed(2))));
          } else if (e.key === 'Home') {
            e.preventDefault();
            onChange(defaultValue);
          }
        }}
        title={`${label}: ${displayText} (Drag or double-click to reset)`}
        className="relative flex items-center justify-center cursor-ns-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-full"
        style={{ width: size + 16, height: size + 16 }}
      >
        {/* Calibrated Tick Collar SVG */}
        <svg
          width={size + 16}
          height={size + 16}
          viewBox="0 0 64 64"
          className="absolute inset-0 pointer-events-none"
        >
          {ticks.map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const r1 = 27;
            const r2 = deg === 0 ? 31 : 30;
            const x1 = 32 + Math.cos(rad) * r1;
            const y1 = 32 + Math.sin(rad) * r1;
            const x2 = 32 + Math.cos(rad) * r2;
            const y2 = 32 + Math.sin(rad) * r2;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={deg === 0 ? '#E2E8F0' : '#475569'}
                strokeWidth={deg === 0 ? 1.8 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
          {/* Active arc indicator */}
          <circle
            cx="32"
            cy="32"
            r="24.5"
            fill="none"
            stroke={isCentered && zeroNorm > 0.1 && zeroNorm < 0.9 ? 'rgba(255,255,255,0.06)' : ringStroke}
            strokeOpacity={dragging ? 0.85 : 0.45}
            strokeWidth="1.5"
          />
        </svg>

        {/* Machined Aluminum Knob Cap */}
        <div
          className="hw-knob-cap rounded-full relative border border-slate-700/80"
          style={{
            width: size,
            height: size,
            transform: `rotate(${angle}deg)`,
          }}
        >
          {/* Inner knurled rim */}
          <div className="absolute inset-[4px] rounded-full border border-white/10" />
          {/* White indicator notch */}
          <div
            className="absolute left-1/2 -translate-x-1/2 top-[3px] w-[3px] h-[11px] rounded-full"
            style={{
              backgroundColor: isCentered ? '#E2E8F0' : ringStroke,
              boxShadow: isCentered ? 'none' : `0 0 6px ${ringStroke}`,
            }}
          />
        </div>
      </div>

      <span className="font-mono tabular-nums text-[10px] text-slate-400 mt-0.5 leading-none">
        {displayText}
      </span>
    </div>
  );
};
