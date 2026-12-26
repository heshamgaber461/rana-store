import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Barcode } from './barcode.jsx';

export const money = n => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d10 = iso => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

// Prints only what is passed in, on the paper size given, then puts the page back.
export function printNow(content, page = 'A4') {
  return new Promise(resolve => {
    const host = document.createElement('div');
    host.className = 'os-print-root';
    host.setAttribute('data-notr', '');
    document.body.appendChild(host);
    const style = document.createElement('style');
    style.textContent = `@page { size: ${page}; margin: ${page === 'A4' ? '12mm' : '0'}; }`;
    document.head.appendChild(style);
    document.body.classList.add('os-printing');
    const done = () => { document.body.classList.remove('os-printing'); style.remove(); host.remove(); window.removeEventListener('afterprint', done); resolve(); };
    window.addEventListener('afterprint', done);
    import('react-dom/client').then(({ createRoot }) => {
      const root = createRoot(host);
      root.render(content);
      // Give images and barcodes a moment to draw before the print dialog opens.
      setTimeout(() => { window.print(); setTimeout(() => { root.unmount(); done(); }, 600); }, 350);
    });
  });
}

// Inline preview of a printable document inside the OS.
export function Preview({ children }) {
  return <div className="os-preview" data-notr>{children}</div>;
}

const KIND = {
  sale: ['Tax invoice', 'فاتورة ضريبية'],
  credit: ['Credit note', 'إشعار دائن'],
  simple: ['Invoice', 'فاتورة'],
};
const PAYNAME = { cash: ['Cash', 'نقدي'], card: ['Card', 'كارت'], instapay: ['InstaPay', 'إنستاباي'], credit: ['On account', 'آجل'], wallet: ['Wallet', 'محفظة'], split: ['Split', 'مقسّم'], cod: ['Cash on delivery', 'الدفع عند الاستلام'], pay_in_store: ['Pay at the studio', 'الدفع في المشغل'] };

