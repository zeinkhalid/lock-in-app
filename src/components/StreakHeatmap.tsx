import React, { useMemo, useState } from 'react';
import { AppSettings, DayLog, HeatmapFilter } from '../types';
import { formatShortDate, generateHeatmapWeeks, parseDateKey } from '../utils/dates';
import { calculateDayScores, getHeatmapIntensity } from '../utils/scoring';

interface StreakHeatmapProps {
  logs: Record<string, DayLog>;
  settings: AppSettings;
  todayKey: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
}

const FILTER_OPTIONS: { id: HeatmapFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'dev', label: 'Dev' },
  { id: 'diet', label: 'Diet' },
  { id: 'workout', label: 'Workout' },
];

const ALL_SHADES = [
  'bg-[#1F1F23]',
  'bg-[#3F3F46]',
  'bg-[#71717A]',
  'bg-[#A1A1AA]',
  'bg-[#F4F4F5]',
];

function getCellShade(intensity: 0 | 1 | 2 | 3 | 4, filter: HeatmapFilter): string {
  if (filter === 'all') return ALL_SHADES[intensity];
  if (intensity === 0) return 'bg-[#1F1F23]';
  if (filter === 'dev') {
    return intensity === 4
      ? 'bg-[#F4F4F5]'
      : intensity === 3
      ? 'bg-[#F4F4F5]/75'
      : intensity === 2
      ? 'bg-[#F4F4F5]/45'
      : 'bg-[#F4F4F5]/25';
  }
  if (filter === 'diet') {
    return intensity === 4
      ? 'bg-[#A1A1AA]'
      : intensity === 3
      ? 'bg-[#A1A1AA]/75'
      : intensity === 2
      ? 'bg-[#A1A1AA]/45'
      : 'bg-[#A1A1AA]/25';
  }
  // workout
  return intensity === 4
    ? 'bg-[#52525B]'
    : intensity === 3
    ? 'bg-[#52525B]/80'
    : intensity === 2
    ? 'bg-[#52525B]/55'
    : 'bg-[#52525B]/35';
}

export const StreakHeatmap: React.FC<StreakHeatmapProps> = ({
  logs,
  settings,
  todayKey,
  selectedDate,
  onSelectDate,
}) => {
  const [filter, setFilter] = useState<HeatmapFilter>('all');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const weeks = useMemo(() => generateHeatmapWeeks(todayKey, 16), [todayKey]);

  const dateRangeLabel = useMemo(() => {
    const first = parseDateKey(weeks[0][0]);
    const last = parseDateKey(todayKey);
    const startMonth = first.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = last.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    return `${startMonth} – ${endMonth}`;
  }, [weeks, todayKey]);

  const inspectedDate = hoveredDate ?? selectedDate;
  const inspectedInfo = useMemo(() => {
    const log = logs[inspectedDate];
    if (!log) {
      return {
        date: inspectedDate,
        closedCount: 0,
        summary: 'No activity logged yet',
        devClosed: false,
        dietClosed: false,
        workoutClosed: false,
      };
    }
    const scores = calculateDayScores(log, settings);
    const splitStr = scores.workout.breakdown.isRestDay
      ? `Rest (${log.workout.steps.toLocaleString()} steps)`
      : `${log.workout.split} (${scores.workout.breakdown.completedExercises}/${scores.workout.breakdown.totalExercises})`;
    return {
      date: inspectedDate,
      closedCount: scores.closedCount,
      summary: `Dev ${log.dev.minutes}m · Diet ${scores.diet.percent}% · ${splitStr}`,
      devClosed: scores.dev.closed,
      dietClosed: scores.diet.closed,
      workoutClosed: scores.workout.closed,
    };
  }, [inspectedDate, logs, settings]);

  return (
    <article className="h-full stitch-card-hero p-6 flex flex-col justify-between gap-4 relative">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
            Consistency
          </h2>
          <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93]">
            Last 16 weeks
          </span>
        </div>

        {/* Pill Segmented Filter */}
        <div
          role="tablist"
          aria-label="Consistency filter"
          className="inline-flex items-center p-1 rounded-full bg-[#1C1C21] border border-[#222228] gap-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#26262C] text-[#F2F2F4]'
                    : 'text-[#B0B0B8] hover:text-[#F2F2F4]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Heatmap Matrix + Frosted Dark Glass Popover */}
      <div className="relative flex flex-col gap-3 my-auto">
        <div className="overflow-x-auto pb-0.5">
          <div className="flex items-start gap-3 min-w-[330px]">
            {/* Day-of-week labels */}
            <div className="flex flex-col justify-between h-[126px] py-1 text-right shrink-0">
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">Mon</span>
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">Wed</span>
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">Fri</span>
            </div>

            {/* 16x7 Grid */}
            <div
              className="grid gap-1.5 flex-1"
              style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
            >
              {Array.from({ length: 7 }).map((_, rowIdx) =>
                weeks.map((week) => {
                  const dateKey = week[rowIdx];
                  const isFuture = dateKey > todayKey;
                  const isSelected = dateKey === selectedDate;
                  const intensity = isFuture
                    ? 0
                    : getHeatmapIntensity(logs[dateKey], settings, filter);

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      disabled={isFuture}
                      onClick={() => !isFuture && onSelectDate(dateKey)}
                      onMouseEnter={() => !isFuture && setHoveredDate(dateKey)}
                      onMouseLeave={() => setHoveredDate(null)}
                      aria-label={`${formatShortDate(dateKey)}`}
                      className={`heatmap-cell w-full aspect-square rounded-[4px] focus:outline-none ${
                        isFuture
                          ? 'bg-[#1F1F23]/40 opacity-30 cursor-default'
                          : `${getCellShade(intensity, filter)} cursor-pointer`
                      } ${isSelected ? 'ring-1 ring-[#F2F2F4]' : ''}`}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Frosted Dark Glass Popover */}
        <div className="self-stretch sm:self-end rounded-[16px] bg-[#1C1C21]/85 backdrop-blur-xl border border-[#222228] px-4 py-3 flex items-center justify-between gap-6">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[12px] leading-[16px] font-medium text-[#F2F2F4] truncate">
              {formatShortDate(inspectedInfo.date)} · {inspectedInfo.closedCount}/3 Rings Closed
            </span>
            <span className="text-[12px] leading-[16px] tabular-nums text-[#B0B0B8] truncate">
              {inspectedInfo.summary}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                inspectedInfo.devClosed ? 'bg-[#F4F4F5]' : 'bg-[#26262C]'
              }`}
            />
            <span
              className={`w-2 h-2 rounded-full ${
                inspectedInfo.dietClosed ? 'bg-[#A1A1AA]' : 'bg-[#26262C]'
              }`}
            />
            <span
              className={`w-2 h-2 rounded-full ${
                inspectedInfo.workoutClosed ? 'bg-[#52525B]' : 'bg-[#26262C]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Legend */}
      <footer className="flex items-center justify-between gap-3">
        <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
          {dateRangeLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">0/3</span>
          {ALL_SHADES.map((cls, idx) => (
            <span key={idx} className={`w-3 h-3 rounded-[4px] ${cls}`} />
          ))}
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">3/3</span>
        </div>
      </footer>
    </article>
  );
};
