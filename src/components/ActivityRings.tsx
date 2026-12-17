import React from 'react';
import { AppSettings, DayLog, DaySummaryScores } from '../types';

interface ActivityRingsProps {
  day: DayLog;
  scores: DaySummaryScores;
  settings: AppSettings;
}

export const ActivityRings: React.FC<ActivityRingsProps> = ({
  day,
  scores,
  settings,
}) => {
  const devCirc = 2 * Math.PI * 84; // 527.79
  const dietCirc = 2 * Math.PI * 63; // 395.84
  const workoutCirc = 2 * Math.PI * 42; // 263.89

  const devVis = scores.dev.closed ? 100 : Math.min(100, Math.max(0, scores.dev.percent));
  const dietVis = scores.diet.closed ? 100 : Math.min(100, Math.max(0, scores.diet.percent));
  const workoutVis = scores.workout.closed
    ? 100
    : Math.min(100, Math.max(0, scores.workout.percent));

  const devSub = `${day.dev.minutes} / ${settings.devTargetMinutes}m`;
  const dietSub =
    day.diet.calories !== null
      ? `${day.diet.calories.toLocaleString()} kcal`
      : '0 kcal';
  const stepsK = `${(day.workout.steps / 1000).toFixed(1)}k`;
  const workoutSub = scores.workout.breakdown.isRestDay
    ? `Rest · ${stepsK}`
    : `${scores.workout.breakdown.completedExercises}/${scores.workout.breakdown.totalExercises} · ${stepsK}`;

  return (
    <article className="h-full stitch-card-hero p-6 flex flex-col justify-between gap-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
          Activity
        </h1>
        <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
          {scores.allClosed ? '3/3 Closed' : 'End-of-Day Target'}
        </span>
      </header>

      <div className="flex items-center justify-between gap-4 my-auto">
        {/* Concentric Monochrome Activity Rings */}
        <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0 flex items-center justify-center">
          <svg
            className="w-full h-full overflow-visible"
            viewBox="0 0 200 200"
            aria-label={`Activity rings: Dev ${scores.dev.percent}%, Diet ${scores.diet.percent}%, Workout ${scores.workout.percent}%`}
          >
            <defs>
              <filter id="glow-dev" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="glow-diet" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="glow-workout" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer Ring: Dev (#F4F4F5, r=84) */}
            <circle cx="100" cy="100" r="84" fill="none" stroke="#1F1F23" strokeWidth="15" />
            <circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              stroke="#F4F4F5"
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={devCirc}
              strokeDashoffset={devCirc * (1 - devVis / 100)}
              filter={devVis > 0 ? 'url(#glow-dev)' : undefined}
              className="ring-progress"
            />

            {/* Middle Ring: Diet (#A1A1AA, r=63) */}
            <circle cx="100" cy="100" r="63" fill="none" stroke="#1F1F23" strokeWidth="15" />
            <circle
              cx="100"
              cy="100"
              r="63"
              fill="none"
              stroke="#A1A1AA"
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={dietCirc}
              strokeDashoffset={dietCirc * (1 - dietVis / 100)}
              filter={dietVis > 0 ? 'url(#glow-diet)' : undefined}
              className="ring-progress"
            />

            {/* Inner Ring: Workout (#52525B, r=42) */}
            <circle cx="100" cy="100" r="42" fill="none" stroke="#1F1F23" strokeWidth="15" />
            <circle
              cx="100"
              cy="100"
              r="42"
              fill="none"
              stroke="#52525B"
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={workoutCirc}
              strokeDashoffset={workoutCirc * (1 - workoutVis / 100)}
              filter={workoutVis > 0 ? 'url(#glow-workout)' : undefined}
              className="ring-progress"
            />
          </svg>
        </div>

        {/* Right-Aligned Stat Rows */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F4F4F5] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] leading-[18px] font-medium text-[#F2F2F4]">
                  Dev
                </span>
                <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93] truncate">
                  {devSub}
                </span>
              </div>
            </div>
            <span className="text-[22px] leading-[26px] tracking-[-0.44px] font-semibold tabular-nums text-[#F4F4F5] shrink-0">
              {scores.dev.percent}%
            </span>
          </div>

          <div className="h-px bg-[#222228]" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A1A1AA] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] leading-[18px] font-medium text-[#F2F2F4]">
                  Diet
                </span>
                <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93] truncate">
                  {dietSub}
                </span>
              </div>
            </div>
            <span className="text-[22px] leading-[26px] tracking-[-0.44px] font-semibold tabular-nums text-[#A1A1AA] shrink-0">
              {scores.diet.percent}%
            </span>
          </div>

          <div className="h-px bg-[#222228]" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#52525B] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] leading-[18px] font-medium text-[#F2F2F4]">
                  Workout
                </span>
                <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93] truncate">
                  {workoutSub}
                </span>
              </div>
            </div>
            <span className="text-[22px] leading-[26px] tracking-[-0.44px] font-semibold tabular-nums text-[#8A8A93] shrink-0">
              {scores.workout.percent}%
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
