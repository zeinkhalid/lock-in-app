import { FoodItem } from '../types';

/**
 * Strict $0 Food Lookup:
 * 1. USDA FoodData Central API (whole foods — free DEMO_KEY or optional user key)
 * 2. Open Food Facts API (packaged/branded foods — completely free, no key)
 */

interface UsdaNutrient {
  nutrientId?: number;
  nutrientName?: string;
  unitName?: string;
  value?: number;
}

interface UsdaFoodHit {
  fdcId: number;
  description: string;
  brandOwner?: string;
  brandName?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: UsdaNutrient[];
}

export async function searchUsdaFoods(
  query: string,
  apiKey?: string
): Promise<FoodItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const key = apiKey?.trim() || 'DEMO_KEY';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(
    key
  )}&query=${encodeURIComponent(trimmed)}&pageSize=12&dataType=Foundation,SR%20Legacy,Survey%20(FNDDS),Branded`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`USDA API error (${res.status})`);
  }

  const data = (await res.json()) as { foods?: UsdaFoodHit[] };
  const foods = data.foods ?? [];

  return foods
    .map((f): FoodItem | null => {
      const nutrients = f.foodNutrients ?? [];
      const kcalNutrient =
        nutrients.find(
          (n) =>
            n.nutrientId === 1008 ||
            (n.nutrientName?.toLowerCase().includes('energy') &&
              n.unitName?.toUpperCase() === 'KCAL')
        ) ??
        nutrients.find((n) => n.nutrientName?.toLowerCase() === 'energy');

      const proteinNutrient = nutrients.find(
        (n) => n.nutrientId === 1003 || n.nutrientName?.toLowerCase() === 'protein'
      );

      const kcalPer100g = Math.round(kcalNutrient?.value ?? 0);
      const proteinPer100g = Math.round((proteinNutrient?.value ?? 0) * 10) / 10;

      if (kcalPer100g <= 0 && proteinPer100g <= 0) return null;

      const servingGrams =
        f.servingSize && f.servingSize > 0 && f.servingSize <= 1000
          ? Math.round(f.servingSize)
          : 100;

      return {
        id: `usda-${f.fdcId}`,
        name: f.description,
        brand: f.brandName || f.brandOwner || undefined,
        source: 'usda',
        kcalPer100g,
        proteinPer100g,
        servingGrams,
        servingLabel: `1 serving (${servingGrams}g)`,
      };
    })
    .filter((item): item is FoodItem => item !== null);
}

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  nutriments?: {
    'energy-kcal_100g'?: number;
    'energy-kcal'?: number;
    proteins_100g?: number;
    proteins?: number;
  };
}

export async function searchOpenFoodFacts(query: string): Promise<FoodItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    trimmed
  )}&search_simple=1&action=process&json=1&page_size=14&fields=code,product_name,brands,serving_quantity,serving_size,nutriments`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open Food Facts error (${res.status})`);
  }

  const data = (await res.json()) as { products?: OffProduct[] };
  const products = data.products ?? [];

  return products
    .map((p, idx): FoodItem | null => {
      const name = p.product_name?.trim();
      if (!name) return null;

      const kcal =
        Number(p.nutriments?.['energy-kcal_100g']) ||
        Number(p.nutriments?.['energy-kcal']) ||
        0;
      const protein =
        Number(p.nutriments?.proteins_100g) || Number(p.nutriments?.proteins) || 0;

      if (kcal <= 0 && protein <= 0) return null;

      const parsedServing = Number(p.serving_quantity);
      const servingGrams =
        !isNaN(parsedServing) && parsedServing > 0 && parsedServing <= 1000
          ? Math.round(parsedServing)
          : 100;

      return {
        id: `off-${p.code || idx}`,
        name,
        brand: p.brands?.split(',')[0]?.trim() || undefined,
        source: 'openfoodfacts',
        kcalPer100g: Math.round(kcal),
        proteinPer100g: Math.round(protein * 10) / 10,
        servingGrams,
        servingLabel: p.serving_size
          ? `${p.serving_size} (${servingGrams}g)`
          : `1 serving (${servingGrams}g)`,
      };
    })
    .filter((item): item is FoodItem => item !== null);
}
