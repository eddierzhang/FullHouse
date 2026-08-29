import type { Meta } from '../types.js';
import { Card, PageHead } from '../components/ui.js';

export default function AgentTeam({ meta, onAsk }: { meta: Meta; onAsk: () => void }) {
  return (
    <>
      <PageHead
        title="Agent Team"
        sub="A manager agent coordinates six specialists. Each owns a domain, reports findings, and proposes actions."
      />

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div className="agent-tag manager">MGR</div>
        <div>
          <h4 style={{ margin: '0 0 4px', fontSize: 14 }}>FullHouse Manager</h4>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12.5, lineHeight: 1.55 }}>
            Understands your question, routes it to the right specialists, runs follow-ups across agents (e.g.
            Inventory flags a shortage → Supply Chain drafts the expedite plan), and synthesizes one answer with
            consolidated actions.
          </p>
          <button className="btn" style={{ marginTop: 10 }} onClick={onAsk}>Talk to the Manager</button>
        </div>
      </div>

      <div className="grid cols-2">
        {meta.agents.map((a) => (
          <Card key={a.id}>
            <div className="agent-card">
              <div className={`agent-tag ${a.tag.toLowerCase()}`}>{a.tag}</div>
              <div>
                <h4>{a.name}</h4>
                <p>{a.role}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
