import { useEffect, useState } from 'react';
import { api } from './api.js';
import type { Meta } from './types.js';
import Overview from './pages/Overview.js';
import Sales from './pages/Sales.js';
import Inventory from './pages/Inventory.js';
import Supply from './pages/Supply.js';
import Staff from './pages/Staff.js';
import MenuStrategy from './pages/MenuStrategy.js';
import AgentTeam from './pages/AgentTeam.js';
import ChatDock from './components/ChatDock.js';

const NAV = [
  { id: 'overview', label: 'Overview', icon: '▦' },
  { id: 'sales', label: 'Sales & Profit', icon: '⤴' },
  { id: 'inventory', label: 'Inventory', icon: '▤' },
  { id: 'supply', label: 'Supply Chain', icon: '⇄' },
  { id: 'staff', label: 'Staff & Hiring', icon: '⚇' },
  { id: 'menu', label: 'Menu Strategy', icon: '◉' },
  { id: 'agents', label: 'Agent Team', icon: '⬡' },
] as const;

type PageId = (typeof NAV)[number]['id'];

export default function App() {
  const [page, setPage] = useState<PageId>('overview');
  const [meta, setMeta] = useState<Meta | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<Meta>('/meta').then(setMeta).catch((e) => setError(String(e.message ?? e)));
  }, []);

  if (error) {
    return <div style={{ padding: 40 }}>Could not reach the FullHouse API: {error}</div>;
  }
  if (!meta) return <div className="spinner" />;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <div>
            <div className="brand-name">FullHouse</div>
            <div className="brand-sub">Restaurant OS</div>
          </div>
        </div>
        <div className="tenant">
          <div className="tenant-name">{meta.store.name}</div>
          <div className="tenant-meta">
            {meta.store.location}
            <br />
            {meta.store.openHours}
          </div>
        </div>
        {NAV.map((n) => (
          <button key={n.id} className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={() => setPage(n.id)}>
            <span className="nav-icon">{n.icon}</span>
            {n.label}
          </button>
        ))}
        <div className="sidebar-footer">
          Manager agent + {meta.agents.length} specialist agents online.
          <br />
          Demo dataset · seeded in-memory.
        </div>
      </aside>

      <main className="main">
        {page === 'overview' && <Overview onAsk={() => setChatOpen(true)} />}
        {page === 'sales' && <Sales />}
        {page === 'inventory' && <Inventory />}
        {page === 'supply' && <Supply />}
        {page === 'staff' && <Staff />}
        {page === 'menu' && <MenuStrategy />}
        {page === 'agents' && <AgentTeam meta={meta} onAsk={() => setChatOpen(true)} />}
      </main>

      {!chatOpen && (
        <button className="chat-fab" onClick={() => setChatOpen(true)}>
          Ask the Manager
        </button>
      )}
      {chatOpen && <ChatDock meta={meta} onClose={() => setChatOpen(false)} />}
    </div>
  );
}
