import type { StoreState } from '../store.js';

export interface Finding {
  label: string;
  value?: string;
  severity: 'info' | 'good' | 'warn' | 'critical';
}

export interface AgentAction {
  label: string;
  detail?: string;
}

export interface AgentResponse {
  agentId: string;
  summary: string;
  findings: Finding[];
  actions: AgentAction[];
  /** internal flags for manager follow-up logic */
  flags: Record<string, unknown>;
}

export interface SubAgent {
  id: string;
  name: string;
  tag: string;
  role: string;
  consult(task: string, store: StoreState): AgentResponse;
}

export interface TranscriptMessage {
  from: string; // agent id or 'manager' or 'user'
  to: string;
  kind: 'task' | 'reply' | 'followup-task' | 'followup-reply' | 'note';
  text: string;
  ts: number;
}

export interface ManagerTurn {
  question: string;
  intents: string[];
  transcript: TranscriptMessage[];
  headline: string;
  sections: AgentResponse[];
  consolidatedActions: AgentAction[];
}
