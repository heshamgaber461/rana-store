import { useState } from 'react';
import { MessageCircle, Copy, Check, RotateCcw } from 'lucide-react';
import { api, egp, dateTime, shortDate } from '../lib/api.js';
import { BookingRules } from './studio.jsx';
import { useData, Badge, Stat, Thumb, Drawer, Empty, Field, HBars, SOURCE, PAY, CAT } from './ui.jsx';

/* ------------------------------------------------------------------ Clients */
const TIER_TONE = { Returning: 'violet', Client: 'green', Prospect: 'grey' };

function SignUps({ notify }) {
  const get = async () => {
    try {
      const list = await api('/admin/subscribers');
      if (!list.length) return notify('Nobody has joined the list on the website yet.');
      const csv = '﻿phone,joined,source\n' + list.map(x => `${x.phone},${x.at.slice(0, 10)},${x.source}`).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'rana-gaber-sign-up-list.csv'; a.click(); URL.revokeObjectURL(a.href);
      notify(`${list.length} numbers downloaded`);
    } catch (e) { notify(e.message, 'err'); }
  };
  return <button className="os-btn os-btn-ghost" onClick={get}>Website sign-up list (CSV)</button>;
}

export function Clients({ route, notify }) {
  const [list, reload] = useData('/admin/customers');
  const [orders] = useData('/admin/orders');
  const [tier, setTier] = useState('all');
  const [q, setQ] = useState(route[0] && !route[0].startsWith('C-') ? decodeURIComponent(route[0]) : '');
  if (!list || !orders) return <div className="os-loading" />;
  const openId = route[0]?.startsWith('C-') ? route[0] : null;
  const shown = list.filter(c => (tier === 'all' || c.tier === tier) && (!q || `${c.name} ${c.phone} ${c.area}`.toLowerCase().includes(q.toLowerCase())));
  const current = list.find(c => c.id === openId);
  const lapsed = list.filter(c => c.last && Date.now() - new Date(c.last) > 30 * 86400000 && c.orders >= 2).length;
  return (
    <>
      <div className="os-head"><div><h1>Clients</h1><p className="os-muted">Every client from the studio, WhatsApp and the website, with what they bought and where they live.</p></div><SignUps notify={notify} /></div>
      <div className="os-stats">
        <Stat label="Clients" value={list.length} sub={`${list.filter(c => c.consent).length} agreed to WhatsApp updates`} />
        <Stat label="Returning clients" value={list.filter(c => c.tier === 'Returning').length} />
        <Stat label="Repeat clients" value={list.filter(c => c.orders > 1).length} sub={`${lapsed} not seen for 30+ days`} />
      </div>
      <div className="os-filters">
        <input className="os-input" placeholder="Search name, phone or area" value={q} onChange={e => setQ(e.target.value)} />
        <div className="os-seg">{['all', 'Returning', 'Client', 'Prospect'].map(t => <button key={t} className={tier === t ? 'on' : ''} onClick={() => setTier(t)}>{t === 'all' ? 'All' : t}</button>)}</div>
      </div>
      <section className="os-card os-flush">
        <table className="os-table"><thead><tr><th>Client</th><th>Area</th><th>Tier</th><th>First came from</th><th className="r">Orders</th><th className="r">Lifetime spend</th><th>Last purchase</th><th>Size</th><th>WhatsApp</th></tr></thead>
          <tbody>{shown.map(c => <tr key={c.id} className="click" onClick={() => { window.location.hash = `#/os/customers/${c.id}`; }}><td><b>{c.name}</b><small>{c.phone}</small></td><td>{c.area}</td><td><Badge tone={TIER_TONE[c.tier]}>{c.tier}</Badge></td><td>{SOURCE[c.source] || c.source}</td><td className="r">{c.orders}</td><td className="r">{egp(c.spend)}</td><td>{c.last ? shortDate(c.last) : '—'}</td><td>{c.sizes?.join(', ') || '—'}</td><td>{c.consent ? <Check size={15} className="os-green-t" /> : ''}</td></tr>)}</tbody></table>
      </section>
      {current && <ClientDrawer c={current} orders={orders.filter(o => o.customerId === current.id)} notify={notify} reload={reload} close={() => { window.location.hash = '#/os/customers'; }} />}
    </>
  );
}

