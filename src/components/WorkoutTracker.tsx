import React, { useState } from 'react';
import { Activity, Check, Dumbbell } from 'lucide-react';
import {
  AppSettings,
  DayLog,
  ExerciseItem,
  LastLiftRecord,
  RingScore,
  SplitType,
  WorkoutBreakdown,
} from '../types';

interface WorkoutTrackerProps {
  dateKey: string;
  workout: DayLog['workout'];
  score: RingScore & { breakdown: WorkoutBreakdown };
  settings: AppSettings;
  lastLifts: Record<string, LastLiftRecord>;
  onUpdateWorkout: (updater: (prev: DayLog['workout']) => DayLog['workout']) => void;
  onChangeSplit: (split: SplitType) => void;
  onResetSplitChecklist: () => void;
  onRenameExercise: (exerciseId: string, newName: string, alsoUpdateTemplate: boolean) => void;
  onUpdateGymTarget: (mins: number) => void;
}

const SPLIT_OPTIONS: SplitType[] = ['Upper A', 'Lower A', 'Upper B', 'Lower B', 'Rest'];

function formatSetString(ex: ExerciseItem): string {
  if (ex.weightKg && ex.reps) return `${ex.weightKg}kg x ${ex.reps}`;
  if (ex.weightKg) return `${ex.weightKg}kg`;
  return '';
}

function parseSetString(raw: string): { weightKg: number | null; reps: number | null } {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return { weightKg: null, reps: null };
  // Match patterns like "62.5kg x 8", "62.5 x 8", "62.5x8", "62.5 8"
  const m = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:kg)?\s*(?:x|\*|\s)\s*(\d+)/);
  if (m) {
    return {
      weightKg: parseFloat(m[1]),
      reps: parseInt(m[2], 10),
    };
  }
  const single = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (single) {
    return { weightKg: parseFloat(single[1]), reps: null };
  }
  return { weightKg: null, reps: null };
}

