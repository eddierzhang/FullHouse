import { useMemo } from 'react'
import type { InventoryItem, Supplier } from '../api/client'

type Props = {
  suppliers: Supplier[]
  inventoryItems: InventoryItem[]
  onAskAgent: (agentKey: string) => void
}

export function SuppliersView({ suppliers, inventoryItems, onAskAgent }: Props) {
  const itemCountBySupplier = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of inventoryItems) {
      if (item.supplier_id) {
        counts.set(item.supplier_id, (counts.get(item.supplier_id) ?? 0) + 1)
      }
    }
    return counts
  }, [inventoryItems])

  return (
    <section id="suppliers" className="domain-section">
      <div className="section-heading">
        <div>
          <p className="kicker">SUPPLY CHAIN</p>
          <h2>Suppliers</h2>
          <p>{suppliers.length} suppliers · {inventoryItems.length} inventory items</p>
        </div>
        <button className="secondary-button" type="button" onClick={() => onAskAgent('supply_chain')}>
          Ask Supply Chain agent
        </button>
      </div>

      <div className="panel">
        {suppliers.length === 0 ? (
          <div className="empty-state">No suppliers yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Contact</th>
                <th>Lead Time</th>
                <th>Items Sourced</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td><strong>{supplier.name}</strong></td>
                  <td>{supplier.contact_info ?? '—'}</td>
                  <td>{supplier.lead_time_days} days</td>
                  <td>{itemCountBySupplier.get(supplier.id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
