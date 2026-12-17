import React, { useState } from 'react';
import { Apple, BookmarkPlus, Check, Loader2, Pencil, Plus, Search, X } from 'lucide-react';
import {
  AppSettings,
  CleanEatingLevel,
  DayLog,
  DietBreakdown,
  FoodItem,
  MealEntry,
  RingScore,
} from '../types';
import { searchOpenFoodFacts, searchUsdaFoods } from '../utils/foodApi';

interface DietTrackerProps {
  diet: DayLog['diet'];
  score: RingScore & { breakdown: DietBreakdown };
  settings: AppSettings;
  myFoods: FoodItem[];
  onUpdateDiet: (updater: (prev: DayLog['diet']) => DayLog['diet']) => void;
  onUpdateProteinTarget: (grams: number) => void;
  onSaveMyFood: (food: FoodItem) => void;
  onDeleteMyFood: (foodId: string) => void;
}

const CLEAN_OPTIONS: { id: Exclude<CleanEatingLevel, null>; label: string }[] = [
  { id: 'clean', label: 'Clean' },
  { id: 'mostly', label: 'Mostly' },
  { id: 'dirty', label: 'Dirty' },
];

export const DietTracker: React.FC<DietTrackerProps> = ({
  diet,
  score,
  settings,
  myFoods,
  onUpdateDiet,
  onUpdateProteinTarget,
  onSaveMyFood,
}) => {
  const { breakdown } = score;

  const [query, setQuery] = useState('');
  const [gramsInput, setGramsInput] = useState('100');
  const [searchResults, setSearchResults] = useState<FoodItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Inline edits for calories / protein target
  const [editingKcal, setEditingKcal] = useState(false);
  const [kcalDraft, setKcalDraft] = useState('');
  const [editingProteinTarget, setEditingProteinTarget] = useState(false);
  const [proteinTargetDraft, setProteinTargetDraft] = useState(
    String(settings.proteinTargetGrams)
  );

  // Custom My Food inline popover
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customKcal100, setCustomKcal100] = useState('');
  const [customPro100, setCustomPro100] = useState('');
  const [customServingG, setCustomServingG] = useState('150');

  const logFoodItem = (food: FoodItem, grams: number) => {
    const safeGrams = Math.max(1, Math.round(grams));
    const factor = safeGrams / 100;
    const calories = Math.round(food.kcalPer100g * factor);
    const protein = Math.round(food.proteinPer100g * factor * 10) / 10;

    const entry: MealEntry = {
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      foodName: food.name,
      brand: food.brand,
      source: food.source,
      mode: 'grams',
      amount: safeGrams,
      grams: safeGrams,
      calories,
      protein,
      loggedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    onUpdateDiet((prev) => ({
      ...prev,
      calories: (prev.calories ?? 0) + entry.calories,
      protein: Math.round(((prev.protein ?? 0) + entry.protein) * 10) / 10,
      meals: [entry, ...prev.meals],
    }));
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    // First check exact local My Foods match
    const localMatches = myFoods.filter((f) =>
      f.name.toLowerCase().includes(q.toLowerCase())
    );

    setIsSearching(true);
    setSearchError(null);
    try {
      const [usdaRes, offRes] = await Promise.allSettled([
        searchUsdaFoods(q, settings.usdaApiKey),
        searchOpenFoodFacts(q),
      ]);
      const usda = usdaRes.status === 'fulfilled' ? usdaRes.value.slice(0, 5) : [];
      const off = offRes.status === 'fulfilled' ? offRes.value.slice(0, 5) : [];
      const combined = [...localMatches.slice(0, 3), ...usda, ...off];
      setSearchResults(combined);
      if (combined.length === 0) {
        setSearchError('No foods found in USDA or Open Food Facts.');
      }
    } catch {
      setSearchResults(localMatches);
      if (localMatches.length === 0) {
        setSearchError('Offline — select a My Foods preset or create a custom food.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleRemoveMeal = (meal: MealEntry) => {
    onUpdateDiet((prev) => {
      const nextMeals = prev.meals.filter((m) => m.id !== meal.id);
      const nextCalories = Math.max(0, (prev.calories ?? 0) - meal.calories);
      const nextProtein = Math.max(
        0,
        Math.round(((prev.protein ?? 0) - meal.protein) * 10) / 10
      );
      return {
        ...prev,
        calories: nextMeals.length === 0 && nextCalories === 0 ? null : nextCalories,
        protein: nextMeals.length === 0 && nextProtein === 0 ? null : nextProtein,
        meals: nextMeals,
      };
    });
  };

  const handleCreateCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const kcal = parseFloat(customKcal100);
    const pro = parseFloat(customPro100);
    const servG = Math.max(1, parseInt(customServingG, 10) || 100);
    if (!name || isNaN(kcal) || isNaN(pro)) return;

    onSaveMyFood({
      id: `mf-${Date.now()}`,
      name,
      source: 'my-foods',
      kcalPer100g: Math.round(kcal),
      proteinPer100g: Math.round(pro * 10) / 10,
      servingGrams: servG,
      servingLabel: `${servG}g`,
    });
    setCustomName('');
    setCustomKcal100('');
    setCustomPro100('');
    setShowCustomForm(false);
  };

  const proteinPct =
    settings.proteinTargetGrams > 0
      ? Math.min(100, Math.round(((diet.protein ?? 0) / settings.proteinTargetGrams) * 100))
      : 0;

  const calRangeLabel =
    breakdown.caloriesStatus === 'sweet-spot'
      ? 'In Range'
      : breakdown.caloriesStatus === 'half'
      ? 'Half Credit'
      : breakdown.caloriesStatus === 'zero'
      ? 'Out of Range'
      : 'Unlogged';

  const parsedGrams = Math.max(1, parseInt(gramsInput, 10) || 100);

  return (
    <article className="h-full stitch-card p-6 flex flex-col justify-between gap-3">
      <div className="flex flex-col gap-3">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[16px] bg-[#1F1F23] flex items-center justify-center text-[#A1A1AA] shrink-0">
              <Apple className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
                Diet
              </h2>
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
                1,800 kcal Cut
              </span>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full bg-[#1F1F23] px-3 py-1 text-[12px] leading-[16px] tabular-nums text-[#A1A1AA]">
            {breakdown.total}% {breakdown.closed ? 'Closed' : 'Open'}
          </span>
        </header>

        {/* Grouped inset rows: Calories & Protein */}
        <div className="stitch-inset divide-y divide-[#222228]">
          {/* Calories Row */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] leading-[16px] font-medium text-[#B0B0B8]">
                Calories
              </span>
              {editingKcal ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={kcalDraft}
                    onChange={(e) => setKcalDraft(e.target.value)}
                    onBlur={() => {
                      const v = parseInt(kcalDraft, 10);
                      onUpdateDiet((prev) => ({
                        ...prev,
                        calories: isNaN(v) || v <= 0 ? null : v,
                      }));
                      setEditingKcal(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const v = parseInt(kcalDraft, 10);
                        onUpdateDiet((prev) => ({
                          ...prev,
                          calories: isNaN(v) || v <= 0 ? null : v,
                        }));
                        setEditingKcal(false);
                      }
                    }}
                    autoFocus
                    className="w-20 rounded bg-[#141417] border border-[#222228] px-2 py-0.5 text-[14px] tabular-nums text-[#F2F2F4] focus:outline-none"
                  />
                  <span className="text-[12px] text-[#8A8A93]">/ 1,800 kcal</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setKcalDraft(diet.calories !== null ? String(diet.calories) : '');
                    setEditingKcal(true);
                  }}
                  title="Click to edit calories manually"
                  className="text-left text-[14px] leading-[18px] font-medium tabular-nums text-[#F2F2F4] hover:text-[#B0B0B8] cursor-pointer"
                >
                  {(diet.calories ?? 0).toLocaleString()} / 1,800 kcal
                </button>
              )}
            </div>
            <span className="text-[12px] leading-[16px] font-medium text-[#A1A1AA]">
              {calRangeLabel}
            </span>
          </div>

          {/* Protein Row */}
          <div className="px-4 py-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] leading-[16px] font-medium text-[#B0B0B8]">
                Protein
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[14px] leading-[18px] font-medium tabular-nums text-[#F2F2F4]">
                  {Math.round(diet.protein ?? 0)} /
                </span>
                {editingProteinTarget ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={proteinTargetDraft}
                      onChange={(e) => setProteinTargetDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const p = parseInt(proteinTargetDraft, 10);
                          if (!isNaN(p) && p >= 50 && p <= 400) onUpdateProteinTarget(p);
                          setEditingProteinTarget(false);
                        }
                      }}
                      autoFocus
                      className="w-12 rounded bg-[#141417] border border-[#222228] px-1.5 py-0.5 text-[12px] tabular-nums text-[#F2F2F4] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const p = parseInt(proteinTargetDraft, 10);
                        if (!isNaN(p) && p >= 50 && p <= 400) onUpdateProteinTarget(p);
                        setEditingProteinTarget(false);
                      }}
                      className="text-[#F2F2F4] cursor-pointer"
                    >
                      <Check className="w-3 h-3" strokeWidth={2} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setProteinTargetDraft(String(settings.proteinTargetGrams));
                      setEditingProteinTarget(true);
                    }}
                    className="inline-flex items-center gap-1 text-[14px] leading-[18px] font-medium tabular-nums text-[#F2F2F4] hover:text-[#B0B0B8] cursor-pointer"
                    title="Edit daily protein target"
                  >
                    <span>{settings.proteinTargetGrams} g</span>
                    <Pencil className="w-3 h-3 text-[#8A8A93]" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#26262C] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A1A1AA] transition-all duration-500"
                style={{ width: `${proteinPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Strict $0 Food Lookup (USDA + Open Food Facts) */}
        <form onSubmit={handleLookupSubmit} className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 rounded-[16px] bg-[#1C1C21] border border-[#222228] px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" strokeWidth={1.5} />
            <label htmlFor="food-search-input" className="sr-only">
              Search food
            </label>
            <input
              id="food-search-input"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setSearchResults([]);
                  setSearchError(null);
                }
              }}
              placeholder="Search food (USDA / Open Food Facts)..."
              className="w-full bg-transparent border-0 p-0 text-[13px] leading-[20px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:ring-0 focus:outline-none"
            />
          </div>
          <div className="w-16 flex items-center gap-1 rounded-[16px] bg-[#1C1C21] border border-[#222228] px-2.5 py-1.5">
            <label htmlFor="food-grams-input" className="sr-only">
              Grams
            </label>
            <input
              id="food-grams-input"
              type="number"
              inputMode="numeric"
              value={gramsInput}
              onChange={(e) => setGramsInput(e.target.value)}
              className="w-full bg-transparent border-0 p-0 text-right text-[12px] leading-[16px] tabular-nums text-[#F2F2F4] focus:ring-0 focus:outline-none"
            />
            <span className="text-[12px] leading-[16px] text-[#B0B0B8]">g</span>
          </div>
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="inline-flex items-center justify-center rounded-full bg-[#1C1C21] text-[#F2F2F4] border border-[#222228] px-3 py-1.5 text-[12px] leading-[16px] font-medium transition-colors duration-150 hover:bg-[#26262C] shrink-0 cursor-pointer disabled:opacity-45"
          >
            {isSearching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.6} />
            ) : (
              'Search'
            )}
          </button>
        </form>

        {/* Live USDA / Open Food Facts Results Dropdown */}
        {(searchResults.length > 0 || searchError) && (
          <div className="stitch-inset overflow-hidden">
            <div className="px-3 py-1.5 border-b border-[#222228] flex items-center justify-between text-[11px] text-[#8A8A93]">
              <span>
                {searchError ?? `Select food to log ${parsedGrams}g`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setSearchError(null);
                }}
                className="text-[#8A8A93] hover:text-[#F2F2F4] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            </div>
            {searchResults.length > 0 && (
              <div className="divide-y divide-[#222228] max-h-36 overflow-y-auto">
                {searchResults.map((food) => {
                  const estKcal = Math.round((food.kcalPer100g * parsedGrams) / 100);
                  const estPro = Math.round(((food.proteinPer100g * parsedGrams) / 100) * 10) / 10;
                  return (
                    <div
                      key={food.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#26262C]/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          logFoodItem(food, parsedGrams);
                          setSearchResults([]);
                          setQuery('');
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-[12px] text-[#F2F2F4] truncate">
                          {food.name}
                        </div>
                        <div className="text-[11px] tabular-nums text-[#8A8A93]">
                          {estKcal} kcal · {estPro}g P ({parsedGrams}g) ·{' '}
                          {food.source === 'usda'
                            ? 'USDA'
                            : food.source === 'openfoodfacts'
                            ? 'OFF'
                            : 'My Foods'}
                        </div>
                      </button>
                      {food.source !== 'my-foods' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveMyFood({
                              ...food,
                              id: `mf-${Date.now()}`,
                              source: 'my-foods',
                              servingGrams: parsedGrams,
                              servingLabel: `${parsedGrams}g`,
                            })
                          }
                          title="Save to My Foods"
                          className="p-1 text-[#8A8A93] hover:text-[#F2F2F4] cursor-pointer shrink-0"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* My Foods Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93] mr-1">
            My Foods
          </span>
          {myFoods.slice(0, 5).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => logFoodItem(preset, preset.servingGrams || 100)}
              className="rounded-full bg-[#1C1C21] border border-[#222228] px-2.5 py-1 text-[12px] leading-[16px] font-medium text-[#B0B0B8] hover:text-[#F2F2F4] hover:bg-[#26262C] transition-colors duration-150 cursor-pointer"
            >
              {preset.name.split(' ')[0]} {preset.servingGrams}g
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowCustomForm((s) => !s)}
            title="Create custom food preset"
            className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#1C1C21] border border-[#222228] text-[#B0B0B8] hover:text-[#F2F2F4] transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" strokeWidth={1.7} />
          </button>
        </div>

        {/* Inline Custom Food Form */}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustomFood}
            className="stitch-inset p-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#8A8A93]">New My Food Preset</span>
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="text-[#8A8A93] hover:text-[#F2F2F4] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            </div>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Food name (e.g., Chicken Breast)"
              className="w-full rounded-[10px] bg-[#141417] border border-[#222228] px-2.5 py-1.5 text-[12px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none"
              required
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                value={customKcal100}
                onChange={(e) => setCustomKcal100(e.target.value)}
                placeholder="kcal/100g"
                className="rounded-[10px] bg-[#141417] border border-[#222228] px-2 py-1.5 text-[12px] tabular-nums text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none"
                required
              />
              <input
                type="number"
                step="0.1"
                value={customPro100}
                onChange={(e) => setCustomPro100(e.target.value)}
                placeholder="pro/100g"
                className="rounded-[10px] bg-[#141417] border border-[#222228] px-2 py-1.5 text-[12px] tabular-nums text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none"
                required
              />
              <input
                type="number"
                value={customServingG}
                onChange={(e) => setCustomServingG(e.target.value)}
                placeholder="default g"
                className="rounded-[10px] bg-[#141417] border border-[#222228] px-2 py-1.5 text-[12px] tabular-nums text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-1.5 rounded-full bg-[#F2F2F4] text-[#0B0B0D] text-[12px] font-medium cursor-pointer"
            >
              Save Preset
            </button>
          </form>
        )}

        {/* Logged Today List */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
            Logged Today
          </span>
          <div className="stitch-inset divide-y divide-[#222228] max-h-40 overflow-y-auto">
            {diet.meals.length === 0 ? (
              <div className="px-3 py-3 text-[12px] text-[#8A8A93]">
                No foods logged yet. Tap a preset or search above.
              </div>
            ) : (
              diet.meals.map((meal) => (
                <div
                  key={meal.id}
                  className="group px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-[13px] leading-[20px] text-[#F2F2F4] truncate">
                    {meal.foodName} · {meal.grams}g
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] leading-[16px] tabular-nums text-[#B0B0B8]">
                      {meal.calories} kcal · {Math.round(meal.protein)}g P
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMeal(meal)}
                      aria-label={`Remove ${meal.foodName}`}
                      className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 text-[#8A8A93] hover:text-[#F2F2F4] transition-opacity cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3-segment sliding control for Ate Clean */}
      <div className="flex flex-col gap-2 pt-1">
        <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
          Ate Clean
        </span>
        <div
          role="tablist"
          aria-label="Diet quality"
          className="grid grid-cols-3 p-1 rounded-full bg-[#1C1C21] border border-[#222228] gap-1"
        >
          {CLEAN_OPTIONS.map((opt) => {
            const active = diet.cleanLevel === opt.id;
            return (
              <button
                key={opt.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() =>
                  onUpdateDiet((prev) => ({
                    ...prev,
                    cleanLevel: prev.cleanLevel === opt.id ? null : opt.id,
                  }))
                }
                className={`py-2 rounded-full text-[12px] leading-[16px] font-medium transition-colors duration-150 cursor-pointer ${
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
      </div>
    </article>
  );
};
