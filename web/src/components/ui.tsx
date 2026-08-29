import type { ReactNode } from 'react';

export function Card({ title, children, action, className = '' }: { title?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`card ${className}`}>
      {(title || action) && (
        <div className={action ? 'card-title-row' : ''}>
          {title && <h3 className="card-title" style={!action ? { marginBottom: 14 } : { marginBottom: 0 }}>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="page-head">
      <h1 className="page-title">{title}</h1>
      {sub && <div className="page-sub">{sub}</div>}
    </div>
  );
}

export function Spinner() {
  return <div className="spinner" />;
}

export function Chip({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}

export function Meter({ pct, tone }: { pct: number; tone: string }) {
  return (
    <div className={`meter ${tone}`}>
      <div style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}
