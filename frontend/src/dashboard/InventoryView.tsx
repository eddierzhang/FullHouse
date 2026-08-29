import { useMemo } from 'react'
import type { InventoryItem, Supplier } from '../api/client'

type Props = {
  items: InventoryItem[]
  suppliers: Supplier[]
  onAskAgent: (agentKey: string) => void
}

export function InventoryView({ items, suppliers, onAskAgent }: Props) {
  const supplierById = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers])
  const lowStockCount = items.filter((i) => i.quantity_on_hand <= i.reorder_threshold).length

  return (
    <section id="inventory" className="domain-section">
      <div className="section-heading">
        <div>
          <p className="kicker">INVENTORY</p>
          <h2>Stock levels</h2>
          <p>{items.length} items tracked · {lowStockCount} low stock</p>
        </div>
        <div className="domain-actions">
          <button className="secondary-button" type="button" onClick={() => onAskAgent('inventory')}>
            Ask Inventory agent
          </button>
          <button className="secondary-button" type="button" onClick={() => onAskAgent('supply_chain')}>
            Ask Supply Chain agent
          </button>
        </div>
      </div>

      <div className="panel">
        {items.length === 0 ? (
          <div className="empty-state">No inventory items yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>On Hand</th>
                <th>Unit</th>
                <th>Threshold</th>
                <th>Reorder Qty</th>
                <th>Supplier</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isLow = item.quantity_on_hand <= item.reorder_threshold
                return (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.quantity_on_hand}</td>
                    <td>{item.unit}</td>
                    <td>{item.reorder_threshold}</td>
                    <td>{item.reorder_qty}</td>
                    <td>{item.supplier_id ? supplierById.get(item.supplier_id)?.name ?? '—' : '—'}</td>
                    <td>
                      {isLow ? (
                        <span className="status-pill low">Low Stock</span>
                      ) : (
                        <span className="status-pill ok">In Stock</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
