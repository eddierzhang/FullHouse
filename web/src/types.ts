export interface StoreInfo {
  name: string;
  location: string;
  brand: string;
  openHours: string;
  seats: number;
  openedAt: string;
  healthInspection: string;
  lastAuditScore: number;
}

export interface AgentInfo {
  id: string;
  name: string;
  tag: string;
  role: string;
}

export interface Meta {
  store: StoreInfo;
  agents: AgentInfo[];
  quickPrompts: string[];
}

export interface Alert {
  severity: 'info' | 'good' | 'warn' | 'critical';
  text: string;
  source: string;
}

export interface Overview {
  kpis: {
    revenueToday: number;
    ordersToday: number;
    avgTicket: number;
    netMargin7d: number;
    laborPct7d: number;
    profit7d: number;
    revDeltaPct: number;
    lowStockCount: number;
    openPOs: number;
  };
  alerts: Alert[];
  spark: { date: string; revenue: number; profit: number }[];
  equipment: { id: string; name: string; status: string; note: string; nextService: string }[];
}

export interface Period {
  revenue: number;
  cogs: number;
  labor: number;
  opex: number;
  waste: number;
  orders: number;
  profit: number;
  grossMarginPct: number;
  netMarginPct: number;
  laborPct: number;
  avgTicket: number;
  perDay: number;
}

export interface SalesData {
  daily: { date: string; revenue: number; profit: number; cogs: number; labor: number; orders: number; event?: string }[];
  finance: { last7: Period; prev7: Period; last28: Period; today: Period };
  byCategory: { category: string; revenue: number; units: number }[];
  dowRevenue: { day: string; avg: number }[];
  topItems: { id: string; name: string; category: string; revenue: number }[];
}

export interface MenuStat {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  marginPct: number;
  units14d: number;
  revenue14d: number;
  popularity: number;
  quadrant: 'star' | 'plowhorse' | 'puzzle' | 'dog';
}

export interface InventoryRow {
  id: string;
  name: string;
  unit: string;
  unitCost: number;
  stock: number;
  par: number;
  reorderPoint: number;
  supplierId: string;
  supplier: string;
  avgDailyUse: number;
  daysLeft: number;
  leadTimeDays: number;
  status: 'critical' | 'low' | 'watch' | 'ok';
  suggestedOrderQty: number;
}

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  supplier: string;
  lines: { ingredientId: string; qty: number; unitCost: number }[];
  status: 'draft' | 'ordered' | 'in-transit' | 'delivered';
  createdAt: string;
  etaDays: number;
  source: string;
}

export interface SupplyData {
  suppliers: { id: string; name: string; category: string; leadTimeDays: number; reliability: number; priceTrend: string; contact: string }[];
  orders: PurchaseOrderView[];
  suggestedBySupplier: {
    supplierId: string;
    supplier: string;
    leadTimeDays: number;
    items: { ingredientId: string; name: string; unit: string; qty: number; unitCost: number; status: string }[];
  }[];
}

export interface StaffData {
  employees: { id: string; name: string; role: string; type: string; hourlyRate: number; status: string; hireDate: string; rating: number }[];
  coverage: { dow: number; day: string; needed: number; scheduled: number; gap: number }[];
  candidates: { id: string; name: string; position: string; stage: string; appliedAt: string; score: number; note: string }[];
  labor7d: number;
  laborPct: number;
}

export interface TranscriptMessage {
  from: string;
  to: string;
  kind: 'task' | 'reply' | 'followup-task' | 'followup-reply' | 'note';
  text: string;
  ts: number;
}

export interface AgentSection {
  agentId: string;
  summary: string;
  findings: { label: string; value?: string; severity: string }[];
  actions: { label: string; detail?: string }[];
}

export interface ManagerTurn {
  question: string;
  intents: string[];
  transcript: TranscriptMessage[];
  headline: string;
  sections: AgentSection[];
  consolidatedActions: { label: string; detail?: string }[];
}
