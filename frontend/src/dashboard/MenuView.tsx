import { useMemo } from 'react'
import type { MenuItem } from '../api/client'

type Props = {
  items: MenuItem[]
  onAskAgent: (agentKey: string) => void
}

export function MenuView({ items, onAskAgent }: Props) {
  const byCategory = useMemo(() => {
    const groups = new Map<string, MenuItem[]>()
    for (const item of items) {
      const list = groups.get(item.category) ?? []
      list.push(item)
      groups.set(item.category, list)
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [items])

  return (
    <section id="menu" className="domain-section">
      <div className="section-heading">
        <div>
          <p className="kicker">MENU</p>
          <h2>Menu items</h2>
          <p>{items.length} items across {byCategory.length} categories</p>
        </div>
        <button className="secondary-button" type="button" onClick={() => onAskAgent('marketing')}>
          Ask Marketing agent
        </button>
      </div>

      <div className="panel">
        {items.length === 0 ? (
          <div className="empty-state">No menu items yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Price</th>
                <th>Cost</th>
                <th>Margin</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {byCategory.map(([category, catItems]) =>
                catItems.map((item) => {
                  const margin = item.price > 0 ? ((item.price - item.cost) / item.price) * 100 : 0
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        {item.description && <small className="item-desc">{item.description}</small>}
                      </td>
                      <td>{category}</td>
                      <td>${item.price.toFixed(2)}</td>
                      <td>${item.cost.toFixed(2)}</td>
                      <td>{margin.toFixed(0)}%</td>
                      <td>
                        {item.is_available ? (
                          <span className="status-pill ok">Available</span>
                        ) : (
                          <span className="status-pill low">Unavailable</span>
                        )}
                      </td>
                    </tr>
                  )
                }),
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
