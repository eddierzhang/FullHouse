import { financeSummary, inventoryView, menuStats, staffingCoverage, type StoreState } from '../store.js';
import { fmtMoney } from '../rng.js';
import type { AgentResponse, Finding, SubAgent } from './types.js';

const money = fmtMoney;
const pct = (n: number) => `${n.toFixed(1)}%`;

// ---------------------------------------------------------------------------
// Inventory Agent
// ---------------------------------------------------------------------------
export const inventoryAgent: SubAgent = {
  id: 'inventory',
  name: 'Inventory Agent',
  tag: 'INV',
  role: 'Tracks stock levels, burn rates, and stockout risk for every ingredient.',
  consult(_task, store): AgentResponse {
    const rows = inventoryView(store);
    const critical = rows.filter((r) => r.status === 'critical');
    const low = rows.filter((r) => r.status === 'low');
    const watch = rows.filter((r) => r.status === 'watch');
    const ok = rows.filter((r) => r.status === 'ok');

    const findings: Finding[] = [
      { label: 'Stock health', value: `${ok.length} OK · ${watch.length} at reorder point · ${low.length} low · ${critical.length} critical`, severity: critical.length ? 'critical' : low.length ? 'warn' : 'good' },
      ...critical.map((r) => ({
        label: r.name,
        value: `${r.daysLeft} days of stock left (supplier lead time ${r.leadTimeDays}d)`,
        severity: 'critical' as const,
      })),
      ...low.map((r) => ({
        label: r.name,
        value: `${r.daysLeft} days left — order window closing (lead time ${r.leadTimeDays}d)`,
        severity: 'warn' as const,
      })),
    ];

    const worst = [...critical, ...low].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 3);
    const summary = critical.length
      ? `${critical.length} ingredient${critical.length > 1 ? 's' : ''} will stock out before the next delivery can arrive: ${critical.map((c) => c.name).join(', ')}. Expedite orders are needed.`
      : low.length
        ? `No imminent stockouts, but ${low.length} item${low.length > 1 ? 's are' : ' is'} inside the reorder window: ${low.map((l) => l.name).join(', ')}.`
        : 'All ingredients are comfortably stocked. No ordering pressure this week.';

    return {
      agentId: 'inventory',
      summary,
      findings,
      actions: worst.map((r) => ({
        label: `Reorder ${r.name} — ${r.suggestedOrderQty} ${r.unit} to par`,
        detail: `Covers ~${Math.max(7, r.leadTimeDays + 7)} days at current burn rate.`,
      })),
      flags: { criticalItems: critical.map((c) => c.id), lowItems: low.map((l) => l.id) },
    };
  },
};

// ---------------------------------------------------------------------------
// Supply Chain Agent
// ---------------------------------------------------------------------------
export const supplyChainAgent: SubAgent = {
  id: 'supply-chain',
  name: 'Supply Chain Agent',
  tag: 'SCM',
  role: 'Manages suppliers, lead times, purchase orders, and inbound deliveries.',
  consult(task, store): AgentResponse {
    const rows = inventoryView(store);
    const suppliers = store.suppliers;
    const openPOs = store.purchaseOrders.filter((p) => p.status !== 'delivered');
    const openValue = openPOs.reduce((a, p) => a + p.lines.reduce((x, l) => x + l.qty * l.unitCost, 0), 0);

    const findings: Finding[] = [
      { label: 'Open purchase orders', value: `${openPOs.length} POs worth ${money(openValue)} inbound`, severity: 'info' },
      ...openPOs.map((p) => ({
        label: `${p.id} · ${suppliers.find((s) => s.id === p.supplierId)?.name}`,
        value: `${p.status}, ETA ${p.etaDays}d — ${p.lines.map((l) => l.qty + ' ' + l.ingredientId).join(', ')}`,
        severity: p.etaDays <= 2 ? ('good' as const) : ('info' as const),
      })),
    ];

    // Build a suggested order plan, grouped by supplier
    const needOrder = task.toLowerCase().includes('plan') || task.toLowerCase().includes('reorder');
    const mentioned = store.ingredients.filter((i) => task.toLowerCase().includes(i.id)).map((i) => i.id);
    const belowPar = rows.filter((r) => r.status === 'critical' || r.status === 'low' || r.stock <= r.reorderPoint);
    const suggested = mentioned.length ? rows.filter((r) => mentioned.includes(r.id)) : belowPar;
    const planned: Finding[] = [];
    let planCost = 0;
    if (needOrder) {
      for (const sup of suppliers) {
        const items = suggested.filter((r) => r.supplierId === sup.id);
        if (!items.length) continue;
        const cost = items.reduce((a, r) => a + r.suggestedOrderQty * r.unitCost, 0);
        planCost += cost;
        planned.push({
          label: `${sup.name} (lead ${sup.leadTimeDays}d)`,
          value: `${items.map((i) => `${i.name} ×${i.suggestedOrderQty} ${i.unit}`).join(' · ')} — ~${money(cost)}`,
          severity: items.some((i) => i.status === 'critical') ? 'critical' : 'warn',
        });
      }
      findings.push(...planned);
    }

    const risky = suppliers.filter((s) => s.reliability < 95);
    if (risky.length) {
      findings.push({
        label: 'Supplier risk',
        value: `${risky.map((r) => `${r.name} (${r.reliability}% on-time)`).join(', ')} — keep safety stock on their items`,
        severity: 'warn',
      });
    }
    const rising = suppliers.filter((s) => s.priceTrend === 'up');
    if (rising.length) {
      findings.push({
        label: 'Price trend',
        value: `${rising.map((r) => r.name).join(', ')} trending up — consider locking volume`,
        severity: 'info',
      });
    }

    const summary = needOrder
      ? `I drafted a replenishment plan across ${new Set(suggested.map((s) => s.supplierId)).size} suppliers, ~${money(planCost)} total. Longest lead time is ${Math.max(0, ...suggested.map((s) => s.leadTimeDays))} days, so critical items should be ordered today.`
      : `${openPOs.length} purchase orders are open (${money(openValue)} inbound). ${risky.length ? 'Watch Pearl Direct reliability on tapioca — it is the longest lead-time item in the shop.' : 'Supplier performance looks stable.'}`;

    return {
      agentId: 'supply-chain',
      summary,
      findings,
      actions: needOrder
        ? [{ label: `Issue ${planned.length} purchase orders (${money(planCost)})`, detail: 'Approve in the Supply Chain tab or ask me to draft POs.' }]
        : [],
      flags: { planCost, suggestedCount: suggested.length },
    };
  },
};

