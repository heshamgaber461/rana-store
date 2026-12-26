import { useState } from 'react';
import { Plus, Copy, Check, KeyRound, UserX, UserCheck } from 'lucide-react';
import { api, dateTime } from '../lib/api.js';
import { useData, Drawer, Modal, Field, Badge, Empty } from './ui.jsx';

const SCREENS = {
  today: 'Today', orders: 'Orders', pos: 'Studio till', products: 'Products', photos: 'Photo library', stock: 'Stock',
  purchasing: 'Purchasing', returns: 'Returns', customers: 'Clients', reports: 'Reports', growth: 'Growth', website: 'Website (banner, homepage, categories)',
};

/* ------------------------------------------------------------------ Password */
export function PasswordForm({ close, notify, inline, onSaved, user }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = f.current && f.next.length >= 8 && f.next === f.again;
  const submit = async e => {
    e?.preventDefault();
    setBusy(true); setErr('');
    try {
      const d = await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } });
      notify?.('Password changed');
      onSaved?.(d.user);
      close?.();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const body = (
    <form onSubmit={submit}>
      <Field label={inline ? 'Password you were given' : 'Current password'}><input className="os-input" type="password" autoComplete="current-password" value={f.current} onChange={e => setF({ ...f, current: e.target.value })} /></Field>
      <Field label="New password" hint="At least 10 characters, letters and numbers."><input className="os-input" type="password" autoComplete="new-password" value={f.next} onChange={e => setF({ ...f, next: e.target.value })} /></Field>
      <Field label="New password again"><input className="os-input" type="password" autoComplete="new-password" value={f.again} onChange={e => setF({ ...f, again: e.target.value })} /></Field>
      {f.again && f.next !== f.again && <p className="os-error">The two new passwords are different.</p>}
      {err && <p className="os-error">{err}</p>}
      {inline && <button className="os-btn os-btn-lg" disabled={!ok || busy}>Save and continue</button>}
    </form>
  );
  if (inline) return body;
  return <Modal title="Change my password" onClose={close} actions={<button className="os-btn" disabled={!ok || busy} onClick={submit}>Save password</button>}>{body}<RecoveryMaker user={user} /></Modal>;
}

/* ------------------------------------------------------------------ Recovery code */
export function CodeBox({ code }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(code); setDone(true); } catch { /* select it by hand */ } };
  return (
    <div className="os-code">
      <b className="mono" dir="ltr" data-notr>{code}</b>
      <button type="button" className="os-btn os-btn-ghost os-btn-sm" onClick={copy}>{done ? <Check size={14} /> : <Copy size={14} />} <span>{done ? 'Copied' : 'Copy'}</span></button>
    </div>
  );
}

function RecoveryMaker({ user }) {
  const [at, setAt] = useState(user?.recoveryAt || null);
  const [current, setCurrent] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const make = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const d = await api('/auth/recovery', { method: 'POST', body: { current } }); setCode(d.code); setAt(d.user.recoveryAt); setCurrent(''); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <form className="os-recovery" onSubmit={make}>
      <h3>Recovery code</h3>
      <p className="os-muted os-small">If you forget your password, this code lets you set a new one from the sign-in page. It works once.</p>
      {code ? <><CodeBox code={code} /><p className="os-muted os-small">Save it now, away from this device. It is not shown again.</p></> : <>
        {at && <p className="os-small">You already have a code. Making a new one stops the old one.</p>}
        <Field label="Current password"><input className="os-input" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} /></Field>
        {err && <p className="os-error">{err}</p>}
        <button className="os-btn os-btn-ghost" disabled={busy || !current}>Make a recovery code</button>
      </>}
    </form>
  );
}

