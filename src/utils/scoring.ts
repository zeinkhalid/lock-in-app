import {
  AppSettings,
  DayLog,
  DaySummaryScores,
  DietBreakdown,
  HeatmapFilter,
  LastLiftRecord,
  WeeklyRollup,
  WeightTrendStats,
  WorkoutBreakdown,
} from '../types';
import { getWeekDates, shiftDateKey } from './dates';
import { createEmptyDayLog } from './storage';

export function calculateDietBreakdown(
  diet: DayLog['diet'],
  settings: AppSettings
): DietBreakdown {
  // 40% Calories sweet spot:
  // 1,500–1,900 kcal = full (40)
  // 1,901–2,100 = half (20)
  // 1,200–1,499 = half (20)
  // >2,100 or <1,200 (or unlogged) = 0
  let caloriesPoints = 0;
  let caloriesStatus: DietBreakdown['caloriesStatus'] = 'unlogged';

  if (diet.calories !== null && diet.calories > 0) {
    if (diet.calories >= 1500 && diet.calories <= 1900) {
      caloriesPoints = 40;
      caloriesStatus = 'sweet-spot';
    } else if (
      (diet.calories >= 1901 && diet.calories <= 2100) ||
      (diet.calories >= 1200 && diet.calories <= 1499)
    ) {
      caloriesPoints = 20;
      caloriesStatus = 'half';
    } else {
      caloriesPoints = 0;
      caloriesStatus = 'zero';
    }
  }

  // 40% Protein target (default 140g, editable)
  const proteinVal = diet.protein ?? 0;
  const proteinRatio =
    settings.proteinTargetGrams > 0
      ? Math.min(1, Math.max(0, proteinVal / settings.proteinTargetGrams))
      : 0;
  const proteinPoints = Math.round(proteinRatio * 40 * 10) / 10;

  // 20% Ate Clean (Clean / Mostly Clean / Dirty)
  const cleanPoints =
    diet.cleanLevel === 'clean' ? 20 : diet.cleanLevel === 'mostly' ? 10 : 0;

  const total = Math.min(100, Math.round(caloriesPoints + proteinPoints + cleanPoints));

  return {
    caloriesPoints,
    caloriesStatus,
    proteinPoints: Math.round(proteinPoints),
    cleanPoints,
    total,
    closed: total >= 85,
  };
}

export function calculateWorkoutBreakdown(
  workout: DayLog['workout'],
  settings: AppSettings
): WorkoutBreakdown {
  const isRestDay = workout.split === 'Rest';
  const stepsRatio =
    settings.stepsTarget > 0
      ? Math.min(1, Math.max(0, workout.steps / settings.stepsTarget))
      : 0;

  if (isRestDay) {
    const stepsPoints = Math.round(stepsRatio * 100);
    return {
      isRestDay: true,
      checklistPoints: 0,
      completedExercises: 0,
      totalExercises: 0,
      stepsPoints,
      gymMinutesPoints: 0,
      total: Math.min(100, stepsPoints),
      closed: workout.steps >= settings.stepsTarget,
    };
  }

  const totalExercises = workout.exercises.length;
  const completedExercises = workout.exercises.filter((e) => e.done).length;
  const checklistRatio = totalExercises > 0 ? completedExercises / totalExercises : 0;
  const checklistPoints = checklistRatio * 50;

  const stepsPoints = stepsRatio * 30;

  const gymRatio =
    settings.gymTargetMinutes > 0
      ? Math.min(1, Math.max(0, workout.gymMinutes / settings.gymTargetMinutes))
      : 0;
  const gymMinutesPoints = gymRatio * 20;

  const rawTotal = checklistPoints + stepsPoints + gymMinutesPoints;
  const total = Math.min(100, Math.round(rawTotal));

  return {
    isRestDay: false,
    checklistPoints: Math.round(checklistPoints),
    completedExercises,
    totalExercises,
    stepsPoints: Math.round(stepsPoints),
    gymMinutesPoints: Math.round(gymMinutesPoints),
    total,
    closed: rawTotal >= 99.5,
  };
}

