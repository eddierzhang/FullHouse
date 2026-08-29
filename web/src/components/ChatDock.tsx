import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import type { ManagerTurn, Meta, TranscriptMessage } from '../types.js';

interface ChatTurn {
  question: string;
  turn?: ManagerTurn;
}

const TAG_CLASS: Record<string, string> = {
  manager: 'manager',
  sales: 'fin',
  inventory: 'inv',
  'supply-chain': 'scm',
  staffing: 'hrs',
  product: 'prd',
  operations: 'ops',
};

export default function ChatDock({ meta, onClose }: { meta: Meta; onClose: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const nameOf = (id: string) =>
    id === 'manager' ? 'Manager' : meta.agents.find((a) => a.id === id)?.name ?? id;
  const tagOf = (id: string) =>
    id === 'manager' ? 'MGR' : meta.agents.find((a) => a.id === id)?.tag ?? id.slice(0, 3).toUpperCase();

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [turns, busy]);

  const ask = async (message: string) => {
    const q = message.trim();
    if (!q || busy) return;
    setInput('');
    setTurns((t) => [...t, { question: q }]);
    setBusy(true);
    try {
      const turn = await api.post<ManagerTurn>('/agents/ask', { message: q });
      setTurns((t) => [...t.slice(0, -1), { question: q, turn }]);
    } catch (e) {
      setTurns((t) => [...t.slice(0, -1), { question: q }]);
      alert(`Manager unavailable: ${String((e as Error).message ?? e)}`);
    } finally {
      setBusy(false);
    }
  };

  const renderTranscript = (messages: TranscriptMessage[]) => (
    <div>
      {messages.map((m, i) => {
        if (m.kind === 'note') {
          return (
            <div key={i} className="agent-row">
              <div className="agent-tag manager">MGR</div>
              <div className="agent-msg note">{m.text}</div>
            </div>
          );
        }
        const isTask = m.kind === 'task' || m.kind === 'followup-task';
        const actor = isTask ? m.from : m.to === 'manager' ? m.from : m.to;
        return (
          <div key={i} className="agent-row">
            <div className={`agent-tag ${TAG_CLASS[actor] ?? 'ops'}`}>{tagOf(actor)}</div>
            <div className={`agent-msg ${isTask ? 'task' : 'reply'}`}>
              <div className="who">
                {nameOf(m.from)} → {nameOf(m.to)}
                {m.kind.startsWith('followup') ? ' · follow-up' : ''}
              </div>
              {m.text}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="chat-dock">
      <div className="chat-head">
        <div className="agent-tag manager" style={{ width: 44, padding: '7px 0', borderRadius: 8 }}>MGR</div>
        <div>
          <div className="chat-head-title">FullHouse Manager</div>
          <div className="chat-head-sub">coordinates {meta.agents.length} specialist agents · {meta.store.name}</div>
        </div>
        <button className="chat-close" onClick={onClose} aria-label="Close chat">×</button>
      </div>

      <div className="chat-body" ref={bodyRef}>
        {turns.length === 0 && !busy && (
          <div className="chat-bubble">
            <div className="headline">Morning — I have the floor.</div>
            Ask me about any part of the business, or request a full briefing. I'll route your question to the
            right specialist agents and bring back one answer.
          </div>
        )}

        {turns.map((t, i) => (
          <div key={i}>
            <div className="chat-user" style={{ marginTop: i === 0 ? 0 : 16 }}>{t.question}</div>

            {t.turn ? (
              <div className="chat-bubble">
                {renderTranscript(t.turn.transcript)}
                <div className="headline" style={{ marginTop: 14 }}>{t.turn.headline}</div>
                {t.turn.sections.map((s) => {
                  const agent = meta.agents.find((a) => a.id === s.agentId);
                  return (
                    <div key={s.agentId} style={{ marginTop: 12 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <div className={`agent-tag ${TAG_CLASS[s.agentId] ?? 'ops'}`}>{agent?.tag}</div>
                        <strong style={{ fontSize: 12.5 }}>{agent?.name}</strong>
                      </div>
                      <div style={{ marginTop: 6, color: 'var(--muted)' }}>{s.summary}</div>
                      <div className="findings">
                        {s.findings.map((f, j) => (
                          <div className="finding" key={j}>
                            <span className={`dot ${f.severity}`} />
                            <span className="f-label">{f.label}</span>
                            <span className="f-value">{f.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {t.turn.consolidatedActions.length > 0 && (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--faint)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                      Recommended actions
                    </div>
                    {t.turn.consolidatedActions.map((a, j) => (
                      <div className="action-item" key={j}>
                        <div>
                          {a.label}
                          {a.detail && <div className="a-detail">{a.detail}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="typing"><span className="pulse" /> Manager is consulting the team…</div>
            )}
          </div>
        ))}
      </div>

      <div className="chat-quick">
        {meta.quickPrompts.map((p) => (
          <button key={p} className="quick-chip" onClick={() => ask(p)} disabled={busy}>
            {p}
          </button>
        ))}
      </div>

      <div className="chat-input-row">
        <input
          className="chat-input"
          placeholder="Ask the manager… e.g. 'What's running low?'"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask(input)}
          disabled={busy}
        />
        <button className="btn" onClick={() => ask(input)} disabled={busy || !input.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}