/* ------------------------------------------------------------------ Forgot my password */
export function ForgotPassword({ username, back }) {
  const [step, setStep] = useState('who');   // who → email or recovery → done
  const [f, setF] = useState({ username: username || '', code: '', next: '', again: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const send = async e => {
    e?.preventDefault(); setBusy(true); setErr('');
    try { await api('/auth/forgot', { method: 'POST', body: { username: f.username } }); setF({ ...f, code: '' }); setStep('email'); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { setDone(await api('/auth/reset', { method: 'POST', body: { username: f.username, code: f.code, next: f.next } })); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (done) return (
    <>
      <h1>Password changed</h1>
      {done.code && <><p className="os-muted">The code you used no longer works. This is your new recovery code. Save it now, it is not shown again.</p><CodeBox code={done.code} /></>}
      <button type="button" className="os-btn os-btn-lg" onClick={() => back(done.username)}>{done.code ? 'I saved it, sign in' : 'Sign in'}</button>
    </>
  );
  if (step === 'who') return (
    <form onSubmit={send}>
      <h1>Forgot your password?</h1>
      <p className="os-muted">We send a code to the email saved on your account.</p>
      <Field label="Username or email"><input className="os-input" autoFocus autoComplete="username" autoCapitalize="none" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} /></Field>
      {err && <p className="os-error">{err}</p>}
      <button className="os-btn os-btn-lg" disabled={busy || !f.username}>{busy ? 'Sending' : 'Send me a code'}</button>
      <div className="os-links">
        <button type="button" className="os-link" onClick={() => { setErr(''); setStep('recovery'); }}>I have a recovery code</button>
        <button type="button" className="os-link" onClick={() => back(f.username)}>Back to sign in</button>
      </div>
    </form>
  );
  const byMail = step === 'email';
  return (
    <form onSubmit={submit}>
      <h1>Set a new password</h1>
      <p className="os-muted">{byMail ? 'If this account has an email, a code is on its way. It works for 15 minutes. Look in Spam too.' : 'Enter your username and your recovery code.'}</p>
      {!byMail && <Field label="Username or email"><input className="os-input" autoComplete="username" autoCapitalize="none" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} /></Field>}
      <Field label={byMail ? 'Code from the email' : 'Recovery code'}><input className="os-input mono" dir="ltr" autoComplete="one-time-code" autoCapitalize="characters" spellCheck="false" placeholder={byMail ? 'XXXX-XXXX' : 'XXXX-XXXX-XXXX-XXXX'} value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></Field>
      <Field label="New password" hint="At least 10 characters, letters and numbers."><input className="os-input" type="password" autoComplete="new-password" value={f.next} onChange={e => setF({ ...f, next: e.target.value })} /></Field>
      <Field label="New password again"><input className="os-input" type="password" autoComplete="new-password" value={f.again} onChange={e => setF({ ...f, again: e.target.value })} /></Field>
      {f.again && f.next !== f.again && <p className="os-error">The two new passwords are different.</p>}
      {err && <p className="os-error">{err}</p>}
      <button className="os-btn os-btn-lg" disabled={busy || !f.username || !f.code || f.next.length < 10 || f.next !== f.again}>Save the new password</button>
      <div className="os-links">
        <button type="button" className="os-link" onClick={() => { setErr(''); setStep('who'); }}>{byMail ? 'Send another code' : 'Send me a code by email'}</button>
        <button type="button" className="os-link" onClick={() => back(f.username)}>Back to sign in</button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ Team */
export function Team({ notify, user: me }) {
  const [data, reload, error] = useData('/admin/users');
  const [edit, setEdit] = useState(null);
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <div className="os-loading" />;
  return (
    <>
      <div className="os-head">
        <div><h1>Team and logins</h1><p className="os-muted">Everyone signs in on the same page with their own username or email and password. Developer and Owner accounts see everything. Stock team accounts see Stock only.</p></div>
        <button className="os-btn" onClick={() => setEdit('new')}><Plus size={15} /> Add a person</button>
      </div>
      <section className="os-card os-flush">
        <table className="os-table">
          <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Last sign-in</th><th>Status</th><th /></tr></thead>
          <tbody>{data.users.map(u => (
            <tr key={u.id}>
              <td><b>{u.name}</b>{u.id === me.id && <span className="os-muted"> · you</span>}</td>
              <td className="mono">{u.username}</td>
              <td>{data.roles[u.role]}</td>
              <td>{u.lastLogin ? dateTime(u.lastLogin) : <span className="os-muted">Never</span>}</td>
              <td>{!u.active ? <Badge tone="grey">Disabled</Badge> : u.mustChange ? <Badge tone="amber">Password to set</Badge> : <Badge tone="green">Active</Badge>}</td>
              <td className="os-right">{(u.role !== 'developer' || me.role === 'developer') ? <button className="os-link" onClick={() => setEdit(u)}>Manage</button> : <span className="os-muted os-small">Developer</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
      <section className="os-card">
        <div className="os-card-head"><h2>What each role sees</h2></div>
        <table className="os-table os-compact">
          <thead><tr><th>Screen</th>{Object.values(data.roles).map(r => <th key={r}>{r}</th>)}</tr></thead>
          <tbody>
            {Object.entries(SCREENS).map(([k, v]) => (
              <tr key={k}><td>{v}</td>{Object.keys(data.roles).map(r => <td key={r}>{data.access[r].includes('*') || data.access[r].includes(k) ? '●' : <span className="os-muted">·</span>}</td>)}</tr>
            ))}
            <tr><td>Team and logins, Settings, Activity log</td>{Object.keys(data.roles).map(r => <td key={r}>{data.access[r].includes('*') ? '●' : <span className="os-muted">·</span>}</td>)}</tr>
          </tbody>
        </table>
      </section>
      {edit && <PersonDrawer person={edit === 'new' ? null : edit} roles={data.roles} me={me} close={() => setEdit(null)} notify={notify} reload={reload} />}
    </>
  );
}

function PersonDrawer({ person, roles, me, close, notify, reload }) {
  const [f, setF] = useState(person ? { name: person.name, email: person.email || '', role: person.role, password: '' } : { name: '', username: '', email: '', role: 'staff', password: '' });
  const [busy, setBusy] = useState(false);
  const save = async (extra = {}) => {
    setBusy(true);
    try {
      if (person) {
        const body = { name: f.name, email: f.email, role: f.role, ...extra };
        if (f.password) body.password = f.password;
        await api(`/admin/users/${person.id}`, { method: 'PUT', body });
        notify(extra.active === false ? `${person.name} can no longer sign in` : extra.active ? `${person.name} can sign in again` : 'Saved');
      } else {
        await api('/admin/users', { method: 'POST', body: f });
        notify(`${f.name} added. Give them the username ${f.username.toLowerCase()} and the password.`);
      }
      await reload();
      close();
    } catch (e) { notify(e.message, 'err'); }
    setBusy(false);
  };
  return (
    <Drawer title={person ? person.name : 'Add a person'} sub={person ? `Username ${person.username}` : 'They change this password the first time they sign in.'} onClose={close}
      actions={<>
        {person && person.id !== me.id && (person.role !== 'developer' || me.role === 'developer') && (person.active
          ? <button className="os-btn os-btn-ghost" disabled={busy} onClick={() => save({ active: false })}><UserX size={14} /> Disable login</button>
          : <button className="os-btn os-btn-ghost" disabled={busy} onClick={() => save({ active: true })}><UserCheck size={14} /> Enable login</button>)}
        <button className="os-btn" disabled={busy || !f.name || (!person && (!f.username || f.password.length < 8))} onClick={() => save()}>{person ? 'Save' : 'Add person'}</button>
      </>}>
      <Field label="Full name"><input className="os-input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Mariam Adel" /></Field>
      {!person && <Field label="Username or email" hint="What they type to sign in. No spaces."><input className="os-input" value={f.username} onChange={e => setF({ ...f, username: e.target.value.replace(/\s/g, '') })} placeholder="e.g. mariam" /></Field>}
      <Field label="Email" hint="A code goes here if they forget their password."><input className="os-input" type="email" autoComplete="off" dir="ltr" value={f.email} onChange={e => setF({ ...f, email: e.target.value.trim() })} placeholder="name@gmail.com" /></Field>
      <Field label="Role"><select className="os-input" value={f.role} disabled={person?.id === me.id} onChange={e => setF({ ...f, role: e.target.value })}>{Object.entries(roles).filter(([k]) => k !== 'developer' || me.role === 'developer').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label={person ? 'Reset password' : 'Starting password'} hint={person ? 'Leave empty to keep the current one. A reset signs them out and asks for a new password.' : 'At least 10 characters, letters and numbers.'}>
        <input className="os-input" type="text" autoComplete="off" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} placeholder={person ? '' : 'e.g. Rana Gaber-7421'} />
      </Field>
      {person?.id === me.id && <p className="os-muted os-small"><KeyRound size={12} /> To change your own password, click your name at the top of the screen.</p>}
    </Drawer>
  );
}

