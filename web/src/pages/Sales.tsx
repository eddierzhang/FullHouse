import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, money, num, pct } from '../api.js';
import type { SalesData } from '../types.js';
import { Card, PageHead, Spinner } from '../components/ui.js';

const CATEGORY_LABEL: Record<string, string> = {
  'milk-tea': 'Milk Tea',
  'fruit-tea': 'Fruit Tea',
  topping: 'Toppings',
  snack: 'Snacks',
};

export default function Sales() {
  const [data, setData] = useState<SalesData | null>(null);
  const [range, setRange] = useState(30);

  useEffect(() => {
    api.get<SalesData>(`/sales?days=${range}`).then(setData).catch(console.error);
  }, [range]);

  const fin = data?.finance;
  const dowOrder = useMemo(() => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], []);

  if (!data || !fin) return <Spinner />;
  const sortedDow = [...data.dowRevenue].sort((a, b) => dowOrder.indexOf(a.day) - dowOrder.indexOf(b.day));

  return (
    <>
      <PageHead title="Sales & Profit" sub="Revenue, cost stack, and unit economics across the trailing window." />

      <div className="grid kpis">
        <div className="card">
          <div className="kpi-label">Revenue (7d)</div>
          <div className="kpi-value">{money(fin.last7.revenue)}</div>
          <div className={`kpi-delta ${fin.last7.revenue >= fin.prev7.revenue ? 'up' : 'down'}`}>
            {fin.prev7.revenue ? `${(((fin.last7.revenue - fin.prev7.revenue) / fin.prev7.revenue) * 100).toFixed(1)}% vs prior week` : ''}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Net profit (7d)</div>
          <div className="kpi-value">{money(fin.last7.profit)}</div>
          <div className="kpi-delta flat">{pct(fin.last7.netMarginPct)} net margin</div>
        </div>
        <div className="card">
          <div className="kpi-label">Gross margin (7d)</div>
          <div className="kpi-value">{pct(fin.last7.grossMarginPct)}</div>
          <div className="kpi-delta flat">COGS {pct((fin.last7.cogs / Math.max(1, fin.last7.revenue)) * 100)}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Orders (7d)</div>
          <div className="kpi-value">{num(fin.last7.orders)}</div>
          <div className="kpi-delta flat">{money(fin.last7.avgTicket)} avg ticket</div>
        </div>
        <div className="card">
          <div className="kpi-label">Revenue / day (28d)</div>
          <div className="kpi-value">{money(fin.last28.perDay)}</div>
          <div className="kpi-delta flat">{pct(fin.last28.netMarginPct)} net margin</div>
        </div>
      </div>

      <Card
        title="Daily revenue & net profit"
        action={
          <div style={{ display: 'flex', gap: 6 }}>
            {[14, 30, 90].map((r) => (
              <button key={r} className={`btn sm ${range === r ? '' : 'ghost'}`} onClick={() => setRange(r)}>
                {r}d
              </button>
            ))}
          </div>
        }
      >
        <div style={{ marginTop: 14 }}>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={data.daily} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#1d2630" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#5d6b78', fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis yAxisId="rev" tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} />
              <YAxis yAxisId="prof" orientation="right" tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v}`} />
              <Tooltip
                contentStyle={{ background: '#141a21', border: '1px solid #242e39', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#93a1af' }}
                formatter={(v, name) => [money(Number(v)), name === 'revenue' ? 'Revenue' : 'Net profit']}
              />
              <Bar yAxisId="rev" dataKey="revenue" fill="#2a9d8f" radius={[3, 3, 0, 0]} opacity={0.85} />
              <Line yAxisId="prof" type="monotone" dataKey="profit" stroke="#e6a944" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid cols-3" style={{ marginTop: 16 }}>
        <Card title="Revenue by category (14d)">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.byCategory.map((c) => ({ ...c, label: CATEGORY_LABEL[c.category] ?? c.category }))} layout="vertical" margin={{ left: 8, right: 12 }}>
              <CartesianGrid stroke="#1d2630" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} />
              <YAxis type="category" dataKey="label" width={82} tick={{ fill: '#93a1af', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#141a21', border: '1px solid #242e39', borderRadius: 8, fontSize: 12 }}
                formatter={(v, name) => [name === 'revenue' ? money(Number(v)) : num(Number(v)), name === 'revenue' ? 'Revenue' : 'Units']}
              />
              <Bar dataKey="revenue" fill="#3ecfa5" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Avg revenue by weekday">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={sortedDow} margin={{ top: 8, right: 8 }}>
              <CartesianGrid stroke="#1d2630" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#5d6b78', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip
                contentStyle={{ background: '#141a21', border: '1px solid #242e39', borderRadius: 8, fontSize: 12 }}
                formatter={(v) => [money(Number(v)), 'Avg revenue']}
              />
              <Bar dataKey="avg" fill="#5fa8f5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Top items by revenue (14d)">
          <table>
            <tbody>
              {data.topItems.map((t, i) => (
                <tr key={t.id}>
                  <td className="faint">{i + 1}</td>
                  <td>{t.name}</td>
                  <td className="num mono">{money(t.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
