import { useEffect, useRef, useState } from 'react';
import { Camera, X, Zap } from 'lucide-react';

/* ------------------------------------------------------------------ drawing barcodes */
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function eanCheck(d12) { const s = d12.split('').reduce((a, x, i) => a + Number(x) * (i % 2 ? 3 : 1), 0); return String((10 - (s % 10)) % 10); }
const isEan13 = c => /^\d{13}$/.test(c) && eanCheck(c.slice(0, 12)) === c[12];

function ean13Bits(code) {
  const p = PARITY[+code[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (p[i - 1] === 'L' ? L : G)[+code[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[+code[i]];
  return bits + '101';
}

// Code 128 (set B) for anything that is not a valid EAN-13.
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
function code128Bits(text) {
  const vals = [104, ...[...text].map(ch => Math.max(0, Math.min(94, ch.charCodeAt(0) - 32)))];
  const check = vals.reduce((a, v, i) => a + v * (i || 1), 0) % 103;
  let bits = '';
  for (const v of [...vals, check, 106]) { const w = C128[v]; for (let i = 0; i < w.length; i++) bits += (i % 2 ? '0' : '1').repeat(+w[i]); }
  return bits;
}

export function Barcode({ value, height = 48, showText = true, className = '' }) {
  const v = String(value || '');
  if (!v) return null;
  const ean = isEan13(v);
  const bits = ean ? ean13Bits(v) : code128Bits(v);
  const quiet = ean ? 9 : 10;
  const w = bits.length + quiet * 2;
  const text = showText ? 10 : 0;
  const rects = [];
  for (let i = 0; i < bits.length;) {
    if (bits[i] !== '1') { i++; continue; }
    let j = i; while (bits[j] === '1') j++;
    const guard = ean && (i < 3 || (i >= 45 && i < 50) || i >= 92);
    rects.push(<rect key={i} x={quiet + i} y="0" width={j - i} height={height - text + (guard && showText ? 4 : 0)} />);
    i = j;
  }
  return (
    <svg className={`os-barcode ${className}`} viewBox={`0 0 ${w} ${height + (ean && showText ? 2 : 0)}`} preserveAspectRatio="none" role="img" aria-label={`Barcode ${v}`}>
      <g fill="#000">{rects}</g>
      {showText && (ean
        ? <g fontFamily="monospace" fontSize="9" textAnchor="middle" fill="#000"><text x={quiet - 5} y={height}>{v[0]}</text><text x={quiet + 24} y={height}>{v.slice(1, 7)}</text><text x={quiet + 70} y={height}>{v.slice(7)}</text></g>
        : <text x={w / 2} y={height} fontFamily="monospace" fontSize="9" textAnchor="middle" fill="#000">{v}</text>)}
    </svg>
  );
}

/* ------------------------------------------------------------------ scanner gun (USB or Bluetooth) */
// A scanner gun types the code very fast and presses Enter. This catches that anywhere on the page,
// except inside a text field the person is typing in (that field gets the code as usual).
export function useScanGun(onScan, enabled = true) {
  const ref = useRef(onScan);
  ref.current = onScan;
  useEffect(() => {
    if (!enabled) return undefined;
    let buf = '', last = 0;
    const onKey = e => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) && !t.dataset?.scan;
      if (typing) { buf = ''; return; }
      const now = performance.now();
      if (now - last > 60) buf = '';
      last = now;
      if (e.key === 'Enter') {
        if (buf.length >= 4) { e.preventDefault(); const code = buf; buf = ''; ref.current(code); }
        buf = '';
        return;
      }
      if (e.key.length === 1) buf += e.key;
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [enabled]);
}

/* ------------------------------------------------------------------ phone or tablet camera */
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'itf'];
let detectorPromise = null;
async function getDetector() {
  if (!detectorPromise) detectorPromise = (async () => {
    if ('BarcodeDetector' in window) {
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        const f = FORMATS.filter(x => supported.includes(x));
        if (f.length) return new window.BarcodeDetector({ formats: f });
      } catch { /* fall back to the built-in reader */ }
    }
    // iPhone, iPad and other browsers without a native reader: a reader that runs in the page.
    const m = await import('barcode-detector/ponyfill');
    m.prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? '/wasm/zxing_reader.wasm' : prefix + path) } });
    return new m.BarcodeDetector({ formats: FORMATS });
  })();
  return detectorPromise;
}