export function InvoiceDoc({ inv }) {
  const s = inv.seller || {};
  const credit = inv.kind === 'credit';
  const [en, ar] = KIND[credit ? 'credit' : inv.vat ? 'sale' : 'simple'];
  const pay = PAYNAME[inv.payment] || [inv.payment || '', ''];
  return (
    <article className="inv">
      <header className="inv-head">
        <div>
          {s.logo && <img src={s.logo} alt="" className="inv-logo" />}
          <b className="inv-brand">{s.legalName || s.brand || 'Rana Gaber'}</b>
          {s.legalNameAr && <b className="inv-brand" dir="rtl">{s.legalNameAr}</b>}
          <p>{s.address}{s.addressAr ? <><br /><span dir="rtl">{s.addressAr}</span></> : null}</p>
          {s.phone && <p>{s.phone}</p>}
          <p>{s.registrationNo && <>Tax registration no. / رقم التسجيل الضريبي: <b>{s.registrationNo}</b><br /></>}{s.commercialRegister && <>Commercial register / السجل التجاري: <b>{s.commercialRegister}</b></>}</p>
        </div>
        <div className="inv-title">
          <h1>{en}<span dir="rtl">{ar}</span></h1>
          <table><tbody>
            <tr><th>No. / رقم</th><td className="mono">{inv.id}</td></tr>
            <tr><th>Date / التاريخ</th><td>{d10(inv.date)} {time(inv.date)}</td></tr>
            {inv.orderId && <tr><th>Order / الطلب</th><td className="mono">{inv.orderId}</td></tr>}
            {credit && inv.invoiceId && <tr><th>For invoice / عن فاتورة</th><td className="mono">{inv.invoiceId}</td></tr>}
            <tr><th>Payment / الدفع</th><td>{pay[0]}{pay[1] && <> · <span dir="rtl">{pay[1]}</span></>}</td></tr>
          </tbody></table>
        </div>
      </header>
      <section className="inv-party">
        <h4>{credit ? 'Refunded to / مرتجع إلى' : 'Bill to / العميل'}</h4>
        <p><b>{inv.customer?.name || 'Studio guest'}</b>{inv.customer?.phone && <> · {inv.customer.phone}</>}{inv.customer?.address && <><br />{inv.customer.address}</>}{inv.customer?.taxNo && <><br />Tax no. / الرقم الضريبي: <b>{inv.customer.taxNo}</b></>}</p>
      </section>
      <table className="inv-lines">
        <thead><tr><th>#</th><th>Item / الصنف</th><th className="r">Qty<br />الكمية</th><th className="r">Unit price<br />سعر الوحدة</th><th className="r">Net<br />الصافي</th><th className="r">VAT {inv.rate}%<br />الضريبة</th><th className="r">Total<br />الإجمالي</th></tr></thead>
        <tbody>{inv.lines.map((l, i) => (
          <tr key={i}><td>{i + 1}</td><td><b>{l.name}</b>{l.nameAr && <small dir="rtl">{l.nameAr}</small>}{l.desc && <small>{l.desc}</small>}{l.warranty > 0 && <small>Warranty {l.warranty} months / ضمان {l.warranty} شهر</small>}{l.sku && <small className="mono">{l.sku}</small>}</td><td className="r">{l.qty}</td><td className="r">{money(l.unit)}</td><td className="r">{money(l.net)}</td><td className="r">{money(l.vat)}</td><td className="r">{money(l.gross)}</td></tr>
        ))}</tbody>
      </table>
      <div className="inv-sum">
        <p className="inv-words">{inv.inclusive ? 'Prices include VAT. / الأسعار شاملة ضريبة القيمة المضافة.' : 'VAT added to prices. / ضريبة القيمة المضافة مضافة على الأسعار.'}</p>
        <table><tbody>
          <tr><th>Total before VAT / الإجمالي قبل الضريبة</th><td>{money(inv.net)}</td></tr>
          <tr><th>VAT {inv.rate}% / ضريبة القيمة المضافة</th><td>{money(inv.vat)}</td></tr>
          <tr className="t"><th>{credit ? 'Refund total / إجمالي المرتجع' : 'Total due / الإجمالي المستحق'}</th><td>EGP {money(inv.gross)}</td></tr>
          {(inv.payments || []).map((p, i) => <tr key={i}><th>{PAYNAME[p.method]?.join(' / ')}{p.method !== 'cash' && p.name ? ` · ${p.name}` : ''}{p.ref ? ` · ${p.ref}` : ''}</th><td>{money(p.amount)}</td></tr>)}
          {inv.due > 0 && <tr><th>Still to pay / المتبقي</th><td>{money(inv.due)}</td></tr>}
          {(inv.installments || []).map(i => <tr key={i.n}><th>Installment {i.n} / قسط · {d10(i.due)}</th><td>{money(i.amount)}</td></tr>)}
        </tbody></table>
      </div>
      <div className="inv-foot">
        <div><p>{s.invoiceNote}</p>{s.invoiceNoteAr && <p dir="rtl">{s.invoiceNoteAr}</p>}{!credit && <p>Exchange within 14 days with the invoice and the box. / الاستبدال خلال ١٤ يوم بالفاتورة والعلبة.</p>}</div>
        <Barcode value={inv.id} height={38} />
      </div>
    </article>
  );
}

// 80 mm paper; the length follows the number of lines.
export const receiptPage = inv => `80mm ${Math.max(130, 120 + (inv.lines?.length || 1) * 11)}mm`;

