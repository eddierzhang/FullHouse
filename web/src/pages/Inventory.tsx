import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import type { InventoryRow } from '../types.js';
import { Card, Chip, Meter, PageHead, Spinner } from '../components/ui.js';

const STATUS_LABEL: Record<string, string> = {
  critical: 'Critical',
  low: 'Low',
  watch: 'Reorder point',
  ok: 'Healthy',
};

export default function Inventory() {
  const [rows, setRows] = useState<InventoryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<{ rows: InventoryRow[] }>('/inventory').then((d) => setRows(d.rows)).catch(console.error);
  }, []);

  useEffect(load, [load]);

  const reorder = async (row: InventoryRow) => {
    setError(null);
    try {
      await api.post('/inventory/reorder', {
        supplierId: row.supplierId,
        lines: [{ ingredientId: row.id, qty: row.suggestedOrderQty }],
      });
      load();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  };

  if (!rows) return <Spinner />;

  const critical = rows.filter((r) => r.status === 'critical');
  const low = rows.filter((r) => r.status === 'low');

  return (
    <>
      <PageHead
        title="Inventory"
        sub="Stock vs. par, burn rate from actual sales, and days-of-cover against each supplier's lead time."
      />

      {error && <div className="alert-row critical">{error}</div>}
      {(critical.length > 0 || low.length > 0) && (
        <div style={{ marginBottom: 16 }}>
          {critical.map((c) => (
            <div key={c.id} className="alert-row critical">
              <span>
                <strong>{c.name}</strong> has {c.daysLeft} days of cover — supplier {c.supplier} needs {c.leadTimeDays} days.
                Without an expedited order this stocks out.
              </span>
              <span className="alert-source">Inventory Agent</span>
            </div>
          ))}
          {low.map((c) => (
            <div key={c.id} className="alert-row warn">
              <span>
                <strong>{c.name}</strong>: {c.daysLeft} days of cover, inside the {c.leadTimeDays}-day lead-time window.
              </span>
              <span className="alert-source">Inventory Agent</span>
            </div>
          ))}
        </div>
      )}

      <Card title={`Stock levels (${rows.length} SKUs)`}>
        <table>
          <thead>
            <tr>
              <th>Ingredient</th>
              <th>Supplier</th>
              <th>Status</th>
              <th className="num">Stock</th>
              <th className="num">Par</th>
              <th className="num">Use/day</th>
              <th className="num">Days left</th>
              <th style={{ width: 120 }}>Cover</th>
              <th className="num">Reorder qty</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const coverPct = Math.min(100, (r.daysLeft / (r.leadTimeDays + 10)) * 100);
              return (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td className="muted">{r.supplier}</td>
                  <td><Chip tone={r.status}>{STATUS_LABEL[r.status]}</Chip></td>
                  <td className="num mono">{r.stock.toLocaleString()} {r.unit}</td>
                  <td className="num mono muted">{r.par.toLocaleString()}</td>
                  <td className="num mono muted">{r.avgDailyUse} {r.unit}</td>
                  <td className="num mono">{isFinite(r.daysLeft) ? r.daysLeft : '∞'}</td>
                  <td><Meter pct={coverPct} tone={r.status} /></td>
                  <td className="num mono">{r.suggestedOrderQty > 0 ? `${r.suggestedOrderQty} ${r.unit}` : '—'}</td>
                  <td style={{ textAlign: 'right' }}>
                    {r.status !== 'ok' && r.suggestedOrderQty > 0 && (
                      <button className="btn sm ghost" onClick={() => reorder(r)} title={`Creates a PO to ${r.supplier}`}>
                        Reorder
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Card title="Reading the board">
        <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.6, margin: 0 }}>
          Days left = current stock ÷ average daily use from the last 14 days of actual sales. Cover bar is scaled
          against supplier lead time + 10 days buffer. Reorder creates a purchase order sized to par level — tracked
          in Supply Chain until delivered, then stock is received automatically.
        </p>
      </Card>
    </>
  );
}