// ---------------------------------------------------------------------------
// Staffing Agent
// ---------------------------------------------------------------------------
export const staffingAgent: SubAgent = {
  id: 'staffing',
  name: 'Staffing & Hiring Agent',
  tag: 'HRS',
  role: 'Handles scheduling, coverage, labor cost, and the hiring pipeline.',
  consult(_task, store): AgentResponse {
    const coverage = staffingCoverage(store);
    const fin = financeSummary(store);
    const active = store.employees.filter((e) => e.status === 'active');
    const onLeave = store.employees.filter((e) => e.status === 'on-leave');
    const gaps = coverage.filter((c) => c.gap > 0);
    const pipeline = store.candidates.filter((c) => c.stage !== 'rejected' && c.stage !== 'hired');

    const findings: Finding[] = [
      { label: 'Active roster', value: `${active.length} staff (${active.filter((e) => e.type === 'FT').length} FT / ${active.filter((e) => e.type === 'PT').length} PT)${onLeave.length ? `, ${onLeave.length} on leave (${onLeave.map((o) => o.name).join(', ')})` : ''}`, severity: 'info' },
      { label: 'Labor cost (7d)', value: `${money(fin.last7.labor)} — ${pct(fin.last7.laborPct)} of revenue`, severity: fin.last7.laborPct > 34 ? 'warn' : 'good' },
      ...gaps.map((g) => ({
        label: `${g.day} coverage`,
        value: `need ~${g.needed} on shift, ${g.scheduled} scheduled (−${g.gap})`,
        severity: 'warn' as const,
      })),
      {
        label: 'Hiring pipeline',
        value: `${pipeline.length} active candidates — ${pipeline.map((c) => `${c.name} (${c.stage})`).join(', ')}`,
        severity: 'info',
      },
    ];

    const offerReady = pipeline.find((c) => c.stage === 'offer');
    const trialReady = pipeline.find((c) => c.stage === 'trial');

    const summary = gaps.length
      ? `${gaps.length} days are understaffed (${gaps.map((g) => g.day).join(', ')}), driven by ${onLeave.length ? `${onLeave[0].name}'s leave and ` : ''}weekend peaks. Labor is running at ${pct(fin.last7.laborPct)} of revenue${offerReady ? `, but ${offerReady.name} already has an offer out — closing it fixes most of the gap.` : '.'}`
      : 'Coverage matches forecasted demand all week and labor cost is in a healthy band.';

    const actions = [
      ...(offerReady ? [{ label: `Close the offer with ${offerReady.name} (score ${offerReady.score})`, detail: 'Fastest path to closing weekend coverage gaps.' }] : []),
      ...(trialReady ? [{ label: `Run ${trialReady.name}'s trial shift this weekend`, detail: 'Scores above 80 historically convert to hire.' }] : []),
      ...(gaps.length > 1 ? [{ label: 'Open one more PT barista req', detail: 'Evenings Fri–Sun remain thin after current pipeline.' }] : []),
    ];

    return { agentId: 'staffing', summary, findings, actions, flags: { gaps: gaps.length, offerReady: !!offerReady } };
  },
};

