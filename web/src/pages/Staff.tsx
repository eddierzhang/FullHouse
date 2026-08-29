import { useCallback, useEffect, useState } from 'react';
import { api, money, pct } from '../api.js';
import type { StaffData } from '../types.js';
import { Card, Chip, PageHead, Spinner } from '../components/ui.js';

const STAGES = ['applied', 'screening', 'interview', 'trial', 'offer'] as const;

export default function Staff() {
  const [data, setData] = useState<StaffData | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<StaffData>('/staff').then(setData).catch(console.error);
  }, []);

  useEffect(load, [load]);

  const advance = async (id: string, name: string) => {
    try {
      const { candidate } = await api.post<{ candidate: { stage: string } }>(`/staff/candidates/${id}/advance`);
      setMsg(`${name} moved to "${candidate.stage}".`);
      load();
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    }
  };

  if (!data) return <Spinner />;

  const activePipe = data.candidates.filter((c) => !['hired', 'rejected'].includes(c.stage));

  return (
    <>
      <PageHead title="Staff & Hiring" sub="Roster, weekly coverage vs. forecast demand, labor economics, and the hiring pipeline." />

      {msg && <div className="alert-row info" style={{ marginBottom: 16 }}>{msg}</div>}

      <div className="grid kpis">
        <div className="card">
          <div className="kpi-label">Active staff</div>
          <div className="kpi-value">{data.employees.filter((e) => e.status === 'active').length}</div>
          <div className="kpi-delta flat">{data.employees.filter((e) => e.status === 'on-leave').length} on leave</div>
        </div>
        <div className="card">
          <div className="kpi-label">Labor cost (7d)</div>
          <div className="kpi-value">{money(data.labor7d)}</div>
          <div className={`kpi-delta ${data.laborPct <= 34 ? 'up' : 'down'}`}>{pct(data.laborPct)} of revenue</div>
        </div>
        <div className="card">
          <div className="kpi-label">Open reqs</div>
          <div className="kpi-value">{activePipe.length}</div>
          <div className="kpi-delta flat">candidates in pipeline</div>
        </div>
        <div className="card">
          <div className="kpi-label">Coverage gaps</div>
          <div className="kpi-value">{data.coverage.filter((c) => c.gap > 0).length} days</div>
          <div className="kpi-delta down">vs. forecast demand</div>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <Card title="Roster">
          <table>
            <thead>
              <tr><th>Name</th><th>Role</th><th>Type</th><th className="num">Rate</th><th>Status</th><th className="num">Rating</th></tr>
            </thead>
            <tbody>
              {data.employees.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  <td className="muted">{e.role}</td>
                  <td className="muted">{e.type}</td>
                  <td className="num mono">{money(e.hourlyRate)}/h</td>
                  <td><Chip tone={e.status === 'active' ? 'ok' : 'warn'}>{e.status}</Chip></td>
                  <td className="num mono">{e.rating.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Weekly coverage vs. forecast">
          <table>
            <thead>
              <tr><th>Day</th><th className="num">Forecast need</th><th className="num">Scheduled</th><th>Gap</th></tr>
            </thead>
            <tbody>
              {[...data.coverage].sort((a, b) => a.dow - b.dow).map((c) => (
                <tr key={c.dow}>
                  <td>{c.day}</td>
                  <td className="num mono">{c.needed}</td>
                  <td className="num mono">{c.scheduled}</td>
                  <td>{c.gap > 0 ? <Chip tone="warn">short {Math.ceil(c.gap * 10) / 10}</Chip> : <Chip tone="ok">covered</Chip>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
            Need is derived from forecasted orders per staff-day (~95 orders per person-day). Gaps concentrate on
            weekends while Sophie Chen is on leave.
          </p>
        </Card>
      </div>

      <Card title="Hiring pipeline — Barista">
        <div className="pipeline">
          {STAGES.map((stage) => (
            <div className="pipe-col" key={stage}>
              <h5>{stage}</h5>
              {data.candidates.filter((c) => c.stage === stage).map((c) => (
                <div className="pipe-card" key={c.id}>
                  <div className="pc-name">{c.name}</div>
                  <div className="faint" style={{ fontSize: 11 }}>{c.position} · applied {c.appliedAt.slice(5)}</div>
                  {c.score > 0 && <div style={{ marginTop: 4 }}><Chip tone={c.score >= 85 ? 'ok' : 'info'}>score {c.score}</Chip></div>}
                  <div className="pc-note">{c.note}</div>
                  <div className="pc-actions">
                    <button className="btn sm" onClick={() => advance(c.id, c.name)}>
                      {stage === 'offer' ? 'Hire' : 'Advance'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
