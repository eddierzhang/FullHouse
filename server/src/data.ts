export type MenuCategory = 'milk-tea' | 'fruit-tea' | 'topping' | 'snack';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  /** ingredientId -> quantity consumed per unit sold */
  recipe: Record<string, number>;
  mixWeight: number; // relative popularity in order generation
  description: string;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  unitCost: number;
  stock: number;
  par: number;
  reorderPoint: number;
  supplierId: string;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  leadTimeDays: number;
  reliability: number; // % on-time
  priceTrend: 'up' | 'down' | 'flat';
  contact: string;
}

export interface Employee {
  id: string;
  name: string;
  role: 'Store Manager' | 'Shift Lead' | 'Senior Barista' | 'Barista';
  type: 'FT' | 'PT';
  hourlyRate: number;
  status: 'active' | 'on-leave';
  hireDate: string;
  rating: number; // 1-5
}

export type CandidateStage = 'applied' | 'screening' | 'interview' | 'trial' | 'offer' | 'hired' | 'rejected';

export interface Candidate {
  id: string;
  name: string;
  position: string;
  stage: CandidateStage;
  appliedAt: string;
  score: number; // 0-100 interview/trial score
  note: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  lines: { ingredientId: string; qty: number; unitCost: number }[];
  status: 'draft' | 'ordered' | 'in-transit' | 'delivered';
  createdAt: string;
  etaDays: number;
  source: 'manual' | 'agent' | 'standing';
}

export interface Equipment {
  id: string;
  name: string;
  status: 'ok' | 'due-service' | 'attention';
  note: string;
  nextService: string;
}

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------
export const SUPPLIERS: Supplier[] = [
  { id: 'golden-leaf', name: 'Golden Leaf Tea Co.', category: 'Tea leaves & matcha', leadTimeDays: 6, reliability: 97, priceTrend: 'up', contact: 'orders@goldenleaf.example' },
  { id: 'pacific-dairy', name: 'Pacific Dairy', category: 'Dairy & alt-milks', leadTimeDays: 2, reliability: 99, priceTrend: 'flat', contact: 'sales@pacificdairy.example' },
  { id: 'pearl-direct', name: 'Pearl Direct Imports', category: 'Tapioca & toppings', leadTimeDays: 8, reliability: 93, priceTrend: 'up', contact: 'hello@pearldirect.example' },
  { id: 'sweet-source', name: 'SweetSource Supply', category: 'Syrups & powders', leadTimeDays: 5, reliability: 96, priceTrend: 'flat', contact: 'team@sweetsource.example' },
  { id: 'packpro', name: 'PackPro Packaging', category: 'Cups, lids, straws', leadTimeDays: 4, reliability: 98, priceTrend: 'down', contact: 'support@packpro.example' },
  { id: 'fresh-farms', name: 'Fresh Farms Produce', category: 'Fruit, eggs, ice', leadTimeDays: 1, reliability: 95, priceTrend: 'flat', contact: 'desk@freshfarms.example' },
];