// ---------------------------------------------------------------------------
// Product Strategy Agent
// ---------------------------------------------------------------------------
export const productAgent: SubAgent = {
  id: 'product',
  name: 'Product Strategy Agent',
  tag: 'PRD',
  role: 'Menu engineering, pricing, promotions, and new-product direction.',
  consult(_task, store): AgentResponse {
    const stats = menuStats(store);
    const core = stats.filter((s) => s.category !== 'topping');
    const stars = core.filter((s) => s.quadrant === 'star');
    const dogs = core.filter((s) => s.quadrant === 'dog');
    const plowhorses = core.filter((s) => s.quadrant === 'plowhorse');
    const puzzles = core.filter((s) => s.quadrant === 'puzzle');

    const best = [...core].sort((a, b) => b.revenue14d - a.revenue14d)[0];
    const snackAttach = store.salesHistory.slice(-14).reduce((a, d) => a + (d.itemCounts['egg-waffle'] ?? 0), 0);
    const drinks14 = store.salesHistory.slice(-14).reduce((a, d) => a + d.orders, 0);
    const attachPct = (snackAttach / Math.max(1, drinks14)) * 100;

    const findings: Finding[] = [
      { label: 'Menu mix (14d)', value: `${stars.length} stars · ${plowhorses.length} plowhorses · ${puzzles.length} puzzles · ${dogs.length} dogs`, severity: 'info' },
      { label: `Top earner: ${best.name}`, value: `${money(best.revenue14d)} revenue, ${pct(best.marginPct)} margin`, severity: 'good' },
      ...plowhorses.map((p) => ({
        label: `Plowhorse: ${p.name}`,
        value: `sells well but margin ${pct(p.marginPct)} — test +$0.25 or trim recipe cost`,
        severity: 'warn' as const,
      })),
      ...puzzles.map((p) => ({
        label: `Puzzle: ${p.name}`,
        value: `margin ${pct(p.marginPct)} but low pull — needs placement or a promo`,
        severity: 'info' as const,
      })),
      ...dogs.map((d) => ({
        label: `Dog: ${d.name}`,
        value: 'low margin and low volume — candidate to retire or rework',
        severity: 'critical' as const,
      })),
      { label: 'Snack attach rate', value: `${attachPct.toFixed(1)}% of drink orders add an egg waffle`, severity: attachPct > 16 ? 'good' : 'warn' },
    ];

    const actions = [
      ...(plowhorses[0] ? [{ label: `Test +$0.25 on ${plowhorses[0].name}`, detail: 'High-volume, price-tolerant; monitor volume for 2 weeks.' }] : []),
      ...(puzzles[0] ? [{ label: `Feature ${puzzles[0].name} as "Staff Pick" on the board`, detail: 'High-margin item needs visibility, not a discount.' }] : []),
      ...(dogs[0] ? [{ label: `Rework or retire ${dogs[0].name}`, detail: 'Frees menu real estate and simplifies prep.' }] : []),
      { label: 'Bundle: milk tea + egg waffle for $9.50', detail: `Attach is ${attachPct.toFixed(0)}%; a bundle lifts snack units and average ticket.` },
      { label: 'Fall seasonal: Osmanthus Oolong + hot-drink menu', detail: 'Oolong stock is healthy; seasonal launches historically add ~12% weekly revenue.' },
    ];

    return {
      agentId: 'product',
      summary: `${best.name} is carrying the menu (${money(best.revenue14d)}/14d). ${plowhorses.length} item${plowhorses.length === 1 ? '' : 's'} sell well below margin target and ${dogs.length} item${dogs.length === 1 ? '' : 's'} earn their keep poorly. Biggest lever: bundle the egg waffle — attach is only ${attachPct.toFixed(0)}%.`,
      findings,
      actions,
      flags: { dogs: dogs.map((d) => d.id) },
    };
  },
};

