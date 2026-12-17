import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import {
  AiIntensity,
  AppDatabase,
  AppSettings,
  DayLog,
  FoodItem,
  SplitType,
  WeeklyVerdict,
} from './types';
import {
  formatShortDate,
  getMondayOfWeek,
  shiftDateKey,
  toDateKey,
} from './utils/dates';
import {
  createEmptyDayLog,
  createExercisesForSplit,
  fetchDiskDatabase,
  loadLocalDatabase,
  normalizeDatabase,
  saveDiskDatabase,
  saveLocalDatabase,
} from './utils/storage';
import {
  calculateDayScores,
  calculateStreaks,
  calculateWeeklyRollup,
  calculateWeightTrend,
  getLastSessionLifts,
} from './utils/scoring';
import { judgeDayWithGemini } from './utils/judge';
import { ActivityRings } from './components/ActivityRings';
import { StreakHeatmap } from './components/StreakHeatmap';
import { WeightTrendCard } from './components/WeightTrendCard';
import { RecoveryPills } from './components/RecoveryPills';
import { DevTracker } from './components/DevTracker';
import { DietTracker } from './components/DietTracker';
import { WorkoutTracker } from './components/WorkoutTracker';
import { DailyJudgeCard } from './components/DailyJudgeCard';
import { WeeklySummaryView } from './components/WeeklySummaryView';
import { LearnedVaultView } from './components/LearnedVaultView';
import { SettingsModal } from './components/SettingsModal';

type ActiveTab = 'daily' | 'weekly' | 'vault';