export function ReceiptDoc({ inv }) {
  const s = inv.seller || {};
  const credit = inv.kind === 'credit';
  const pay = PAYNAME[inv.payment] || [inv.payment || '', ''];
  return (
    <article className="rcpt">
      <p className="c"><b>{s.legalName || 'Rana Gaber'}</b><br />{s.address}{s.registrationNo && <><br />Tax no. {s.registrationNo}</>}</p>
      <p className="c rcpt-k">{credit ? 'Credit note · إشعار دائن' : inv.offline ? 'Sales receipt · إيصال بيع' : inv.vat ? 'Simplified tax invoice · فاتورة ضريبية مبسطة' : 'Receipt · إيصال'}</p>
      {inv.offline && <p className="c">Invoice number follows · رقم الفاتورة بيطلع بعدين</p>}
      <p className="row"><span>{inv.id}</span><span>{d10(inv.date)} {time(inv.date)}</span></p>
      {inv.customer?.name && <p className="row"><span>{inv.customer.name}</span><span>{inv.customer.phone}</span></p>}
      <hr />
      {inv.lines.map((l, i) => <div key={i} className="rcpt-l"><p>{l.name}{l.desc ? ` ${l.desc}` : ''}</p><p className="row"><span>{l.qty} × {money(l.unit)}</span><span>{money(l.gross)}</span></p></div>)}
      <hr />
      {inv.vat > 0 && <><p className="row"><span>Before VAT · قبل الضريبة</span><span>{money(inv.net)}</span></p>
      <p className="row"><span>VAT {inv.rate}% · الضريبة</span><span>{money(inv.vat)}</span></p></>}
      <p className="row t"><span>Total · الإجمالي</span><span>EGP {money(inv.gross)}</span></p>
      {inv.payments?.length ? inv.payments.map((p, i) => <p key={i} className="row"><span>{PAYNAME[p.method]?.[1]}{p.method !== 'cash' && p.name ? ` · ${p.name}` : ''}{p.payer ? ` · من ${p.payer}` : ''}</span><span>{money(p.amount)}</span></p>) : <p className="row"><span>{pay[0]} · {pay[1]}</span><span /></p>}
      {inv.due > 0 && <p className="row t"><span>Still to pay · المتبقي</span><span>{money(inv.due)}</span></p>}
      {(inv.installments || []).map(i => <p key={i.n} className="row"><span>قسط {i.n} · {d10(i.due)}</span><span>{money(i.amount)}</span></p>)}
      <hr />
      <p className="c">{s.invoiceNote}</p>
      <div className="c"><Barcode value={inv.id} height={34} /></div>
    </article>
  );
}

export function QuoteDoc({ q }) {
  return (
    <article className="inv">
      <header className="inv-head"><div><b className="inv-brand">Rana Gaber</b><p>Egypt</p></div>
        <div className="inv-title"><h1>Quote<span dir="rtl">عرض سعر</span></h1><table><tbody><tr><th>No. / رقم</th><td className="mono">{q.id}</td></tr><tr><th>Date / التاريخ</th><td>{d10(q.createdAt)}</td></tr><tr><th>Valid until / ساري حتى</th><td>{d10(q.validUntil)}</td></tr></tbody></table></div></header>
      <section className="inv-party"><h4>Client / العميل</h4><p><b>{q.customer}</b>{q.phone && <> · {q.phone}</>}</p></section>
      <table className="inv-lines"><thead><tr><th>#</th><th>Item / الصنف</th><th className="r">Qty<br />الكمية</th><th className="r">Unit price<br />سعر الوحدة</th><th className="r">Discount<br />الخصم</th><th className="r">Total<br />الإجمالي</th></tr></thead>
        <tbody>{q.lines.map((l, i) => <tr key={i}><td>{i + 1}</td><td><b>{l.name}</b><small>{[l.color === 'Standard' ? '' : l.color, l.size !== 'OS' ? l.size : ''].filter(Boolean).join(' · ')}</small></td><td className="r">{l.qty}</td><td className="r">{money(l.price)}</td><td className="r">{l.discount ? money(l.discount) : ''}</td><td className="r">{money(l.price * l.qty - (l.discount || 0))}</td></tr>)}</tbody></table>
      <div className="inv-sum"><p className="inv-words">{q.note}</p><table><tbody>{q.discount > 0 && <tr><th>Discount / الخصم</th><td>{money(q.discount)}</td></tr>}<tr className="t"><th>Total / الإجمالي</th><td>EGP {money(q.total)}</td></tr></tbody></table></div>
      <div className="inv-foot"><div><p>This is a quote, not a tax invoice. / ده عرض سعر مش فاتورة ضريبية.</p></div><Barcode value={q.id} height={38} /></div>
    </article>
  );
}

