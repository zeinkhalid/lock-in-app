import React, { useMemo, useState } from 'react';
import { Loader2, Share } from 'lucide-react';
import {
  AiIntensity,
  AppSettings,
  DayLog,
  DaySummaryScores,
  WeeklyRollup,
  WeeklyVerdict,
  WeightTrendStats,
} from '../types';
import { formatShortDate } from '../utils/dates';
import { generateFallbackVerdict, generateWeeklyFallbackVerdict } from '../utils/judge';
import { exportWeeklyReceiptPng } from '../utils/receiptExport';

interface DailyJudgeCardProps {
  day: DayLog;
  scores: DaySummaryScores;
  settings: AppSettings;
  weightTrend: WeightTrendStats;
  weeklyRollup: WeeklyRollup;
  weeklyVerdict: WeeklyVerdict | null;
  isJudging: boolean;
  onChangeIntensity: (intensity: AiIntensity) => void;
  onRunJudge: () => void;
}

const INTENSITY_TABS: { id: AiIntensity; label: string }[] = [
  { id: 'direct', label: 'Direct' },
  { id: 'savage', label: 'Savage' },
  { id: 'toxic-prank', label: 'Toxic' },
];

export const DailyJudgeCard: React.FC<DailyJudgeCardProps> = ({
  day,
  scores,
  settings,
  weightTrend,
  weeklyRollup,
  weeklyVerdict,
  isJudging,
  onChangeIntensity,
  onRunJudge,
}) => {
  const [judgeMode, setJudgeMode] = useState<'daily' | 'weekly'>('daily');

  const liveFallback = useMemo(
    () => generateFallbackVerdict(day, scores, settings, weightTrend),
    [day, scores, settings, weightTrend]
  );

  const liveWeeklyFallback = useMemo(
    () =>
      generateWeeklyFallbackVerdict(
        weeklyRollup,
        settings,
        settings.aiIntensity === 'toxic-prank'
      ),
    [weeklyRollup, settings]
  );

  const displayedDaily = day.verdict ?? liveFallback;
  const displayedWeekly = weeklyVerdict ?? liveWeeklyFallback;

  const topicsStr =
    day.dev.topics.length > 0
      ? day.dev.topics
          .slice(0, 3)
          .map((t) => t.title)
          .join(', ')
      : 'No topics';

  const cleanLabel =
    day.diet.cleanLevel === 'clean'
      ? 'Clean'
      : day.diet.cleanLevel === 'mostly'
      ? 'Mostly'
      : day.diet.cleanLevel === 'dirty'
      ? 'Dirty'
      : 'Unlogged';

  const workoutLine = scores.workout.breakdown.isRestDay
    ? `Rest, ${day.workout.steps.toLocaleString()} steps`
    : `${scores.workout.breakdown.completedExercises}/${scores.workout.breakdown.totalExercises} ${day.workout.split}, ${day.workout.steps.toLocaleString()} steps`;

  const devHours = (weeklyRollup.totalDevMinutes / 60).toFixed(1);
  const targetDevHours = ((settings.devTargetMinutes * 7) / 60).toFixed(0);
  const stepsK = `${(weeklyRollup.avgSteps / 1000).toFixed(1)}k`;
  const weightDeltaStr =
    weeklyRollup.weightDeltaKg !== null
      ? `${weeklyRollup.weightDeltaKg > 0 ? '+' : ''}${weeklyRollup.weightDeltaKg.toFixed(1)} kg`
      : '-- kg';

  return (
    <article className="stitch-card p-6 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
              Daily Judge
            </h2>
            <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
              AI Review
            </span>
          </div>

          {/* Secondary Tab Switcher */}
          <div
            role="tablist"
            aria-label="Judge mode"
            className="inline-flex items-center p-1 rounded-full bg-[#1C1C21] border border-[#222228] gap-1"
          >
            <button
              role="tab"
              type="button"
              aria-selected={judgeMode === 'daily'}
              onClick={() => setJudgeMode('daily')}
              className={`px-3 py-1 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
                judgeMode === 'daily'
                  ? 'bg-[#26262C] text-[#F2F2F4]'
                  : 'text-[#B0B0B8] hover:text-[#F2F2F4]'
              }`}
            >
              Daily Verdict
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={judgeMode === 'weekly'}
              onClick={() => setJudgeMode('weekly')}
              className={`px-3 py-1 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
                judgeMode === 'weekly'
                  ? 'bg-[#26262C] text-[#F2F2F4]'
                  : 'text-[#B0B0B8] hover:text-[#F2F2F4]'
              }`}
            >
              Weekly Recap
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* 3-Segment Coach Intensity Pill */}
          <div
            role="tablist"
            aria-label="Coach intensity"
            className="inline-flex items-center p-1 rounded-full bg-[#1C1C21] border border-[#222228] gap-1"
          >
            {INTENSITY_TABS.map((tab) => {
              const active = settings.aiIntensity === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onChangeIntensity(tab.id)}
                  className={`px-3 py-1 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#26262C] text-[#F2F2F4]'
                      : 'text-[#B0B0B8] hover:text-[#F2F2F4]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Export Receipt Secondary Pill */}
          <button
            type="button"
            onClick={() =>
              exportWeeklyReceiptPng(weeklyRollup, settings, displayedWeekly)
            }
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1C1C21] text-[#F2F2F4] border border-[#222228] px-4 py-2 text-[13px] leading-[18px] font-medium transition-colors duration-150 hover:bg-[#26262C] cursor-pointer"
          >
            <Share className="w-3.5 h-3.5 text-[#B0B0B8]" strokeWidth={1.5} />
            <span>Export Receipt</span>
          </button>

          {/* Primary Pill CTA */}
          <button
            type="button"
            onClick={onRunJudge}
            disabled={isJudging}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#F2F2F4] text-[#0B0B0D] px-6 py-2 text-[13px] leading-[18px] font-medium transition-colors duration-150 hover:bg-[#B0B0B8] cursor-pointer disabled:opacity-60"
          >
            {isJudging && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.8} />}
            <span>{isJudging ? 'Judging...' : 'Judge My Day'}</span>
          </button>
        </div>
      </header>

      {/* Structured Daily Verdict Panel */}
      <div
        className={`stitch-inset p-4 flex flex-col gap-3 transition-opacity duration-150 ${
          judgeMode === 'weekly' ? 'opacity-60' : ''
        }`}
      >
        <p className="text-[12px] leading-[16px] tabular-nums text-[#B0B0B8]">
          Dev: {day.dev.minutes}/{settings.devTargetMinutes}m ({topicsStr}) · Diet:{' '}
          {scores.diet.percent}% {cleanLabel} ({(day.diet.calories ?? 0).toLocaleString()} kcal,{' '}
          {Math.round(day.diet.protein ?? 0)}g protein) · Workout: {workoutLine}.
        </p>
        <p className="text-[15px] leading-[24px] tracking-[-0.1px] text-[#F2F2F4] whitespace-pre-line">
          {displayedDaily.verdict}
        </p>
      </div>

      {/* Compact Weekly Recap Preview Strip */}
      <div
        className={`stitch-inset p-4 flex flex-col gap-3 transition-all duration-150 ${
          judgeMode === 'weekly' ? 'ring-1 ring-[#A1A1AA]' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[12px] leading-[16px] font-medium text-[#B0B0B8]">
            Weekly Recap · {formatShortDate(weeklyRollup.weekStart)} –{' '}
            {formatShortDate(weeklyRollup.weekEnd)}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#1F1F23] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#A1A1AA]">
              Weight: {weightDeltaStr}
            </span>
            <span className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#F2F2F4]">
              Avg Diet: {weeklyRollup.avgCalories?.toLocaleString() ?? '--'} kcal
            </span>
            <span className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#F4F4F5]">
              Dev: {devHours} / {targetDevHours}h
            </span>
            <span className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#8A8A93]">
              Workouts: {weeklyRollup.gymDaysClosed}/{weeklyRollup.gymDaysScheduled} · {stepsK}{' '}
              steps
            </span>
          </div>
        </div>
        <p className="text-[14px] leading-[21px] text-[#B0B0B8] whitespace-pre-line">
          {displayedWeekly.performanceSummary}
        </p>
      </div>
    </article>
  );
};
