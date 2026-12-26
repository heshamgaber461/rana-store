import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, tone, small } from '../lib/api.js';

export function useData(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => (path ? api(path).then(d => { setData(d); setError(''); }).catch(e => setError(e.message)) : Promise.resolve(setData(null))), [path]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, ...deps]);
  return [data, load, error];
}

export const STATUS = {
  new: ['New', 'blue'], confirmed: ['Confirmed', 'violet'], making: ['Being made', 'violet'], packed: ['Ready', 'green'], out_for_delivery: ['With courier', 'amber'],
  completed: ['Completed', 'green'], cancelled: ['Cancelled', 'grey'], returned: ['Returned', 'red'],
  draft: ['Draft', 'grey'], in_transit: ['In transit', 'amber'], received: ['Received', 'green'], active: ['Active', 'green'], archived: ['Archived', 'grey'],
};
export const SOURCE = { walk_in: 'Walk-in', instagram: 'Instagram', whatsapp: 'WhatsApp', website: 'Website', google_maps: 'Google Maps', referral: 'Referral', facebook: 'Facebook', tiktok: 'TikTok', phone: 'Phone' };
export const PAY = { cod: 'Cash on delivery', card: 'Card', cash: 'Cash', instapay: 'InstaPay', pay_in_store: 'Pay at the studio', credit: 'On account', wallet: 'Wallet', split: 'Split' };
export const CAT = { wedding: 'Wedding', engagement: 'Engagement', fatiha: 'Fatiha', 'katb-ketab': 'Katb Ketab', materials: 'Materials', custom: 'Custom work' };

export function Badge({ status, children, tone: t }) {
  const [label, color] = STATUS[status] || [children || status, t || 'grey'];
  return <span className={`os-badge os-${color}`}>{children || label}</span>;
}

export function Stat({ label, value, sub, trend }) {
  return (
    <div className="os-stat">
      <p>{label}</p>
      <strong>{value}</strong>
      {(sub || trend !== undefined) && <span className={trend > 0 ? 'up' : trend < 0 ? 'down' : ''}>{trend !== undefined && trend !== null ? `${trend > 0 ? '▲' : trend < 0 ? '▼' : ''} ${Math.abs(trend)}% ` : ''}{sub}</span>}
    </div>
  );
}

export function Thumb({ src, size = 40 }) {
  return <span className="os-thumb" style={{ width: size, height: size, background: tone(src) }}>{src ? <img src={small(src)} alt="" loading="lazy" decoding="async" /> : null}</span>;
}

export function Drawer({ title, sub, onClose, children, wide, actions }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="os-overlay" onMouseDown={onClose}>
      <aside className={`os-drawer ${wide ? 'wide' : ''}`} onMouseDown={e => e.stopPropagation()}>
        <header><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div><button className="os-ibtn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        <div className="os-drawer-body">{children}</div>
        {actions && <footer>{actions}</footer>}
      </aside>
    </div>
  );
}

export function Modal({ title, onClose, children, actions }) {
  return (
    <div className="os-overlay os-center" onMouseDown={onClose}>
      <div className="os-modal" onMouseDown={e => e.stopPropagation()}>
        <header><h3>{title}</h3><button className="os-ibtn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        <div className="os-modal-body">{children}</div>
        {actions && <footer>{actions}</footer>}
      </div>
    </div>
  );
}

export function Empty({ children }) { return <div className="os-empty">{children}</div>; }

export function Bars({ data, keys, colors, height = 180, format = v => v }) {
  const max = Math.max(1, ...data.map(d => keys.reduce((a, k) => a + d[k], 0)));
  const w = 100 / data.length;
  const [hover, setHover] = useState(null);
  return (
    <div className="os-bars" style={{ height }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map(f => <line key={f} x1="0" x2="100" y1={height * f} y2={height * f} className="os-grid" />)}
        {data.map((d, i) => {
          let y = height;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={i * w} y="0" width={w} height={height} fill="transparent" />
              {keys.map((k, j) => {
                const h = (d[k] / max) * (height - 8);
                y -= h;
                return <rect key={k} x={i * w + w * 0.18} y={y} width={w * 0.64} height={h} fill={colors[j]} opacity={hover === null || hover === i ? 1 : 0.45} />;
              })}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="os-tip" style={{ left: `${Math.min(84, Math.max(8, (hover + 0.5) * w))}%` }}>
          <b>{new Date(data[hover].date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</b>
          {keys.map((k, j) => <span key={k}><i style={{ background: colors[j] }} />{k} {format(data[hover][k])}</span>)}
        </div>
      )}
    </div>
  );
}

export function HBars({ rows, value, label, format = v => v, color = 'var(--os-ox)' }) {
  const max = Math.max(1, ...rows.map(value));
  return (
    <div className="os-hbars">
      {rows.map((r, i) => (
        <div key={i} className="os-hbar">
          <span className="os-hbar-l">{label(r)}</span>
          <span className="os-hbar-t"><i style={{ width: `${(value(r) / max) * 100}%`, background: color }} /></span>
          <span className="os-hbar-v">{format(value(r))}</span>
        </div>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }) {
  return <label className="os-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Toast({ msg, kind = 'ok', onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [msg, onDone]);
  return <div className={`os-toast ${kind}`}>{msg}</div>;
}
