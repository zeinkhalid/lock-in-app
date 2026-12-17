import React, { useEffect, useState } from 'react';
import { WeightTrendStats } from '../types';

interface WeightTrendCardProps {
  weightKg: number | null;
  trend: WeightTrendStats;
  onChangeWeight: (kg: number | null) => void;
}

export const WeightTrendCard: React.FC<WeightTrendCardProps> = ({
  weightKg,
  trend,
  onChangeWeight,
}) => {
  const [draft, setDraft] = useState<string>(weightKg !== null ? String(weightKg) : '');

  useEffect(() => {
    setDraft(weightKg !== null ? String(weightKg) : '');
  }, [weightKg]);

  const commitWeight = (val: string) => {
    const trimmed = val.trim();
    if (trimmed === '') {
      onChangeWeight(null);
      return;
    }
    const parsed = parseFloat(trimmed);
    if (!isNaN(parsed) && parsed >= 25 && parsed <= 300) {
      onChangeWeight(Math.round(parsed * 10) / 10);
    }
  };

  // 14-day sparkline points (matching Stitch proportions)
  const points = trend.sparkline.slice(-14);
  const width = 220;
  const height = 52;
  const padX = 4;
  const padY = 8;

  let linePts = '';
  let areaD = '';
  let lastCoord: { x: number; y: number } | null = null;

  if (points.length >= 2) {
    const vals = points.map((p) => p.kg);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const range = Math.max(0.4, maxV - minV);

    const coords = points.map((p, i) => {
      const x = padX + (i / (points.length - 1)) * (width - padX * 2);
      const y = height - padY - ((p.kg - minV) / range) * (height - padY * 2);
      return { x, y };
    });

    linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const pathMove = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    areaD = `${pathMove} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;
    lastCoord = coords[coords.length - 1];
  } else if (points.length === 1) {
    lastCoord = { x: width / 2, y: height / 2 };
  }

  const delta = trend.weeklyDeltaKg;
  const deltaText =
    delta === null
      ? '-- kg'
      : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`;

  const rangeText =
    points.length >= 2
      ? `${points[0].kg.toFixed(1)} -> ${points[points.length - 1].kg.toFixed(1)}`
      : points.length === 1
      ? `${points[0].kg.toFixed(1)} kg`
      : '--';

  return (
    <article className="h-full stitch-card-hero p-6 flex flex-col justify-between gap-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <svg
            className="w-4 h-4 text-[#B0B0B8] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M8 10a4 4 0 0 1 8 0" />
            <line x1="12" y1="10" x2="14" y2="7" />
          </svg>
          <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
            Weight
          </h2>
        </div>

        <span className="inline-flex items-center rounded-full bg-[#1F1F23] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#A1A1AA]">
          {deltaText}
        </span>
      </header>

      <div className="flex flex-col gap-1 my-auto">
        <label htmlFor="weight-input" className="sr-only">
          Today&apos;s weight in kilograms
        </label>
        <div className="flex items-center gap-2">
          <input
            id="weight-input"
            type="number"
            step="0.1"
            inputMode="decimal"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              commitWeight(e.target.value);
            }}
            placeholder="--.-"
            aria-label="Today's weight in kg"
            className="w-24 bg-[#1C1C21] border border-[#222228] rounded-[16px] px-3 py-1 text-[24px] leading-[30px] tracking-[-0.48px] font-semibold tabular-nums text-[#F2F2F4] placeholder:text-[#52525B] focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
          />
          <span className="text-[14px] leading-[18px] font-medium text-[#8A8A93]">kg</span>
        </div>
        <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93]">
          7-day avg: {trend.sevenDayAvg !== null ? `${trend.sevenDayAvg.toFixed(1)} kg` : '--'}
        </span>
      </div>

      {/* 14-day Minimalist Sparkline */}
      <div className="flex flex-col gap-1">
        {points.length >= 2 ? (
          <svg
            className="w-full h-14 overflow-visible"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            aria-label="14-day weight trend sparkline"
          >
            <defs>
              <linearGradient id="weight-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A1A1AA" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#A1A1AA" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={areaD} fill="url(#weight-grad)" />
            <polyline
              fill="none"
              stroke="#A1A1AA"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePts}
            />
            {lastCoord && <circle cx={lastCoord.x} cy={lastCoord.y} r="3" fill="#A1A1AA" />}
          </svg>
        ) : (
          <div className="h-14 flex items-center justify-center rounded-[12px] bg-[#1C1C21]/60 border border-[#222228] text-[12px] text-[#8A8A93] tabular-nums">
            {points.length === 1
              ? `1 weigh-in (${points[0].kg.toFixed(1)} kg)`
              : 'Log daily kg to plot trend'}
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">14d trend</span>
          <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93]">
            {rangeText}
          </span>
        </div>
      </div>
    </article>
  );
};
