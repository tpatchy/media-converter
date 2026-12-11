// Runs ffmpeg (WebAssembly build) off the main thread.
import createFFmpegCore from './ffmpeg-core.js';

const WASM_SIZE = 32232419;
let ff = null;
let collect = null;

async function fetchWasm(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Engine download failed (' + res.status + ')');
  const total = WASM_SIZE; // servers often compress the download, so Content-Length isn't the real size
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (got - last > 400000) { last = got; postMessage({ t: 'dl', got, total }); }
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  postMessage({ t: 'dl', got, total: got });
  return out.buffer;
}

async function load() {
  const coreURL = new URL('./ffmpeg-core.js', import.meta.url).href;
  const wasmURL = new URL('./ffmpeg-core.wasm', import.meta.url).href;
  const wasmBinary = await fetchWasm(wasmURL);
  ff = await createFFmpegCore({
    wasmBinary,
    mainScriptUrlOrBlob: coreURL + '#' + btoa(JSON.stringify({ wasmURL, workerURL: '' })),
  });
  ff.setLogger(d => { if (collect) collect.push(d.message); else postMessage({ t: 'log', line: d.message }); });
  ff.setProgress(() => {});
}

function unlink(p) { try { ff.FS.unlink(p); } catch (e) { /* not there */ } }

self.onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'load') {
      if (!ff) await load();
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'probe') {
      ff.FS.writeFile(m.inName, new Uint8Array(m.data));
      collect = [];
      ff.setTimeout(-1);
      ff.exec('-hide_banner', '-i', m.inName);
      ff.reset();
      const lines = collect; collect = null;
      unlink(m.inName);
      postMessage({ id: m.id, ok: true, lines });
    } else if (m.t === 'run') {
      ff.FS.writeFile(m.inName, new Uint8Array(m.data));
      ff.setTimeout(-1);
      ff.exec(...m.args);
      const ret = ff.ret;
      ff.reset();
      let out = null;
      try { out = ff.FS.readFile(m.outName); } catch (e) { /* no output */ }
      unlink(m.inName); unlink(m.outName);
      if (ret !== 0 || !out || !out.length) {
        postMessage({ id: m.id, ok: false, error: 'ffmpeg stopped with code ' + ret });
      } else {
        postMessage({ id: m.id, ok: true, data: out.buffer }, [out.buffer]);
      }
    }
  } catch (e) {
    collect = null;
    postMessage({ id: m.id, ok: false, error: String(e && e.message || e) });
  }
};