export function ShiftDoc({ s }) {
  const t = s.totals, R = ({ a, b, k }) => <p className={`row ${k ? 't' : ''}`}><span>{a}</span><span>{money(b)}</span></p>;
  return (
    <article className="rcpt" dir="rtl">
      <p className="c"><b>رانا جابر</b><br />تقرير وردية {s.id}</p>
      <p className="row"><span>{s.user}</span></p><p className="row"><span>فتح</span><span>{d10(s.openedAt)} {time(s.openedAt)}</span></p>{s.closedAt && <p className="row"><span>قفل</span><span>{d10(s.closedAt)} {time(s.closedAt)}</span></p>}<hr />
      <R a={`المبيعات (${t.orders})`} b={t.sales} />{Object.entries(t.byMethod).map(([m, v]) => <R key={m} a={PAYNAME[m]?.[1] || m} b={v} />)}<R a="آجل" b={t.credit} /><R a="الخصومات" b={t.discounts} /><hr />
      <R a="أول الوردية" b={t.opening} /><R a="مبيعات كاش" b={t.cashSales} /><R a="تحصيل من عملاء" b={t.receipts} /><R a="من الخزنة" b={t.movedIn} /><R a="مصروفات" b={-t.expenses} /><R a="مرتجعات" b={-t.refunds} /><R a="للخزنة" b={-t.movedOut} /><hr />
      <R k a="المفروض في الدرج" b={t.expected} />{s.closedAt && <><R a="المعدود" b={s.counted} /><R k a="الفرق" b={s.diff} /></>}{s.note && <p>{s.note}</p>}
    </article>
  );
}

export function MoneyReceiptDoc({ r }) {
  return <article className="rcpt" dir="rtl"><p className="c"><b>رانا جابر</b><br />إيصال استلام نقدية</p><p className="row"><span>{r.id}</span><span>{d10(r.date)} {time(r.date)}</span></p><hr /><p className="row"><span>استلمنا من</span><span>{r.client}</span></p><p className="row t"><span>المبلغ</span><span>{money(r.amount)} ج.م</span></p><p className="row"><span>الطريقة</span><span>{PAYNAME[r.method]?.[1]}</span></p>{r.payer && <p className="row"><span>محوّل من</span><span>{r.payer}</span></p>}<p className="row"><span>الرصيد المتبقي</span><span>{money(r.balance)}</span></p><hr /><p className="c">شكرًا لكم</p></article>;
}

export const LABEL_SIZES = {
  '50x25': { w: 50, h: 25, name: '50 × 25 mm label roll' },
  '40x30': { w: 40, h: 30, name: '40 × 30 mm label roll' },
  '38x25': { w: 38, h: 25, name: '38 × 25 mm label roll' },
  a4: { w: 63.5, h: 38.1, name: 'A4 sheet, 21 labels (63.5 × 38.1 mm)', sheet: { cols: 3, rows: 7 } },
};

export function Label({ item, size, show }) {
  return (
    <div className="lbl" style={{ width: `${size.w}mm`, height: `${size.h}mm` }}>
      {show.brand && <p className="lbl-b">RANA GABER</p>}
      {show.name && <p className="lbl-n">{item.name}{show.variant && <> · {[item.color, item.size !== 'OS' ? item.size : ''].filter(Boolean).join(' ')}</>}</p>}
      <Barcode value={item.barcode || item.sku} height={size.h >= 30 ? 40 : 32} />
      <p className="lbl-f">{show.sku && <span className="mono">{item.sku}</span>}{show.price && <b>EGP {Number(item.price).toLocaleString('en-US')}</b>}</p>
    </div>
  );
}

export function LabelSheet({ items, sizeKey, show }) {
  const size = LABEL_SIZES[sizeKey];
  if (size.sheet) {
    const per = size.sheet.cols * size.sheet.rows;
    const pages = [];
    for (let i = 0; i < items.length; i += per) pages.push(items.slice(i, i + per));
    return pages.map((p, i) => <div key={i} className="lbl-a4" style={{ gridTemplateColumns: `repeat(${size.sheet.cols}, ${size.w}mm)`, gridAutoRows: `${size.h}mm` }}>{p.map((it, j) => <Label key={j} item={it} size={size} show={show} />)}</div>);
  }
  return items.map((it, i) => <div key={i} className="lbl-roll"><Label item={it} size={size} show={show} /></div>);
}

export function useLater(ms = 0) {
  const [ok, setOk] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOk(true), ms); return () => clearTimeout(t); }, [ms]);
  return ok;
}
export { createPortal };
