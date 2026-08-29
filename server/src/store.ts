import {
  CANDIDATES,
  EMPLOYEES,
  EQUIPMENT,
  INGREDIENTS,
  MENU,
  STORE_INFO,
  SUPPLIERS,
  type Candidate,
  type Equipment,
  type Ingredient,
  type PurchaseOrder,
  type Supplier,
} from './data.js';
import { generateSalesHistory, itemCost, type DaySales } from './sales.js';
import { round2 } from './rng.js';

// ---------------------------------------------------------------------------
// Derived views
// ---------------------------------------------------------------------------

export interface InventoryView extends Ingredient {
  avgDailyUse: number;
  daysLeft: number;
  leadTimeDays: number;
  status: 'critical' | 'low' | 'watch' | 'ok';
  suggestedOrderQty: number;
}

export interface MenuStats {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  marginPct: number;
  units14d: number;
  revenue14d: number;
  popularity: number; // 0..1 relative within category
  quadrant: 'star' | 'plowhorse' | 'puzzle' | 'dog';
}

export interface CoverageRow {
  dow: number;
  day: string;
  needed: number;
  scheduled: number;
  gap: number; // >0 understaffed
}

export interface StoreState {
  info: typeof STORE_INFO;
  menu: typeof MENU;
  ingredients: Ingredient[];
  suppliers: Supplier[];
  employees: typeof EMPLOYEES;
  candidates: Candidate[];
  equipment: Equipment[];
  purchaseOrders: PurchaseOrder[];
  salesHistory: DaySales[];
  poCounter: number;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function createStore(): StoreState {
  const salesHistory = generateSalesHistory(90);
  const state: StoreState = {
    info: STORE_INFO,
    menu: MENU,
    ingredients: INGREDIENTS.map((i) => ({ ...i })),
    suppliers: SUPPLIERS.map((s) => ({ ...s })),
    employees: EMPLOYEES.map((e) => ({ ...e })),
    candidates: CANDIDATES.map((c) => ({ ...c })),
    equipment: EQUIPMENT.map((e) => ({ ...e })),
    purchaseOrders: [
      {
        id: 'PO-1042',
        supplierId: 'pearl-direct',
        lines: [
          { ingredientId: 'tapioca', qty: 40, unitCost: 3.8 },
          { ingredientId: 'popping-boba', qty: 8, unitCost: 8.9 },
        ],
        status: 'in-transit',
        createdAt: daysAgoISO(4),
        etaDays: 2,
        source: 'agent',
      },
      {
        id: 'PO-1043',
        supplierId: 'packpro',
        lines: [
          { ingredientId: 'cups', qty: 2000, unitCost: 0.052 },
          { ingredientId: 'lids', qty: 2000, unitCost: 0.028 },
          { ingredientId: 'straws', qty: 2500, unitCost: 0.016 },
        ],
        status: 'ordered',
        createdAt: daysAgoISO(1),
        etaDays: 4,
        source: 'manual',
      },
      {
        id: 'PO-1041',
        supplierId: 'golden-leaf',
        lines: [
          { ingredientId: 'matcha', qty: 3, unitCost: 96 },
          { ingredientId: 'oolong', qty: 6, unitCost: 28 },
        ],
        status: 'delivered',
        createdAt: daysAgoISO(6),
        etaDays: 6,
        source: 'manual',
      },
    ],
    salesHistory,
    poCounter: 1044,
  };
  return state;
}

function daysAgoISO(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Analytics helpers
// ---------------------------------------------------------------------------

function recent(s: StoreState, n: number): DaySales[] {
  return s.salesHistory.slice(-n);
}

export function ingredientDailyUse(s: StoreState): Record<string, number> {
  const use: Record<string, number> = {};
  const days = recent(s, 14);
  for (const day of days) {
    for (const [itemId, count] of Object.entries(day.itemCounts)) {
      const item = s.menu.find((m) => m.id === itemId);
      if (!item) continue;
      for (const [ing, qty] of Object.entries(item.recipe)) {
        use[ing] = (use[ing] ?? 0) + qty * count;
      }
    }
  }
  for (const k of Object.keys(use)) use[k] = use[k] / days.length;
  return use;
}

export function inventoryView(s: StoreState): InventoryView[] {
  const use = ingredientDailyUse(s);
  return s.ingredients.map((ing) => {
    const supplier = s.suppliers.find((x) => x.id === ing.supplierId)!;
    const avgDailyUse = use[ing.id] ?? 0;
    const daysLeftRaw = avgDailyUse > 0 ? ing.stock / avgDailyUse : 999;
    const daysLeft = Math.min(999, Math.round(daysLeftRaw * 10) / 10);
    const safetyDays = 2;
    const status: InventoryView['status'] =
      daysLeftRaw < supplier.leadTimeDays + 1 ? 'critical'
      : daysLeftRaw < supplier.leadTimeDays + safetyDays ? 'low'
      : ing.stock <= ing.reorderPoint ? 'watch'
      : 'ok';
    const suggestedOrderQty = Math.max(0, Math.ceil(ing.par - ing.stock));
    return { ...ing, avgDailyUse: round2(avgDailyUse * 100) / 100, daysLeft, leadTimeDays: supplier.leadTimeDays, status, suggestedOrderQty };
  });
}

export function menuStats(s: StoreState): MenuStats[] {
  const days = recent(s, 14);
  const counts: Record<string, number> = {};
  for (const day of days) {
    for (const [id, c] of Object.entries(day.itemCounts)) counts[id] = (counts[id] ?? 0) + c;
  }
  const stats: MenuStats[] = s.menu.map((m) => {
    const cost = itemCost(m);
    const units14d = counts[m.id] ?? 0;
    const revenue14d = round2(units14d * m.price);
    return {
      id: m.id,
      name: m.name,
      category: m.category,
      price: m.price,
      cost: round2(cost),
      marginPct: m.price > 0 ? round2(((m.price - cost) / m.price) * 100) : 0,
      units14d,
      revenue14d,
      popularity: 0,
      quadrant: 'puzzle' as const,
    };
  });

  // popularity relative within category
  for (const cat of ['milk-tea', 'fruit-tea', 'topping', 'snack']) {
    const group = stats.filter((x) => x.category === cat);
    const max = Math.max(1, ...group.map((g) => g.units14d));
    for (const g of group) g.popularity = round2((g.units14d / max) * 100) / 100;
  }

  // quadrant via median margin & median popularity (drinks + snacks only get full treatment)
  const sellable = stats.filter((x) => x.category !== 'topping');
  const med = (arr: number[]) => {
    const a = [...arr].sort((x, y) => x - y);
    return a[Math.floor(a.length / 2)] ?? 0;
  };
  const medMargin = med(sellable.map((x) => x.marginPct));
  const medPop = med(sellable.map((x) => x.popularity));
  for (const x of stats) {
    if (x.category === 'topping') {
      x.quadrant = x.popularity >= 0.3 ? 'star' : 'puzzle';
      continue;
    }
    const hiM = x.marginPct >= medMargin;
    const hiP = x.popularity >= medPop;
    x.quadrant = hiM && hiP ? 'star' : !hiM && hiP ? 'plowhorse' : hiM && !hiP ? 'puzzle' : 'dog';
  }
  return stats;
}

export function financeSummary(s: StoreState) {
  const sum = (days: DaySales[]) => {
    const revenue = days.reduce((a, d) => a + d.revenue, 0);
    const cogs = days.reduce((a, d) => a + d.cogs, 0);
    const labor = days.reduce((a, d) => a + d.laborCost, 0);
    const opex = days.reduce((a, d) => a + d.opex, 0);
    const waste = days.reduce((a, d) => a + d.waste, 0);
    const orders = days.reduce((a, d) => a + d.orders, 0);
    const profit = revenue - cogs - labor - opex - waste;
    return {
      revenue: round2(revenue),
      cogs: round2(cogs),
      labor: round2(labor),
      opex: round2(opex),
      waste: round2(waste),
      orders,
      profit: round2(profit),
      grossMarginPct: revenue > 0 ? round2(((revenue - cogs) / revenue) * 100) : 0,
      netMarginPct: revenue > 0 ? round2((profit / revenue) * 100) : 0,
      laborPct: revenue > 0 ? round2((labor / revenue) * 100) : 0,
      avgTicket: orders > 0 ? round2(revenue / orders) : 0,
      perDay: round2(revenue / Math.max(1, days.length)),
    };
  };
  const last7 = sum(recent(s, 7));
  const prev7 = sum(s.salesHistory.slice(-14, -7));
  const last28 = sum(recent(s, 28));
  const today = s.salesHistory[s.salesHistory.length - 1];
  return { last7, prev7, last28, today: sum([today]) };
}

export function staffingCoverage(s: StoreState): CoverageRow[] {
  const last14 = recent(s, 14);
  const ordersByDow: number[] = [0, 0, 0, 0, 0, 0, 0];
  const cntByDow: number[] = [0, 0, 0, 0, 0, 0, 0];
  for (const d of last14) {
    ordersByDow[d.dow] += d.orders;
    cntByDow[d.dow] += 1;
  }
  // ~68 drink-orders per staff-day, plus one extra person for the weekend peak-hour crunch
  const scheduled = [5.5, 5, 4, 5, 5, 5, 6];
  return ordersByDow.map((total, dow) => {
    const avg = cntByDow[dow] > 0 ? total / cntByDow[dow] : 0;
    const needed = Math.max(2, Math.ceil(avg / 68) + (dow === 5 || dow === 6 ? 1 : 0));
    return {
      dow,
      day: DAY_NAMES[dow],
      needed,
      scheduled: scheduled[dow],
      gap: round2(Math.max(0, needed - scheduled[dow]) * 100) / 100,
    };
  });
}

export function openPOValue(s: StoreState): number {
  return round2(
    s.purchaseOrders
      .filter((p) => p.status !== 'delivered')
      .reduce((a, p) => a + p.lines.reduce((x, l) => x + l.qty * l.unitCost, 0), 0),
  );
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function createPurchaseOrder(s: StoreState, supplierId: string, lines: PurchaseOrder['lines'], source: PurchaseOrder['source'] = 'manual'): PurchaseOrder {
  const supplier = s.suppliers.find((x) => x.id === supplierId);
  const po: PurchaseOrder = {
    id: `PO-${s.poCounter++}`,
    supplierId,
    lines,
    status: 'ordered',
    createdAt: new Date().toISOString().slice(0, 10),
    etaDays: supplier?.leadTimeDays ?? 5,
    source,
  };
  s.purchaseOrders.unshift(po);
  return po;
}

export function advanceCandidate(s: StoreState, id: string): Candidate | undefined {
  const order: Candidate['stage'][] = ['applied', 'screening', 'interview', 'trial', 'offer', 'hired'];
  const c = s.candidates.find((x) => x.id === id);
  if (!c) return undefined;
  const idx = order.indexOf(c.stage);
  if (idx >= 0 && idx < order.length - 1) c.stage = order[idx + 1];
  if (c.stage === 'hired') {
    s.employees.push({
      id: `e${s.employees.length + 1}-${Date.now()}`,
      name: c.name,
      role: 'Barista',
      type: c.position.includes('FT') ? 'FT' : 'PT',
      hourlyRate: 15.5,
      status: 'active',
      hireDate: new Date().toISOString().slice(0, 10),
      rating: 3.5,
    });
  }
  return c;
}

export function receivePurchaseOrder(s: StoreState, poId: string): PurchaseOrder | undefined {
  const po = s.purchaseOrders.find((p) => p.id === poId);
  if (!po || po.status === 'delivered') return po;
  po.status = 'delivered';
  for (const line of po.lines) {
    const ing = s.ingredients.find((i) => i.id === line.ingredientId);
    if (ing) ing.stock = round2((ing.stock + line.qty) * 100) / 100;
  }
  return po;
}