// ---------------------------------------------------------------------------
// Ingredients (stock levels intentionally tell a story: some healthy, some low)
// ---------------------------------------------------------------------------
export const INGREDIENTS: Ingredient[] = [
  { id: 'tapioca', name: 'Tapioca Pearls', unit: 'kg', unitCost: 3.8, stock: 32, par: 180, reorderPoint: 90, supplierId: 'pearl-direct' },
  { id: 'popping-boba', name: 'Popping Boba', unit: 'kg', unitCost: 8.9, stock: 24, par: 20, reorderPoint: 10, supplierId: 'pearl-direct' },
  { id: 'grass-jelly', name: 'Grass Jelly', unit: 'kg', unitCost: 4.6, stock: 15, par: 20, reorderPoint: 8, supplierId: 'pearl-direct' },
  { id: 'pudding-mix', name: 'Egg Pudding Mix', unit: 'kg', unitCost: 7.8, stock: 8, par: 14, reorderPoint: 5, supplierId: 'sweet-source' },
  { id: 'whole-milk', name: 'Whole Milk', unit: 'L', unitCost: 1.35, stock: 150, par: 160, reorderPoint: 55, supplierId: 'pacific-dairy' },
  { id: 'oat-milk', name: 'Oat Milk', unit: 'L', unitCost: 2.1, stock: 18, par: 40, reorderPoint: 14, supplierId: 'pacific-dairy' },
  { id: 'black-tea', name: 'Black Tea Leaves', unit: 'kg', unitCost: 21, stock: 10, par: 16, reorderPoint: 6, supplierId: 'golden-leaf' },
  { id: 'green-tea', name: 'Green Tea Leaves', unit: 'kg', unitCost: 24, stock: 6, par: 12, reorderPoint: 4.5, supplierId: 'golden-leaf' },
  { id: 'oolong', name: 'Oolong Tea Leaves', unit: 'kg', unitCost: 28, stock: 4.5, par: 10, reorderPoint: 3.5, supplierId: 'golden-leaf' },
  { id: 'matcha', name: 'Matcha Powder', unit: 'kg', unitCost: 96, stock: 1.4, par: 4, reorderPoint: 1.5, supplierId: 'golden-leaf' },
  { id: 'taro', name: 'Taro Powder', unit: 'kg', unitCost: 12.5, stock: 10, par: 14, reorderPoint: 6, supplierId: 'sweet-source' },
  { id: 'brown-syrup', name: 'Brown Sugar Syrup', unit: 'L', unitCost: 4.2, stock: 16, par: 30, reorderPoint: 10, supplierId: 'sweet-source' },
  { id: 'mango', name: 'Mango Purée', unit: 'kg', unitCost: 6.8, stock: 8, par: 24, reorderPoint: 9, supplierId: 'fresh-farms' },
  { id: 'passionfruit', name: 'Passionfruit Syrup', unit: 'L', unitCost: 7.2, stock: 12, par: 18, reorderPoint: 7, supplierId: 'sweet-source' },
  { id: 'lychee', name: 'Lychee Syrup', unit: 'L', unitCost: 6.4, stock: 10, par: 18, reorderPoint: 6.5, supplierId: 'sweet-source' },
  { id: 'wintermelon', name: 'Winter Melon Syrup', unit: 'L', unitCost: 5.0, stock: 12.0, par: 20, reorderPoint: 8, supplierId: 'sweet-source' },
  { id: 'cups', name: '16oz Cups', unit: 'pcs', unitCost: 0.052, stock: 1750, par: 3000, reorderPoint: 1100, supplierId: 'packpro' },
  { id: 'lids', name: 'Dome Lids', unit: 'pcs', unitCost: 0.028, stock: 1700, par: 3000, reorderPoint: 1100, supplierId: 'packpro' },
  { id: 'straws', name: 'Fat Straws', unit: 'pcs', unitCost: 0.016, stock: 2400, par: 3500, reorderPoint: 1200, supplierId: 'packpro' },
  { id: 'ice', name: 'Ice (bags)', unit: 'bag', unitCost: 1.1, stock: 40, par: 60, reorderPoint: 20, supplierId: 'fresh-farms' },
  { id: 'eggs', name: 'Eggs', unit: 'dozen', unitCost: 3.6, stock: 20, par: 30, reorderPoint: 12, supplierId: 'fresh-farms' },
  { id: 'waffle-mix', name: 'Egg Waffle Mix', unit: 'kg', unitCost: 5.4, stock: 26, par: 30, reorderPoint: 12, supplierId: 'sweet-source' },
];

