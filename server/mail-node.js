// The connection on a normal computer or server.
import tls from 'node:tls';
export async function openNode(host, port) {
  return new Promise((yes, no) => {
    const s = tls.connect({ host, port, servername: host });
    const chunks = []; let wait = null, end = null;
    const wake = () => { if (wait) { const w = wait; wait = null; w(); } };
    s.setEncoding('utf8');
    s.on('data', d => { chunks.push(d); wake(); });
    s.on('close', () => { end ||= true; wake(); });
    s.on('error', e => { end = e; no(e); wake(); });
    s.once('secureConnect', () => yes({
      read: async () => { while (!chunks.length && !end) await new Promise(r => { wait = r; }); if (chunks.length) return chunks.shift(); if (end !== true) throw end; return ''; },
      write: t => new Promise((r, x) => s.write(t, e => (e ? x(e) : r()))),
      close: () => s.destroy(),
    }));
  });
}
