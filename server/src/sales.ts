import { INGREDIENTS, MENU, EMPLOYEES, type MenuItem } from './data.js';
import { mulberry32, pickWeighted, round2 } from './rng.js';

export interface DaySales {
  date: string; // YYYY-MM-DD
  dow: number; // 0=Sun
  orders: number; // drink orders
  units: number; // total units incl. toppings & snacks
  revenue: number;
  cogs: number;
  laborCost: number;
  opex: number;
  waste: number;
  itemCounts: Record<string, number>;
  event?: string;
}

const DOW_FACTOR = [1.22, 0.88, 0.9, 0.94, 1.0, 1.12, 1.32]; // Sun..Sat
const BASE_ORDERS = 260;
const SHIFT_PER_DOW = [5.5, 5, 4, 5, 5, 5, 6]; // staff on shift Sun..Sat
const SHIFT_HOURS = 6.5;
const AVG_WAGE = EMPLOYEES.filter((e) => e.role !== 'Store Manager').reduce((a, e) => a + e.hourlyRate, 0) /
  (EMPLOYEES.length - 1);
const MANAGER_DAILY = (26.5 * 40) / 7; // salaried-equivalent allocation
const FIXED_OPEX = 560; // rent/utilities/marketing/misc allocated per day

const drinks = MENU.filter((m) => m.category === 'milk-tea' || m.category === 'fruit-tea');
const toppings = MENU.filter((m) => m.category === 'topping');
const snack = MENU.find((m) => m.id === 'egg-waffle')!;

export function itemCost(item: MenuItem): number {
  return Object.entries(item.recipe).reduce((sum, [ing, qty]) => {
    const ingCost: Record<string, number> = INGREDIENT_COSTS;
    return sum + (ingCost[ing] ?? 0) * qty;
  }, 0);
}

const INGREDIENT_COSTS: Record<string, number> = Object.fromEntries(
  INGREDIENTS.map((i) => [i.id, i.unitCost]),
);

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function generateSalesHistory(days = 90, end = new Date()): DaySales[] {
  const rng = mulberry32(20260829);
  const out: DaySales[] = [];
  const promoDays = new Map<number, string>();
  promoDays.set(days - 20, 'Loyalty 2x Points Day');
  promoDays.set(days - 41, 'BOGO Fruit Tea Tuesday');
  promoDays.set(days - 62, 'Summer Menu Launch');

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const dow = d.getDay();

    const growth = 1 + 0.0015 * (days - i);
    const rain = rng() < 0.08 ? 0.82 : 1;
    const noise = 0.92 + rng() * 0.16;
    let orders = BASE_ORDERS * DOW_FACTOR[dow] * growth * rain * noise;
    let event: string | undefined;
    if (promoDays.has(i)) {
      event = promoDays.get(i);
      orders *= 1.22 + rng() * 0.18;
    }
    orders = Math.round(orders);

    const itemCounts: Record<string, number> = {};
    let revenue = 0;
    let cogs = 0;

    const drinkWeights = drinks.map((x) => x.mixWeight);
    for (let o = 0; o < orders; o++) {
      const drink = pickWeighted(rng, drinks, drinkWeights);
      itemCounts[drink.id] = (itemCounts[drink.id] ?? 0) + 1;
      revenue += drink.price;
      cogs += itemCost(drink);

      // toppings: 38% one, 12% two
      const toppingRoll = rng();
      const nToppings = toppingRoll < 0.12 ? 2 : toppingRoll < 0.5 ? 1 : 0;
      const topWeights = toppings.map((t) => t.mixWeight);
      for (let t = 0; t < nToppings; t++) {
        const top = pickWeighted(rng, toppings, topWeights);
        itemCounts[top.id] = (itemCounts[top.id] ?? 0) + 1;
        revenue += top.price;
        cogs += itemCost(top);
      }
      // snack attach
      if (rng() < 0.14) {
        itemCounts[snack.id] = (itemCounts[snack.id] ?? 0) + 1;
        revenue += snack.price;
        cogs += itemCost(snack);
      }
    }

    const laborCost = SHIFT_PER_DOW[dow] * SHIFT_HOURS * AVG_WAGE + MANAGER_DAILY;
    const waste = cogs * (0.012 + rng() * 0.02);
    const opex = FIXED_OPEX;

    out.push({
      date: isoDate(d),
      dow,
      orders,
      units: Object.values(itemCounts).reduce((a, b) => a + b, 0),
      revenue: round2(revenue),
      cogs: round2(cogs),
      laborCost: round2(laborCost),
      opex,
      waste: round2(waste),
      itemCounts,
      event,
    });
  }
  return out;
}
