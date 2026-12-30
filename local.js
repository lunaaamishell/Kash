'use strict';
/* Datos en el dispositivo (IndexedDB). nube.js lo mantiene igual en todos los dispositivos.
   Almacenes: items {k:'col/id', col, id, d:datos, t:cuándo cambió, s:0 falta subir | 1 al día}, fotos {id, b:ArrayBuffer, m:tipo, s}, meta {k, v}. */
let _bd = null;
function abreBD() {
  return _bd ||= new Promise((ok, mal) => {
    const r = indexedDB.open('kash', 1);
    r.onupgradeneeded = () => { const b = r.result; b.createObjectStore('items', { keyPath: 'k' }); b.createObjectStore('fotos', { keyPath: 'id' }); b.createObjectStore('meta', { keyPath: 'k' }); };
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { try { r.result.close(); } catch { } _bd = null; }; ok(r.result); };
    r.onerror = r.onblocked = () => { _bd = null; mal(r.error || new Error('bloqueada')); };
  });
}
// Safari puede cerrar la base cuando la app queda en segundo plano: se reabre y se intenta otra vez.
async function trans(alms, modo, f, otra = true) {
  try {
    const b = await abreBD();
    return await new Promise((ok, mal) => { const t = b.transaction(alms, modo); let r; t.oncomplete = () => ok(r?.result ?? r); t.onerror = t.onabort = () => mal(t.error || new Error('no se guardó')); r = f(t); });
  } catch (e) { if (!otra || e?.name === 'QuotaExceededError') throw e; try { (await _bd)?.close(); } catch { } _bd = null; await dormir(150); return trans(alms, modo, f, false); }
}
const bd = {
  todo: a => trans([a], 'readonly', t => t.objectStore(a).getAll()), lee: (a, k) => trans([a], 'readonly', t => t.objectStore(a).get(k)),
  pon: (a, l) => trans([a], 'readwrite', t => { const o = t.objectStore(a); (Array.isArray(l) ? l : [l]).forEach(x => o.put(x)); }),
  meta: async (k, v) => v === undefined ? (await bd.lee('meta', k))?.v : trans(['meta'], 'readwrite', t => { v === null ? t.objectStore('meta').delete(k) : t.objectStore('meta').put({ k, v }); }),
  // Marca como subidos solo los que no cambiaron mientras se subían.
  subidos: l => trans(['items'], 'readwrite', t => { const o = t.objectStore('items'); l.forEach(i => { const g = o.get(i.k); g.onsuccess = () => { if (g.result?.t === i.t) { o.put({ ...g.result, s: 1 }); if (INFO[i.k]?.t === i.t) INFO[i.k].s = 1; } }; }); }),
  vacia: () => trans(['items', 'fotos'], 'readwrite', t => { t.objectStore('items').clear(); t.objectStore('fotos').clear(); })
};
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('kash') : null; // otras pestañas de este mismo dispositivo

/* ---------- memoria ---------- */
const COLS = ['productos', 'contactos', 'config', 'movs'];
const INFO = {}; // 'col/id' → {t, s}
const FU = {};   // id de foto → dirección para mostrarla
const base = () => S.modo === 'demo' ? guardado : crudo;
const verFoto = (id, b, m) => { if (!FU[id]) FU[id] = URL.createObjectURL(new Blob([b], { type: m || 'image/jpeg' })); };
const ponMem = i => { base()[i.col][i.id] = i.d; INFO[i.k] = { t: i.t, s: i.s }; };

async function conectar() {
  try {
    const [items, fotos] = await Promise.all([bd.todo('items'), bd.todo('fotos')]);
    fotos.forEach(f => verFoto(f.id, f.b, f.m)); items.forEach(i => { if (COLS.includes(i.col)) ponMem(i); });
    S.respaldo = await bd.meta('respaldo') || ''; await Nube.prepara(); S.modo = 'dev';
  } catch (e) { console.error(e); S.modo = 'dev'; S.error = 'Este navegador no deja guardar datos. Si estás en modo privado, ábrela en una ventana normal.'; }
  S.listo = true; avisar(); Nube.inicia();
}
if (canal) canal.onmessage = async e => {
  if (e.data.recarga) return location.reload();
  for (const k of e.data.k || []) { const i = await bd.lee('items', k); if (i) ponMem(i); } for (const id of e.data.f || []) { const f = await bd.lee('fotos', id); if (f) verFoto(f.id, f.b, f.m); } avisar(); if (e.data.k) Nube.empuja();
};

