import React from 'react';
import { Droplet, Minus, Moon } from 'lucide-react';

interface RecoveryPillsProps {
  sleepHours: number | null;
  waterLiters: number | null;
  onChangeSleep: (hrs: number | null) => void;
  onChangeWater: (liters: number | null) => void;
}

export const RecoveryPills: React.FC<RecoveryPillsProps> = ({
  sleepHours,
  waterLiters,
  onChangeSleep,
  onChangeWater,
}) => {
  const stepSleep = (delta: number) => {
    const base = sleepHours === null ? (delta > 0 ? 6.5 : 0) : sleepHours;
    const next = Math.round(Math.max(0, Math.min(14, base + delta)) * 10) / 10;
    onChangeSleep(next === 0 ? null : next);
  };

  const stepWater = (delta: number) => {
    const base = waterLiters ?? 0;
    const next = Math.round(Math.max(0, Math.min(8, base + delta)) * 10) / 10;
    onChangeWater(next === 0 ? null : next);
  };

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 px-1">
      <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
        End-of-Day Check-In
      </span>

      <div className="flex items-center gap-2">
        {/* Sleep Pill */}
        <div className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] overflow-hidden">
          <button
            type="button"
            onClick={() => stepSleep(0.5)}
            title="Tap to add +0.5h sleep"
            className="inline-flex items-center gap-2 px-3 py-1.5 text-[12px] leading-[16px] tabular-nums text-[#F2F2F4] transition-colors duration-150 hover:bg-[#1C1C21] cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5 text-[#F4F4F5]" strokeWidth={1.5} />
            <span>
              Sleep · {sleepHours !== null ? `${sleepHours.toFixed(1)}h` : '--'}
            </span>
          </button>
          {sleepHours !== null && (
            <button
              type="button"
              onClick={() => stepSleep(-0.5)}
              aria-label="Decrease sleep"
              className="px-2 py-1.5 border-l border-[#222228] text-[#8A8A93] hover:text-[#F2F2F4] hover:bg-[#1C1C21] transition-colors cursor-pointer"
            >
              <Minus className="w-3 h-3" strokeWidth={1.7} />
            </button>
          )}
        </div>

        {/* Water Pill */}
        <div className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] overflow-hidden">
          <button
            type="button"
            onClick={() => stepWater(0.5)}
            title="Tap to add +0.5L water"
            className="inline-flex items-center gap-2 px-3 py-1.5 text-[12px] leading-[16px] tabular-nums text-[#F2F2F4] transition-colors duration-150 hover:bg-[#1C1C21] cursor-pointer"
          >
            <Droplet className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
            <span>
              Water · {waterLiters !== null ? `${waterLiters.toFixed(1)}L` : '--'}
            </span>
          </button>
          {waterLiters !== null && (
            <button
              type="button"
              onClick={() => stepWater(-0.5)}
              aria-label="Decrease water"
              className="px-2 py-1.5 border-l border-[#222228] text-[#8A8A93] hover:text-[#F2F2F4] hover:bg-[#1C1C21] transition-colors cursor-pointer"
            >
              <Minus className="w-3 h-3" strokeWidth={1.7} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
