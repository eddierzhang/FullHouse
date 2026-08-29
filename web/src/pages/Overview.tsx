import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, money, num, pct } from '../api.js';
import type { Overview as OverviewData } from '../types.js';
import { Card, Chip, PageHead, Spinner } from '../components/ui.js';

export default function Overview({ onAsk }: { onAsk: () => void }) {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    api.get<OverviewData>('/overview').then(setData).catch(console.error);
  }, []);

  if (!data) return <Spinner />;
  const k = data.kpis;

  return (
    <>
      <PageHead
        title="Overview"
        sub="Live pulse of the shop — revenue, margin, stock, staffing, and everything the agents flagged."
      />

      <div className="grid kpis">
        <div className="card">
          <div className="kpi-label">Revenue today</div>
          <div className="kpi-value">{money(k.revenueToday)}</div>
          <div className={`kpi-delta ${k.revDeltaPct >= 0 ? 'up' : 'down'}`}>
            {k.revDeltaPct >= 0 ? '▲' : '▼'} {Math.abs(k.revDeltaPct).toFixed(1)}% wk/wk (7d vs prior)
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Orders today</div>
          <div className="kpi-value">{num(k.ordersToday)}</div>
          <div className="kpi-delta flat">{money(k.avgTicket)} avg ticket (7d)</div>
        </div>
        <div className="card">
          <div className="kpi-label">Net profit (7d)</div>
          <div className="kpi-value">{money(k.profit7d)}</div>
          <div className={`kpi-delta ${k.netMargin7d >= 18 ? 'up' : 'down'}`}>{pct(k.netMargin7d)} net margin</div>
        </div>
        <div className="card">
          <div className="kpi-label">Labor share (7d)</div>
          <div className="kpi-value">{pct(k.laborPct7d)}</div>
          <div className={`kpi-delta ${k.laborPct7d <= 34 ? 'up' : 'down'}`}>{k.laborPct7d <= 34 ? 'in healthy band' : 'above 34% band'}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Stock alerts</div>
          <div className="kpi-value">{k.lowStockCount}</div>
          <div className={`kpi-delta ${k.lowStockCount ? 'down' : 'up'}`}>{k.openPOs} POs inbound</div>
        </div>
      </div>

      <div className="grid cols-2-1" style={{ marginTop: 16 }}>
        <Card title="Revenue & profit — last 14 days">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.spark} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3ecfa5" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#3ecfa5" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="prof" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5fa8f5" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#5fa8f5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1d2630" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#5d6b78', fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip
                contentStyle={{ background: '#141a21', border: '1px solid #242e39', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#93a1af' }}
                formatter={(v, name) => [money(Number(v)), name === 'revenue' ? 'Revenue' : 'Profit']}
              />
              <Area type="monotone" dataKey="revenue" stroke="#3ecfa5" strokeWidth={2} fill="url(#rev)" />
              <Area type="monotone" dataKey="profit" stroke="#5fa8f5" strokeWidth={2} fill="url(#prof)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Agent alerts" action={<button className="btn sm ghost" onClick={onAsk}>Discuss</button>}>
          {data.alerts.length === 0 && <div className="muted" style={{ fontSize: 13 }}>All clear — no open alerts.</div>}
          {data.alerts.map((a, i) => (
            <div key={i} className={`alert-row ${a.severity}`}>
              <span>{a.text}</span>
              <span className="alert-source">{a.source}</span>
            </div>
          ))}
        </Card>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <Card title="Equipment & compliance">
          <table>
            <thead>
              <tr><th>Asset</th><th>Status</th><th>Note</th><th>Next service</th></tr>
            </thead>
            <tbody>
              {data.equipment.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  <td><Chip tone={e.status === 'ok' ? 'ok' : 'warn'}>{e.status === 'ok' ? 'OK' : e.status}</Chip></td>
                  <td className="muted" style={{ maxWidth: 300 }}>{e.note}</td>
                  <td className="mono">{e.nextService}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="What the agents are saying">
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.6, marginTop: 0 }}>
            Six specialist agents watch this data continuously — inventory burn, supplier lead times, schedule
            coverage, menu economics, P&L, and operations. Ask the Manager anything, or start with the morning
            briefing.
          </p>
          <button className="btn" onClick={onAsk}>Open Manager chat</button>
        </Card>
      </div>
    </>
  );
}