const PACKAGING = { cups: 1, lids: 1, straws: 1, ice: 0.06 };

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------
export const MENU: MenuItem[] = [
  {
    id: 'classic-pearl', name: 'Classic Pearl Milk Tea', category: 'milk-tea', price: 5.5, mixWeight: 21,
    recipe: { 'black-tea': 0.009, 'whole-milk': 0.18, tapioca: 0.065, ...PACKAGING },
    description: 'House black tea, fresh milk, chewy tapioca pearls. The anchor SKU.',
  },
  {
    id: 'brown-sugar', name: 'Brown Sugar Boba Milk', category: 'milk-tea', price: 6.75, mixWeight: 19,
    recipe: { 'black-tea': 0.004, 'whole-milk': 0.2, tapioca: 0.085, 'brown-syrup': 0.035, ...PACKAGING },
    description: 'Caramelized brown sugar stripes, extra pearls, no tea — pure comfort.',
  },
  {
    id: 'taro-milk', name: 'Taro Milk Tea', category: 'milk-tea', price: 6.0, mixWeight: 11,
    recipe: { 'black-tea': 0.006, 'whole-milk': 0.18, taro: 0.04, tapioca: 0.06, ...PACKAGING },
    description: 'Creamy taro root powder blended into milk tea.',
  },
  {
    id: 'matcha-latte', name: 'Matcha Boba Latte', category: 'milk-tea', price: 6.5, mixWeight: 9,
    recipe: { matcha: 0.007, 'whole-milk': 0.22, tapioca: 0.06, ...PACKAGING },
    description: 'Ceremonial-grade matcha whisked with milk over pearls.',
  },
  {
    id: 'mango-green', name: 'Mango Green Tea', category: 'fruit-tea', price: 5.75, mixWeight: 10,
    recipe: { 'green-tea': 0.009, mango: 0.07, ...PACKAGING },
    description: 'Jasmine green tea shaken with real mango purée.',
  },
  {
    id: 'passionfruit', name: 'Passionfruit Black Tea', category: 'fruit-tea', price: 5.5, mixWeight: 9,
    recipe: { 'black-tea': 0.009, passionfruit: 0.055, ...PACKAGING },
    description: 'Tart passionfruit syrup over cold-brewed black tea.',
  },
  {
    id: 'lychee-oolong', name: 'Lychee Oolong', category: 'fruit-tea', price: 5.75, mixWeight: 8,
    recipe: { oolong: 0.009, lychee: 0.045, ...PACKAGING },
    description: 'Floral oolong sweetened with lychee.',
  },
  {
    id: 'wintermelon', name: 'Winter Melon Tea', category: 'fruit-tea', price: 5.0, mixWeight: 5,
    recipe: { 'green-tea': 0.006, wintermelon: 0.06, ...PACKAGING },
    description: 'Old-school winter melon syrup, light and refreshing.',
  },
  {
    id: 'egg-waffle', name: 'Egg Waffle (Gai Daan Jai)', category: 'snack', price: 4.75, mixWeight: 0,
    recipe: { eggs: 0.12, 'waffle-mix': 0.095 },
    description: 'Hong Kong–style egg waffle, made to order. Pairs with any milk tea.',
  },
  {
    id: 'top-boba', name: 'Extra Tapioca Pearls', category: 'topping', price: 0.75, mixWeight: 45, recipe: { tapioca: 0.04 }, description: 'Double the chew.' },
  {
    id: 'top-popping', name: 'Popping Boba', category: 'topping', price: 0.8, mixWeight: 25, recipe: { 'popping-boba': 0.04 }, description: 'Juice-filled bursting pearls.' },
  {
    id: 'top-jelly', name: 'Grass Jelly', category: 'topping', price: 0.6, mixWeight: 15, recipe: { 'grass-jelly': 0.05 }, description: 'Herbal jelly cubes.' },
  {
    id: 'top-pudding', name: 'Egg Pudding', category: 'topping', price: 0.75, mixWeight: 15, recipe: { 'pudding-mix': 0.04 }, description: 'Silky caramel pudding.' },
];

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------
export const EMPLOYEES: Employee[] = [
  { id: 'e1', name: 'Dana Whitfield', role: 'Store Manager', type: 'FT', hourlyRate: 26.5, status: 'active', hireDate: '2023-03-12', rating: 4.8 },
  { id: 'e2', name: 'Marcus Osei', role: 'Shift Lead', type: 'FT', hourlyRate: 19.25, status: 'active', hireDate: '2023-08-01', rating: 4.6 },
  { id: 'e3', name: 'Lily Tran', role: 'Senior Barista', type: 'FT', hourlyRate: 17.5, status: 'active', hireDate: '2024-01-20', rating: 4.7 },
  { id: 'e4', name: 'Jordan Blake', role: 'Barista', type: 'FT', hourlyRate: 16.25, status: 'active', hireDate: '2024-06-15', rating: 4.2 },
  { id: 'e5', name: 'Emma Ruiz', role: 'Barista', type: 'PT', hourlyRate: 15.75, status: 'active', hireDate: '2024-09-02', rating: 4.4 },
  { id: 'e6', name: 'Noah Kim', role: 'Barista', type: 'PT', hourlyRate: 15.5, status: 'active', hireDate: '2025-02-10', rating: 4.0 },
  { id: 'e7', name: 'Sophie Chen', role: 'Barista', type: 'PT', hourlyRate: 15.25, status: 'on-leave', hireDate: '2025-05-19', rating: 4.3 },
];