/* ---------- guardar ---------- */
const fallidos = {};
async function ponItems(l) {
  l.forEach(i => { ponMem(i); }); recalcular(); avisar();
  try { await bd.pon('items', l); l.forEach(i => delete fallidos[i.k]); if (!Object.keys(fallidos).length) S.error = ''; canal?.postMessage({ k: l.map(i => i.k) }); }
  catch (e) { l.forEach(i => fallidos[i.k] = i); S.error = e?.name === 'QuotaExceededError' ? 'El celular está sin espacio y no se guardó el último cambio.' : 'No se guardó el último cambio.'; }
  avisar();
}
let _persiste = false;
async function guardar(col, id, data) {
  data = JSON.parse(JSON.stringify(data)); delete data.id;
  if (S.modo === 'demo') { crudo[col][id] = data; recalcular(); avisar(); return; }
  if (S.soloVer) { avisoHoja('Tu acceso es solo para ver.'); return; }
  if (!_persiste) { _persiste = true; navigator.storage?.persist?.().catch(() => { }); }
  await ponItems([{ k: col + '/' + id, col, id, d: data, t: Date.now(), s: 0 }]); Nube.empuja();
}
const guardarRec = r => { const id = r.id || uid(); return guardar('movs', id, r).then(() => id); };
const reintentar = () => ponItems(Object.values(fallidos)).then(() => Nube.empuja());
const sinGuardar = () => Object.keys(fallidos).length;
// Cambia la configuración del negocio sin borrar el resto.
const mezclar = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? mezclar(o[k] || {}, b[k]) : b[k]; return o; };
const guardarConf = parche => guardar('config', 'negocio', mezclar(S.conf, parche));
const FOTOS = { async upload(blob) { const id = uid(), b = await blob.arrayBuffer(); if (S.modo !== 'demo') await bd.pon('fotos', { id, b, m: blob.type, s: 0 }); verFoto(id, b, blob.type); canal?.postMessage({ f: [id] }); return { id }; } };

/* ---------- compartir o descargar archivos ---------- */
const TIPO = { png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', json: 'application/json' };
const movil = () => matchMedia('(pointer:coarse)').matches;
let porMandar = null;
async function bajar(nombre, datos) {
  const ext = nombre.split('.').pop(), tipo = TIPO[ext] || 'application/octet-stream', f = new File([datos], nombre, { type: tipo });
  if (movil() && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; }
    catch (e) { if (e?.name === 'AbortError') return false; if (e?.name === 'NotAllowedError') { porMandar = f; abrir('archivo'); return false; } }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}

/* ---------- copia de seguridad ---------- */
const a64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
async function hacerRespaldo() {
  const [items, fotos] = await Promise.all([bd.todo('items'), bd.todo('fotos')]), usadas = new Set(items.flatMap(i => [i.d.foto, i.d.ubf, i.d.logo]).filter(Boolean));
  return JSON.stringify({ app: 'kash', v: 1, f: ahora(), items: items.map(i => [i.col, i.id, i.d, i.t]), fotos: fotos.filter(f => usadas.has(f.id)).map(f => [f.id, f.m, a64(f.b)]) });
}
function leerRespaldo(t) {
  let j; try { j = JSON.parse(t); } catch { j = null; }
  if (j?.app !== 'kash' || !Array.isArray(j.items)) throw new Error('Ese archivo no es una copia de Kash.');
  j.items = j.items.filter(i => Array.isArray(i) && COLS.includes(i[0]) && typeof i[1] === 'string' && /^[\w.:-]{1,80}$/.test(i[1]) && i[2] && typeof i[2] === 'object');
  j.fotos = (j.fotos || []).filter(f => Array.isArray(f) && /^[\w-]{1,80}$/.test(f[0]) && /^image\/(jpeg|png|webp|gif)$/.test(f[1]) && typeof f[2] === 'string'); return j;
}
// juntar: conserva lo que hay y, si algo está en los dos lados, deja lo más nuevo. reemplazar: borra lo de este dispositivo.
async function restaurar(j, reemplazar) {
  if (reemplazar) { await bd.vacia(); COLS.forEach(c => crudo[c] = {}); Object.keys(INFO).forEach(k => delete INFO[k]); }
  await bd.pon('fotos', j.fotos.map(f => ({ id: f[0], m: f[1], b: de64(f[2]), s: 0 }))); j.fotos.forEach(f => verFoto(f[0], de64(f[2]), f[1]));
  const l = []; for (const [col, id, d, t] of j.items) { const k = col + '/' + id, act = INFO[k]; if (col === 'config' && crudo.config[id]) { l.push({ k, col, id, d: mezclar(d, crudo.config[id]), t: Date.now(), s: 0 }); continue; } if (!act || (t || 0) > act.t) l.push({ k, col, id, d, t: t || Date.now(), s: 0 }); }
  await ponItems(l); if (reemplazar) canal?.postMessage({ recarga: 1 }); Nube.empuja(); return l.length;
}
