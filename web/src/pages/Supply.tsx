import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api.js';
import type { SupplyData } from '../types.js';
import { Card, Chip, PageHead, Spinner } from '../components/ui.js';

const PO_STATUS_TONE: Record<string, string> = {
  draft: 'neutral',
  ordered: 'info',
  'in-transit': 'warn',
  delivered: 'ok',
};

export default function Supply() {
  const [data, setData] = useState<SupplyData | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<SupplyData>('/supply').then(setData).catch(console.error);
  }, []);

  useEffect(load, [load]);

  const orderAll = async (supplierId: string, lines: { ingredientId: string; qty: number }[]) => {
    try {
      const { po } = await api.post<{ po: { id: string } }>('/inventory/reorder', { supplierId, lines });
      setMsg(`Purchase order ${po.id} placed.`);
      load();
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    }
  };

  const receive = async (id: string) => {
    try {
      await api.post(`/supply/orders/${id}/receive`);
      setMsg(`${id} received into stock.`);
      load();
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    }
  };

  if (!data) return <Spinner />;

  return (
    <>
      <PageHead title="Supply Chain" sub="Suppliers, inbound purchase orders, and agent-drafted replenishment plans." />

      {msg && <div className="alert-row info" style={{ marginBottom: 16 }}>{msg}</div>}

      <div className="grid cols-2">
        <Card title="Purchase orders">
          <table>
            <thead>
              <tr><th>PO</th><th>Supplier</th><th>Lines</th><th>Status</th><th className="num">Value</th><th className="num">ETA</th><th /></tr>
            </thead>
            <tbody>
              {data.orders.map((p) => {
                const value = p.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.id}</td>
                    <td>{p.supplier}</td>
                    <td className="muted" style={{ maxWidth: 220 }}>{p.lines.map((l) => `${l.qty} × ${l.ingredientId}`).join(', ')}</td>
                    <td><Chip tone={PO_STATUS_TONE[p.status]}>{p.status}</Chip></td>
                    <td className="num mono">{money(value)}</td>
                    <td className="num">{p.status === 'delivered' ? '—' : `${p.etaDays}d`}</td>
                    <td style={{ textAlign: 'right' }}>
                      {p.status !== 'delivered' && (
                        <button className="btn sm ghost" onClick={() => receive(p.id)}>Receive</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card title="Suppliers">
          <table>
            <thead>
              <tr><th>Supplier</th><th>Category</th><th className="num">Lead time</th><th className="num">On-time</th><th>Price trend</th></tr>
            </thead>
            <tbody>
              {data.suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td className="muted">{s.category}</td>
                  <td className="num mono">{s.leadTimeDays}d</td>
                  <td className="num mono">{s.reliability}%</td>
                  <td>
                    <Chip tone={s.priceTrend === 'up' ? 'warn' : s.priceTrend === 'down' ? 'ok' : 'neutral'}>
                      {s.priceTrend === 'up' ? 'rising' : s.priceTrend === 'down' ? 'falling' : 'flat'}
                    </Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Agent-drafted replenishment">
        <div>
          {data.suggestedBySupplier.length === 0 && (
            <div className="muted" style={{ fontSize: 13 }}>Nothing below par right now — no replenishment needed.</div>
          )}
          {data.suggestedBySupplier.map((s) => {
            const total = s.items.reduce((a, i) => a + i.qty * i.unitCost, 0);
            return (
              <div key={s.supplierId} style={{ border: '1px solid var(--border-soft)', borderRadius: 10, padding: 14, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <strong style={{ fontSize: 13.5 }}>{s.supplier}</strong>
                  <span className="muted" style={{ fontSize: 12 }}>lead {s.leadTimeDays}d</span>
                  <span style={{ marginLeft: 'auto' }} className="mono">{money(total)}</span>
                  <button
                    className="btn sm"
                    onClick={() => orderAll(s.supplierId, s.items.map((i) => ({ ingredientId: i.ingredientId, qty: i.qty })))}
                  >
                    Place order
                  </button>
                </div>
                {s.items.map((i) => (
                  <div key={i.ingredientId} style={{ display: 'flex', gap: 10, fontSize: 12.5, padding: '5px 0', borderTop: '1px dashed var(--border-soft)' }}>
                    <span style={{ minWidth: 160 }}>{i.name}</span>
                    <Chip tone={i.status}>{i.status}</Chip>
                    <span className="muted mono" style={{ marginLeft: 'auto' }}>
                      order {i.qty} {i.unit} @ {money(i.unitCost)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
