import { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Plus, Eye, EyeOff, Image as ImageIcon, ExternalLink, ChevronsUp, Pencil, FileText, Package, LayoutTemplate, PanelTop, PanelBottom, FolderTree, Images, GalleryHorizontal, Monitor } from 'lucide-react';
import { api, asset, egp, small } from '../lib/api.js';
import { useData, Modal, Drawer, Field, Badge, Empty } from './ui.jsx';
import { PhotoPicker, UploadButton } from './photos.jsx';

// Brand colours from the current Rana Gaber store, used for slide backgrounds.
export const BRAND_SWATCHES = [['#ffffff', 'White'], ['#fbf8f4', 'Ivory'], ['#f3ede6', 'Sand'], ['#f6e6e9', 'Blush'], ['#e67f9c', 'Rana Gaber rose'], ['#2e2422', 'Espresso']];

const move = (arr, i, d) => { const a = [...arr]; const [x] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, i + d)), 0, x); return a; };

function Order({ i, n, onMove, onTop }) {
  return (
    <span className="os-row">
      {onTop && <button className="os-ibtn" disabled={!i} onClick={onTop} title="Move to top"><ChevronsUp size={15} /></button>}
      <button className="os-ibtn" disabled={!i} onClick={() => onMove(-1)} title="Move up"><ArrowUp size={15} /></button>
      <button className="os-ibtn" disabled={i === n - 1} onClick={() => onMove(1)} title="Move down"><ArrowDown size={15} /></button>
    </span>
  );
}

/* ------------------------------------------------------------------ Online store dashboard */
const TABS = [
  ['overview', 'Overview'], ['homepage', 'Homepage'], ['banner', 'Opening slider'], ['header', 'Header and menu'], ['footer', 'Footer'],
  ['pages', 'Pages'], ['categories', 'Categories'], ['products', 'Products'],
];
export function Website({ notify, route }) {
  const tab = route[0] || 'overview';
  const go = k => { window.location.hash = `#/os/website/${k}`; };
  return (
    <>
      <div className="os-head">
        <div><h1>Online store</h1><p className="os-muted">Everything shoppers see on the website: the header and menu, banners, homepage, pages, categories, products, photos and the footer. Changes go live as soon as you save.</p></div>
        <a className="os-btn os-btn-ghost" href="/" target="_blank" rel="noreferrer"><ExternalLink size={14} /> View website</a>
      </div>
      <div className="os-tabs os-tabs-scroll">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}</div>
      {tab === 'overview' && <Overview go={go} />}
      {tab === 'homepage' && <Homepage notify={notify} />}
      {tab === 'banner' && <Banner notify={notify} />}
      {tab === 'header' && <HeaderEditor notify={notify} />}
      {tab === 'footer' && <FooterEditor notify={notify} />}
      {tab === 'pages' && <PagesEditor notify={notify} id={route[1]} />}
      {tab === 'categories' && <Categories notify={notify} />}
      {tab === 'products' && <StoreProducts notify={notify} />}
    </>
  );
}

const T = o => (o && (o.en || o.ar)) || '';
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// English and Arabic side by side.
function Bi({ label, value = {}, onChange, rows, hint }) {
  const one = (k, dir) => rows
    ? <textarea className="os-input" dir={dir} rows={rows} value={value?.[k] || ''} onChange={e => onChange({ ...value, [k]: e.target.value })} />
    : <input className="os-input" dir={dir} value={value?.[k] || ''} onChange={e => onChange({ ...value, [k]: e.target.value })} />;
  return (
    <div className="os-bi">
      <span className="os-bi-label">{label}</span>
      <div className="os-bi-row">
        <label><em>EN</em>{one('en', 'ltr')}</label>
        <label><em>ع</em>{one('ar', 'rtl')}</label>
      </div>
      {hint && <small className="os-muted">{hint}</small>}
    </div>
  );
}

function SaveBar({ dirty, onSave, onDiscard, label = 'Save', busy }) {
  if (!dirty) return null;
  return (
    <div className="os-savebar">
      <span>You have changes that are not saved yet.</span>
      <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={onDiscard}>Discard</button><button className="os-btn os-btn-sm" disabled={busy} onClick={onSave}>{label}</button></span>
    </div>
  );
}