// ---------------------------------------------------------------------------
// Sales & Profit Agent
// ---------------------------------------------------------------------------
export const salesAgent: SubAgent = {
  id: 'sales',
  name: 'Sales & Profit Agent',
  tag: 'FIN',
  role: 'Owns revenue, margins, trends, and unit economics.',
  consult(_task, store): AgentResponse {
    const fin = financeSummary(store);
    const { last7, prev7, last28 } = fin;
    const revDelta = prev7.revenue > 0 ? ((last7.revenue - prev7.revenue) / prev7.revenue) * 100 : 0;
    const profitDelta = prev7.profit > 0 ? ((last7.profit - prev7.profit) / prev7.profit) * 100 : 0;
    const trend = store.salesHistory.slice(-28).map((d) => d.revenue);
    const firstHalf = trend.slice(0, 14).reduce((a, b) => a + b, 0);
    const secondHalf = trend.slice(14).reduce((a, b) => a + b, 0);
    const monthlyDir = secondHalf >= firstHalf ? 'up' : 'down';

    const events = store.salesHistory.slice(-30).filter((d) => d.event);

    const findings: Finding[] = [
      { label: 'Revenue (7d)', value: `${money(last7.revenue)} vs ${money(prev7.revenue)} prior wk (${revDelta >= 0 ? '+' : ''}${revDelta.toFixed(1)}%)`, severity: revDelta >= 0 ? 'good' : 'warn' },
      { label: 'Net profit (7d)', value: `${money(last7.profit)} — ${pct(last7.netMarginPct)} net margin`, severity: last7.netMarginPct >= 18 ? 'good' : 'warn' },
      { label: 'Average ticket', value: `${money(last7.avgTicket)} per order, ${last7.orders} orders`, severity: 'info' },
      { label: 'Cost stack (7d)', value: `COGS ${pct((last7.cogs / last7.revenue) * 100)} · labor ${pct(last7.laborPct)} · opex ${money(last7.opex)}`, severity: 'info' },
      { label: '28-day direction', value: `revenue ${monthlyDir} ${Math.abs(((secondHalf - firstHalf) / firstHalf) * 100).toFixed(1)}% half-over-half`, severity: monthlyDir === 'up' ? 'good' : 'warn' },
      ...(events.length ? [{ label: 'Recent events', value: events.map((e) => `${e.event} (${e.date.slice(5)})`).join(' · '), severity: 'info' as const }] : []),
    ];

    const declining = revDelta < -2;
    const summary = `Last week: ${money(last7.revenue)} revenue (${revDelta >= 0 ? '+' : ''}${revDelta.toFixed(1)}% wk/wk), ${money(last7.profit)} net at ${pct(last7.netMarginPct)}. Ticket is ${money(last7.avgTicket)}. ${monthlyDir === 'up' ? 'The 28-day trend is still climbing.' : '28-day momentum has softened — promo calendar may be stale.'}`;

    return {
      agentId: 'sales',
      summary,
      findings,
      actions: declining
        ? [{ label: 'Launch a weekday afternoon happy hour', detail: 'Target the 14:00–16:00 trough with 15% off fruit teas.' }]
        : [{ label: 'Keep current promo cadence', detail: 'Weekly rhythm is holding revenue above trend.' }],
      flags: { declining, revDelta },
    };
  },
};

// ---------------------------------------------------------------------------
// Operations Agent
// ---------------------------------------------------------------------------
export const operationsAgent: SubAgent = {
  id: 'operations',
  name: 'Operations Agent',
  tag: 'OPS',
  role: 'Equipment health, food safety, cleanliness, and waste control.',
  consult(_task, store): AgentResponse {
    const attention = store.equipment.filter((e) => e.status !== 'ok');
    const inspection = store.info.healthInspection;
    const daysToInspection = Math.max(0, Math.round((new Date(inspection).getTime() - Date.now()) / 86400000));
    const wastePct = (financeSummary(store).last7.waste / Math.max(1, financeSummary(store).last7.cogs)) * 100;

    const findings: Finding[] = [
      ...attention.map((e) => ({
        label: e.name,
        value: `${e.status === 'attention' ? 'Needs attention' : 'Service due'} — ${e.note}`,
        severity: e.status === 'attention' ? ('warn' as const) : ('info' as const),
      })),
      { label: 'Health inspection', value: `${inspection} (in ${daysToInspection} days) — last audit ${store.info.lastAuditScore}/100`, severity: daysToInspection < 25 ? 'warn' : 'info' },
      { label: 'Waste rate', value: `${wastePct.toFixed(1)}% of COGS over 7 days`, severity: wastePct > 2.5 ? 'warn' : 'good' },
      { label: 'Store', value: `${store.info.location} · ${store.info.openHours}`, severity: 'info' },
    ];

    const summary = attention.length
      ? `${attention.length} equipment item${attention.length > 1 ? 's' : ''} need work (${attention.map((a) => a.name).join(', ')}). Inspection is ${daysToInspection} days out — last score was ${store.info.lastAuditScore}/100.`
      : 'Equipment is healthy, waste is in band, and the shop is inspection-ready.';

    return {
      agentId: 'operations',
      summary,
      findings,
      actions: [
        ...attention.map((e) => ({ label: `Book service: ${e.name}`, detail: e.note })),
        ...(daysToInspection < 25 ? [{ label: 'Run a mock health audit this week', detail: `Self-audit before the ${inspection} inspection.` }] : []),
      ],
      flags: { attention: attention.length },
    };
  },
};

export const SUB_AGENTS: SubAgent[] = [
  salesAgent,
  inventoryAgent,
  supplyChainAgent,
  staffingAgent,
  productAgent,
  operationsAgent,
];
