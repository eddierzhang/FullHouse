import { Router, type Request, type Response } from 'express';
import {
  advanceCandidate,
  createPurchaseOrder,
  financeSummary,
  inventoryView,
  menuStats,
  receivePurchaseOrder,
  staffingCoverage,
  type StoreState,
} from './store.js';
import { ManagerAgent, listAgents, quickPrompts } from './agents/manager.js';
import { round2 } from './rng.js';

export function buildRouter(store: StoreState): Router {
  const router = Router();
  const manager = new ManagerAgent(store);

  // ---- meta ---------------------------------------------------------------
  router.get('/meta', (_req: Request, res: Response) => {
    res.json({ store: store.info, agents: listAgents(), quickPrompts: quickPrompts() });
  });

  // ---- overview -----------------------------------------------------------
  router.get('/overview', (_req: Request, res: Response) => {
    const fin = financeSummary(store);
    const inv = inventoryView(store);
    const critical = inv.filter((i) => i.status === 'critical');
    const low = inv.filter((i) => i.status === 'low');
    const equipmentIssues = store.equipment.filter((e) => e.status !== 'ok');
    const coverage = staffingCoverage(store).filter((c) => c.gap > 0);
    const spark = store.salesHistory.slice(-14).map((d) => ({ date: d.date, revenue: d.revenue, profit: round2(d.revenue - d.cogs - d.laborCost - d.opex - d.waste) }));

    const alerts: { severity: string; text: string; source: string }[] = [
      ...critical.map((c) => ({ severity: 'critical', text: `${c.name}: ${c.daysLeft} days of stock left — below supplier lead time`, source: 'Inventory Agent' })),
      ...low.map((c) => ({ severity: 'warn', text: `${c.name}: ${c.daysLeft} days left — inside reorder window`, source: 'Inventory Agent' })),
      ...equipmentIssues.map((e) => ({ severity: 'warn', text: `${e.name}: ${e.note}`, source: 'Operations Agent' })),
      ...coverage.map((c) => ({ severity: 'warn', text: `${c.day}: scheduled ${c.scheduled}, need ~${c.needed}`, source: 'Staffing Agent' })),
    ];

    res.json({
      kpis: {
        revenueToday: fin.today.revenue,
        ordersToday: fin.today.orders,
        avgTicket: fin.last7.avgTicket,
        netMargin7d: fin.last7.netMarginPct,
        laborPct7d: fin.last7.laborPct,
        profit7d: fin.last7.profit,
        revDeltaPct: fin.prev7.revenue > 0 ? round2(((fin.last7.revenue - fin.prev7.revenue) / fin.prev7.revenue) * 100) : 0,
        lowStockCount: critical.length + low.length,
        openPOs: store.purchaseOrders.filter((p) => p.status !== 'delivered').length,
      },
      alerts,
      spark,
      equipment: store.equipment,
    });
  });

  // ---- sales --------------------------------------------------------------
  router.get('/sales', (req: Request, res: Response) => {
    const days = Math.min(90, Number(req.query.days ?? 90));
    const history = store.salesHistory.slice(-days);
    const fin = financeSummary(store);

    const byCategory: Record<string, { revenue: number; units: number }> = {};
    const byItem: Record<string, number> = {};
    const last14 = store.salesHistory.slice(-14);
    for (const d of last14) {
      for (const [id, count] of Object.entries(d.itemCounts)) {
        const item = store.menu.find((m) => m.id === id);
        if (!item) continue;
        byCategory[item.category] = byCategory[item.category] ?? { revenue: 0, units: 0 };
        byCategory[item.category].revenue = round2(byCategory[item.category].revenue + item.price * count);
        byCategory[item.category].units += count;
        byItem[id] = (byItem[id] ?? 0) + item.price * count;
      }
    }

    const dowRevenue = [0, 0, 0, 0, 0, 0, 0];
    const dowCount = [0, 0, 0, 0, 0, 0, 0];
    for (const d of history) {
      dowRevenue[d.dow] += d.revenue;
      dowCount[d.dow] += 1;
    }

    const topItems = Object.entries(byItem)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, revenue]) => {
        const item = store.menu.find((m) => m.id === id)!;
        return { id, name: item.name, category: item.category, revenue: round2(revenue) };
      });

    res.json({
      daily: history.map((d) => ({
        date: d.date,
        revenue: d.revenue,
        profit: round2(d.revenue - d.cogs - d.laborCost - d.opex - d.waste),
        cogs: d.cogs,
        labor: d.laborCost,
        orders: d.orders,
        event: d.event,
      })),
      finance: fin,
      byCategory: Object.entries(byCategory).map(([category, v]) => ({ category, ...v })),
      dowRevenue: dowRevenue.map((v, i) => ({ day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i], avg: round2(dowCount[i] ? v / dowCount[i] : 0) })),
      topItems,
    });
  });

  // ---- menu ---------------------------------------------------------------
  router.get('/menu', (_req: Request, res: Response) => {
    const stats = menuStats(store);
    res.json({ stats, items: store.menu });
  });

  // ---- inventory ----------------------------------------------------------
  router.get('/inventory', (_req: Request, res: Response) => {
    const rows = inventoryView(store).map((r) => ({
      ...r,
      supplier: store.suppliers.find((s) => s.id === r.supplierId)?.name,
    }));
    res.json({ rows });
  });

  router.post('/inventory/reorder', (req: Request, res: Response) => {
    const { supplierId, lines } = req.body as { supplierId: string; lines: { ingredientId: string; qty: number }[] };
    const supplier = store.suppliers.find((s) => s.id === supplierId);
    if (!supplier || !Array.isArray(lines) || !lines.length) {
      res.status(400).json({ error: 'supplierId and non-empty lines required' });
      return;
    }
    const priced = lines.map((l) => ({
      ingredientId: l.ingredientId,
      qty: l.qty,
      unitCost: store.ingredients.find((i) => i.id === l.ingredientId)?.unitCost ?? 0,
    }));
    const po = createPurchaseOrder(store, supplierId, priced, 'manual');
    res.json({ po });
  });

  // ---- supply chain ---------------------------------------------------------
  router.get('/supply', (_req: Request, res: Response) => {
    const inv = inventoryView(store);
    const suggestedBySupplier = store.suppliers.map((s) => {
      const items = inv.filter((i) => i.supplierId === s.id && (i.status !== 'ok' || i.stock <= i.reorderPoint));
      return {
        supplierId: s.id,
        supplier: s.name,
        leadTimeDays: s.leadTimeDays,
        items: items.map((i) => ({ ingredientId: i.id, name: i.name, unit: i.unit, qty: i.suggestedOrderQty, unitCost: i.unitCost, status: i.status })),
      };
    }).filter((s) => s.items.length);
    res.json({
      suppliers: store.suppliers,
      orders: store.purchaseOrders.map((p) => ({ ...p, supplier: store.suppliers.find((s) => s.id === p.supplierId)?.name })),
      suggestedBySupplier,
    });
  });

  router.post('/supply/orders/:id/receive', (req: Request, res: Response) => {
    const po = receivePurchaseOrder(store, req.params.id);
    if (!po) {
      res.status(404).json({ error: 'PO not found' });
      return;
    }
    res.json({ po, inventory: inventoryView(store) });
  });

  // ---- staff ----------------------------------------------------------------
  router.get('/staff', (_req: Request, res: Response) => {
    const fin = financeSummary(store);
    res.json({
      employees: store.employees,
      coverage: staffingCoverage(store),
      candidates: store.candidates,
      labor7d: fin.last7.labor,
      laborPct: fin.last7.laborPct,
    });
  });

  router.post('/staff/candidates/:id/advance', (req: Request, res: Response) => {
    const c = advanceCandidate(store, req.params.id);
    if (!c) {
      res.status(404).json({ error: 'candidate not found' });
      return;
    }
    res.json({ candidate: c, employees: store.employees });
  });

  // ---- agents ----------------------------------------------------------------
  router.get('/agents', (_req: Request, res: Response) => {
    res.json({ manager: { id: 'manager', name: 'FullHouse Manager', role: 'Routes questions to the right specialist agents and synthesizes one answer.' }, agents: listAgents() });
  });

  router.post('/agents/ask', (req: Request, res: Response) => {
    const message = String(req.body?.message ?? '').trim();
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    const turn = manager.ask(message);
    res.json(turn);
  });

  return router;
}