export const CANDIDATES: Candidate[] = [
  { id: 'c1', name: 'Mia Johnson', position: 'Barista (PT)', stage: 'offer', appliedAt: '2026-08-11', score: 91, note: 'Nailed the trial shift; latte-art baseline, great customer warmth. Offer out 2026-08-26.' },
  { id: 'c2', name: 'Riley Nguyen', position: 'Barista (PT)', stage: 'trial', appliedAt: '2026-08-15', score: 84, note: 'Trial shift scheduled Sat morning rush. Prior boba experience.' },
  { id: 'c3', name: 'Sam Patel', position: 'Barista (FT)', stage: 'interview', appliedAt: '2026-08-18', score: 78, note: '2 yrs café experience, opening-shift availability.' },
  { id: 'c4', name: 'Chloe Adams', position: 'Barista (PT)', stage: 'screening', appliedAt: '2026-08-21', score: 72, note: 'Strong availability (evenings/weekends), no beverage experience.' },
  { id: 'c5', name: 'Diego Torres', position: 'Barista (PT)', stage: 'applied', appliedAt: '2026-08-25', score: 0, note: 'Resume received via in-store QR.' },
  { id: 'c6', name: 'Leo Brown', position: 'Barista (PT)', stage: 'rejected', appliedAt: '2026-08-09', score: 45, note: 'Availability conflicts with weekend peaks.' },
];

export const EQUIPMENT: Equipment[] = [
  { id: 'eq1', name: 'Cup Sealing Machine', status: 'ok', note: 'Film feed replaced 2026-08-10.', nextService: '2026-10-15' },
  { id: 'eq2', name: 'Tea Kettles / Brewers', status: 'ok', note: 'Descaling on weekly schedule.', nextService: '2026-09-08' },
  { id: 'eq3', name: 'Ice Machine', status: 'attention', note: 'Output down ~15% on weekend peaks; filter suspected.', nextService: '2026-09-02' },
  { id: 'eq4', name: 'Refrigerators (2)', status: 'ok', note: 'Temp logs in range 34–38°F.', nextService: '2026-11-01' },
  { id: 'eq5', name: 'Egg Waffle Irons', status: 'due-service', note: 'Plate coating wearing on unit #2; non-stick spray usage up.', nextService: '2026-09-05' },
];

export const STORE_INFO = {
  name: 'Boba House',
  location: '214 University Ave, Midtown',
  brand: 'FullHouse',
  openHours: '10:00–22:00 daily',
  seats: 18,
  openedAt: '2023-03-12',
  healthInspection: '2026-09-18',
  lastAuditScore: 96,
};
