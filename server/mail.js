// Sends short messages through a Gmail account (address + app password) over SMTP on port 465.
// `open(host, port)` gives a secure connection: { read(): text, write(text), close() }.
const b64 = s => { const b = new TextEncoder().encode(s); let o = ''; for (const x of b) o += String.fromCharCode(x); return btoa(o); };
const wrap76 = s => s.replace(/.{1,76}/g, '$&\r\n');
export const isEmail = s => /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z]{2,}$/i.test(String(s || '')) && String(s).length <= 120;

export async function sendMail(open, { user, pass, to, fromName, subject, text }, host = 'smtp.gmail.com', port = 465) {
  if (!isEmail(user) || !isEmail(to)) throw new Error('bad address');
  const c = await open(host, port);
  let buf = '';
  const reply = async () => {
    for (;;) {
      const m = buf.match(/^(?:\d{3}-[^\n]*\n)*(\d{3}) [^\n]*\n/);
      if (m) { buf = buf.slice(m[0].length); return { code: Number(m[1]), text: m[0].trim() }; }
      const t = await c.read();
      if (!t) throw new Error('mail server closed the connection');
      buf += t;
    }
  };
  const say = async (line, ...ok) => {
    if (line !== null) await c.write(`${line}\r\n`);
    const r = await reply();
    if (!ok.includes(r.code)) throw Object.assign(new Error(r.text.slice(0, 200)), { smtp: r.code });
  };
  const work = (async () => {
    await say(null, 220);
    await say('EHLO ranagaber', 250);
    await say(`AUTH PLAIN ${b64(`\0${user}\0${pass}`)}`, 235);
    await say(`MAIL FROM:<${user}>`, 250);
    await say(`RCPT TO:<${to}>`, 250, 251);
    await say('DATA', 354);
    const id = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@${user.split('@')[1]}`;
    await say([
      `From: =?UTF-8?B?${b64(fromName)}?= <${user}>`, `To: <${to}>`, `Subject: =?UTF-8?B?${b64(subject)}?=`,
      `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${id}>`, 'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(text)), '.',
    ].join('\r\n'), 250);
    try { await c.write('QUIT\r\n'); } catch { /* already sent */ }
  })();
  let timer;
  try { await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), 20000); })]); }
  finally { clearTimeout(timer); work.catch(() => {}); try { await c.close(); } catch { /* closed */ } }
}