function ClientDrawer({ c, orders, notify, reload, close }) {
  const [notes, setNotes] = useState(c.notes || '');
  const wa = `https://wa.me/${c.phone.replace(/\D/g, '').replace(/^0/, '20')}`;
  const cats = {};
  for (const o of orders) for (const l of o.lines) cats[l.name] = (cats[l.name] || 0) + 1;
  return (
    <Drawer title={c.name} sub={`${c.id} · client since ${shortDate(c.createdAt)}`} onClose={close}
      actions={<><button className="os-btn" onClick={async () => { await api(`/admin/customers/${c.id}`, { method: 'PATCH', body: { notes } }); notify('Notes saved'); reload(); }}>Save notes</button><a className="os-btn os-btn-ghost" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a></>}>
      <div className="os-stats os-stats-sm">
        <Stat label="Lifetime spend" value={egp(c.spend)} />
        <Stat label="Orders" value={c.orders} />
        <Stat label="Tier" value={c.tier} />
      </div>
      <div className="os-block os-grid2"><div><h4>Contact</h4><p>{c.phone}<br />{c.area}</p></div><div><h4>Preferences</h4><p>Project {c.sizes?.join(', ') || 'not noted'}<br />{c.consent ? 'Agreed to WhatsApp updates' : 'No marketing messages'}</p></div></div>
      <Field label="Sales notes"><textarea className="os-input" rows="3" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Dress colour, favourite flowers, family occasions" /></Field>
      <div className="os-block"><h4>Purchase history</h4>
        {orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => (
          <a key={o.id} href={`#/os/orders/${o.id}`} className="os-hist"><div className="os-thumbs">{o.lines.map(l => <Thumb key={l.sku} src={l.image} size={36} />)}</div><div><b>{o.lines.map(l => l.name).join(', ')}</b><small>{o.id} · {shortDate(o.createdAt)} · {o.channel}</small></div><span>{egp(o.total)}</span></a>
        ))}
        {!orders.length && <Empty>No purchases yet.</Empty>}
      </div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Reports */
export function Reports() {
  const [days, setDays] = useState(30);
  const [r] = useData(`/admin/reports?days=${days}`, [days]);
  if (!r) return <div className="os-loading" />;
  return (
    <>
      <div className="os-head"><div><h1>Reports</h1><p className="os-muted">Net of cancellations and refunds. Revenue excludes delivery fees.</p></div>
        <div className="os-seg">{[7, 30, 45].map(d => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>)}</div></div>
      <div className="os-stats">
        <Stat label="Net revenue" value={egp(r.revenue)} />
        <Stat label="Orders" value={r.orders} sub={`${r.cancelled} cancelled · ${r.returned} refunded`} />
        <Stat label="Average order" value={egp(r.aov)} />
        <Stat label="Gross margin" value={r.grossMargin === null ? '—' : `${r.grossMargin}%`} sub="after materials, for bouquets with a recipe" />
        <Stat label="Repeat rate" value={`${r.repeatRate}%`} sub="clients with 2+ orders" />
      </div>
      <div className="os-cols os-cols-3">
        <section className="os-card"><div className="os-card-head"><h2>By channel</h2></div><HBars rows={r.byChannel} value={x => x.revenue} label={x => ({ online: 'Website', direct: 'Direct booking' })[x.key] || 'Quick sale'} format={v => egp(v)} /></section>
        <section className="os-card"><div className="os-card-head"><h2>By source</h2></div><HBars rows={r.bySource} value={x => x.revenue} label={x => SOURCE[x.key] || x.key} format={v => egp(v)} color="var(--os-ink)" /></section>
        <section className="os-card"><div className="os-card-head"><h2>By area</h2></div><HBars rows={r.byArea.slice(0, 7)} value={x => x.revenue} label={x => x.key} format={v => egp(v)} color="var(--os-gold)" /></section>
      </div>
      <div className="os-cols os-cols-3">
        <section className="os-card"><div className="os-card-head"><h2>Category margin</h2></div>
          <table className="os-table os-dense"><thead><tr><th>Category</th><th className="r">Units</th><th className="r">Revenue</th><th className="r">Margin</th></tr></thead>
            <tbody>{r.byCategory.map(c => <tr key={c.key}><td>{CAT[c.key]}</td><td className="r">{c.units}</td><td className="r">{egp(c.revenue)}</td><td className="r">{c.costed ? `${Math.round(c.margin / c.costed * 100)}%` : '—'}</td></tr>)}</tbody></table></section>
        <section className="os-card"><div className="os-card-head"><h2>Payment mix</h2></div><HBars rows={r.byPayment} value={x => x.orders} label={x => PAY[x.key] || x.key} format={v => `${v} orders`} color="var(--os-ink)" />
          <h3 className="os-h3">Return reasons</h3><HBars rows={r.returnsReasons} value={x => x.count} label={x => x.reason} format={v => v} color="var(--os-gold)" /></section>
      </div>
      <section className="os-card os-flush">
        <div className="os-card-head os-pad"><h2>Best selling bouquets</h2></div>
        <table className="os-table"><thead><tr><th>Style</th><th>Category</th><th className="r">Units sold</th><th className="r">Revenue</th></tr></thead>
          <tbody>{r.products.map(p => <tr key={p.sku}><td><div className="os-item"><Thumb src={p.image} size={34} /><span><b>{p.name}</b><small>{p.sku}</small></span></div></td><td>{CAT[p.category]}</td><td className="r">{p.units}</td><td className="r">{egp(p.revenue)}</td></tr>)}</tbody></table>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ Growth */
export function Growth() {
  const [r] = useData('/admin/reports?days=90');
  const [spend, setSpend] = useState(() => { try { return JSON.parse(localStorage.getItem('pl.os.spend')) || {}; } catch { return {}; } });
  const [utm, setUtm] = useState({ url: `${window.location.origin}/`, source: 'instagram', medium: 'bio', campaign: '', content: '' });
  const [copied, setCopied] = useState(false);
  if (!r) return <div className="os-loading" />;
  const setS = (k, v) => { const n = { ...spend, [k]: +v }; setSpend(n); try { localStorage.setItem('pl.os.spend', JSON.stringify(n)); } catch { /* ignore */ } };
  const link = `${utm.url}?utm_source=${utm.source}&utm_medium=${utm.medium}${utm.campaign ? `&utm_campaign=${encodeURIComponent(utm.campaign)}` : ''}${utm.content ? `&utm_content=${encodeURIComponent(utm.content)}` : ''}`;
  return (
    <>
      <div className="os-head"><div><h1>Campaigns</h1><p className="os-muted">Where orders come from and what each campaign brings back.</p></div></div>
      <div className="os-cols">
        <section className="os-card os-span2 os-flush">
          <div className="os-card-head os-pad"><h2>Campaign return</h2><span className="os-muted os-small">Last 90 days</span></div>
          {r.byCampaign.length ? <table className="os-table"><thead><tr><th>Campaign</th><th className="r">Spend to date</th><th className="r">Orders</th><th className="r">Revenue</th><th className="r">Cost per order</th><th className="r">Return on spend</th></tr></thead>
            <tbody>{r.byCampaign.map(c => { const s = spend[c.key] || 0; return <tr key={c.key}><td><b data-notr>{c.key}</b></td><td className="r"><input className="os-input os-input-sm" type="number" min="0" value={s || ''} placeholder="0" onChange={e => setS(c.key, e.target.value)} /></td><td className="r">{c.orders}</td><td className="r">{egp(c.revenue)}</td><td className="r">{s && c.orders ? egp(s / c.orders) : '—'}</td><td className="r">{s ? `${(c.revenue / s).toFixed(1)}×` : '—'}</td></tr>; })}</tbody></table>
            : <Empty>No orders came from a tagged link yet. Make a link below and use it in your ad or bio.</Empty>}
        </section>
        <section className="os-card"><div className="os-card-head"><h2>Sales by source</h2></div><HBars rows={r.bySource} value={x => x.orders} label={x => SOURCE[x.key] || x.key} format={v => `${v}`} /></section>
      </div>
      <section className="os-card">
        <div className="os-card-head"><h2>Campaign link builder</h2></div>
        <div className="os-grid5">
          <Field label="Page"><input className="os-input" dir="ltr" value={utm.url} onChange={e => setUtm({ ...utm, url: e.target.value })} /></Field>
          <Field label="Source"><select className="os-input" value={utm.source} onChange={e => setUtm({ ...utm, source: e.target.value })}>{['instagram', 'facebook', 'tiktok', 'whatsapp'].map(x => <option key={x} value={x}>{SOURCE[x]}</option>)}</select></Field>
          <Field label="Medium"><select className="os-input" value={utm.medium} onChange={e => setUtm({ ...utm, medium: e.target.value })}>{[['bio', 'Bio link'], ['post', 'Post'], ['story', 'Story'], ['paid_social', 'Paid ad'], ['broadcast', 'Broadcast']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Campaign"><input className="os-input" dir="ltr" value={utm.campaign} placeholder="spring-weddings" onChange={e => setUtm({ ...utm, campaign: e.target.value.trim() })} /></Field>
          <Field label="Creative"><input className="os-input" dir="ltr" value={utm.content} onChange={e => setUtm({ ...utm, content: e.target.value.trim() })} /></Field>
        </div>
        <div className="os-copy" dir="ltr"><code>{link}</code><button className="os-btn os-btn-sm" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}</button></div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ Settings */
export function Settings({ notify }) {
  // Everything except passwords and keys, in one file.
  const backup = async () => {
    try {
      const d = await api('/admin/backup'), u = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = u; a.download = `Rana-Gaber-online-backup-${d.at.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); notify('Backup downloaded');
    } catch (e) { notify(e.message, 'err'); }
  };
  const [s, reload] = useData('/admin/settings');
  const [f, setF] = useState(null);
  const [sure, setSure] = useState(false);
  if (!s) return <div className="os-loading" />;
  const v = f || s;
  const save = async () => { try { await api('/admin/settings', { method: 'PUT', body: v }); notify('Settings saved'); setF(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <>
      <div className="os-head"><div><h1>Settings</h1><p className="os-muted">Store rules that the website, the till and the reports all read from.</p></div><div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={backup}>Download a backup</button>{f && <button className="os-btn" onClick={save}>Save</button>}</div></div>
      <BookingRules notify={notify} />
      <PayAccounts notify={notify} />
      <ZonesPanel s={s} notify={notify} reload={reload} />
      <MailPanel s={s} notify={notify} reload={reload} />
      <Brand s={s} notify={notify} reload={reload} />
      <PaymobPanel s={s} notify={notify} reload={reload} />
      <TrackingPanel s={s} notify={notify} reload={reload} />
      <PromosPanel s={s} notify={notify} reload={reload} />
      <AlertsPanel s={s} notify={notify} reload={reload} />
      <div className="os-cols">
        <section className="os-card">
          <div className="os-card-head"><h2>Contact numbers</h2></div>
          <div className="os-grid2">
            <Field label="Phone" hint="Shown on the website footer"><input className="os-input" value={v.boutique.phone} onChange={e => setF({ ...v, boutique: { ...v.boutique, phone: e.target.value } })} placeholder="To be confirmed" /></Field>
            <Field label="WhatsApp" hint="Used for the Ask on WhatsApp buttons"><input className="os-input" value={v.boutique.whatsapp} onChange={e => setF({ ...v, boutique: { ...v.boutique, whatsapp: e.target.value } })} placeholder="To be confirmed" /></Field>
          </div>
        </section>
      </div>
    </>
  );
}

function CapiToken({ on, notify, reload }) {
  const [tok, setTok] = useState('');
  const save = async clear => { try { await api('/admin/secrets/meta', { method: 'PUT', body: clear ? { clear: true } : { capiToken: tok } }); setTok(''); notify(clear ? 'Conversions API token removed' : 'Conversions API token saved. Purchases are now also sent from the server.'); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <div className="os-row os-capi">
      <Field label={<>Meta Conversions API token {on ? <Badge tone="green">Saved</Badge> : <Badge tone="grey">Not set</Badge>}</>} hint="Events Manager > your Pixel > Settings > Conversions API > Generate access token. Kept on the server, never shown again.">
        <input className="os-input" type="password" autoComplete="off" value={tok} onChange={e => setTok(e.target.value.trim())} placeholder={on ? 'Paste a new token to replace it' : 'Paste the token'} />
      </Field>
      <button className="os-btn os-btn-sm" disabled={!tok} onClick={() => save(false)}>Save token</button>
      {on && <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => save(true)}>Remove</button>}
    </div>
  );
}

function ZonesPanel({ s, notify, reload }) {
  const [z, setZ] = useState(null);
  const list = z || s.deliveryZones || [], open = list.filter(x => x.fee === null || x.fee === '').length;
  const save = async () => { try { await api('/admin/settings', { method: 'PUT', body: { deliveryZones: list } }); notify(s.ride?.on ? 'Saved' : 'Delivery fees saved. Checkout uses them now.'); setZ(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  // The client pays the driver, so there is no fee to set: only where the driver goes.
  if (s.ride?.on) return (
    <section className="os-card">
      <div className="os-card-head"><h2>Where we deliver</h2>{z && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setZ(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save</button></span>}</div>
      <p className="os-muted os-small">A governorate that is off can only be booked for pickup.</p>
      <div className="os-zones on-off">{list.map((x, i) => <label key={x.area} className="os-check"><input type="checkbox" checked={!x.off} onChange={e => setZ(list.map((k, j) => (j === i ? { ...k, off: !e.target.checked } : k)))} /><span data-notr>{x.ar || x.area}</span></label>)}</div>
    </section>
  );
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Delivery fees by governorate</h2>{z && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setZ(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save</button></span>}</div>
      <p className="os-muted os-small">Leave a fee empty and the website says it is confirmed on WhatsApp. 0 means free.</p>
      {open > 0 && <p className="os-note">{`${open} governorates have no fee yet`}</p>}
      <div className="os-zones">{list.map((x, i) => <label key={x.area}><span data-notr>{x.ar || x.area}</span><input className="os-input" type="number" min="0" value={x.fee ?? ''} onChange={e => setZ(list.map((k, j) => (j === i ? { ...k, fee: e.target.value } : k)))} /></label>)}</div>
    </section>
  );
}

// Where clients send the deposit: shown on the order page as soon as a number is saved.
function PayAccounts({ notify }) {
  const [d, reload] = useData('/admin/till'), [l, setL] = useState(null);
  if (!d?.all) return null;
  const list = l || d.all.filter(a => a.active !== false && a.method !== 'card'), set = (i, k, v) => setL(list.map((a, j) => (j === i ? { ...a, [k]: v } : a)));
  const save = async () => { try { await api('/admin/till', { method: 'PUT', body: { accounts: [...list, ...d.all.filter(a => a.method === 'card')] } }); notify('Accounts saved'); setL(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Accounts clients send the money to</h2>{l && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setL(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save</button></span>}</div>
      <p className="os-muted os-small">Shown to the client after she confirms. Without a number the website asks her to message you on WhatsApp.</p>
      {list.map((a, i) => <div key={a.id || i} className="os-acc"><select className="os-input" value={a.method} disabled={!!a.id} onChange={e => set(i, 'method', e.target.value)}><option value="instapay">InstaPay</option><option value="wallet">Wallet</option></select><input className="os-input" aria-label="Name" value={a.nameAr || a.name} onChange={e => setL(list.map((k, j) => (j === i ? { ...k, nameAr: e.target.value, name: k.id && k.name !== k.nameAr ? k.name : e.target.value } : k)))} /><input className="os-input" dir="ltr" aria-label="Number or address" placeholder="Number or InstaPay address" value={a.number} onChange={e => set(i, 'number', e.target.value)} /><button className="os-ibtn" aria-label="Remove" onClick={() => setL(list.filter((_, j) => j !== i))}>×</button></div>)}
      <button className="os-link" onClick={() => setL([...list, { method: 'wallet', name: '', nameAr: '', number: '', active: true }])}>+ Add an account</button>
    </section>
  );
}

function PromosPanel({ s, notify, reload }) {
  const [p, setP] = useState(null);
  const list = p || s.promos || [];
  const set = (i, k, val) => setP(list.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  const save = async () => { try { await api('/admin/settings', { method: 'PUT', body: { promos: list } }); notify('Promo codes saved'); setP(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Promo codes</h2>{p && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setP(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save</button></span>}</div>
      <p className="os-muted os-small">For creators, staff and loyal clients. The website checks every code again when the order is placed. Leave the end date empty for no end.</p>
      {list.length ? (
        <table className="os-table os-dense">
          <thead><tr><th>Code</th><th>Gives</th><th style={{ width: 90 }}>Value</th><th style={{ width: 110 }}>Min. order</th><th style={{ width: 150 }}>Ends</th><th style={{ width: 90 }}>Max uses</th><th>Used</th><th>On</th><th /></tr></thead>
          <tbody>{list.map((x, i) => (
            <tr key={i}>
              <td><input className="os-input" value={x.code} onChange={e => set(i, 'code', e.target.value.toUpperCase())} placeholder="NOUR10" /></td>
              <td><select className="os-input" value={x.type} onChange={e => set(i, 'type', e.target.value)}><option value="percent">% off</option><option value="amount">EGP off</option><option value="delivery">Free delivery</option></select></td>
              <td><input className="os-input" type="number" value={x.type === 'delivery' ? '' : x.value} disabled={x.type === 'delivery'} onChange={e => set(i, 'value', e.target.value)} /></td>
              <td><input className="os-input" type="number" value={x.minSubtotal || ''} onChange={e => set(i, 'minSubtotal', e.target.value)} /></td>
              <td><input className="os-input" type="date" value={x.ends || ''} onChange={e => set(i, 'ends', e.target.value)} /></td>
              <td><input className="os-input" type="number" value={x.maxUses || ''} onChange={e => set(i, 'maxUses', e.target.value)} /></td>
              <td>{x.used || 0}</td>
              <td><input type="checkbox" checked={x.active !== false} onChange={e => set(i, 'active', e.target.checked)} /></td>
              <td><button className="os-ibtn" title="Remove" onClick={() => setP(list.filter((_, j) => j !== i))}>×</button></td>
            </tr>))}</tbody>
        </table>
      ) : <p className="os-muted os-small">No codes yet.</p>}
      <button className="os-link" onClick={() => setP([...list, { code: '', type: 'percent', value: 10, minSubtotal: 0, ends: '', maxUses: 0, active: true }])}>+ Add a code</button>
    </section>
  );
}

// The Gmail account that sends password codes.
function MailPanel({ s, notify, reload }) {
  const [f, setF] = useState({ user: s.mail?.user || '', pass: '' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const r = await api('/admin/secrets/mail', { method: 'PUT', body: { ...f, test: true } }); notify(`Saved. A test email went to ${r.to}`); setF({ user: r.user, pass: '' }); }
    catch (e) { notify(e.message, 'err'); }
    setBusy(false); reload();
  };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Email for password codes</h2>{s.mail?.on ? <Badge tone="green">Saved</Badge> : <Badge tone="grey">Not set up</Badge>}</div>
      <p className="os-muted os-small">When someone forgets their password, the code is sent from this Gmail account to the email on their login (Team and logins).</p>
      <ol className="os-steps os-small">
        <li>Turn on 2-Step Verification in the Google account.</li>
        <li>Go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a> and make an app password. Google shows 16 letters.</li>
        <li>Paste them here. This is not the normal Gmail password.</li>
      </ol>
      <div className="os-grid2">
        <Field label="Gmail address"><input className="os-input" type="email" dir="ltr" autoComplete="off" value={f.user} onChange={e => setF({ ...f, user: e.target.value.trim() })} placeholder="name@gmail.com" /></Field>
        <Field label="App password" hint={s.mail?.on ? 'Saved. Paste a new one to replace it.' : 'Kept on the server, never shown again'}><input className="os-input" type="password" dir="ltr" autoComplete="off" value={f.pass} onChange={e => setF({ ...f, pass: e.target.value })} /></Field>
      </div>
      <div className="os-row"><button className="os-btn os-btn-sm" disabled={busy || !f.user || (!f.pass && !s.mail?.on)} onClick={save}>{busy ? 'Sending' : 'Save and send a test'}</button></div>
    </section>
  );
}

function AlertsPanel({ s, notify, reload }) {
  const [f, setF] = useState({ botToken: '', chatId: s.telegram?.chatId || '' });
  const save = async test => { try { await api('/admin/secrets/telegram', { method: 'PUT', body: { ...(f.botToken ? { botToken: f.botToken } : {}), chatId: f.chatId, test } }); notify(test ? 'Saved. A test message went to Telegram.' : 'Order alerts saved'); setF({ ...f, botToken: '' }); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>New order alerts</h2>{s.telegram?.botToken ? <Badge tone="green">Telegram on</Badge> : <Badge tone="grey">In Rana Gaber OS only</Badge>}</div>
      <p className="os-muted os-small">Rana Gaber OS already rings and shows every new website order to owner accounts while it is open. To get them on a phone too: in Telegram, open @BotFather, send /newbot and copy the token; open the new bot and send /start; get the chat ID from @userinfobot (or the group’s ID if the bot is in a staff group).</p>
      <div className="os-grid2">
        <Field label="Telegram bot token" hint={s.telegram?.botToken ? 'Saved. Paste a new one to replace it.' : 'Kept on the server, never shown again'}><input className="os-input" type="password" autoComplete="off" value={f.botToken} onChange={e => setF({ ...f, botToken: e.target.value.trim() })} /></Field>
        <Field label="Chat ID"><input className="os-input" value={f.chatId} onChange={e => setF({ ...f, chatId: e.target.value.trim() })} placeholder="123456789" /></Field>
      </div>
      <div className="os-row"><button className="os-btn os-btn-sm" onClick={() => save(false)}>Save</button><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => save(true)}>Save and send a test</button></div>
    </section>
  );
}

function TrackingPanel({ s, notify, reload }) {
  const [t, setT] = useState(null);
  const v = t || { metaPixel: '', tiktokPixel: '', ga4: '', gtm: '', metaVerify: '', googleVerify: '', ...(s.tracking || {}) };
  const set = k => e => setT({ ...v, [k]: e.target.value.trim() });
  const save = async () => { try { await api('/admin/settings', { method: 'PUT', body: { tracking: v } }); notify('Tracking saved. The tags load on the website from the next page view.'); setT(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const feed = `${window.location.origin}/api/feed/meta.csv`;
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Tracking and catalog ads</h2>{t && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setT(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save</button></span>}</div>
      <p className="os-muted os-small">Nothing loads on the website until an ID is saved here. The website sends PageView, ViewContent, AddToCart, InitiateCheckout and Purchase with the order value in EGP.</p>
      <div className="os-grid2">
        <Field label="Meta Pixel ID" hint="Events Manager > Data sources, a number"><input className="os-input" value={v.metaPixel} onChange={set('metaPixel')} placeholder="123456789012345" /></Field>
        <Field label="TikTok Pixel ID" hint="TikTok Ads Manager > Events"><input className="os-input" value={v.tiktokPixel} onChange={set('tiktokPixel')} placeholder="C123ABC456DEF789" /></Field>
        <Field label="Google Analytics 4 ID" hint="Admin > Data streams"><input className="os-input" value={v.ga4} onChange={set('ga4')} placeholder="G-AB12CD34EF" /></Field>
        <Field label="Google Tag Manager ID" hint="If Analytics is already inside Tag Manager, leave the Analytics box empty so visits are not counted twice"><input className="os-input" value={v.gtm || ''} onChange={set('gtm')} placeholder="GTM-AB12CD3" /></Field>
        <Field label="Meta domain verification code" hint="Business settings > Brand safety > Domains"><input className="os-input" value={v.metaVerify} onChange={set('metaVerify')} /></Field>
        <Field label="Google site verification code" hint="Search Console > HTML tag, the content value"><input className="os-input" value={v.googleVerify} onChange={set('googleVerify')} /></Field>
        <Field label="Product feed for Meta and TikTok catalogs" hint="Paste in Commerce Manager > Data sources > Data feed, scheduled daily"><input className="os-input" value={feed} readOnly onFocus={e => e.target.select()} /></Field>
        <Field label="Meta test event code" hint="Only while testing in Events Manager > Test events; clear it after"><input className="os-input" value={v.metaTestCode || ''} onChange={set('metaTestCode')} placeholder="TEST12345" /></Field>
      </div>
      <CapiToken on={!!s.metaSecrets?.capiToken} notify={notify} reload={reload} />
    </section>
  );
}

function PaymobPanel({ s, notify, reload }) {
  const card = s.payments?.card || {};
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const v = f || { mode: card.mode || 'test', publicKey: card.publicKey || '', integrationIds: card.integrationIds || '', siteUrl: card.siteUrl || 'https://rana-store.pages.dev', secretKey: '', hmacSecret: '' };
  const set = k => e => setF({ ...v, [k]: e.target.value });
  const save = async (enabled = true) => {
    setBusy(true);
    try { const r = await api('/admin/payments/paymob', { method: 'PUT', body: { ...v, enabled } }); notify(r.connected ? 'Card payments are on' : r.ready ? 'Saved. Card payments are off.' : 'Saved. Fill in all the keys to turn card payments on.'); setF(null); reload(); }
    catch (e) { notify(e.message, 'err'); }
    setBusy(false);
  };
  const check = async () => {
    setBusy(true);
    try { await api('/admin/payments/paymob/check', { method: 'POST' }); notify('Paymob accepted the keys'); }
    catch (e) { notify(e.message, 'err'); }
    setBusy(false);
  };
  return (
    <section className="os-card os-brandcard">
      <div className="os-card-head"><h2>Card payments · Paymob</h2><Badge tone={card.connected ? 'green' : 'grey'}>{card.connected ? `On · ${card.mode} mode` : 'Off'}</Badge></div>
      <p className="os-muted os-small">From the Paymob dashboard: Settings, Account info. Use test keys first, then live keys after a test payment works. Set both callback addresses in Paymob to {(v.siteUrl || 'https://rana-store.pages.dev').replace(/\/$/, '')}/api/payments/paymob/webhook and /api/payments/paymob/return.</p>
      <div className="os-grid3">
        <Field label="Mode"><select className="os-input" value={v.mode} onChange={set('mode')}><option value="test">Test</option><option value="live">Live</option></select></Field>
        <Field label="Public key"><input className="os-input" value={v.publicKey} onChange={set('publicKey')} placeholder="egy_pk_test_…" /></Field>
        <Field label="Integration IDs" hint="Card and wallet, separated by commas"><input className="os-input" value={v.integrationIds} onChange={set('integrationIds')} placeholder="e.g. 4567890, 4567891" /></Field>
        <Field label="Secret key" hint={s.paymobSecrets?.secretKey ? 'Saved. Type a new one to replace it.' : 'Not saved yet'}><input className="os-input" type="password" autoComplete="off" value={v.secretKey} onChange={set('secretKey')} placeholder="egy_sk_test_…" /></Field>
        <Field label="HMAC secret" hint={s.paymobSecrets?.hmacSecret ? 'Saved. Type a new one to replace it.' : 'Not saved yet'}><input className="os-input" type="password" autoComplete="off" value={v.hmacSecret} onChange={set('hmacSecret')} /></Field>
        <Field label="Website address" hint="Where Paymob sends the shopper back"><input className="os-input" value={v.siteUrl} onChange={set('siteUrl')} /></Field>
      </div>
      <div className="os-row">
        <button className="os-btn" disabled={busy} onClick={() => save(true)}>Save and turn on</button>
        {card.connected && <button className="os-btn os-btn-ghost" disabled={busy} onClick={() => save(false)}>Turn off</button>}
        <button className="os-btn os-btn-ghost" disabled={busy} onClick={check}>Check the keys</button>
      </div>
    </section>
  );
}

function Brand({ s, notify, reload }) {
  const upload = async file => {
    if (!file) return;
    const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
    try { await api('/admin/logo', { method: 'PUT', body: { dataUrl } }); notify('Logo updated on the website'); reload(); } catch (e) { notify(e.message, 'err'); }
  };
  return (
    <section className="os-card os-brandcard">
      <div className="os-card-head"><h2>Brand</h2></div>
      <div className="os-row">
        <div className="os-logo-box">{s.logo ? <img src={s.logo} alt="Rana Gaber logo" /> : <span className="os-muted os-small">No logo yet. The website shows the name in text.</span>}</div>
        <label className="os-btn os-btn-ghost">Upload logo<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={e => upload(e.target.files?.[0])} /></label>
        {s.logo && <button className="os-btn os-btn-ghost" onClick={async () => { await api('/admin/logo', { method: 'PUT', body: { dataUrl: '' } }); notify('Logo removed'); reload(); }}>Remove</button>}
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ Activity */
export function Activity() {
  const [list] = useData('/admin/audit');
  if (!list) return <div className="os-loading" />;
  return (
    <>
      <div className="os-head"><div><h1>Activity log</h1><p className="os-muted">Every price change, stock adjustment, status change and sale, with who did it.</p></div></div>
      <section className="os-card os-flush">
        <table className="os-table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>{list.map((a, i) => <tr key={i}><td>{dateTime(a.at)}</td><td>{a.user}</td><td><span className="mono">{a.action}</span></td><td>{a.detail}</td></tr>)}</tbody></table>
        {!list.length && <Empty>Nothing yet. Actions taken in Rana Gaber OS and on the website appear here.</Empty>}
      </section>
    </>
  );
}

