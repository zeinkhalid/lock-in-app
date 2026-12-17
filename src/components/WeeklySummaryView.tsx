import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Droplet,
  Dumbbell,
  Loader2,
  Moon,
  Scale,
  Share,
  Utensils,
} from 'lucide-react';
import { AppSettings, DayLog, WeeklyVerdict } from '../types';
import {
  formatShortDate,
  getMondayOfWeek,
  getWeekdayLabel,
  shiftDateKey,
} from '../utils/dates';
import { calculateWeeklyRollup } from '../utils/scoring';
import { judgeWeekWithGemini } from '../utils/judge';
import { exportWeeklyReceiptPng } from '../utils/receiptExport';

interface WeeklySummaryViewProps {
  logs: Record<string, DayLog>;
  settings: AppSettings;
  todayKey: string;
  weeklyVerdicts: Record<string, WeeklyVerdict>;
  onSaveWeeklyVerdict: (key: string, verdict: WeeklyVerdict) => void;
  onSelectDay: (dateKey: string) => void;
}

export const WeeklySummaryView: React.FC<WeeklySummaryViewProps> = ({
  logs,
  settings,
  todayKey,
  weeklyVerdicts,
  onSaveWeeklyVerdict,
  onSelectDay,
}) => {
  const currentWeekMonday = useMemo(() => getMondayOfWeek(todayKey), [todayKey]);
  const [weekMonday, setWeekMonday] = useState<string>(currentWeekMonday);
  const [toxicMode, setToxicMode] = useState<boolean>(
    settings.aiIntensity === 'toxic-prank'
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const rollup = useMemo(
    () => calculateWeeklyRollup(logs, settings, weekMonday),
    [logs, settings, weekMonday]
  );

  const verdictCacheKey = `${weekMonday}:${toxicMode ? 'toxic' : 'coach'}`;
  const activeVerdict = weeklyVerdicts[verdictCacheKey] ?? null;

  const isCurrentWeek = weekMonday === currentWeekMonday;
  const devHours = (rollup.totalDevMinutes / 60).toFixed(1);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const verdict = await judgeWeekWithGemini(rollup, settings, toxicMode);
      onSaveWeeklyVerdict(verdictCacheKey, verdict);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Week Header + Navigator + Export Receipt */}
      <div className="stitch-card px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[12px] font-medium text-[#8A8A93]">
            Weekly Performance Rollup
          </span>
          <h2 className="text-[20px] leading-[26px] tracking-[-0.4px] font-semibold text-[#F2F2F4] mt-0.5 tabular-nums">
            {formatShortDate(rollup.weekStart)} — {formatShortDate(rollup.weekEnd)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full bg-[#1C1C21] border border-[#222228] p-1 gap-1">
            <button
              type="button"
              onClick={() => setWeekMonday((w) => shiftDateKey(w, -7))}
              className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F2F2F4] hover:bg-[#26262C] transition-colors cursor-pointer"
              title="Previous week"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.6} />
            </button>
            <span className="px-2.5 text-[12px] text-[#B0B0B8]">
              {isCurrentWeek ? 'Current Week' : 'Archive'}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = shiftDateKey(weekMonday, 7);
                if (next <= currentWeekMonday) setWeekMonday(next);
              }}
              disabled={isCurrentWeek}
              className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F2F2F4] hover:bg-[#26262C] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              title="Next week"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          {!isCurrentWeek && (
            <button
              type="button"
              onClick={() => setWeekMonday(currentWeekMonday)}
              className="px-3.5 py-2 rounded-full bg-[#1C1C21] border border-[#222228] hover:bg-[#26262C] text-[12px] font-medium text-[#F2F2F4] cursor-pointer"
            >
              This Week
            </button>
          )}

          <button
            type="button"
            onClick={() => exportWeeklyReceiptPng(rollup, settings, activeVerdict)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F2F2F4] hover:bg-[#B0B0B8] text-[#0B0B0D] text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Share className="w-3.5 h-3.5" strokeWidth={1.6} />
            Export Weekly Receipt
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stitch-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[#8A8A93]">
            <span className="text-[12px] font-medium">7-Day Weight</span>
            <Scale className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-[24px] leading-[30px] font-semibold text-[#F2F2F4] tabular-nums">
              {rollup.avgWeightKg !== null ? `${rollup.avgWeightKg.toFixed(1)} kg` : '--.- kg'}
            </div>
            <div className="mt-1 text-[12px] text-[#A1A1AA] tabular-nums">
              {rollup.weightDeltaKg === null
                ? 'No prior week delta'
                : `${rollup.weightDeltaKg > 0 ? '+' : ''}${rollup.weightDeltaKg.toFixed(2)} kg vs prev wk`}
            </div>
          </div>
        </div>

        <div className="stitch-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[#8A8A93]">
            <span className="text-[12px] font-medium">Cut Nutrition</span>
            <Utensils className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-[24px] leading-[30px] font-semibold text-[#A1A1AA] tabular-nums">
              {rollup.avgCalories !== null ? `${rollup.avgCalories.toLocaleString()}` : '--'}
              <span className="text-[12px] text-[#8A8A93] ml-1">kcal/d</span>
            </div>
            <div className="mt-1 text-[12px] text-[#B0B0B8] tabular-nums">
              Protein: {rollup.avgProtein !== null ? `${rollup.avgProtein}g` : '--'} ({rollup.dietDaysLogged}/7)
            </div>
          </div>
        </div>

        <div className="stitch-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[#8A8A93]">
            <span className="text-[12px] font-medium">Dev Output</span>
            <Code2 className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-[24px] leading-[30px] font-semibold text-[#F4F4F5] tabular-nums">
              {devHours}
              <span className="text-[12px] text-[#8A8A93] ml-1">hrs</span>
            </div>
            <div className="mt-1 text-[12px] text-[#B0B0B8] tabular-nums">
              {rollup.devTopics.length} topics completed
            </div>
          </div>
        </div>

        <div className="stitch-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[#8A8A93]">
            <span className="text-[12px] font-medium">Split & Steps</span>
            <Dumbbell className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-[24px] leading-[30px] font-semibold text-[#F2F2F4] tabular-nums">
              {rollup.gymDaysClosed}/{rollup.gymDaysScheduled}
              <span className="text-[12px] text-[#8A8A93] ml-1.5">gym days</span>
            </div>
            <div className="mt-1 text-[12px] text-[#B0B0B8] tabular-nums">
              {rollup.totalExercisesCompleted}/{rollup.totalExercisesScheduled} lifts ·{' '}
              {rollup.avgSteps.toLocaleString()} steps
            </div>
          </div>
        </div>
      </div>

      {/* Sleep & Water Recovery Strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#141417] border border-[#222228] px-3.5 py-1.5 text-[12px] tabular-nums text-[#F2F2F4]">
          <Moon className="w-3.5 h-3.5 text-[#F4F4F5]" strokeWidth={1.5} />
          Avg Sleep · {rollup.avgSleepHours !== null ? `${rollup.avgSleepHours.toFixed(1)}h` : '--'}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#141417] border border-[#222228] px-3.5 py-1.5 text-[12px] tabular-nums text-[#F2F2F4]">
          <Droplet className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
          Avg Water · {rollup.avgWaterLiters !== null ? `${rollup.avgWaterLiters.toFixed(1)}L` : '--'}
        </span>
      </div>

      {/* Main Split: 7-Day Ledger (7) + AI Weekly Review (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="stitch-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-medium text-[#F2F2F4]">
                7-Day Execution Ledger
              </h3>
              <span className="text-[12px] text-[#8A8A93] tabular-nums">
                {rollup.totalRingsClosed}/21 rings · {rollup.perfectDays}/7 perfect
              </span>
            </div>

            <div className="overflow-x-auto stitch-inset">
              <table className="w-full min-w-[520px] text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-medium text-[#8A8A93] border-b border-[#222228]">
                    <th className="py-2.5 px-3.5">Day</th>
                    <th className="py-2.5 px-3.5">Split</th>
                    <th className="py-2.5 px-3.5 text-right">Dev</th>
                    <th className="py-2.5 px-3.5 text-right">Diet</th>
                    <th className="py-2.5 px-3.5 text-right">Workout</th>
                    <th className="py-2.5 px-3.5 text-right">Weight</th>
                    <th className="py-2.5 px-3.5 text-right">Rings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222228] text-[12px] tabular-nums">
                  {rollup.days.map(({ date, log, scores }) => {
                    const isFuture = date > todayKey;
                    return (
                      <tr
                        key={date}
                        onClick={() => !isFuture && onSelectDay(date)}
                        className={`transition-colors ${
                          isFuture
                            ? 'opacity-35 cursor-default'
                            : 'hover:bg-[#26262C]/50 cursor-pointer'
                        }`}
                      >
                        <td className="py-2.5 px-3.5 text-[#F2F2F4] font-medium">
                          {getWeekdayLabel(date).slice(0, 3)}{' '}
                          <span className="text-[#8A8A93] font-normal ml-1">{date.slice(5)}</span>
                        </td>
                        <td className="py-2.5 px-3.5 text-[#B0B0B8]">{log.workout.split}</td>
                        <td
                          className={`py-2.5 px-3.5 text-right ${
                            scores.dev.closed ? 'text-[#F4F4F5]' : 'text-[#8A8A93]'
                          }`}
                        >
                          {scores.dev.percent}%
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right ${
                            scores.diet.closed ? 'text-[#A1A1AA]' : 'text-[#8A8A93]'
                          }`}
                        >
                          {scores.diet.percent}%
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right ${
                            scores.workout.closed ? 'text-[#F2F2F4]' : 'text-[#8A8A93]'
                          }`}
                        >
                          {scores.workout.percent}%
                        </td>
                        <td className="py-2.5 px-3.5 text-right text-[#B0B0B8]">
                          {log.weightKg !== null ? `${log.weightKg.toFixed(1)}` : '--'}
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              scores.allClosed
                                ? 'bg-[#F2F2F4] text-[#0B0B0D]'
                                : 'bg-[#141417] text-[#8A8A93]'
                            }`}
                          >
                            {scores.closedCount}/3
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="stitch-card p-6">
            <h3 className="text-[15px] font-medium text-[#F2F2F4] mb-3">
              Dev Topics Shipped ({rollup.devTopics.length})
            </h3>
            {rollup.devTopics.length === 0 ? (
              <p className="text-[13px] text-[#8A8A93]">
                No dev topics logged during this week.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {rollup.devTopics.map((t, idx) => (
                  <span
                    key={`${t.date}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1C21] border border-[#222228] px-3 py-1 text-[12px] text-[#F2F2F4]"
                  >
                    <span>{t.title}</span>
                    {t.tag && <span className="text-[#8A8A93]">#{t.tag}</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: AI Weekly Review & Cut Advice */}
        <div className="lg:col-span-5 stitch-card p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-medium text-[#F2F2F4]">
              Weekly Review & Cut Advice
            </h3>

            <button
              type="button"
              onClick={() => setToxicMode((m) => !m)}
              className="inline-flex items-center gap-2 cursor-pointer"
            >
              <span className="text-[12px] font-medium text-[#B0B0B8]">Toxic Mode</span>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center border border-[#222228] ${
                  toxicMode ? 'bg-[#F2F2F4]' : 'bg-[#1C1C21]'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full transition-transform ${
                    toxicMode
                      ? 'translate-x-4 bg-[#0B0B0D]'
                      : 'translate-x-0 bg-[#8A8A93]'
                  }`}
                />
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full py-2.5 rounded-full bg-[#F2F2F4] hover:bg-[#B0B0B8] text-[#0B0B0D] text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isGenerating && <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.8} />}
            <span>
              {isGenerating
                ? 'Auditing Week...'
                : activeVerdict
                ? 'Regenerate Weekly Review'
                : 'Generate Weekly Review'}
            </span>
          </button>

          {activeVerdict ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#F2F2F4]">{activeVerdict.headline}</span>
                <span className="text-[#8A8A93]">
                  {activeVerdict.source === 'gemini' ? 'Gemini' : 'Offline'} ·{' '}
                  {activeVerdict.generatedAt}
                </span>
              </div>

              <div className="stitch-inset p-4 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A8A93]">
                  Performance Audit
                </div>
                <p className="text-[14px] leading-[21px] text-[#F2F2F4] whitespace-pre-line">
                  {activeVerdict.performanceSummary}
                </p>
              </div>

              <div className="stitch-inset p-4 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A8A93]">
                  Cut Calibration & Advice
                </div>
                <p className="text-[14px] leading-[21px] text-[#B0B0B8] whitespace-pre-line">
                  {activeVerdict.cutAdvice}
                </p>
              </div>
            </div>
          ) : (
            <div className="stitch-inset p-6 text-center space-y-1.5">
              <div className="text-[13px] font-medium text-[#B0B0B8]">
                Ready to audit this week
              </div>
              <p className="text-[12px] text-[#8A8A93]">
                Generates a 7-day execution review and 1,800 kcal cut adjustment advice based on
                your weight delta, macros, sleep, and water.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
