import type { StoreState } from '../store.js';
import { SUB_AGENTS, inventoryAgent, salesAgent, supplyChainAgent } from './subagents.js';
import type { AgentResponse, ManagerTurn, SubAgent, TranscriptMessage } from './types.js';

interface IntentDef {
  id: string;
  agentId: string;
  pattern: RegExp;
  task: string;
}

const INTENTS: IntentDef[] = [
  {
    id: 'sales',
    agentId: 'sales',
    pattern: /\b(sales|revenue|profit|margin|money|perform(ance|ing)|trend|week|month|growth|ticket|orders)\b/i,
    task: 'Analyze recent sales and profit performance, including week-over-week deltas and cost stack.',
  },
  {
    id: 'inventory',
    agentId: 'inventory',
    pattern: /\b(inventory|stock(ed)?|running (low|out)|short(age)?|out of|par level|reorder|supplies|ingredient)\b/i,
    task: 'Review stock levels and burn rates, and flag any ingredients at risk of stocking out.',
  },
  {
    id: 'supply',
    agentId: 'supply-chain',
    pattern: /\b(supplier|vendor|purchase order|\bPO\b|deliver(y|ies)|lead time|ship|inbound|replenish)\b/i,
    task: 'Report on open purchase orders, supplier reliability, and inbound deliveries.',
  },
  {
    id: 'staffing',
    agentId: 'staffing',
    pattern: /\b(staff\w*|hir(e|ing)|candidate|recruit|schedule|shift|coverage|barista|employee|labor|understaffed|roster|rush)\b/i,
    task: 'Check schedule coverage against forecast, labor cost share, and hiring pipeline status.',
  },
  {
    id: 'product',
    agentId: 'product',
    pattern: /\b(menu|product|price|pricing|drink|item|bestseller|bundle|promo(tion)?|special|new (drink|item)|drop|retire)\b/i,
    task: 'Run menu engineering: identify stars/plowhorses/puzzles/dogs and pricing or promo levers.',
  },
  {
    id: 'operations',
    agentId: 'operations',
    pattern: /\b(equipment|maintenance|service|clean(liness)?|inspection|health|safety|waste|audit|machine|repair)\b/i,
    task: 'Check equipment health, waste rate, and food-safety/inspection readiness.',
  },
];

const BRIEFING = /\b(briefing|brief|overview|status|how (are|is) (we|the|business|shop)|morning|full picture|everything)\b/i;

export function listAgents(): { id: string; name: string; tag: string; role: string }[] {
  return SUB_AGENTS.map((a) => ({ id: a.id, name: a.name, tag: a.tag, role: a.role }));
}

export class ManagerAgent {
  id = 'manager';
  name = 'FullHouse Manager';

  constructor(private store: StoreState) {}

  ask(message: string): ManagerTurn {
    const transcript: TranscriptMessage[] = [];
    const now = Date.now();
    const say = (from: string, to: string, kind: TranscriptMessage['kind'], text: string) =>
      transcript.push({ from, to, kind, text, ts: now + transcript.length });

    const lower = message.toLowerCase();
    const isBriefing = BRIEFING.test(lower);
    const matched = isBriefing
      ? INTENTS.map((i) => i.id)
      : INTENTS.filter((i) => i.pattern.test(lower)).map((i) => i.id);

    const intents = matched.length ? matched : ['sales'];
    if (!matched.length) {
      say('manager', 'manager', 'note', `No specific domain matched "${message}", so I'll start with the financials and go from there.`);
    }
    if (isBriefing) {
      say('manager', 'manager', 'note', 'Briefing requested — fanning out to all six department agents.');
    }

    const sections: AgentResponse[] = [];
    const agentById = new Map<string, SubAgent>(SUB_AGENTS.map((a) => [a.id, a]));

    // Round 1: parallel-style consultation (deterministic, ordered)
    for (const intentId of intents) {
      const def = INTENTS.find((i) => i.id === intentId)!;
      const agent = agentById.get(def.agentId)!;
      say('manager', agent.id, 'task', def.task);
      const res = agent.consult(def.task, this.store);
      sections.push(res);
      say(agent.id, 'manager', 'reply', res.summary);
    }

    // Round 2: cross-agent follow-ups based on flags
    const invSection = sections.find((s) => s.agentId === 'inventory');
    const criticalItems = (invSection?.flags.criticalItems as string[] | undefined) ?? [];
    if (criticalItems.length && !intents.includes('supply')) {
      const names = criticalItems.join(', ');
      say('manager', 'manager', 'note', `Inventory flagged ${names} as critical — looping in Supply Chain for an expedite plan.`);
      const scTask = `Draft an expedited reorder plan for these critical items: ${names}.`;
      say('manager', supplyChainAgent.id, 'followup-task', scTask);
      const res = supplyChainAgent.consult(scTask, this.store);
      sections.push(res);
      say(supplyChainAgent.id, 'manager', 'followup-reply', res.summary);
    }

    const salesSection = sections.find((s) => s.agentId === 'sales');
    if (salesSection?.flags.declining && !intents.includes('product')) {
      say('manager', 'manager', 'note', 'Revenue is declining — asking Product Strategy for promo and pricing levers.');
      say('manager', 'product', 'followup-task', 'Revenue is soft. Propose pricing/promo levers to recover momentum.');
      const res = agentById.get('product')!.consult('Propose promo levers', this.store);
      sections.push(res);
      say('product', 'manager', 'followup-reply', res.summary);
    }

    // Dedup if same agent was consulted twice
    const seen = new Set<string>();
    const deduped = sections.filter((s) => (seen.has(s.agentId) ? false : (seen.add(s.agentId), true)));

    // Synthesize headline
    const headline = this.synthesize(deduped, isBriefing);

    // Consolidated top actions: critical first
    const consolidatedActions = deduped
      .flatMap((s) => s.actions.map((a) => ({ ...a, owner: s.agentId })))
      .slice(0, 6);

    return {
      question: message,
      intents,
      transcript,
      headline,
      sections: deduped,
      consolidatedActions,
    };
  }

  private synthesize(sections: AgentResponse[], isBriefing: boolean): string {
    const critCount = sections.reduce((a, s) => a + s.findings.filter((f) => f.severity === 'critical').length, 0);
    const warnCount = sections.reduce((a, s) => a + s.findings.filter((f) => f.severity === 'warn').length, 0);
    if (isBriefing) {
      return critCount
        ? `Shop is profitable but ${critCount} critical issue${critCount > 1 ? 's need' : ' needs'} same-day action; ${warnCount} more on watch. Details by department below.`
        : `Healthy day overall: ${warnCount ? warnCount + ' items on watch, no fires' : 'no urgent issues'}. Department breakdown below.`;
    }
    return sections.map((s) => s.summary).join(' ');
  }
}

export function quickPrompts(): string[] {
  return [
    'Good morning — give me the full briefing.',
    "What's running low, and what should we reorder?",
    'Are we staffed for the weekend rush?',
    'Which menu items should we push, price up, or drop?',
    'How did sales and profit trend this week?',
    'Any equipment or health-inspection risks?',
  ];
}

export { inventoryAgent, salesAgent };
