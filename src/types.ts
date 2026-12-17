export type SplitType = 'Upper A' | 'Lower A' | 'Upper B' | 'Lower B' | 'Rest';

export type CleanEatingLevel = 'clean' | 'mostly' | 'dirty' | null;

export type HeatmapFilter = 'all' | 'dev' | 'diet' | 'workout';

export type FoodSource = 'my-foods' | 'usda' | 'openfoodfacts';

export type AiIntensity = 'direct' | 'savage' | 'toxic-prank';

export interface DevTopic {
  id: string;
  title: string;
  tag?: string;
  createdAt: string;
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  source: FoodSource;
  kcalPer100g: number;
  proteinPer100g: number;
  servingGrams: number;
  servingLabel: string;
}

export interface MealEntry {
  id: string;
  foodName: string;
  brand?: string;
  source: FoodSource;
  mode: 'grams' | 'servings';
  amount: number;
  grams: number;
  calories: number;
  protein: number;
  loggedAt: string;
}

export interface ExerciseItem {
  id: string;
  muscleGroup: string;
  name: string;
  done: boolean;
  weightKg?: number | null;
  reps?: number | null;
}

export interface LastLiftRecord {
  date: string;
  weightKg: number;
  reps: number;
}

export interface DayVerdict {
  mode: 'respect' | 'roast';
  source: 'gemini' | 'fallback';
  headline: string;
  summary: string;
  verdict: string;
  generatedAt: string;
}

export interface WeeklyVerdict {
  weekStart: string;
  toxicMode: boolean;
  source: 'gemini' | 'fallback';
  headline: string;
  performanceSummary: string;
  cutAdvice: string;
  generatedAt: string;
}

export interface DayLog {
  date: string; // YYYY-MM-DD (local)
  weightKg: number | null;
  sleepHours: number | null;
  waterLiters: number | null;
  dev: {
    minutes: number;
    topics: DevTopic[];
  };
  diet: {
    calories: number | null;
    protein: number | null;
    cleanLevel: CleanEatingLevel;
    meals: MealEntry[];
  };
  workout: {
    split: SplitType;
    exercises: ExerciseItem[];
    steps: number;
    gymMinutes: number;
  };
  verdict?: DayVerdict | null;
}

export interface AppSettings {
  devTargetMinutes: number; // default 120
  proteinTargetGrams: number; // default 140
  gymTargetMinutes: number; // default 60
  stepsTarget: number; // default 10000
  geminiApiKey: string;
  usdaApiKey: string; // optional; defaults to DEMO_KEY
  aiIntensity: AiIntensity;
  templates: {
    'Upper A': Omit<ExerciseItem, 'done'>[];
    'Lower A': Omit<ExerciseItem, 'done'>[];
    'Upper B': Omit<ExerciseItem, 'done'>[];
    'Lower B': Omit<ExerciseItem, 'done'>[];
  };
}

export interface AppDatabase {
  settings: AppSettings;
  logs: Record<string, DayLog>;
  myFoods: FoodItem[];
  weeklyVerdicts: Record<string, WeeklyVerdict>;
}

export interface RingScore {
  percent: number; // 0 - 100
  closed: boolean;
  label: string;
  detail: string;
}

export interface DietBreakdown {
  caloriesPoints: number; // 0, 20, or 40
  caloriesStatus: 'unlogged' | 'sweet-spot' | 'half' | 'zero';
  proteinPoints: number; // 0 - 40
  cleanPoints: number; // 0, 10, or 20
  total: number; // 0 - 100
  closed: boolean; // >= 85
}

export interface WorkoutBreakdown {
  isRestDay: boolean;
  checklistPoints: number; // 0 - 50
  completedExercises: number;
  totalExercises: number;
  stepsPoints: number; // 0 - 30 (gym) or 0 - 100 (rest)
  gymMinutesPoints: number; // 0 - 20
  total: number; // 0 - 100
  closed: boolean; // >= 100
}

export interface DaySummaryScores {
  dev: RingScore;
  diet: RingScore & { breakdown: DietBreakdown };
  workout: RingScore & { breakdown: WorkoutBreakdown };
  closedCount: number; // 0 - 3
  allClosed: boolean;
}

export interface WeightTrendStats {
  currentKg: number | null;
  latestKg: number | null;
  latestDate: string | null;
  sevenDayAvg: number | null;
  prevSevenDayAvg: number | null;
  weeklyDeltaKg: number | null;
  sparkline: { date: string; kg: number }[];
}

export interface WeeklyRollup {
  weekStart: string; // Monday YYYY-MM-DD
  weekEnd: string; // Sunday YYYY-MM-DD
  days: {
    date: string;
    log: DayLog;
    scores: DaySummaryScores;
  }[];
  avgWeightKg: number | null;
  prevWeekAvgWeightKg: number | null;
  weightDeltaKg: number | null;
  avgCalories: number | null;
  avgProtein: number | null;
  dietDaysLogged: number;
  totalDevMinutes: number;
  devTopics: { date: string; title: string; tag?: string }[];
  gymDaysScheduled: number;
  gymDaysClosed: number;
  totalExercisesCompleted: number;
  totalExercisesScheduled: number;
  avgSteps: number;
  avgSleepHours: number | null;
  avgWaterLiters: number | null;
  avgDevPercent: number;
  avgDietPercent: number;
  avgWorkoutPercent: number;
  totalRingsClosed: number;
  perfectDays: number;
}