/* ------------------------------------------------------------------ Overview */
function Overview({ go }) {
  const [s] = useData('/admin/settings');
  const [products] = useData('/admin/products');
  const [media] = useData('/admin/media');
  if (!s || !products) return <div className="os-loading" />;
  const live = products.filter(p => p.status === 'active').length;
  const drafts = products.filter(p => p.status === 'draft').length;
  const noPhoto = products.filter(p => p.status === 'active' && !p.cover).length;
  const cats = s.categories || [];
  const pages = s.pages || [];
  const nav = (s.site?.nav || []).filter(x => x.on !== false);
  const cards = [
    ['products', Package, 'Products', `${live} on the website`, `${drafts} drafts${noPhoto ? ` · ${noPhoto} without a photo` : ''}`],
    ['categories', FolderTree, 'Categories', `${cats.filter(c => c.visible !== false).length} shown`, `${cats.filter(c => c.visible === false).length} hidden`],
    ['banner', GalleryHorizontal, 'Opening slider', 'Wide pictures with a title and a button', ''],
    ['homepage', LayoutTemplate, 'Homepage', `Blocks shown: ${(s.home || []).filter(b => b.on).length}`, 'Order and visibility'],
    ['header', PanelTop, 'Header and menu', `${nav.length} menu links`, `${(s.site?.announce?.items || []).length} announcement lines`],
    ['footer', PanelBottom, 'Footer', `${(s.site?.footer?.columns || []).length} link columns`, 'Contact, social, payments'],
    ['pages', FileText, 'Pages', `${pages.filter(x => x.visible !== false).length} published`, `${pages.filter(x => x.visible === false).length} hidden`],
  ];
  return (
    <>
      <div className="os-store-grid">
        {cards.map(([k, Icon, title, a, b]) => (
          <button key={k} className="os-card os-store-card" onClick={() => go(k)}>
            <Icon size={20} strokeWidth={1.6} />
            <b>{title}</b><span>{a}</span><small className="os-muted">{b}</small>
          </button>
        ))}
        <a className="os-card os-store-card" href="#/os/photos"><Images size={20} strokeWidth={1.6} /><b>Photo library</b><span>{media ? `${media.media.length} photos` : '…'}</span><small className="os-muted">Upload and link to products</small></a>
      </div>
      <section className="os-card">
        <div className="os-card-head"><h2>Quick actions</h2></div>
        <div className="os-row os-wrap">
          <a className="os-btn" href="#/os/products/new"><Plus size={14} /> Add a product</a>
          <button className="os-btn os-btn-ghost" onClick={() => go('pages/new')}><Plus size={14} /> New page</button>
                    <a className="os-btn os-btn-ghost" href="#/os/photos"><ImageIcon size={14} /> Upload photos</a>
          <a className="os-btn os-btn-ghost" href="/" target="_blank" rel="noreferrer"><Monitor size={14} /> Open the website</a>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ Header: announcement bar, menu, logo */
const NAV_LABELS = { all: 'All bouquets', track: 'Track your order', category: 'Category', page: 'Page', link: 'Link' };

function HeaderEditor({ notify }) {
  const [s, reload] = useData('/admin/settings');
  const [draft, setDraft] = useState(null);
  const [adding, setAdding] = useState(false);
  if (!s) return <div className="os-loading" />;
  const site = s.site || {};
  const d = draft || { announce: site.announce || { on: true, seconds: 4.5, items: [] }, nav: site.nav || [], header: site.header || { showroomLink: true } };
  const set = patch => setDraft({ ...d, ...patch });
  const cats = s.categories || [];
  const pages = s.pages || [];
  const save = async () => { try { await api('/admin/site', { method: 'PUT', body: d }); notify('Header saved. It is live on the website now.'); setDraft(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const ann = d.announce;
  const setAnn = patch => set({ announce: { ...ann, ...patch } });
  const nav = d.nav;
  const setNav = list => set({ nav: list });
  const target = x => x.kind === 'category' ? (cats.find(c => c.id === x.ref)?.en || 'Missing category') : x.kind === 'page' ? (T(pages.find(p => p.id === x.ref)?.title) || 'Missing page') : x.kind === 'link' ? x.href : NAV_LABELS[x.kind];
  const add = item => { setNav([...nav, { id: uid('nav'), on: true, desktop: false, label: '', labelAr: '', ...item }]); setAdding(false); };
  return (
    <>
      <div className="os-cols os-cols-hdr">
        <section className="os-card">
          <div className="os-card-head"><h2>Announcement bar</h2>
            <label className="os-check"><input type="checkbox" checked={ann.on !== false} onChange={e => setAnn({ on: e.target.checked })} /> Show it</label>
          </div>
          <p className="os-muted os-small">The thin line at the very top of every page. Lines take turns.</p>
          {ann.items.map((it, i) => (
            <div key={i} className="os-ann-row">
              <Bi label={`Line ${i + 1}`} value={it} onChange={v => setAnn({ items: ann.items.map((x, j) => j === i ? v : x) })} />
              <span className="os-row">
                <Order i={i} n={ann.items.length} onMove={dd => setAnn({ items: move(ann.items, i, dd) })} />
                <button className="os-ibtn" onClick={() => setAnn({ items: ann.items.filter((_, j) => j !== i) })} title="Delete"><Trash2 size={15} /></button>
              </span>
            </div>
          ))}
          <div className="os-row-between">
            <button className="os-btn os-btn-ghost os-btn-sm" disabled={ann.items.length >= 8} onClick={() => setAnn({ items: [...ann.items, { en: '', ar: '' }] })}><Plus size={14} /> Add line</button>
            <Field label="Seconds per line"><input className="os-input" type="number" min="2" max="20" step="0.5" value={ann.seconds} onChange={e => setAnn({ seconds: Number(e.target.value) })} style={{ width: 90 }} /></Field>
          </div>
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>Logo</h2></div>
          <div className="os-logo-prev"><img src={asset(s.logo || '/images/brand/logo.png')} alt="" /></div>
          <p className="os-muted os-small">Change it from Settings › Website logo. A PNG or SVG with a clear background looks best.</p>
          <a className="os-btn os-btn-ghost os-btn-sm" href="#/os/settings">Change logo</a>
          <hr className="os-hr" />
          <label className="os-check"><input type="checkbox" checked={d.header.showroomLink !== false} onChange={e => set({ header: { ...d.header, showroomLink: e.target.checked } })} /> Show “The studio” link next to the logo</label>
        </section>
      </div>
      <section className="os-card">
        <div className="os-card-head"><h2>Menu</h2><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setAdding(true)}><Plus size={14} /> Add link</button></div>
        <p className="os-muted os-small">All links show in the phone menu, in this order. Tick “Top bar” for the ones that also show across the top on a computer (3 to 5 fit best).</p>
        <ul className="os-order os-nav-list">
          {nav.map((x, i) => (
            <li key={x.id} className={x.on === false ? 'off' : ''}>
              <span className="os-order-n">{i + 1}</span>
              <div className="os-nav-what"><b>{target(x)}</b><small>{NAV_LABELS[x.kind]}</small></div>
              <input className="os-input os-input-sm" placeholder="Name in English (optional)" value={x.label || ''} onChange={e => setNav(nav.map((y, j) => j === i ? { ...y, label: e.target.value } : y))} />
              <input className="os-input os-input-sm" dir="rtl" placeholder="الاسم بالعربي (اختياري)" value={x.labelAr || ''} onChange={e => setNav(nav.map((y, j) => j === i ? { ...y, labelAr: e.target.value } : y))} />
              {x.kind === 'link' && <input className="os-input os-input-sm" dir="ltr" placeholder="/shop or https://…" value={x.href || ''} onChange={e => setNav(nav.map((y, j) => j === i ? { ...y, href: e.target.value } : y))} />}
              <label className="os-check"><input type="checkbox" checked={!!x.desktop} onChange={e => setNav(nav.map((y, j) => j === i ? { ...y, desktop: e.target.checked } : y))} /> Top bar</label>
              <button className="os-ibtn" onClick={() => setNav(nav.map((y, j) => j === i ? { ...y, on: y.on === false } : y))} title={x.on === false ? 'Hidden' : 'Shown'}>{x.on === false ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <Order i={i} n={nav.length} onMove={dd => setNav(move(nav, i, dd))} />
              <button className="os-ibtn" onClick={() => setNav(nav.filter((_, j) => j !== i))} title="Delete"><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      </section>
      <SaveBar dirty={!!draft} onSave={save} onDiscard={() => setDraft(null)} label="Save header" />
      {adding && (
        <Modal title="Add a menu link" onClose={() => setAdding(false)} actions={<button className="os-btn os-btn-ghost" onClick={() => setAdding(false)}>Close</button>}>
          <h4 className="os-sub">A category</h4>
          <div className="os-chips">{cats.map(c => <button key={c.id} type="button" onClick={() => add({ kind: 'category', ref: c.id })}>{c.en}</button>)}</div>
          <h4 className="os-sub">A page</h4>
          <div className="os-chips">{pages.map(p => <button key={p.id} type="button" onClick={() => add({ kind: 'page', ref: p.id })}>{T(p.title)}</button>)}</div>
          <h4 className="os-sub">Store sections</h4>
          <div className="os-chips">{['all', 'track'].map(k => <button key={k} type="button" onClick={() => add({ kind: k })}>{NAV_LABELS[k]}</button>)}</div>
          <h4 className="os-sub">Any address</h4>
          <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => add({ kind: 'link', href: '/shop', label: 'Shop all', labelAr: 'كل المنتجات' })}><Plus size={14} /> Custom link</button>
        </Modal>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Footer */
function FooterEditor({ notify }) {
  const [s, reload] = useData('/admin/settings');
  const [draft, setDraft] = useState(null);
  if (!s) return <div className="os-loading" />;
  const f = draft || s.site?.footer || { about: {}, columns: [], visit: {}, social: [], payments: {}, copyright: 'Rana Gaber' };
  const set = patch => setDraft({ ...f, ...patch });
  const v = f.visit || {};
  const setV = patch => set({ visit: { ...v, ...patch } });
  const cols = f.columns || [];
  const setCol = (i, patch) => set({ columns: cols.map((c, j) => j === i ? { ...c, ...patch } : c) });
  const save = async () => { try { await api('/admin/site', { method: 'PUT', body: { footer: f } }); notify('Footer saved. It is live on the website now.'); setDraft(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <>
      <div className="os-cols os-cols-hdr">
        <section className="os-card">
          <div className="os-card-head"><h2>About the store</h2></div>
          <Bi label="Short text under the logo" rows={3} value={f.about} onChange={x => set({ about: x })} />
          <Bi label="Payment line (bottom right)" value={f.payments} onChange={x => set({ payments: x })} />
          <Field label="Copyright name"><input className="os-input" value={f.copyright || ''} onChange={e => set({ copyright: e.target.value })} /></Field>
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>Visit and contact</h2></div>
          <Bi label="Column title" value={v.title} onChange={x => setV({ title: x })} />
          <Bi label="Address (one line per row)" rows={2} value={v.address} onChange={x => setV({ address: x })} />
          <Bi label="Opening hours" value={v.hours} onChange={x => setV({ hours: x })} />
          <div className="os-grid3">
            <Field label="Phone"><input className="os-input" dir="ltr" value={v.phone || ''} onChange={e => setV({ phone: e.target.value })} placeholder="+20 10 …" /></Field>
            <Field label="WhatsApp number"><input className="os-input" dir="ltr" value={v.whatsapp || ''} onChange={e => setV({ whatsapp: e.target.value })} placeholder="2010…" /></Field>
            <Field label="Email"><input className="os-input" dir="ltr" value={v.email || ''} onChange={e => setV({ email: e.target.value })} /></Field>
          </div>
        </section>
      </div>
      <section className="os-card">
        <div className="os-card-head"><h2>Link columns</h2><button className="os-btn os-btn-ghost os-btn-sm" disabled={cols.length >= 4} onClick={() => set({ columns: [...cols, { id: uid('col'), title: { en: 'More', ar: 'المزيد' }, auto: null, links: [] }] })}><Plus size={14} /> Add column</button></div>
        <div className="os-foot-cols">
          {cols.map((c, i) => (
            <div key={c.id} className="os-foot-col">
              <div className="os-row-between"><b>Column {i + 1}</b>
                <span className="os-row"><Order i={i} n={cols.length} onMove={dd => set({ columns: move(cols, i, dd) })} /><button className="os-ibtn" onClick={() => set({ columns: cols.filter((_, j) => j !== i) })} title="Delete column"><Trash2 size={15} /></button></span>
              </div>
              <Bi label="Title" value={c.title} onChange={x => setCol(i, { title: x })} />
              <Field label="Fill it with"><select className="os-input" value={c.auto || ''} onChange={e => setCol(i, { auto: e.target.value || null })}>
                <option value="">Only the links below</option><option value="categories">The categories, then the links below</option><option value="pages">Pages marked “In footer”, then the links below</option><option value="guides">The guide pages, then the links below</option>
              </select></Field>
              {(c.links || []).map((l, k) => (
                <div key={k} className="os-foot-link">
                  <input className="os-input os-input-sm" placeholder="English" value={l.en || ''} onChange={e => setCol(i, { links: c.links.map((y, j) => j === k ? { ...y, en: e.target.value } : y) })} />
                  <input className="os-input os-input-sm" dir="rtl" placeholder="عربي" value={l.ar || ''} onChange={e => setCol(i, { links: c.links.map((y, j) => j === k ? { ...y, ar: e.target.value } : y) })} />
                  <input className="os-input os-input-sm" dir="ltr" placeholder="/page or https://…" value={l.href || ''} onChange={e => setCol(i, { links: c.links.map((y, j) => j === k ? { ...y, href: e.target.value } : y) })} />
                  <button className="os-ibtn" onClick={() => setCol(i, { links: c.links.filter((_, j) => j !== k) })} title="Delete link"><Trash2 size={14} /></button>
                </div>
              ))}
              <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setCol(i, { links: [...(c.links || []), { en: '', ar: '', href: '' }] })}><Plus size={13} /> Add link</button>
            </div>
          ))}
        </div>
      </section>
      <section className="os-card">
        <div className="os-card-head"><h2>Social accounts</h2><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => set({ social: [...(f.social || []), { name: '', url: '' }] })}><Plus size={14} /> Add account</button></div>
        <p className="os-muted os-small">Accounts without a link are not shown.</p>
        {(f.social || []).map((x, i) => (
          <div key={i} className="os-foot-link">
            <input className="os-input os-input-sm" placeholder="Instagram" value={x.name} onChange={e => set({ social: f.social.map((y, j) => j === i ? { ...y, name: e.target.value } : y) })} />
            <input className="os-input os-input-sm os-grow" dir="ltr" placeholder="https://instagram.com/…" value={x.url} onChange={e => set({ social: f.social.map((y, j) => j === i ? { ...y, url: e.target.value } : y) })} />
            <button className="os-ibtn" onClick={() => set({ social: f.social.filter((_, j) => j !== i) })} title="Delete"><Trash2 size={14} /></button>
          </div>
        ))}
      </section>
      <SaveBar dirty={!!draft} onSave={save} onDiscard={() => setDraft(null)} label="Save footer" />
    </>
  );
}

/* ------------------------------------------------------------------ Pages */
const BLOCK_TYPES = { heading: 'Heading', text: 'Paragraph', image: 'Photo', button: 'Button', question: 'Question and answer', divider: 'Divider line', ride: 'Delivery price box', prices: 'Bouquet price table' };
const slugify = v => '/' + String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function PagesEditor({ notify, id }) {
  const [s, reload] = useData('/admin/settings');
  const [list, setList] = useState(null);
  if (!s) return <div className="os-loading" />;
  const pages = list || s.pages || [];
  const dirty = !!list && !sameJson(list, s.pages);
  const persist = async (next, msg) => {
    try { await api('/admin/pages', { method: 'PUT', body: { pages: next } }); notify(msg || 'Pages saved. They are live on the website now.'); setList(null); await reload(); return true; }
    catch (e) { notify(e.message, 'err'); return false; }
  };
  const open = k => { window.location.hash = `#/os/website/pages${k ? `/${k}` : ''}`; };
  const editing = id === 'new' ? { id: '', path: '', title: { en: '', ar: '' }, kicker: { en: '', ar: '' }, blocks: [{ id: uid('b'), type: 'text', en: '', ar: '' }], seo: {}, visible: true, footer: true } : id && pages.find(p => p.id === id);
  return (
    <>
      <section className="os-card">
        <div className="os-card-head"><h2>Pages</h2><button className="os-btn os-btn-sm" onClick={() => open('new')}><Plus size={14} /> New page</button></div>
        <p className="os-muted os-small">Questions, booking, delivery, privacy and any other page. The order here is the order in the footer.</p>
        <ul className="os-order os-pages">
          {pages.map((p, i) => (
            <li key={p.id} className={p.visible === false ? 'off' : ''}>
              <span className="os-order-n">{i + 1}</span>
              <div className="os-grow"><b>{T(p.title)}</b><small dir="ltr">{p.path} · {p.blocks.length} blocks{p.updatedAt ? ` · changed ${new Date(p.updatedAt).toLocaleDateString('en-GB')}` : ''}</small></div>
              <label className="os-check"><input type="checkbox" checked={!!p.footer} onChange={e => setList(pages.map((x, j) => j === i ? { ...x, footer: e.target.checked } : x))} /> In footer</label>
              <button className="os-ibtn" onClick={() => setList(pages.map((x, j) => j === i ? { ...x, visible: x.visible === false } : x))} title={p.visible === false ? 'Hidden' : 'Published'}>{p.visible === false ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <Order i={i} n={pages.length} onMove={d => setList(move(pages, i, d))} />
              <a className="os-ibtn" href={p.path} target="_blank" rel="noreferrer" title="Open on the website"><ExternalLink size={15} /></a>
              <button className="os-ibtn" onClick={() => open(p.id)} title="Edit"><Pencil size={15} /></button>
              <button className="os-ibtn" onClick={() => { if (window.confirm(`Delete “${T(p.title)}”? Links to ${p.path} will stop working.`)) setList(pages.filter((_, j) => j !== i)); }} title="Delete"><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
        {!pages.length && <Empty>No pages yet.</Empty>}
      </section>
      <SaveBar dirty={dirty} onSave={() => persist(pages)} onDiscard={() => setList(null)} label="Save pages" />
      {editing && <PageDrawer key={id} page={editing} isNew={id === 'new'} taken={pages.filter(p => p.id !== editing.id).map(p => p.path)} close={() => open()} onSave={async pg => {
        const next = id === 'new' ? [...pages, pg] : pages.map(p => p.id === editing.id ? pg : p);
        if (await persist(next, id === 'new' ? 'Page published' : 'Page saved')) open();
      }} />}
      {id && !editing && <Empty>This page no longer exists.</Empty>}
    </>
  );
}

function PageDrawer({ page, isNew, taken, close, onSave }) {
  const [pg, setPg] = useState(page);
  const [pathTouched, setPathTouched] = useState(!isNew);
  const [pick, setPick] = useState(null);
  const [lang, setLang] = useState('both');
  const set = patch => setPg({ ...pg, ...patch });
  const blocks = pg.blocks;
  const setB = (i, patch) => set({ blocks: blocks.map((b, j) => j === i ? { ...b, ...patch } : b) });
  const addB = type => set({ blocks: [...blocks, { id: uid('b'), type, en: '', ar: '', enText: '', arText: '', src: '', href: type === 'button' ? '/shop' : '' }] });
  const clash = taken.includes(pg.path);
  const ok = (pg.title.en || pg.title.ar) && pg.path && pg.path !== '/' && !clash;
  const txt = (b, k, dir, rows) => rows
    ? <textarea className="os-input" dir={dir} rows={rows} value={b[k] || ''} onChange={e => setB(blocks.indexOf(b), { [k]: e.target.value })} />
    : <input className="os-input" dir={dir} value={b[k] || ''} onChange={e => setB(blocks.indexOf(b), { [k]: e.target.value })} />;
  const pair = (b, en, ar, rows) => (
    <div className={`os-bi-row ${lang !== 'both' ? 'one' : ''}`}>
      {lang !== 'ar' && <label><em>EN</em>{txt(b, en, 'ltr', rows)}</label>}
      {lang !== 'en' && <label><em>ع</em>{txt(b, ar, 'rtl', rows)}</label>}
    </div>
  );
  return (
    <Drawer wide title={isNew ? 'New page' : T(pg.title) || 'Page'} sub={pg.path || 'Choose an address'} onClose={close}
      actions={<>
        {!isNew && <a className="os-btn os-btn-ghost" href={pg.path} target="_blank" rel="noreferrer"><ExternalLink size={14} /> View</a>}
        <button className="os-btn" disabled={!ok} onClick={() => onSave({ ...pg, id: pg.id || pg.path.slice(1).replace(/\//g, '-') })}>{isNew ? 'Publish page' : 'Save page'}</button>
      </>}>
      <Bi label="Page title" value={pg.title} onChange={x => { set({ title: x, ...(!pathTouched && x.en ? { path: slugify(x.en) } : {}) }); }} />
      <Bi label="Small line above the title (optional)" value={pg.kicker} onChange={x => set({ kicker: x })} />
      <div className="os-grid2">
        <Field label="Address on the website" hint={clash ? 'Another page already uses this address.' : `rana-store.pages.dev${pg.path || '/…'} and /ar${pg.path || '/…'}`}>
          <input className="os-input" dir="ltr" value={pg.path} onChange={e => { setPathTouched(true); set({ path: e.target.value.startsWith('/') ? e.target.value : `/${e.target.value}` }); }} disabled={pg.system} />
        </Field>
        <div className="os-row os-wrap" style={{ alignItems: 'end' }}>
          <label className="os-check"><input type="checkbox" checked={pg.visible !== false} onChange={e => set({ visible: e.target.checked })} /> Published</label>
          <label className="os-check"><input type="checkbox" checked={!!pg.footer} onChange={e => set({ footer: e.target.checked })} /> Link it in the footer</label>
        </div>
      </div>

      <div className="os-row-between os-mt">
        <h3 className="os-sub">Content</h3>
        <div className="os-seg">{[['both', 'Both'], ['en', 'English'], ['ar', 'عربي']].map(([k, l]) => <button key={k} className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>{l}</button>)}</div>
      </div>
      <ol className="os-blocks">
        {blocks.map((b, i) => (
          <li key={b.id} className={`os-block os-block-${b.type}`}>
            <div className="os-row-between">
              <select className="os-input os-input-sm" value={b.type} onChange={e => setB(i, { type: e.target.value })} style={{ width: 'auto' }}>{Object.entries(BLOCK_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <span className="os-row"><Order i={i} n={blocks.length} onMove={d => set({ blocks: move(blocks, i, d) })} /><button className="os-ibtn" onClick={() => set({ blocks: blocks.filter((_, j) => j !== i) })} title="Delete block"><Trash2 size={15} /></button></span>
            </div>
            {b.type === 'heading' && pair(b, 'en', 'ar')}
            {b.type === 'text' && pair(b, 'en', 'ar', 4)}
            {b.type === 'question' && <>{pair(b, 'en', 'ar')}{pair(b, 'enText', 'arText', 3)}</>}
            {b.type === 'button' && <>{pair(b, 'en', 'ar')}<Field label="Opens"><input className="os-input" dir="ltr" value={b.href || ''} onChange={e => setB(i, { href: e.target.value })} placeholder="/shop, /studio or https://…" /></Field></>}
            {b.type === 'image' && (
              <div className="os-block-img">
                <button className="os-slide-img" onClick={() => setPick(i)}>{b.src ? <img src={asset(b.src)} alt="" style={{ objectFit: 'contain' }} /> : null}<span><ImageIcon size={13} /> {b.src ? 'Change photo' : 'Choose photo'}</span></button>
                <div className="os-grow"><span className="os-bi-label">Caption (optional)</span>{pair(b, 'en', 'ar')}</div>
              </div>
            )}
            {b.type === 'divider' && <hr className="os-hr" />}
          </li>
        ))}
      </ol>
      <div className="os-chips os-add-blocks">{Object.entries(BLOCK_TYPES).map(([k, l]) => <button key={k} type="button" onClick={() => addB(k)}><Plus size={12} /> {l}</button>)}</div>

      <details className="os-seo">
        <summary>Search results (Google)</summary>
        <p className="os-muted os-small">Leave empty to use the page title and its first paragraph.</p>
        <Bi label="Title in search results" value={{ en: pg.seo?.en?.title, ar: pg.seo?.ar?.title }} onChange={x => set({ seo: { en: { ...pg.seo?.en, title: x.en }, ar: { ...pg.seo?.ar, title: x.ar } } })} />
        <Bi label="Description in search results" rows={2} value={{ en: pg.seo?.en?.description, ar: pg.seo?.ar?.description }} onChange={x => set({ seo: { en: { ...pg.seo?.en, description: x.en }, ar: { ...pg.seo?.ar, description: x.ar } } })} />
      </details>
      <button className="os-btn os-btn-ghost" onClick={add}>Add a slide</button>
      {pick !== null && (
        <Modal title="Choose a photo" onClose={() => setPick(null)} actions={<button className="os-btn" onClick={() => setPick(null)}>Done</button>}>
          <PhotoPicker single uploadTo="pages" selected={[blocks[pick]?.src].filter(Boolean)} onToggle={src => { setB(pick, { src }); setPick(null); }} />
        </Modal>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Products on the website */
function StoreProducts({ notify }) {
  const [products, reload] = useData('/admin/products');
  const [s] = useData('/admin/settings');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [cat, setCat] = useState('all');
  const [busy, setBusy] = useState('');
  if (!products || !s) return <div className="os-loading" />;
  const cats = s.categories || [];
  const catName = id => cats.find(c => c.id === id)?.en || id;
  const k = q.trim().toLowerCase();
  const list = products.filter(p => (status === 'all' || p.status === status) && (cat === 'all' || p.category === cat) && (!k || `${p.name} ${p.nameAr} ${p.sku}`.toLowerCase().includes(k)));
  const patch = async (p, body, msg) => {
    setBusy(p.sku);
    try { await api(`/admin/products/${p.sku}`, { method: 'PUT', body: { ...body, base: p.updatedAt || null } }); notify(msg); await reload(); }
    catch (e) { notify(e.message, 'err'); } finally { setBusy(''); }
  };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Products on the website</h2>
        <span className="os-row"><a className="os-btn os-btn-ghost os-btn-sm" href="#/os/products">Full product editor</a><a className="os-btn os-btn-sm" href="#/os/products/new"><Plus size={14} /> Add product</a></span>
      </div>
      <p className="os-muted os-small">Publish or hide products, mark them as new and move them between categories. Prices, photos, colours and sizes are in the full product editor. To set the order inside a category, use Categories.</p>
      <div className="os-filters">
        <input className="os-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or code" />
        <select className="os-input" value={cat} onChange={e => setCat(e.target.value)}><option value="all">All categories</option>{cats.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select>
        <div className="os-seg">{[['all', 'All'], ['active', 'On the website'], ['draft', 'Drafts'], ['archived', 'Archived']].map(([v, l]) => <button key={v} className={status === v ? 'on' : ''} onClick={() => setStatus(v)}>{l}</button>)}</div>
        <span className="os-muted os-small">{list.length} shown</span>
      </div>
      <div className="os-table-wrap">
        <table className="os-table os-store-products">
          <thead><tr><th /><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>New</th><th>On the website</th><th /></tr></thead>
          <tbody>{list.map(p => (
            <tr key={p.sku} className={busy === p.sku ? 'busy' : ''}>
              <td><span className="os-thumb" style={{ width: 44, height: 44, background: '#fff' }}>{p.cover ? <img src={small(p.cover)} alt="" /> : <ImageIcon size={14} />}</span></td>
              <td><b>{p.name}</b><small className="os-muted" dir="rtl" style={{ display: 'block' }}>{p.nameAr}</small><small className="os-muted">{p.sku}{!p.cover && ' · no photo'}</small></td>
              <td><select className="os-input os-input-sm" value={p.category} onChange={e => patch(p, { category: e.target.value }, `${p.name} moved to ${catName(e.target.value)}`)}>{cats.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select></td>
              <td>{egp(p.price)}</td>
              <td>{p.units}</td>
              <td><input type="checkbox" checked={!!p.isNew} onChange={e => patch(p, { isNew: e.target.checked }, e.target.checked ? `${p.name} marked as new` : `${p.name} is no longer marked new`)} /></td>
              <td><select className="os-input os-input-sm" value={p.status} onChange={e => patch(p, { status: e.target.value }, e.target.value === 'active' ? `${p.name} is on the website` : `${p.name} is off the website`)}>
                <option value="active">Published</option><option value="draft">Draft</option><option value="archived">Archived</option>
              </select></td>
              <td><a className="os-ibtn" href={`#/os/products/${p.sku}`} title="Edit"><Pencil size={15} /></a></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!list.length && <Empty>No products match.</Empty>}
    </section>
  );
}

/* ------------------------------------------------------------------ Homepage blocks */
const BLOCKS = {
  banner: ['Opening slider', 'The wide pictures at the top.'], brides: ['Our brides', 'Photos of brides with their bouquets.'], mirror: ['Find my bouquet', 'A strip that opens the dress helper.'], categories: ['Shop by occasion', 'The four occasions with their photos.'], picks: ['Picks', 'Bouquets marked for the homepage.'],
  tones: ['Shop by colour', 'Colours that lead to the bouquets that carry them.'], how: ['How booking works', 'The three steps of booking.'], faq: ['Questions', 'The first questions from the questions page.'], contact: ['WhatsApp band', 'Invites the client to message you.'],
};

function Homepage({ notify }) {
  const [s, reload] = useData('/admin/settings');
  const [list, setList] = useState(null);
  if (!s) return <div className="os-loading" />;
  const blocks = list || s.home || [];
  const save = async () => { try { await api('/admin/home', { method: 'PUT', body: { blocks } }); notify('Homepage saved. It is live now.'); setList(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <section className="os-card">
      <div className="os-card-head"><h2>Homepage blocks</h2>{list && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setList(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={save}>Save homepage</button></span>}</div>
      <p className="os-muted os-small">The homepage shows these blocks from top to bottom. Change the order or hide a block, then save.</p>
      <ul className="os-order">
        {blocks.map((b, i) => (
          <li key={b.id} className={b.on ? '' : 'off'}>
            <span className="os-order-n">{i + 1}</span>
            <div><b>{BLOCKS[b.id]?.[0] || b.id}</b><small>{BLOCKS[b.id]?.[1]}</small></div>
            <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setList(blocks.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}>{b.on ? <><Eye size={14} /> Shown</> : <><EyeOff size={14} /> Hidden</>}</button>
            <Order i={i} n={blocks.length} onMove={d => setList(move(blocks, i, d))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ Banner */
function linkOptions(cats) {
  return [['/bouquets', 'All bouquets'], ...cats.map(c => [`/${c.id}`, c.en]), ['/faq', 'Questions']];
}

export function Banner({ notify }) {
  const [settings, reload] = useData('/admin/settings');
  const [slides, setSlides] = useState(null);
  const [secs, setSecs] = useState(null);
  const [pick, setPick] = useState(null);
  const [lang, setLang] = useState('ar');
  if (!settings) return <div className="os-loading" />;
  const list = slides || settings.banner || [];
  const seconds = secs ?? settings.bannerSeconds ?? 6;
  const dirty = slides || secs !== null;
  const set = (i, patch) => setSlides(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const save = async () => { try { await api('/admin/banner', { method: 'PUT', body: { slides: list, seconds } }); notify('Banner saved. It is live on the website now.'); setSlides(null); setSecs(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const add = () => setSlides([...list, { id: `slide-${Date.now().toString(36)}`, image: list[0]?.image || '', images: [], fit: 'edit', theme: 'light', bg: '#ffffff', kicker: '', kickerAr: '', title: 'New slide', titleAr: 'شريحة جديدة', text: '', textAr: '', cta: 'See the bouquets', ctaAr: 'شوفي البوكيهات', href: '/bouquets' }]);
  const ar = lang === 'ar';
  const k = f => (ar ? `${f}Ar` : f);
  const links = linkOptions(settings.categories || []);
  return (
    <>
      <section className="os-card os-banner-bar" hidden={!dirty}>
        <div className="os-row">

        </div>
        <div className="os-row">
          
          {dirty && <button className="os-btn os-btn-ghost" onClick={() => { setSlides(null); setSecs(null); }}>Discard</button>}
          {dirty && <button className="os-btn" onClick={save}>Save banner</button>}
        </div>
      </section>
      <div className="os-slides">
        {list.map((s, i) => (
          <section key={s.id} className="os-card os-slide">
            <div className="os-slide-pics">
              <button className="os-slide-img" style={{ background: s.fit === 'cover' ? '#000' : '#ffffff' }} onClick={() => setPick([i, 0])} title="Change photo">
                {s.image && <img src={asset(s.image)} alt="" style={{ objectFit: s.fit === 'cover' ? 'cover' : 'contain', mixBlendMode: s.fit === 'cover' ? 'normal' : 'multiply' }} />}
                <span><ImageIcon size={13} /> Main photo</span>
              </button>
              {[1].map(j => (
                <button key={j} className="os-slide-img os-slide-img-sm" onClick={() => setPick([i, j])} title={`Photo ${j + 1}`}>
                  {s.images?.[j] && <img src={asset(s.images[j])} alt="" style={{ objectFit: 'contain', mixBlendMode: 'multiply' }} />}
                  <span><ImageIcon size={12} /> {s.images?.[j] ? 'Phone photo' : 'Phone photo'}</span>
                </button>
              ))}
            </div>
            <div className="os-slide-form" dir={ar ? 'rtl' : 'ltr'}>
              <div className="os-row-between"><div className="os-seg" data-notr>{[['ar', 'عربي'], ['en', 'English']].map(([k2, l2]) => <button key={k2} className={lang === k2 ? 'on' : ''} onClick={() => setLang(k2)}>{l2}</button>)}</div>
                <span className="os-row"><Order i={i} n={list.length} onMove={d => setSlides(move(list, i, d))} />{list.length > 1 && <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setSlides(list.filter((_, j) => j !== i))}>Remove</button>}</span>
              </div>
              <Field label="Title"><input className="os-input" value={s[k('title')] || ''} onChange={e => set(i, { [k('title')]: e.target.value })} /></Field>
              <div className="os-grid2">
                <Field label="Button"><input className="os-input" value={s[k('cta')] || ''} onChange={e => set(i, { [k('cta')]: e.target.value })} /></Field>
                <Field label="Button opens"><select className="os-input" value={s.href} onChange={e => set(i, { href: e.target.value })}>
                  {!links.some(([v]) => v === s.href) && <option value={s.href}>{s.href}</option>}
                  {links.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></Field>
              </div>
            </div>
          </section>
        ))}
      </div>
      <button className="os-btn os-btn-ghost" onClick={add}>Add a slide</button>
      {pick !== null && (
        <Modal title="Choose a photo" onClose={() => setPick(null)} actions={<button className="os-btn" onClick={() => setPick(null)}>Done</button>}>
          <PhotoPicker single uploadTo="banners" initialCat="all" selected={[pick[1] ? list[pick[0]].images?.[pick[1]] : list[pick[0]].image].filter(Boolean)} onToggle={src => {
            const sl = list[pick[0]];
            const imgs = [sl.image, ...(sl.images || []).slice(1)];
            imgs[pick[1]] = src;
            set(pick[0], pick[1] ? { images: [sl.image, imgs[1] || ''], tall: imgs[1] || '' } : { image: src, images: [src, ...(sl.images || []).slice(1)] });
            setPick(null);
          }} />
        </Modal>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Categories and product order */
function Categories({ notify }) {
  const [s, reloadS] = useData('/admin/settings');
  const [products, reloadP] = useData('/admin/products');
  const [cats, setCats] = useState(null);
  const [open, setOpen] = useState(null);
  const [cover, setCover] = useState(null);
  const [fresh, setFresh] = useState({ en: '', ar: '' });
  const [desc, setDesc] = useState(null);
  if (!s || !products) return <div className="os-loading" />;
  const list = cats || s.categories || [];
  const count = id => products.filter(p => p.category === id).length;
  const set = (i, patch) => setCats(list.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const save = async (next = list) => {
    try { await api('/admin/categories', { method: 'PUT', body: { categories: next } }); notify('Categories saved. The website menu is updated.'); setCats(null); reloadS(); }
    catch (e) { notify(e.message, 'err'); }
  };
  const addCat = e => { e.preventDefault(); if (!fresh.en.trim()) return; save([...list, { en: fresh.en.trim(), ar: fresh.ar.trim() || fresh.en.trim(), visible: true, image: '' }]); setFresh({ en: '', ar: '' }); };
  return (
    <div className="os-cols os-cols-cat">
      <section className="os-card">
        <div className="os-card-head"><h2>Categories</h2>{cats && <span className="os-row"><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setCats(null)}>Discard</button><button className="os-btn os-btn-sm" onClick={() => save()}>Save</button></span>}</div>
        <p className="os-muted os-small">This order is used for the category tiles, the footer and new menu links. Choose which ones are in the top menu from Header and menu.</p>
        <ul className="os-order">
          {list.map((c, i) => (
            <li key={c.id || i} className={`${c.visible === false ? 'off' : ''} ${open === c.id ? 'sel' : ''}`}>
              <button className="os-cat-cover" onClick={() => setCover(i)} title="Cover photo">{c.image ? <img src={small(c.image)} alt="" /> : <ImageIcon size={16} />}</button>
              <div className="os-cat-names">
                <input className="os-input os-input-sm" value={c.en} onChange={e => set(i, { en: e.target.value })} placeholder="English name" />
                <input className="os-input os-input-sm" dir="rtl" value={c.ar || ''} onChange={e => set(i, { ar: e.target.value })} placeholder="الاسم بالعربي" />
              </div>
              <button className="os-ibtn" onClick={() => setDesc(i)} title="Text on the category page"><FileText size={15} /></button>
              <button className="os-link" onClick={() => setOpen(c.id)}>{count(c.id)} products</button>
              <button className="os-ibtn" onClick={() => set(i, { visible: c.visible === false })} title={c.visible === false ? 'Hidden on the website' : 'Shown on the website'}>{c.visible === false ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <Order i={i} n={list.length} onMove={d => setCats(move(list, i, d))} />
              <button className="os-ibtn" disabled={count(c.id) > 0} title={count(c.id) ? 'Move its products first' : 'Delete'} onClick={() => setCats(list.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
        <form className="os-inline-form" onSubmit={addCat}>
          <input className="os-input" placeholder="New category, e.g. Henna" value={fresh.en} onChange={e => setFresh({ ...fresh, en: e.target.value })} />
          <input className="os-input" dir="rtl" placeholder="بالعربي، مثلًا مراوح سقف" value={fresh.ar} onChange={e => setFresh({ ...fresh, ar: e.target.value })} />
          <button className="os-btn" disabled={!fresh.en.trim() || !!cats}><Plus size={14} /> Add category</button>
        </form>
      </section>
      <section className="os-card">
        {open ? <CategoryProducts key={open} cat={list.find(c => c.id === open)} products={products} notify={notify} reload={reloadP} /> : <Empty>Choose a category's product count to set the order its products show in, or to add products to it.</Empty>}
      </section>
      {desc !== null && (
        <Modal title={`Category page text · ${list[desc].en}`} onClose={() => setDesc(null)} actions={<button className="os-btn" onClick={() => setDesc(null)}>Done</button>}>
          <Bi label="Shown under the category name" rows={4} value={list[desc].desc || {}} onChange={x => set(desc, { desc: x })} hint="Leave empty to keep the standard text. Save the categories after closing." />
        </Modal>
      )}
      {cover !== null && (
        <Modal title={`Cover photo · ${list[cover].en}`} onClose={() => setCover(null)} actions={<button className="os-btn" onClick={() => setCover(null)}>Done</button>}>
          <PhotoPicker single uploadTo={list[cover].id} initialCat={list[cover].id} selected={[list[cover].image]} onToggle={src => { set(cover, { image: src }); setCover(null); }} />
        </Modal>
      )}
    </div>
  );
}

function CategoryProducts({ cat, products, notify, reload }) {
  const mine = products.filter(p => p.category === cat.id);
  const [order, setOrder] = useState(null);
  const [adding, setAdding] = useState(false);
  const list = order || mine.map(p => p.sku);
  const bySku = Object.fromEntries(products.map(p => [p.sku, p]));
  const save = async (skus = list) => {
    try { await api(`/admin/categories/${cat.id}/products`, { method: 'PUT', body: { skus } }); notify(`${cat.en} order saved`); setOrder(null); setAdding(false); reload(); }
    catch (e) { notify(e.message, 'err'); }
  };
  const others = products.filter(p => p.category !== cat.id);
  return (
    <>
      <div className="os-card-head"><h2>{cat.en} · product order</h2>
        <span className="os-row">
          <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setAdding(true)}><Plus size={14} /> Add products</button>
          {order && <button className="os-btn os-btn-sm" onClick={() => save()}>Save order</button>}
        </span>
      </div>
      <p className="os-muted os-small">Products show on the {cat.en} page in this order when the shopper keeps the Featured sort.</p>
      <ul className="os-order os-order-p">
        {list.map((sku, i) => { const p = bySku[sku]; return p && (
          <li key={sku}>
            <span className="os-order-n">{i + 1}</span>
            <span className="os-thumb" style={{ width: 44, height: 44, background: '#fff' }}>{p.cover && <img src={small(p.cover)} alt="" />}</span>
            <div><b>{p.name}</b><small>{p.sku} · {egp(p.price)} · {p.variantCount ? `${p.units} in stock` : 'no options yet'}</small></div>
            <Badge status={p.status} />
            <Order i={i} n={list.length} onMove={d => setOrder(move(list, i, d))} onTop={() => setOrder([sku, ...list.filter(x => x !== sku)])} />
          </li>
        ); })}
      </ul>
      {!list.length && <Empty>No products in {cat.en} yet. Add some.</Empty>}
      {adding && (
        <Modal title={`Add products to ${cat.en}`} onClose={() => setAdding(false)} actions={<button className="os-btn" onClick={() => setAdding(false)}>Close</button>}>
          <p className="os-muted os-small">Moving a product here takes it out of its current category.</p>
          <ul className="os-order os-order-p">
            {others.map(p => (
              <li key={p.sku}>
                <span className="os-thumb" style={{ width: 44, height: 44, background: '#fff' }}>{p.cover && <img src={small(p.cover)} alt="" />}</span>
                <div><b>{p.name}</b><small>{p.sku} · now in {p.category}</small></div>
                <button className="os-btn os-btn-sm" onClick={() => save([...list, p.sku])}>Add</button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
