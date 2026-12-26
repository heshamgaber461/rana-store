// The same mail connection on Cloudflare, which has its own sockets.
import { connect } from 'cloudflare:sockets';
export async function openCloudflare(hostname, port) {
  const s = connect({ hostname, port }, { secureTransport: 'on', allowHalfOpen: false });
  s.closed.catch(() => {});
  await s.opened;
  const r = s.readable.getReader(), w = s.writable.getWriter(), dec = new TextDecoder(), enc = new TextEncoder();
  return {
    read: async () => { const { value, done } = await r.read(); return done ? '' : dec.decode(value, { stream: true }); },
    write: t => w.write(enc.encode(t)),
    close: () => s.close(),
  };
}
