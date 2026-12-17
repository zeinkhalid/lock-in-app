import {
  AppDatabase,
  AppSettings,
  DayLog,
  ExerciseItem,
  FoodItem,
  SplitType,
} from '../types';
import { getDefaultSplitForDate } from './dates';

const DB_STORAGE_KEY = 'lockin_app_db_v2';

export const DEFAULT_TEMPLATES: AppSettings['templates'] = {
  'Upper A': [
    { id: 'ua-1', muscleGroup: 'Chest', name: 'Incline Dumbbell Press' },
    { id: 'ua-2', muscleGroup: 'Chest', name: 'Flat Bench / Cable Fly' },
    { id: 'ua-3', muscleGroup: 'Back', name: 'Weighted Pull-Ups / Lat Pulldown' },
    { id: 'ua-4', muscleGroup: 'Back', name: 'Seated Cable Row' },
    { id: 'ua-5', muscleGroup: 'Shoulders', name: 'Overhead Shoulder Press' },
    { id: 'ua-6', muscleGroup: 'Shoulders', name: 'Lateral Raises' },
    { id: 'ua-7', muscleGroup: 'Biceps', name: 'Incline Dumbbell Curls' },
    { id: 'ua-8', muscleGroup: 'Triceps', name: 'Rope Tricep Pushdowns' },
  ],
  'Lower A': [
    { id: 'la-1', muscleGroup: 'Squat', name: 'Barbell / Hack Squat' },
    { id: 'la-2', muscleGroup: 'Leg Push', name: '45-Deg Leg Press' },
    { id: 'la-3', muscleGroup: 'Leg Extension', name: 'Seated Leg Extension' },
    { id: 'la-4', muscleGroup: 'Calf Raise', name: 'Standing Calf Raise' },
    { id: 'la-5', muscleGroup: 'Abs', name: 'Hanging Leg Raises' },
    { id: 'la-6', muscleGroup: 'Abs', name: 'Cable Crunches' },
  ],
  'Upper B': [
    { id: 'ub-1', muscleGroup: 'Chest', name: 'Flat Dumbbell / Barbell Press' },
    { id: 'ub-2', muscleGroup: 'Chest', name: 'Pec Deck / Weighted Dips' },
    { id: 'ub-3', muscleGroup: 'Back', name: 'Chest-Supported T-Bar Row' },
    { id: 'ub-4', muscleGroup: 'Back', name: 'Single-Arm Lat Pulldown' },
    { id: 'ub-5', muscleGroup: 'Shoulders', name: 'Machine Shoulder Press' },
    { id: 'ub-6', muscleGroup: 'Shoulders', name: 'Rear Delt Cable Flyes' },
    { id: 'ub-7', muscleGroup: 'Biceps', name: 'Hammer Curls' },
    { id: 'ub-8', muscleGroup: 'Triceps', name: 'Overhead Tricep Extension' },
  ],
  'Lower B': [
    { id: 'lb-1', muscleGroup: 'Squat', name: 'Bulgarian Split Squat' },
    { id: 'lb-2', muscleGroup: 'Leg Push', name: 'Single-Leg Press' },
    { id: 'lb-3', muscleGroup: 'Leg Extension', name: 'Leg Extension (Slow Eccentric)' },
    { id: 'lb-4', muscleGroup: 'Calf Raise', name: 'Seated Calf Raise' },
    { id: 'lb-5', muscleGroup: 'Abs', name: 'Ab Wheel Rollouts' },
    { id: 'lb-6', muscleGroup: 'Abs', name: 'Weighted Plank / Dead Bug' },
  ],
};