export function App() {
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [activeTab, setActiveTab] = useState<ActiveTab>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [db, setDb] = useState<AppDatabase>(() => loadLocalDatabase());
  const [diskSynced, setDiskSynced] = useState<boolean>(false);
  const hydratedRef = useRef<boolean>(false);

  const [isJudging, setIsJudging] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Hydrate from local JSON file on disk (when running via Vite dev server)
  useEffect(() => {
    let active = true;
    fetchDiskDatabase().then((diskDb) => {
      if (!active) return;
      if (diskDb) {
        setDb(diskDb);
        saveLocalDatabase(diskDb);
        setDiskSynced(true);
      }
      hydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist to both localStorage and local JSON disk file on every update
  useEffect(() => {
    saveLocalDatabase(db);
    if (!hydratedRef.current) return;
    const timer = window.setTimeout(() => {
      saveDiskDatabase(db).then((ok) => {
        if (ok) setDiskSynced(true);
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [db]);

  const { settings, logs, myFoods, weeklyVerdicts } = db;

  const activeDayLog: DayLog = useMemo(() => {
    return logs[selectedDate] ?? createEmptyDayLog(selectedDate, settings);
  }, [logs, selectedDate, settings]);

  const scores = useMemo(
    () => calculateDayScores(activeDayLog, settings),
    [activeDayLog, settings]
  );

  const weightTrend = useMemo(
    () => calculateWeightTrend(logs, selectedDate),
    [logs, selectedDate]
  );

  const lastLifts = useMemo(
    () => getLastSessionLifts(logs, selectedDate),
    [logs, selectedDate]
  );

  const allStreaks = useMemo(
    () => calculateStreaks(logs, settings, todayKey, 'all'),
    [logs, settings, todayKey]
  );

  const currentWeekMonday = useMemo(
    () => getMondayOfWeek(selectedDate),
    [selectedDate]
  );

  const currentWeekRollup = useMemo(
    () => calculateWeeklyRollup(logs, settings, currentWeekMonday),
    [logs, settings, currentWeekMonday]
  );

  const weeklyVerdictKey = `${currentWeekMonday}:${
    settings.aiIntensity === 'toxic-prank' ? 'toxic' : 'coach'
  }`;

  const isViewingPast = selectedDate !== todayKey;

  const updateActiveDay = (updater: (prev: DayLog) => DayLog) => {
    setDb((prev) => {
      const current =
        prev.logs[selectedDate] ?? createEmptyDayLog(selectedDate, prev.settings);
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [selectedDate]: updater(current),
        },
      };
    });
  };

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    setDb((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  };

  const handleChangeSplit = (split: SplitType) => {
    updateActiveDay((day) => ({
      ...day,
      workout: {
        ...day.workout,
        split,
        exercises: createExercisesForSplit(split, settings.templates),
      },
    }));
  };

  const handleResetSplitChecklist = () => {
    updateActiveDay((day) => ({
      ...day,
      workout: {
        ...day.workout,
        exercises: createExercisesForSplit(day.workout.split, settings.templates),
      },
    }));
  };

  const handleRenameExercise = (
    exerciseId: string,
    newName: string,
    alsoUpdateTemplate: boolean
  ) => {
    updateActiveDay((day) => ({
      ...day,
      workout: {
        ...day.workout,
        exercises: day.workout.exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, name: newName } : ex
        ),
      },
    }));

    if (alsoUpdateTemplate && activeDayLog.workout.split !== 'Rest') {
      const splitKey = activeDayLog.workout.split;
      updateSettings((prev) => ({
        ...prev,
        templates: {
          ...prev.templates,
          [splitKey]: prev.templates[splitKey].map((item) =>
            item.id === exerciseId ? { ...item, name: newName } : item
          ),
        },
      }));
    }
  };

  const handleSaveMyFood = (food: FoodItem) => {
    setDb((prev) => {
      const exists = prev.myFoods.some(
        (f) => f.name.toLowerCase() === food.name.toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        myFoods: [food, ...prev.myFoods],
      };
    });
  };

  const handleDeleteMyFood = (foodId: string) => {
    setDb((prev) => ({
      ...prev,
      myFoods: prev.myFoods.filter((f) => f.id !== foodId),
    }));
  };

  const handleSaveWeeklyVerdict = (key: string, verdict: WeeklyVerdict) => {
    setDb((prev) => ({
      ...prev,
      weeklyVerdicts: {
        ...prev.weeklyVerdicts,
        [key]: verdict,
      },
    }));
  };

  const handleChangeIntensity = (intensity: AiIntensity) => {
    updateSettings((prev) => ({ ...prev, aiIntensity: intensity }));
    // Clear cached daily verdict so live intensity update reflects immediately
    updateActiveDay((day) => ({ ...day, verdict: null }));
  };

  const handleRunJudge = async () => {
    setIsJudging(true);
    try {
      const verdict = await judgeDayWithGemini(
        activeDayLog,
        scores,
        settings,
        weightTrend
      );
      updateActiveDay((day) => ({
        ...day,
        verdict,
      }));
    } finally {
      setIsJudging(false);
    }
  };

  const handleStepDate = (delta: number) => {
    const next = shiftDateKey(selectedDate, delta);
    if (next <= todayKey) {
      setSelectedDate(next);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F2F2F4] flex flex-col">
      <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-[40px] pt-5 sm:pt-6 pb-24 md:pb-10 flex flex-col gap-6">
        {/* 1. Top Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 py-1">
          {/* Left: Brand + Date/Split Pill */}
          <div className="flex items-center gap-3">
            <span className="text-[20px] leading-[26px] tracking-[-0.4px] font-semibold text-[#F2F2F4]">
              LOCK IN
            </span>

            <div className="inline-flex items-center rounded-full bg-[#141417] border border-[#222228] px-1.5 py-1 gap-1">
              <button
                type="button"
                onClick={() => handleStepDate(-1)}
                aria-label="Previous day"
                className="p-0.5 rounded-full text-[#8A8A93] hover:text-[#F2F2F4] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
              <span className="text-[12px] leading-[16px] font-medium text-[#B0B0B8] px-1 tabular-nums">
                {formatShortDate(selectedDate)} · {activeDayLog.workout.split}
              </span>
              <button
                type="button"
                onClick={() => handleStepDate(1)}
                disabled={!isViewingPast}
                aria-label="Next day"
                className="p-0.5 rounded-full text-[#8A8A93] hover:text-[#F2F2F4] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
              {isViewingPast && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className="ml-0.5 px-2 py-0.5 rounded-full bg-[#26262C] text-[11px] font-medium text-[#F2F2F4] cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Center: Desktop View Switcher (Today / Weekly / Vault) */}
          <div
            role="tablist"
            aria-label="Dashboard view"
            className="hidden md:inline-flex items-center p-1 rounded-full bg-[#141417] border border-[#222228] gap-1"
          >
            {(
              [
                { id: 'daily', label: 'Today' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'vault', label: 'Vault' },
              ] as { id: ActiveTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-1 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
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

          {/* Right: Streak Pill + Settings Icon Button */}
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#141417] border border-[#222228] px-3 py-2">
              <Flame className="w-4 h-4 text-[#B0B0B8]" strokeWidth={1.5} />
              <span className="text-[12px] leading-[16px] tabular-nums text-[#F2F2F4]">
                {allStreaks.current}d streak
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Settings"
              className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#141417] text-[#B0B0B8] border border-[#222228] transition-colors duration-150 hover:bg-[#1C1C21] hover:text-[#F2F2F4] cursor-pointer"
            >
              <Settings className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex flex-col gap-6">
          {activeTab === 'daily' && (
            <>
              {/* 2. Hero Section (3-column asymmetric split: 34fr / 23fr / 43fr) */}
              <section className="grid grid-cols-1 lg:grid-cols-[34fr_23fr_43fr] gap-6 items-stretch">
                <ActivityRings
                  day={activeDayLog}
                  scores={scores}
                  settings={settings}
                />

                <WeightTrendCard
                  weightKg={activeDayLog.weightKg}
                  trend={weightTrend}
                  onChangeWeight={(kg) =>
                    updateActiveDay((day) => ({ ...day, weightKg: kg }))
                  }
                />

                <StreakHeatmap
                  logs={logs}
                  settings={settings}
                  todayKey={todayKey}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                />
              </section>

              {/* 3. Main Logging Grid (3 equal columns) */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                <DevTracker
                  dev={activeDayLog.dev}
                  score={scores.dev}
                  settings={settings}
                  onUpdateDev={(updater) =>
                    updateActiveDay((day) => ({ ...day, dev: updater(day.dev) }))
                  }
                />

                <DietTracker
                  diet={activeDayLog.diet}
                  score={scores.diet}
                  settings={settings}
                  myFoods={myFoods}
                  onUpdateDiet={(updater) =>
                    updateActiveDay((day) => ({ ...day, diet: updater(day.diet) }))
                  }
                  onUpdateProteinTarget={(grams) =>
                    updateSettings((prev) => ({ ...prev, proteinTargetGrams: grams }))
                  }
                  onSaveMyFood={handleSaveMyFood}
                  onDeleteMyFood={handleDeleteMyFood}
                />

                <WorkoutTracker
                  dateKey={selectedDate}
                  workout={activeDayLog.workout}
                  score={scores.workout}
                  settings={settings}
                  lastLifts={lastLifts}
                  onUpdateWorkout={(updater) =>
                    updateActiveDay((day) => ({
                      ...day,
                      workout: updater(day.workout),
                    }))
                  }
                  onChangeSplit={handleChangeSplit}
                  onResetSplitChecklist={handleResetSplitChecklist}
                  onRenameExercise={handleRenameExercise}
                  onUpdateGymTarget={(mins) =>
                    updateSettings((prev) => ({ ...prev, gymTargetMinutes: mins }))
                  }
                />
              </section>

              {/* End-of-Day Check-In Strip */}
              <RecoveryPills
                sleepHours={activeDayLog.sleepHours}
                waterLiters={activeDayLog.waterLiters}
                onChangeSleep={(hrs) =>
                  updateActiveDay((day) => ({ ...day, sleepHours: hrs }))
                }
                onChangeWater={(liters) =>
                  updateActiveDay((day) => ({ ...day, waterLiters: liters }))
                }
              />

              {/* 4. Bottom Full-Width Card — Daily Judge (AI Review) */}
              <DailyJudgeCard
                day={activeDayLog}
                scores={scores}
                settings={settings}
                weightTrend={weightTrend}
                weeklyRollup={currentWeekRollup}
                weeklyVerdict={weeklyVerdicts[weeklyVerdictKey] ?? null}
                isJudging={isJudging}
                onChangeIntensity={handleChangeIntensity}
                onRunJudge={handleRunJudge}
              />
            </>
          )}

          {activeTab === 'weekly' && (
            <WeeklySummaryView
              logs={logs}
              settings={settings}
              todayKey={todayKey}
              weeklyVerdicts={weeklyVerdicts}
              onSaveWeeklyVerdict={handleSaveWeeklyVerdict}
              onSelectDay={(dateKey) => {
                setSelectedDate(dateKey);
                setActiveTab('daily');
              }}
            />
          )}

          {activeTab === 'vault' && (
            <LearnedVaultView
              logs={logs}
              onSelectDay={(dateKey) => {
                setSelectedDate(dateKey);
                setActiveTab('daily');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Frosted Dark Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#101013]/85 backdrop-blur-xl border-t border-[#222228] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 px-2">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'daily' && !isSettingsOpen ? 'text-[#F2F2F4]' : 'text-[#8A8A93]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" strokeWidth={1.5} />
            <span className="text-[11px] font-medium">Today</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'weekly' && !isSettingsOpen ? 'text-[#F2F2F4]' : 'text-[#8A8A93]'
            }`}
          >
            <BarChart3 className="w-5 h-5" strokeWidth={1.5} />
            <span className="text-[11px] font-medium">Weekly</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vault')}
            className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'vault' && !isSettingsOpen ? 'text-[#F2F2F4]' : 'text-[#8A8A93]'
            }`}
          >
            <BookMarked className="w-5 h-5" strokeWidth={1.5} />
            <span className="text-[11px] font-medium">Vault</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              isSettingsOpen ? 'text-[#F2F2F4]' : 'text-[#8A8A93]'
            }`}
          >
            <Settings className="w-5 h-5" strokeWidth={1.5} />
            <span className="text-[11px] font-medium">Settings</span>
          </button>
        </div>
      </nav>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        db={db}
        diskSynced={diskSynced}
        onSaveSettings={(next) => updateSettings(() => next)}
        onImportDatabase={(incoming) => setDb(normalizeDatabase(incoming))}
        onResetAllLogs={() =>
          setDb((prev) => ({
            ...prev,
            logs: {},
            weeklyVerdicts: {},
          }))
        }
      />
    </div>
  );
}

export default App;
