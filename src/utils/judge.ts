import { GoogleGenAI } from '@google/genai';
import {
  AppSettings,
  DayLog,
  DaySummaryScores,
  DayVerdict,
  WeeklyRollup,
  WeeklyVerdict,
  WeightTrendStats,
} from '../types';
import { formatReadableDate, formatShortDate } from './dates';

function buildDayReportPrompt(
  day: DayLog,
  scores: DaySummaryScores,
  settings: AppSettings,
  weightTrend: WeightTrendStats
): string {
  const missedExercises = day.workout.exercises
    .filter((e) => !e.done)
    .map((e) => `${e.name} (${e.muscleGroup})`);
  const doneExercises = day.workout.exercises
    .filter((e) => e.done)
    .map((e) => e.name);

  const topicsList =
    day.dev.topics.length > 0
      ? day.dev.topics.map((t) => (t.tag ? `${t.title} [${t.tag}]` : t.title)).join('; ')
      : 'None logged';

  const devShortfall = Math.max(0, settings.devTargetMinutes - day.dev.minutes);
  const proteinShortfall = Math.max(
    0,
    settings.proteinTargetGrams - (day.diet.protein ?? 0)
  );
  const stepsShortfall = Math.max(0, settings.stepsTarget - day.workout.steps);
  const gymShortfall = Math.max(0, settings.gymTargetMinutes - day.workout.gymMinutes);

  const weightLine =
    day.weightKg !== null
      ? `${day.weightKg.toFixed(1)} kg (7-day avg: ${
          weightTrend.sevenDayAvg !== null ? `${weightTrend.sevenDayAvg.toFixed(1)} kg` : 'N/A'
        }, weekly delta: ${
          weightTrend.weeklyDeltaKg !== null
            ? `${weightTrend.weeklyDeltaKg > 0 ? '+' : ''}${weightTrend.weeklyDeltaKg.toFixed(2)} kg`
            : 'N/A'
        })`
      : 'Not logged today';

  const recoveryLine = `Sleep: ${
    day.sleepHours !== null ? `${day.sleepHours.toFixed(1)} hrs` : 'Not logged'
  } | Water: ${day.waterLiters !== null ? `${day.waterLiters.toFixed(1)} L` : 'Not logged'}`;

  return `
DATE: ${formatReadableDate(day.date)}
RINGS CLOSED: ${scores.closedCount}/3 (${scores.allClosed ? 'ALL 3 CLOSED' : 'FAILED TO CLOSE ALL 3'})
BODY WEIGHT: ${weightLine}
RECOVERY: ${recoveryLine}

1. DEV RING: ${scores.dev.percent}% (${scores.dev.closed ? 'CLOSED' : 'MISSED'})
   - Upskilling Minutes: ${day.dev.minutes} / ${settings.devTargetMinutes} mins (short by ${devShortfall} mins)
   - Topics Completed: ${topicsList}

2. DIET RING (1,800 kcal cut, 85%+ closes): ${scores.diet.percent}% (${scores.diet.closed ? 'CLOSED' : 'MISSED'})
   - Calories: ${day.diet.calories !== null ? `${day.diet.calories} kcal` : 'Not logged'} (sweet spot 1,500-1,900 kcal; score ${scores.diet.breakdown.caloriesPoints}/40)
   - Protein: ${day.diet.protein !== null ? `${day.diet.protein}g` : '0g'} / ${settings.proteinTargetGrams}g (short by ${proteinShortfall}g; score ${scores.diet.breakdown.proteinPoints}/40)
   - Ate Clean: ${day.diet.cleanLevel ?? 'Not logged'} (score ${scores.diet.breakdown.cleanPoints}/20)
   - Meals Logged: ${day.diet.meals.length}

3. WORKOUT RING: ${scores.workout.percent}% (${scores.workout.closed ? 'CLOSED' : 'MISSED'})
   - Split: ${day.workout.split}${scores.workout.breakdown.isRestDay ? ' (Rest day = 100% 10k steps)' : ''}
   - Steps: ${day.workout.steps.toLocaleString()} / ${settings.stepsTarget.toLocaleString()} (short by ${stepsShortfall.toLocaleString()} steps)
   ${
     !scores.workout.breakdown.isRestDay
       ? `- Gym Minutes: ${day.workout.gymMinutes} / ${settings.gymTargetMinutes} mins (short by ${gymShortfall} mins)
   - Completed Exercises (${doneExercises.length}/${day.workout.exercises.length}): ${doneExercises.join(', ') || 'None'}
   - MISSED Exercises: ${missedExercises.join(', ') || 'None'}`
       : ''
   }
`.trim();
}