export function calculateDayScores(day: DayLog, settings: AppSettings): DaySummaryScores {
  // Dev Ring: 120 mins target
  const devRatio =
    settings.devTargetMinutes > 0
      ? Math.min(1, Math.max(0, day.dev.minutes / settings.devTargetMinutes))
      : 0;
  const devPercent = Math.min(100, Math.round(devRatio * 100));
  const devClosed = day.dev.minutes >= settings.devTargetMinutes;

  // Diet Ring: >= 85% closes
  const dietBreakdown = calculateDietBreakdown(day.diet, settings);

  // Workout Ring: 100% closes
  const workoutBreakdown = calculateWorkoutBreakdown(day.workout, settings);

  const closedCount =
    (devClosed ? 1 : 0) + (dietBreakdown.closed ? 1 : 0) + (workoutBreakdown.closed ? 1 : 0);

  return {
    dev: {
      percent: devPercent,
      closed: devClosed,
      label: 'Dev',
      detail: `${day.dev.minutes} / ${settings.devTargetMinutes}m`,
    },
    diet: {
      percent: dietBreakdown.total,
      closed: dietBreakdown.closed,
      label: 'Diet',
      detail: `${dietBreakdown.total}% (85% to close)`,
      breakdown: dietBreakdown,
    },
    workout: {
      percent: workoutBreakdown.total,
      closed: workoutBreakdown.closed,
      label: 'Workout',
      detail: workoutBreakdown.isRestDay
        ? `${workoutBreakdown.stepsPoints}% · Rest Walk`
        : `${workoutBreakdown.total}% · ${day.workout.split}`,
      breakdown: workoutBreakdown,
    },
    closedCount,
    allClosed: closedCount === 3,
  };
}

export function isFilterClosed(scores: DaySummaryScores, filter: HeatmapFilter): boolean {
  switch (filter) {
    case 'dev':
      return scores.dev.closed;
    case 'diet':
      return scores.diet.closed;
    case 'workout':
      return scores.workout.closed;
    case 'all':
    default:
      return scores.allClosed;
  }
}

export function getHeatmapIntensity(
  day: DayLog | undefined,
  settings: AppSettings,
  filter: HeatmapFilter
): 0 | 1 | 2 | 3 | 4 {
  if (!day) return 0;
  const scores = calculateDayScores(day, settings);

  if (filter === 'all') {
    if (scores.closedCount === 3) return 4;
    if (scores.closedCount === 2) return 3;
    if (scores.closedCount === 1) return 2;
    const anyActivity =
      scores.dev.percent > 0 || scores.diet.percent > 0 || scores.workout.percent > 0;
    return anyActivity ? 1 : 0;
  }

  if (filter === 'dev') {
    if (scores.dev.closed) return 4;
    if (scores.dev.percent >= 65) return 3;
    if (scores.dev.percent >= 30) return 2;
    return scores.dev.percent > 0 ? 1 : 0;
  }

  if (filter === 'diet') {
    if (scores.diet.closed) return 4;
    if (scores.diet.percent >= 60) return 3;
    if (scores.diet.percent >= 30) return 2;
    return scores.diet.percent > 0 ? 1 : 0;
  }

  // workout
  if (scores.workout.closed) return 4;
  if (scores.workout.percent >= 65) return 3;
  if (scores.workout.percent >= 30) return 2;
  return scores.workout.percent > 0 ? 1 : 0;
}

