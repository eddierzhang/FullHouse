import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { api, money, pct } from '../api.js';
import type { MenuStat } from '../types.js';
import { Card, Chip, PageHead, Spinner } from '../components/ui.js';

const QUADRANT_META: Record<string, { label: string; tone: string; advice: string }> = {
  star: { label: 'Star', tone: 'star', advice: 'Protect quality, feature prominently, guard capacity.' },
  plowhorse: { label: 'Plowhorse', tone: 'plowhorse', advice: 'High volume, weak margin — test price-up or trim recipe cost.' },
  puzzle: { label: 'Puzzle', tone: 'puzzle', advice: 'Good margin, low pull — improve placement, bundle, or promo.' },
  dog: { label: 'Dog', tone: 'dog', advice: 'Low margin and low volume — rework or retire.' },
};

export default function MenuStrategy() {
  const [stats, setStats] = useState<MenuStat[] | null>(null);

  useEffect(() => {
    api.get<{ stats: MenuStat[] }>('/menu').then((d) => setStats(d.stats)).catch(console.error);
  }, []);

  const { medMargin, medPop } = useMemo(() => {
    if (!stats) return { medMargin: 0, medPop: 0 };
    const core = stats.filter((s) => s.category !== 'topping');
    const med = (arr: number[]) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)] ?? 0;
    return { medMargin: med(core.map((s) => s.marginPct)), medPop: med(core.map((s) => s.popularity)) * 100 };
  }, [stats]);

  if (!stats) return <Spinner />;

  const scatterData = stats
    .filter((s) => s.category !== 'topping')
    .map((s) => ({ ...s, popPct: s.popularity * 100 }));
  const counts = {
    star: stats.filter((s) => s.quadrant === 'star').length,
    plowhorse: stats.filter((s) => s.quadrant === 'plowhorse').length,
    puzzle: stats.filter((s) => s.quadrant === 'puzzle').length,
    dog: stats.filter((s) => s.quadrant === 'dog').length,
  };

  return (
    <>
      <PageHead
        title="Menu Strategy"
        sub="Menu engineering on 14-day actuals: popularity vs. contribution margin, plus the agents' pricing and promo levers."
      />

      <div className="grid cols-2-1">
        <Card title="Menu engineering map">
          <ResponsiveContainer width="100%" height={340}>
            <ScatterChart margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="#1d2630" />
              <XAxis
                type="number"
                dataKey="popPct"
                name="Popularity"
                domain={[0, 110]}
                tick={{ fill: '#5d6b78', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                label={{ value: 'Popularity (share of category top-seller)', position: 'insideBottom', offset: -4, fill: '#5d6b78', fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="marginPct"
                name="Margin"
                domain={[70, 100]}
                tick={{ fill: '#5d6b78', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <ZAxis type="number" dataKey="revenue14d" range={[60, 420]} name="Revenue" />
              <ReferenceLine x={medPop} stroke="#3a4653" strokeDasharray="4 4" />
              <ReferenceLine y={medMargin} stroke="#3a4653" strokeDasharray="4 4" />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                contentStyle={{ background: '#141a21', border: '1px solid #242e39', borderRadius: 8, fontSize: 12 }}
                formatter={(v, name) => {
                  if (name === 'Margin') return [pct(Number(v)), name];
                  if (name === 'Popularity') return [`${Number(v).toFixed(0)}%`, name];
                  return [money(Number(v)), name];
                }}
                labelFormatter={() => ''}
              />
              <Scatter data={scatterData} fill="#3ecfa5">
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>
            Bubble size = 14-day revenue. Dashed lines = median margin ({pct(medMargin)}) and median popularity ({medPop.toFixed(0)}%).
          </div>
        </Card>

        <Card title="Quadrant counts">
          {Object.entries(counts).map(([q, n]) => (
            <div key={q} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 0', borderBottom: '1px solid var(--border-soft)' }}>
              <Chip tone={q}>{QUADRANT_META[q].label}</Chip>
              <span className="mono" style={{ fontWeight: 700 }}>{n}</span>
              <span className="muted" style={{ fontSize: 12, marginLeft: 'auto', textAlign: 'right', maxWidth: 200 }}>
                {QUADRANT_META[q].advice}
              </span>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 12, lineHeight: 1.6, marginTop: 14 }}>
            The Product Strategy Agent re-runs this map nightly and proposes pricing tests for plowhorses,
            placement plays for puzzles, and retirement reviews for dogs.
          </p>
        </Card>
      </div>

      <Card title="Item economics (14-day)">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Quadrant</th>
              <th className="num">Price</th>
              <th className="num">COGS</th>
              <th className="num">Margin</th>
              <th className="num">Units</th>
              <th className="num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {[...stats].sort((a, b) => b.revenue14d - a.revenue14d).map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td className="muted">{s.category}</td>
                <td><Chip tone={s.quadrant}>{QUADRANT_META[s.quadrant]?.label ?? s.quadrant}</Chip></td>
                <td className="num mono">{money(s.price)}</td>
                <td className="num mono muted">{money(s.cost)}</td>
                <td className="num mono">{pct(s.marginPct)}</td>
                <td className="num mono">{s.units14d.toLocaleString()}</td>
                <td className="num mono">{money(s.revenue14d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