export const DEFAULT_MY_FOODS: FoodItem[] = [
  {
    id: 'mf-chicken',
    name: 'Chicken Breast (Cooked)',
    source: 'my-foods',
    kcalPer100g: 165,
    proteinPer100g: 31,
    servingGrams: 150,
    servingLabel: '1 breast (150g)',
  },
  {
    id: 'mf-whey',
    name: 'Whey Protein Isolate',
    source: 'my-foods',
    kcalPer100g: 375,
    proteinPer100g: 80,
    servingGrams: 32,
    servingLabel: '1 scoop (32g)',
  },
  {
    id: 'mf-eggs',
    name: 'Whole Eggs',
    source: 'my-foods',
    kcalPer100g: 143,
    proteinPer100g: 12.6,
    servingGrams: 50,
    servingLabel: '1 large egg (50g)',
  },
  {
    id: 'mf-rice',
    name: 'White Rice (Cooked)',
    source: 'my-foods',
    kcalPer100g: 130,
    proteinPer100g: 2.7,
    servingGrams: 150,
    servingLabel: '1 cup (150g)',
  },
  {
    id: 'mf-greek-yogurt',
    name: '0% Greek Yogurt',
    source: 'my-foods',
    kcalPer100g: 59,
    proteinPer100g: 10.2,
    servingGrams: 170,
    servingLabel: '1 cup (170g)',
  },
  {
    id: 'mf-lean-beef',
    name: '93/7 Lean Ground Beef (Cooked)',
    source: 'my-foods',
    kcalPer100g: 196,
    proteinPer100g: 26,
    servingGrams: 150,
    servingLabel: '150g portion',
  },
  {
    id: 'mf-oats',
    name: 'Rolled Oats (Dry)',
    source: 'my-foods',
    kcalPer100g: 389,
    proteinPer100g: 16.9,
    servingGrams: 40,
    servingLabel: '1/2 cup (40g)',
  },
  {
    id: 'mf-salmon',
    name: 'Atlantic Salmon (Cooked)',
    source: 'my-foods',
    kcalPer100g: 206,
    proteinPer100g: 22.1,
    servingGrams: 150,
    servingLabel: '1 fillet (150g)',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  devTargetMinutes: 120,
  proteinTargetGrams: 140,
  gymTargetMinutes: 60,
  stepsTarget: 10000,
  geminiApiKey: '',
  usdaApiKey: '',
  aiIntensity: 'savage',
  templates: DEFAULT_TEMPLATES,
};

export const DEFAULT_DATABASE: AppDatabase = {
  settings: DEFAULT_SETTINGS,
  logs: {},
  myFoods: DEFAULT_MY_FOODS,
  weeklyVerdicts: {},
};

export function createExercisesForSplit(
  split: SplitType,
  templates: AppSettings['templates']
): ExerciseItem[] {
  if (split === 'Rest') return [];
  const tpl = templates[split] ?? DEFAULT_TEMPLATES[split];
  return tpl.map((item) => ({
    ...item,
    done: false,
  }));
}

export function createEmptyDayLog(dateKey: string, settings: AppSettings): DayLog {
  const split = getDefaultSplitForDate(dateKey);
  return {
    date: dateKey,
    weightKg: null,
    sleepHours: null,
    waterLiters: null,
    dev: {
      minutes: 0,
      topics: [],
    },
    diet: {
      calories: null,
      protein: null,
      cleanLevel: null,
      meals: [],
    },
    workout: {
      split,
      exercises: createExercisesForSplit(split, settings.templates),
      steps: 0,
      gymMinutes: 0,
    },
    verdict: null,
  };
}

export function normalizeDayLog(raw: Partial<DayLog>, dateKey: string, settings: AppSettings): DayLog {
  const base = createEmptyDayLog(dateKey, settings);
  return {
    ...base,
    ...raw,
    date: dateKey,
    weightKg: raw.weightKg ?? null,
    sleepHours: raw.sleepHours ?? null,
    waterLiters: raw.waterLiters ?? null,
    dev: {
      ...base.dev,
      ...(raw.dev ?? {}),
      topics: Array.isArray(raw.dev?.topics) ? raw.dev.topics : [],
    },
    diet: {
      ...base.diet,
      ...(raw.diet ?? {}),
      meals: Array.isArray(raw.diet?.meals) ? raw.diet.meals : [],
    },
    workout: {
      ...base.workout,
      ...(raw.workout ?? {}),
      exercises: Array.isArray(raw.workout?.exercises)
        ? raw.workout.exercises
        : base.workout.exercises,
    },
  };
}

export function normalizeDatabase(parsed: Partial<AppDatabase> | null): AppDatabase {
  if (!parsed) return DEFAULT_DATABASE;
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    templates: {
      ...DEFAULT_TEMPLATES,
      ...(parsed.settings?.templates ?? {}),
    },
  };

  const logs: Record<string, DayLog> = {};
  if (parsed.logs && typeof parsed.logs === 'object') {
    for (const [k, v] of Object.entries(parsed.logs)) {
      logs[k] = normalizeDayLog(v, k, settings);
    }
  }

  return {
    settings,
    logs,
    myFoods:
      Array.isArray(parsed.myFoods) && parsed.myFoods.length > 0
        ? parsed.myFoods
        : DEFAULT_MY_FOODS,
    weeklyVerdicts: parsed.weeklyVerdicts ?? {},
  };
}

export function loadLocalDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return DEFAULT_DATABASE;
    return normalizeDatabase(JSON.parse(raw) as Partial<AppDatabase>);
  } catch {
    return DEFAULT_DATABASE;
  }
}

export function saveLocalDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchDiskDatabase(): Promise<AppDatabase | null> {
  try {
    const res = await fetch('/api/storage');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    return normalizeDatabase(data as Partial<AppDatabase>);
  } catch {
    return null;
  }
}

export async function saveDiskDatabase(db: AppDatabase): Promise<boolean> {
  try {
    const res = await fetch('/api/storage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(db),
    });
    return res.ok;
  } catch {
    return false;
  }
}