export function generateFallbackVerdict(
  day: DayLog,
  scores: DaySummaryScores,
  settings: AppSettings,
  weightTrend: WeightTrendStats
): DayVerdict {
  const topicsText =
    day.dev.topics.length > 0
      ? day.dev.topics.map((t) => t.title).slice(0, 3).join(', ')
      : 'no topics logged';

  const calStr =
    day.diet.calories !== null
      ? `${day.diet.calories.toLocaleString()} kcal`
      : 'unlogged calories';
  const proStr = `${day.diet.protein ?? 0}g/${settings.proteinTargetGrams}g protein`;
  const cleanStr =
    day.diet.cleanLevel === 'clean'
      ? 'Clean'
      : day.diet.cleanLevel === 'mostly'
      ? 'Mostly Clean'
      : day.diet.cleanLevel === 'dirty'
      ? 'Dirty'
      : 'unlogged diet quality';

  const workoutSummary = scores.workout.breakdown.isRestDay
    ? `Rest walk ${day.workout.steps.toLocaleString()}/${settings.stepsTarget.toLocaleString()} steps`
    : `${day.workout.split} (${scores.workout.breakdown.completedExercises}/${scores.workout.breakdown.totalExercises} lifts, ${day.workout.gymMinutes}m gym, ${day.workout.steps.toLocaleString()} steps)`;

  const weightSummary =
    day.weightKg !== null
      ? `Weight: ${day.weightKg.toFixed(1)} kg${
          weightTrend.sevenDayAvg !== null
            ? ` (7d avg ${weightTrend.sevenDayAvg.toFixed(1)} kg)`
            : ''
        }.`
      : 'Weight: unlogged.';

  const summary = `Dev: ${day.dev.minutes}m (${topicsText}). Diet: ${calStr}, ${proStr}, ${cleanStr} (${scores.diet.percent}%). Workout: ${workoutSummary} (${scores.workout.percent}%). ${weightSummary}`;

  if (scores.allClosed) {
    const respectLines = [
      `3/3 rings closed. ${day.dev.minutes}m of focused dev work, ${calStr} with ${day.diet.protein ?? 0}g protein locked in, and ${workoutSummary}. Clean execution with zero negotiation. Run it back tomorrow.`,
      `Full sweep. ${day.dev.minutes}m upskilling, diet held airtight at ${scores.diet.percent}%, and ${day.workout.split} plus ${day.workout.steps.toLocaleString()} steps done. Quiet, surgical discipline. Earned respect.`,
    ];
    const pick = respectLines[day.date.charCodeAt(day.date.length - 1) % respectLines.length];

    return {
      mode: 'respect',
      source: 'fallback',
      headline: '3/3 CLOSED // EARNED RESPECT',
      summary,
      verdict: pick,
      generatedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  const intensity = settings.aiIntensity ?? 'savage';
  const shots: string[] = [];

  if (!scores.dev.closed) {
    const devMiss = Math.max(0, settings.devTargetMinutes - day.dev.minutes);
    if (intensity === 'direct') {
      shots.push(
        `Dev missed target by ${devMiss} minutes (${day.dev.minutes}/${settings.devTargetMinutes}m, ${day.dev.topics.length} topics logged). Protect a dedicated block tomorrow to close the gap.`
      );
    } else if (intensity === 'toxic-prank') {
      shots.push(
        day.dev.minutes === 0
          ? `0 minutes of Dev. Full ${settings.devTargetMinutes}m ghosted. At this rate your resume is just a creative writing sample — even a toaster compiles more code than you did today.`
          : `${day.dev.minutes}/${settings.devTargetMinutes}m of Dev — quit ${devMiss}m early like you already retired on Series D equity. ${
              day.dev.topics.length === 0
                ? 'Zero topics logged too, pure fake-busy theater.'
                : `Logging "${day.dev.topics[0].title}" does not hide a half-baked timer.`
            }`
      );
    } else {
      shots.push(
        day.dev.minutes === 0
          ? `Zero minutes of Dev. You left all ${settings.devTargetMinutes} minutes untouched like you already signed a staff engineer offer.`
          : `${day.dev.minutes}/${settings.devTargetMinutes} minutes of Dev — short by ${devMiss} minutes. ${
              day.dev.topics.length === 0
                ? 'Not a single topic logged either, so you ran the clock without shipping.'
                : `Even logging "${day.dev.topics[0].title}" does not excuse quitting ${devMiss}m early.`
            }`
      );
    }
  }

  if (!scores.diet.closed) {
    const proMiss = Math.max(0, settings.proteinTargetGrams - (day.diet.protein ?? 0));
    const dietFaults: string[] = [];
    if (day.diet.calories === null || day.diet.calories === 0) {
      dietFaults.push('did not log calories');
    } else if (day.diet.calories > 2100) {
      dietFaults.push(
        `blew past the 1,800 kcal cut at ${day.diet.calories.toLocaleString()} kcal (+${(
          day.diet.calories - 1900
        ).toLocaleString()} over the sweet spot, zero credit)`
      );
    } else if (day.diet.calories > 1900) {
      dietFaults.push(`drifted to ${day.diet.calories.toLocaleString()} kcal (half credit only)`);
    } else if (day.diet.calories < 1200) {
      dietFaults.push(`undercut at ${day.diet.calories.toLocaleString()} kcal (below 1,200 = 0 pts)`);
    }
    if (proMiss > 0) {
      dietFaults.push(
        `missed protein by ${proMiss}g (${day.diet.protein ?? 0}g/${settings.proteinTargetGrams}g)`
      );
    }
    if (day.diet.cleanLevel === 'dirty') {
      dietFaults.push('logged Ate Clean as Dirty');
    } else if (day.diet.cleanLevel === null) {
      dietFaults.push('skipped grading clean eating');
    }

    if (intensity === 'direct') {
      shots.push(
        `Diet closed at ${scores.diet.percent}% (85% required): ${dietFaults.join('; ')}. Pre-log meals tomorrow to stay inside 1,500-1,900 kcal.`
      );
    } else if (intensity === 'toxic-prank') {
      shots.push(
        `Diet imploded at ${scores.diet.percent}% (needed 85%): you ${dietFaults.join(', and ')}. Calling this a 1,800 kcal cut is pure comedy — your abs are in witness protection.`
      );
    } else {
      shots.push(
        `Diet stalled at ${scores.diet.percent}% (needed 85%): you ${dietFaults.join(', and ')}. That cut is turning into a slow-motion bulk.`
      );
    }
  }

  if (!scores.workout.closed) {
    const stepsMiss = Math.max(0, settings.stepsTarget - day.workout.steps);
    if (scores.workout.breakdown.isRestDay) {
      shots.push(
        intensity === 'direct'
          ? `Rest Day steps finished at ${day.workout.steps.toLocaleString()}/${settings.stepsTarget.toLocaleString()} (${stepsMiss.toLocaleString()} short).`
          : `Rest Day had one requirement: ${settings.stepsTarget.toLocaleString()} steps. You logged ${day.workout.steps.toLocaleString()} and left ${stepsMiss.toLocaleString()} steps on the floor.`
      );
    } else {
      const missedEx = day.workout.exercises.filter((e) => !e.done);
      const missedNames = missedEx
        .slice(0, 4)
        .map((e) => `${e.name} [${e.muscleGroup}]`)
        .join(', ');
      const extraCount = missedEx.length > 4 ? ` (+${missedEx.length - 4} more)` : '';
      const gymMiss = Math.max(0, settings.gymTargetMinutes - day.workout.gymMinutes);

      const parts: string[] = [];
      if (missedEx.length > 0) {
        parts.push(`skipped ${missedEx.length} exercises: ${missedNames}${extraCount}`);
      }
      if (gymMiss > 0) {
        parts.push(`short ${gymMiss}m on gym time (${day.workout.gymMinutes}/${settings.gymTargetMinutes}m)`);
      }
      if (stepsMiss > 0) {
        parts.push(`missed ${stepsMiss.toLocaleString()} steps`);
      }
      shots.push(
        intensity === 'direct'
          ? `${day.workout.split} ended at ${scores.workout.percent}%: ${parts.join('; ')}.`
          : `${day.workout.split} failed at ${scores.workout.percent}%: you ${parts.join('; ')}. ${
              intensity === 'toxic-prank'
                ? 'The gym weights missed you, mostly because you never showed up for them.'
                : 'Calling this a lock-in is pure fiction.'
            }`
      );
    }
  }

  const headlines =
    intensity === 'direct'
      ? [`${scores.closedCount}/3 RINGS // MISSED TARGETS`]
      : intensity === 'toxic-prank'
      ? [`${scores.closedCount}/3 RINGS // CERTIFIED FRAUD`, `${scores.closedCount}/3 RINGS // LOCKED OUT`]
      : [`${scores.closedCount}/3 RINGS // SOFT EXECUTION`, `${scores.closedCount}/3 RINGS // LOCKED OUT`];

  return {
    mode: 'roast',
    source: 'fallback',
    headline: headlines[scores.closedCount % headlines.length],
    summary,
    verdict: shots.join('\n\n'),
    generatedAt: new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export async function judgeDayWithGemini(
  day: DayLog,
  scores: DaySummaryScores,
  settings: AppSettings,
  weightTrend: WeightTrendStats
): Promise<DayVerdict> {
  const apiKey = settings.geminiApiKey.trim();
  if (!apiKey) {
    return generateFallbackVerdict(day, scores, settings, weightTrend);
  }

  const promptData = buildDayReportPrompt(day, scores, settings, weightTrend);

  const intensity = settings.aiIntensity ?? 'savage';
  const toneDirective =
    intensity === 'direct'
      ? 'Tone: DIRECT — blunt, clinical, zero-fluff executive accountability. No jokes, just crisp facts and exact missed numbers.'
      : intensity === 'toxic-prank'
      ? 'Tone: TOXIC PRANK — maximum unhinged prank-roast banter between best friends (ruthless gym bro + senior engineer roasting every missed rep, calorie, and minute with zero mercy; no slurs or self-harm).'
      : 'Tone: SAVAGE — sharp, sarcastic, high-pressure accountability roast calling out every missed metric.';

  const systemInstruction = scores.allClosed
    ? `You are the high-standards AI judge for a minimalist discipline tracker called "LOCK IN".
The user closed ALL 3/3 rings today. NEVER use emojis.
Respond in strict JSON with keys: "headline" (short uppercase 3-6 word stamp), "summary" (1-2 crisp sentences summarizing Dev topics, Diet score, Workout/Steps, Weight, and Sleep/Water), and "verdict" (2-3 short sentences of earned, understated respect referencing their exact numbers).`
    : `You are the AI judge for a discipline tracker called "LOCK IN".
${toneDirective}
The user FAILED to close all 3/3 rings today. NEVER use emojis.
Reference their EXACT missed numbers, calorie/protein shortfalls, missing steps/gym minutes, weight/sleep/water status, and EXACT unchecked exercise names.
Respond in strict JSON with keys: "headline" (short uppercase 3-6 word stamp), "summary" (1-2 crisp sentences summarizing Dev topics, Diet score, Workout/Steps, Weight, and Sleep/Water), and "verdict" (2-3 punchy paragraphs addressing each missed ring with exact numbers and exercise names).`;

  try {
    const client = new GoogleGenAI({ apiKey });
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: `Judge this day's LOCK IN log and return valid JSON only (no markdown fences, no emojis):\n\n${promptData}`,
      store: false,
    });

    const rawText = (interaction.output_text ?? '').trim();
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned) as {
      headline?: string;
      summary?: string;
      verdict?: string;
    };

    if (!parsed.verdict) throw new Error('Empty verdict');

    return {
      mode: scores.allClosed ? 'respect' : 'roast',
      source: 'gemini',
      headline:
        parsed.headline ||
        (scores.allClosed ? '3/3 CLOSED // EARNED RESPECT' : `${scores.closedCount}/3 // ROASTED`),
      summary: parsed.summary || '',
      verdict: parsed.verdict,
      generatedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch (err) {
    console.warn('Gemini judge failed, using built-in fallback:', err);
    return generateFallbackVerdict(day, scores, settings, weightTrend);
  }
}

export function generateWeeklyFallbackVerdict(
  rollup: WeeklyRollup,
  settings: AppSettings,
  toxicMode: boolean
): WeeklyVerdict {
  const devHours = (rollup.totalDevMinutes / 60).toFixed(1);
  const targetDevHours = ((settings.devTargetMinutes * 7) / 60).toFixed(1);
  const weightDeltaStr =
    rollup.weightDeltaKg !== null
      ? `${rollup.weightDeltaKg > 0 ? '+' : ''}${rollup.weightDeltaKg.toFixed(2)} kg`
      : 'no prior week delta';

  let cutAdvice = '';
  if (rollup.avgCalories === null) {
    cutAdvice = toxicMode
      ? 'You logged zero usable calorie days. Stop guessing your intake and actually track your food next week before wondering why the scale is stuck.'
      : 'No calorie data logged this week. Log daily calories and morning weight consistently for 7 days to calibrate your 1,800 kcal cut.';
  } else if (rollup.weightDeltaKg !== null) {
    if (rollup.weightDeltaKg > 0.1) {
      cutAdvice = toxicMode
        ? `Scale went UP ${weightDeltaStr} while averaging ${rollup.avgCalories} kcal. Either you are sneaking untracked snacks or your portions are fantasy math. Tighten to 1,700 kcal and hit ${settings.stepsTarget.toLocaleString()} steps every single day.`
        : `7-day average weight increased by ${weightDeltaStr} at ${rollup.avgCalories} avg kcal. Audit liquid calories/oils, tighten intake by 150 kcal (toward 1,650-1,750 kcal), and keep daily steps above ${settings.stepsTarget.toLocaleString()}.`;
    } else if (rollup.weightDeltaKg >= -0.15) {
      cutAdvice = toxicMode
        ? `Flatlined at ${weightDeltaStr} on ${rollup.avgCalories} avg kcal. You are maintaining, not cutting. Drop 100-150 kcal or stop skipping your 10k steps.`
        : `Weight trend is flat (${weightDeltaStr}) at ${rollup.avgCalories} avg kcal. Hold protein at ${settings.proteinTargetGrams}g+ and shave 100-150 kcal or add 1,500 daily steps to restart fat loss.`;
    } else if (rollup.weightDeltaKg < -1.0) {
      cutAdvice = toxicMode
        ? `Dropped ${weightDeltaStr} in one week — fast cut, but watch your muscle retention. Keep protein locked at ${settings.proteinTargetGrams}g+ and do not dip below 1,500 kcal.`
        : `Aggressive drop (${weightDeltaStr}) at ${rollup.avgCalories} avg kcal. Ensure protein stays above ${settings.proteinTargetGrams}g/day and calories stay inside 1,650-1,850 kcal to preserve lean mass.`;
    } else {
      cutAdvice = toxicMode
        ? `Down ${weightDeltaStr} at ${rollup.avgCalories} avg kcal. Actually textbook cut pace — do not get cocky and ruin it with a weekend binge.`
        : `Optimal cut rate (${weightDeltaStr}/week) at ${rollup.avgCalories} avg kcal and ${rollup.avgProtein ?? 0}g avg protein. Hold current targets steady next week.`;
    }
  } else {
    cutAdvice =
      rollup.avgCalories > 1900
        ? `Average intake (${rollup.avgCalories} kcal) is above the 1,500-1,900 sweet spot. Tighten back toward 1,800 kcal and keep logging daily kg to unlock week-over-week trend calibration.`
        : `Average intake (${rollup.avgCalories} kcal, ${rollup.avgProtein ?? 0}g protein) is aligned with your 1,800 kcal cut. Keep weighing in daily so next week's delta confirms your fat-loss rate.`;
  }

  const recoveryNote =
    rollup.avgSleepHours !== null || rollup.avgWaterLiters !== null
      ? ` Recovery avg: ${
          rollup.avgSleepHours !== null ? `${rollup.avgSleepHours.toFixed(1)}h sleep` : 'unlogged sleep'
        }, ${
          rollup.avgWaterLiters !== null ? `${rollup.avgWaterLiters.toFixed(1)}L water` : 'unlogged water'
        }.`
      : '';

  const performanceSummary = toxicMode
    ? `Week of ${formatShortDate(rollup.weekStart)}: ${rollup.totalRingsClosed}/21 rings closed (${rollup.perfectDays}/7 perfect days). Dev output hit ${devHours}h out of ${targetDevHours}h target across ${rollup.devTopics.length} topics. Gym split: ${rollup.gymDaysClosed}/${rollup.gymDaysScheduled} sessions closed (${rollup.totalExercisesCompleted}/${rollup.totalExercisesScheduled} lifts) with ${rollup.avgSteps.toLocaleString()} avg steps.${recoveryNote} ${
        rollup.totalRingsClosed >= 18
          ? 'Solid week — you actually backed up your talk.'
          : 'Too many open rings. Tighten up the sloppiness next Monday.'
      }`
    : `Closed ${rollup.totalRingsClosed}/21 rings (${rollup.perfectDays}/7 full lock-in days). Logged ${devHours}h/${targetDevHours}h of Dev upskilling (${rollup.devTopics.length} topics), averaged ${rollup.avgCalories ?? 0} kcal and ${rollup.avgProtein ?? 0}g protein, and completed ${rollup.totalExercisesCompleted}/${rollup.totalExercisesScheduled} lifts (${rollup.gymDaysClosed}/${rollup.gymDaysScheduled} gym rings) with ${rollup.avgSteps.toLocaleString()} avg steps/day.${recoveryNote}`;

  return {
    weekStart: rollup.weekStart,
    toxicMode,
    source: 'fallback',
    headline: toxicMode
      ? rollup.totalRingsClosed >= 18
        ? 'WEEKLY AUDIT // RESPECTABLE'
        : 'WEEKLY AUDIT // EXPOSED'
      : `WEEKLY REVIEW // ${rollup.totalRingsClosed}/21 RINGS`,
    performanceSummary,
    cutAdvice,
    generatedAt: new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export async function judgeWeekWithGemini(
  rollup: WeeklyRollup,
  settings: AppSettings,
  toxicMode: boolean
): Promise<WeeklyVerdict> {
  const apiKey = settings.geminiApiKey.trim();
  if (!apiKey) {
    return generateWeeklyFallbackVerdict(rollup, settings, toxicMode);
  }

  const devHours = (rollup.totalDevMinutes / 60).toFixed(1);
  const topicsList =
    rollup.devTopics.length > 0
      ? rollup.devTopics.map((t) => t.title).slice(0, 15).join('; ')
      : 'None';

  const prompt = `
WEEK: ${formatShortDate(rollup.weekStart)} to ${formatShortDate(rollup.weekEnd)}
RINGS CLOSED: ${rollup.totalRingsClosed}/21 (${rollup.perfectDays}/7 perfect 3/3 days)
WEIGHT: 7-day avg ${rollup.avgWeightKg !== null ? `${rollup.avgWeightKg.toFixed(2)} kg` : 'Unlogged'} | Prev week avg ${rollup.prevWeekAvgWeightKg !== null ? `${rollup.prevWeekAvgWeightKg.toFixed(2)} kg` : 'N/A'} | Delta: ${rollup.weightDeltaKg !== null ? `${rollup.weightDeltaKg > 0 ? '+' : ''}${rollup.weightDeltaKg.toFixed(2)} kg` : 'N/A'}
DIET (1,800 kcal cut, ${settings.proteinTargetGrams}g protein target): Avg ${rollup.avgCalories ?? 'N/A'} kcal | Avg ${rollup.avgProtein ?? 'N/A'}g protein (${rollup.dietDaysLogged}/7 days logged)
DEV (${settings.devTargetMinutes}m/day target): ${devHours} total hours (${rollup.totalDevMinutes} mins) | Topics: ${topicsList}
WORKOUT: ${rollup.gymDaysClosed}/${rollup.gymDaysScheduled} gym sessions closed | ${rollup.totalExercisesCompleted}/${rollup.totalExercisesScheduled} lifts completed | Avg ${rollup.avgSteps.toLocaleString()} steps/day
RECOVERY: Avg Sleep ${rollup.avgSleepHours !== null ? `${rollup.avgSleepHours.toFixed(1)} hrs` : 'Unlogged'} | Avg Water ${rollup.avgWaterLiters !== null ? `${rollup.avgWaterLiters.toFixed(1)} L` : 'Unlogged'}
`.trim();

  const systemInstruction = toxicMode
    ? `You are a brutal, toxic-mode weekly accountability coach for the "LOCK IN" app. NEVER use emojis.
Roast weak numbers relentlessly using exact figures, give sharp respect only where truly earned, and give blunt, actionable cut advice based on weight delta and calorie/protein averages.
Return strict JSON with keys: "headline" (uppercase 3-5 words), "performanceSummary" (2-3 punchy sentences), "cutAdvice" (2-3 direct sentences on calories, protein, and weight trend).`
    : `You are a concise, high-performance weekly coach for the "LOCK IN" app. NEVER use emojis.
Deliver an objective executive performance audit and precise cut advice calibrated to their 7-day weight delta, avg calories, and avg protein.
Return strict JSON with keys: "headline" (uppercase 3-5 words), "performanceSummary" (2-3 concise sentences), "cutAdvice" (2-3 actionable sentences on cut pacing and macros).`;

  try {
    const client = new GoogleGenAI({ apiKey });
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: `Generate the weekly review in valid JSON only (no markdown fences, no emojis):\n\n${prompt}`,
      store: false,
    });

    const rawText = (interaction.output_text ?? '').trim();
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned) as {
      headline?: string;
      performanceSummary?: string;
      cutAdvice?: string;
    };

    if (!parsed.performanceSummary || !parsed.cutAdvice) {
      throw new Error('Incomplete weekly JSON');
    }

    return {
      weekStart: rollup.weekStart,
      toxicMode,
      source: 'gemini',
      headline: parsed.headline || 'WEEKLY PERFORMANCE AUDIT',
      performanceSummary: parsed.performanceSummary,
      cutAdvice: parsed.cutAdvice,
      generatedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch (err) {
    console.warn('Gemini weekly judge failed, using fallback:', err);
    return generateWeeklyFallbackVerdict(rollup, settings, toxicMode);
  }
}