export function calculateStreaks(
  logs: Record<string, DayLog>,
  settings: AppSettings,
  todayKey: string,
  filter: HeatmapFilter
): { current: number; best: number; totalClosed: number } {
  // Current streak: count backwards from today (if today isn't closed yet, allow yesterday to keep streak alive)
  let current = 0;
  const todayLog = logs[todayKey];
  const todayClosed = todayLog
    ? isFilterClosed(calculateDayScores(todayLog, settings), filter)
    : false;

  let cursor = todayClosed ? todayKey : shiftDateKey(todayKey, -1);
  while (true) {
    const log = logs[cursor];
    if (!log) break;
    if (isFilterClosed(calculateDayScores(log, settings), filter)) {
      current++;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }

  // Best streak & total closed across all recorded days
  const sortedKeys = Object.keys(logs).sort();
  let best = 0;
  let run = 0;
  let totalClosed = 0;
  let prevKey: string | null = null;

  for (const key of sortedKeys) {
    const closed = isFilterClosed(calculateDayScores(logs[key], settings), filter);
    if (closed) {
      totalClosed++;
      if (prevKey && shiftDateKey(prevKey, 1) === key) {
        run++;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prevKey = key;
    } else {
      run = 0;
      prevKey = null;
    }
  }

  return { current, best, totalClosed };
}

/**
 * Computes compact weight trend stats anchored at `anchorDate`:
 * - currentKg (on anchorDate)
 * - 7-day rolling average (anchorDate - 6 .. anchorDate)
 * - previous 7-day rolling average (anchorDate - 13 .. anchorDate - 7)
 * - weekly delta (7-day avg - prev 7-day avg)
 * - last 21 days sparkline points
 */
export function calculateWeightTrend(
  logs: Record<string, DayLog>,
  anchorDate: string
): WeightTrendStats {
  const currentKg = logs[anchorDate]?.weightKg ?? null;

  const recent7: number[] = [];
  for (let i = 0; i < 7; i++) {
    const key = shiftDateKey(anchorDate, -i);
    const w = logs[key]?.weightKg;
    if (typeof w === 'number' && w > 0) recent7.push(w);
  }

  const prev7: number[] = [];
  for (let i = 7; i < 14; i++) {
    const key = shiftDateKey(anchorDate, -i);
    const w = logs[key]?.weightKg;
    if (typeof w === 'number' && w > 0) prev7.push(w);
  }

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 100) / 100
      : null;

  const sevenDayAvg = avg(recent7);
  const prevSevenDayAvg = avg(prev7);
  const weeklyDeltaKg =
    sevenDayAvg !== null && prevSevenDayAvg !== null
      ? Math.round((sevenDayAvg - prevSevenDayAvg) * 100) / 100
      : null;

  const sparkline: { date: string; kg: number }[] = [];
  for (let i = 20; i >= 0; i--) {
    const key = shiftDateKey(anchorDate, -i);
    const w = logs[key]?.weightKg;
    if (typeof w === 'number' && w > 0) {
      sparkline.push({ date: key, kg: w });
    }
  }

  const latestPoint = sparkline.length > 0 ? sparkline[sparkline.length - 1] : null;

  return {
    currentKg,
    latestKg: latestPoint?.kg ?? null,
    latestDate: latestPoint?.date ?? null,
    sevenDayAvg,
    prevSevenDayAvg,
    weeklyDeltaKg,
    sparkline,
  };
}

/**
 * Rolls up a full Mon-Sun week starting at `weekStartMonday`.
 */
export function calculateWeeklyRollup(
  logs: Record<string, DayLog>,
  settings: AppSettings,
  weekStartMonday: string
): WeeklyRollup {
  const weekDates = getWeekDates(weekStartMonday);
  const prevWeekDates = getWeekDates(shiftDateKey(weekStartMonday, -7));

  const days = weekDates.map((date) => {
    const log = logs[date] ?? createEmptyDayLog(date, settings);
    const scores = calculateDayScores(log, settings);
    return { date, log, scores };
  });

  const weights = days
    .map((d) => d.log.weightKg)
    .filter((w): w is number => typeof w === 'number' && w > 0);

  const prevWeights = prevWeekDates
    .map((date) => logs[date]?.weightKg)
    .filter((w): w is number => typeof w === 'number' && w > 0);

  const avgNum = (arr: number[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 100) / 100
      : null;

  const avgWeightKg = avgNum(weights);
  const prevWeekAvgWeightKg = avgNum(prevWeights);
  const weightDeltaKg =
    avgWeightKg !== null && prevWeekAvgWeightKg !== null
      ? Math.round((avgWeightKg - prevWeekAvgWeightKg) * 100) / 100
      : null;

  const loggedCalDays = days.filter(
    (d) => d.log.diet.calories !== null && d.log.diet.calories > 0
  );
  const avgCalories =
    loggedCalDays.length > 0
      ? Math.round(
          loggedCalDays.reduce((s, d) => s + (d.log.diet.calories ?? 0), 0) /
            loggedCalDays.length
        )
      : null;

  const loggedProDays = days.filter(
    (d) => d.log.diet.protein !== null && d.log.diet.protein > 0
  );
  const avgProtein =
    loggedProDays.length > 0
      ? Math.round(
          loggedProDays.reduce((s, d) => s + (d.log.diet.protein ?? 0), 0) /
            loggedProDays.length
        )
      : null;

  const totalDevMinutes = days.reduce((s, d) => s + d.log.dev.minutes, 0);
  const devTopics = days.flatMap((d) =>
    d.log.dev.topics.map((t) => ({
      date: d.date,
      title: t.title,
      tag: t.tag,
    }))
  );

  const gymDays = days.filter((d) => d.log.workout.split !== 'Rest');
  const gymDaysScheduled = gymDays.length;
  const gymDaysClosed = gymDays.filter((d) => d.scores.workout.closed).length;
  const totalExercisesCompleted = gymDays.reduce(
    (s, d) => s + d.scores.workout.breakdown.completedExercises,
    0
  );
  const totalExercisesScheduled = gymDays.reduce(
    (s, d) => s + d.scores.workout.breakdown.totalExercises,
    0
  );

  const daysWithSteps = days.filter((d) => d.log.workout.steps > 0);
  const avgSteps =
    daysWithSteps.length > 0
      ? Math.round(
          daysWithSteps.reduce((s, d) => s + d.log.workout.steps, 0) /
            daysWithSteps.length
        )
      : 0;

  const sleepVals = days
    .map((d) => d.log.sleepHours)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const avgSleepHours =
    sleepVals.length > 0
      ? Math.round((sleepVals.reduce((s, v) => s + v, 0) / sleepVals.length) * 10) / 10
      : null;

  const waterVals = days
    .map((d) => d.log.waterLiters)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const avgWaterLiters =
    waterVals.length > 0
      ? Math.round((waterVals.reduce((s, v) => s + v, 0) / waterVals.length) * 10) / 10
      : null;

  const avgDevPercent = Math.round(
    days.reduce((s, d) => s + d.scores.dev.percent, 0) / days.length
  );
  const avgDietPercent = Math.round(
    days.reduce((s, d) => s + d.scores.diet.percent, 0) / days.length
  );
  const avgWorkoutPercent = Math.round(
    days.reduce((s, d) => s + d.scores.workout.percent, 0) / days.length
  );

  const totalRingsClosed = days.reduce((s, d) => s + d.scores.closedCount, 0);
  const perfectDays = days.filter((d) => d.scores.allClosed).length;

  return {
    weekStart: weekDates[0],
    weekEnd: weekDates[6],
    days,
    avgWeightKg,
    prevWeekAvgWeightKg,
    weightDeltaKg,
    avgCalories,
    avgProtein,
    dietDaysLogged: loggedCalDays.length,
    totalDevMinutes,
    devTopics,
    gymDaysScheduled,
    gymDaysClosed,
    totalExercisesCompleted,
    totalExercisesScheduled,
    avgSteps,
    avgSleepHours,
    avgWaterLiters,
    avgDevPercent,
    avgDietPercent,
    avgWorkoutPercent,
    totalRingsClosed,
    perfectDays,
  };
}

/**
 * Looks up the most recent logged top set (weightKg x reps) prior to `beforeDateKey`
 * for every exercise, keyed by both exercise id and lowercase exercise name.
 */
export function getLastSessionLifts(
  logs: Record<string, DayLog>,
  beforeDateKey: string
): Record<string, LastLiftRecord> {
  const result: Record<string, LastLiftRecord> = {};
  const priorDates = Object.keys(logs)
    .filter((d) => d < beforeDateKey)
    .sort()
    .reverse();

  for (const date of priorDates) {
    const exercises = logs[date]?.workout?.exercises ?? [];
    for (const ex of exercises) {
      if (
        typeof ex.weightKg === 'number' &&
        ex.weightKg > 0 &&
        typeof ex.reps === 'number' &&
        ex.reps > 0
      ) {
        const record: LastLiftRecord = {
          date,
          weightKg: ex.weightKg,
          reps: ex.reps,
        };
        if (!result[ex.id]) {
          result[ex.id] = record;
        }
        const nameKey = `name:${ex.name.trim().toLowerCase()}`;
        if (!result[nameKey]) {
          result[nameKey] = record;
        }
      }
    }
  }

  return result;
}