export const WorkoutTracker: React.FC<WorkoutTrackerProps> = ({
  workout,
  score,
  settings,
  lastLifts,
  onUpdateWorkout,
  onChangeSplit,
  onRenameExercise,
}) => {
  const { breakdown } = score;

  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [exerciseDraft, setExerciseDraft] = useState<string>('');
  const [setDrafts, setSetDrafts] = useState<Record<string, string>>({});

  const [editingGym, setEditingGym] = useState(false);
  const [gymDraft, setGymDraft] = useState('');
  const [editingSteps, setEditingSteps] = useState(false);
  const [stepsDraft, setStepsDraft] = useState('');

  const handleToggleExercise = (id: string) => {
    onUpdateWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === id ? { ...ex, done: !ex.done } : ex
      ),
    }));
  };

  const handleCommitSet = (id: string, value: string) => {
    const parsed = parseSetString(value);
    onUpdateWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === id
          ? { ...ex, weightKg: parsed.weightKg, reps: parsed.reps }
          : ex
      ),
    }));
  };

  const stepsPct =
    settings.stepsTarget > 0
      ? Math.min(100, Math.round((workout.steps / settings.stepsTarget) * 1000) / 10)
      : 0;

  return (
    <article className="h-full stitch-card p-6 flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[16px] bg-[#1F1F23] flex items-center justify-center text-[#52525B] shrink-0">
              <Dumbbell className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
                Workout
              </h2>
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
                {workout.split} · {(settings.stepsTarget / 1000).toFixed(0)}k Steps
              </span>
            </div>
          </div>

          <select
            value={workout.split}
            onChange={(e) => onChangeSplit(e.target.value as SplitType)}
            aria-label="Workout split"
            className="bg-transparent text-[12px] leading-[16px] font-medium text-[#8A8A93] hover:text-[#F2F2F4] focus:outline-none cursor-pointer"
          >
            {SPLIT_OPTIONS.map((sp) => (
              <option key={sp} value={sp} className="bg-[#141417] text-[#F2F2F4]">
                {sp}
              </option>
            ))}
          </select>
        </header>

        {/* Checklist or Rest Day */}
        {breakdown.isRestDay ? (
          <div className="stitch-inset p-6 flex flex-col items-center justify-center text-center gap-2 my-auto min-h-[220px]">
            <Activity className="w-5 h-5 text-[#8A8A93]" strokeWidth={1.5} />
            <span className="text-[14px] font-medium text-[#F2F2F4]">Active Recovery</span>
            <p className="text-[12px] text-[#8A8A93] max-w-[240px]">
              Rest day scheduled. Reach {settings.stepsTarget.toLocaleString()} steps to close
              the Workout ring at 100%.
            </p>
            <div className="flex items-center gap-2 mt-2">
              {[2000, 5000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() =>
                    onUpdateWorkout((prev) => ({ ...prev, steps: prev.steps + inc }))
                  }
                  className="rounded-full bg-[#141417] border border-[#222228] px-3 py-1 text-[12px] tabular-nums text-[#F2F2F4] hover:bg-[#26262C] cursor-pointer"
                >
                  +{inc / 1000}k
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateWorkout((prev) => ({ ...prev, steps: settings.stepsTarget }))
                }
                className="rounded-full bg-[#F2F2F4] text-[#0B0B0D] px-3 py-1 text-[12px] font-medium tabular-nums cursor-pointer"
              >
                10k
              </button>
            </div>
          </div>
        ) : (
          <div className="stitch-inset divide-y divide-[#222228]">
            {workout.exercises.map((ex) => {
              const isEditing = editingExerciseId === ex.id;
              const lastLift =
                lastLifts[ex.id] ?? lastLifts[`name:${ex.name.trim().toLowerCase()}`];
              const setVal =
                setDrafts[ex.id] !== undefined ? setDrafts[ex.id] : formatSetString(ex);

              return (
                <div
                  key={ex.id}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 transition-colors duration-150 hover:bg-[#26262C]/50"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        value={exerciseDraft}
                        onChange={(e) => setExerciseDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && exerciseDraft.trim()) {
                            onRenameExercise(ex.id, exerciseDraft.trim(), true);
                            setEditingExerciseId(null);
                          }
                          if (e.key === 'Escape') setEditingExerciseId(null);
                        }}
                        onBlur={() => {
                          if (exerciseDraft.trim()) {
                            onRenameExercise(ex.id, exerciseDraft.trim(), true);
                          }
                          setEditingExerciseId(null);
                        }}
                        autoFocus
                        className="flex-1 rounded-[10px] bg-[#141417] border border-[#222228] px-2 py-0.5 text-[13px] text-[#F2F2F4] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleExercise(ex.id)}
                        onDoubleClick={() => {
                          setEditingExerciseId(ex.id);
                          setExerciseDraft(ex.name);
                        }}
                        title="Click to check off · Double-click to rename"
                        className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            ex.done
                              ? 'bg-[#F2F2F4] text-[#0B0B0D]'
                              : 'border border-[#B0B0B8] bg-transparent'
                          }`}
                        >
                          {ex.done && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        </span>
                        <span
                          className={`text-[13px] leading-[19px] truncate ${
                            ex.done ? 'text-[#F2F2F4]' : 'text-[#B0B0B8]'
                          }`}
                        >
                          {ex.name}
                        </span>
                      </button>

                      {/* Last-Session Lift Memory + Today Top Set Pill Input */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden sm:inline text-[11px] leading-[16px] tabular-nums text-[#8A8A93]">
                          {lastLift
                            ? `Last: ${lastLift.weightKg}kg x ${lastLift.reps}`
                            : 'Last: --'}
                        </span>
                        <input
                          type="text"
                          value={setVal}
                          onChange={(e) =>
                            setSetDrafts((prev) => ({ ...prev, [ex.id]: e.target.value }))
                          }
                          onBlur={(e) => {
                            handleCommitSet(ex.id, e.target.value);
                            setSetDrafts((prev) => {
                              const next = { ...prev };
                              delete next[ex.id];
                              return next;
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          placeholder="Log set"
                          aria-label={`${ex.name} top set`}
                          className="w-[82px] rounded-full bg-[#141417] border border-[#222228] px-2 py-0.5 text-center text-[11px] leading-[16px] tabular-nums text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none focus:ring-1 focus:ring-[#52525B]"
                        />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact bottom metrics bar */}
      <div className="flex flex-col gap-2 pt-1">
        <div className="flex items-center justify-between gap-3">
          {/* Editable Gym Minutes */}
          {!breakdown.isRestDay ? (
            editingGym ? (
              <div className="flex items-center gap-1 text-[12px] tabular-nums text-[#8A8A93]">
                <span>Gym</span>
                <input
                  type="number"
                  value={gymDraft}
                  onChange={(e) => setGymDraft(e.target.value)}
                  onBlur={() => {
                    const v = Math.max(0, parseInt(gymDraft, 10) || 0);
                    onUpdateWorkout((prev) => ({ ...prev, gymMinutes: v }));
                    setEditingGym(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  autoFocus
                  className="w-12 rounded bg-[#1C1C21] border border-[#222228] px-1.5 py-0.5 text-[12px] text-[#F2F2F4] focus:outline-none"
                />
                <span>/ {settings.gymTargetMinutes} min</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGymDraft(String(workout.gymMinutes));
                  setEditingGym(true);
                }}
                title="Click to edit gym minutes"
                className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93] hover:text-[#F2F2F4] cursor-pointer"
              >
                Gym {workout.gymMinutes} / {settings.gymTargetMinutes} min
              </button>
            )
          ) : (
            <span className="text-[12px] leading-[16px] tabular-nums text-[#8A8A93]">
              Rest Day Walk
            </span>
          )}

          {/* Editable Daily Steps */}
          {editingSteps ? (
            <div className="flex items-center gap-1 text-[12px] tabular-nums text-[#F2F2F4]">
              <span>Steps</span>
              <input
                type="number"
                step={500}
                value={stepsDraft}
                onChange={(e) => setStepsDraft(e.target.value)}
                onBlur={() => {
                  const v = Math.max(0, parseInt(stepsDraft, 10) || 0);
                  onUpdateWorkout((prev) => ({ ...prev, steps: v }));
                  setEditingSteps(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                autoFocus
                className="w-16 rounded bg-[#1C1C21] border border-[#222228] px-1.5 py-0.5 text-[12px] text-[#F2F2F4] focus:outline-none"
              />
              <span className="text-[#8A8A93]">/ {settings.stepsTarget.toLocaleString()}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStepsDraft(String(workout.steps));
                setEditingSteps(true);
              }}
              title="Click to edit daily steps"
              className="text-[12px] leading-[16px] tabular-nums text-[#F2F2F4] hover:text-[#B0B0B8] cursor-pointer"
            >
              Steps {workout.steps.toLocaleString()} / {settings.stepsTarget.toLocaleString()}
            </button>
          )}
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#1C1C21] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#52525B] transition-all duration-500"
            style={{ width: `${stepsPct}%` }}
          />
        </div>
      </div>
    </article>
  );
};