export function CameraScanner({ onScan, onClose, title = 'Scan a barcode', keepOpen = false }) {
  const video = useRef(null);
  const [err, setErr] = useState('');
  const [torch, setTorch] = useState(null);
  const [lastCode, setLastCode] = useState('');
  const cb = useRef(onScan); cb.current = onScan;
  useEffect(() => {
    let stream, stop = false, timer, recent = { code: '', at: 0 };
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the camera. Use Chrome or Safari, or a scanner gun.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (stop) { stream.getTracks().forEach(t => t.stop()); return; }
        const v = video.current;
        v.srcObject = stream; v.setAttribute('playsinline', ''); v.muted = true;
        await v.play();
        const track = stream.getVideoTracks()[0];
        try { if (track.getCapabilities?.().torch) setTorch({ on: false, track }); } catch { /* no torch */ }
        const det = await getDetector();
        const tick = async () => {
          if (stop) return;
          try {
            if (v.readyState >= 2) {
              const found = await det.detect(v);
              const code = found?.[0]?.rawValue;
              if (code && !(code === recent.code && Date.now() - recent.at < 1800)) {
                recent = { code, at: Date.now() };
                try { navigator.vibrate?.(60); } catch { /* no vibration */ }
                beep();
                setLastCode(code);
                cb.current(code);
                if (!keepOpen) { onClose(); return; }
              }
            }
          } catch { /* next frame */ }
          timer = setTimeout(tick, 120);
        };
        tick();
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? 'Camera access was refused. Allow the camera for this site in the browser settings, then try again.' : e?.name === 'NotFoundError' ? 'No camera was found on this device.' : (e?.message || 'The camera could not start.'));
      }
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, [keepOpen, onClose]);
  const flip = async () => { if (!torch) return; try { await torch.track.applyConstraints({ advanced: [{ torch: !torch.on }] }); setTorch({ ...torch, on: !torch.on }); } catch { /* not supported */ } };
  return (
    <div className="os-overlay os-center os-scan-overlay" onMouseDown={onClose}>
      <div className="os-scan" onMouseDown={e => e.stopPropagation()}>
        <header><h3>{title}</h3><button className="os-ibtn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        {err ? <p className="os-error os-pad">{err}</p> : (
          <div className="os-scan-view">
            <video ref={video} playsInline muted />
            <i className="os-scan-frame" />
            {torch && <button className="os-ibtn os-scan-torch" onClick={flip} aria-label="Light"><Zap size={18} /></button>}
          </div>
        )}
        <p className="os-muted os-small os-pad">{lastCode ? <>Last scanned: <b className="mono">{lastCode}</b>{keepOpen ? ' · keep scanning, or close when done' : ''}</> : 'Hold the barcode inside the frame, about 15 cm from the camera.'}</p>
      </div>
    </div>
  );
}

function beep() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 1400; g.gain.setValueAtTime(0.12, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.12); o.start(); o.stop(a.currentTime + 0.12); } catch { /* no audio */ }
}

export function ScanButton({ onScan, keepOpen = false, label = 'Scan', title, className = 'os-btn os-btn-ghost' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} title="Scan with the camera"><Camera size={16} /> <span>{label}</span></button>
      {open && <CameraScanner title={title} keepOpen={keepOpen} onScan={onScan} onClose={() => setOpen(false)} />}
    </>
  );
}

// Finds a stock row by barcode or SKU (scanned codes may lose leading zeros or carry spaces).
export function findByCode(rows, code) {
  const c = String(code || '').trim();
  if (!c) return null;
  const up = c.toUpperCase();
  return rows.find(r => r.barcode === c) || rows.find(r => r.sku.toUpperCase() === up)
    || (/^\d{12}$/.test(c) ? rows.find(r => r.barcode === `0${c}`) : null) || null;
}
