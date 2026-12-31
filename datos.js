'use strict';
/* Cálculos: inventario, deudas y estadísticas. Cada venta, gasto, compra o abono es un registro.
   El inventario y las deudas NO se guardan: se calculan sumando registros, así dos personas pueden vender a la vez y al editar o anular todo se corrige solo.
   El guardado está en local.js y las cuentas en nube.js. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const miles = n => String(Math.abs(Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const plata = n => (Math.round(n || 0) < 0 ? '−' : '') + '$' + miles(n);
const cantTxt = n => { const x = Math.round((n || 0) * 1000) / 1000; return (x < 0 ? '−' : '') + String(Math.abs(x)).replace('.', ','); };
const pct = n => (Math.round((n || 0) * 10) / 10).toString().replace('.', ',') + '%';
const aPlata = s => parseInt(String(s ?? '').replace(/\D/g, ''), 10) || 0;
const aCant = s => parseFloat(String(s ?? '').replace(',', '.')) || 0;
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dd = n => String(n).padStart(2, '0');
const isoDe = d => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
const hoy = () => isoDe(new Date());
const ahora = () => { const d = new Date(); return `${isoDe(d)}T${dd(d.getHours())}:${dd(d.getMinutes())}:${dd(d.getSeconds())}`; };
const deIso = s => { const [a, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
const masDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return isoDe(d); };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fechaCorta = s => { const d = deIso(s); return `${d.getDate()} ${MES[d.getMonth()]}`; };
const fechaLarga = s => {
  const x = s.slice(0, 10), d = deIso(x);
  if (x === hoy()) return 'Hoy';
  if (x === masDias(hoy(), -1)) return 'Ayer';
  return `${DIA[d.getDay()]} ${d.getDate()} ${MES[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
};
const hora = s => { const [h, m] = (s.slice(11, 16) || '00:00').split(':').map(Number); return `${h % 12 || 12}:${dd(m)} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const fechaHora = s => { const d = deIso(s); return `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()} ${hora(s)}`; };

const ls = {
  get(k, d) { try { const v = localStorage.getItem('kash.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('kash.' + k) : localStorage.setItem('kash.' + k, JSON.stringify(v)); } catch { } }
};

const FORMAS = ['Efectivo', 'Débito', 'Crédito', 'Nequi', 'Daviplata', 'Bre-B', 'Transferencia'];
const formaTxt = m => ({ 'Débito': 'Tarjeta débito', 'Crédito': 'Tarjeta crédito' }[m] || m);
const GASTOS = ['Arriendo', 'Servicios públicos', 'Nómina', 'Transporte', 'Domicilios', 'Empaques', 'Publicidad', 'Impuestos', 'Arreglos', 'Otros'];

/* ---------- estado ---------- */
let DEV = ls.get('dev'); if (!DEV) { DEV = Math.random().toString(36).slice(2, 7); ls.set('dev', DEV); }
const crudo = { productos: {}, contactos: {}, config: {}, movs: {} };
const S = { modo: 'cargando', listo: false, error: '', prods: {}, conts: {}, conf: {}, recs: [], rec: {}, rep: {}, soloVer: false, respaldo: '', stock: {}, cont: {}, abonado: {}, deudas: [], cats: [] };
const oyentes = new Set();
const alCambiar = f => oyentes.add(f);
let _t = 0;
const avisar = () => { if (_t) return; _t = setTimeout(() => { _t = 0; recalcular(); oyentes.forEach(f => f()); }, 0); };

function recalcular() {
  S.rec = { ...crudo.movs }; S.prods = { ...crudo.productos }; S.conts = { ...crudo.contactos }; S.conf = crudo.config.negocio || {};
  S.recs = Object.entries(S.rec).map(([id, r]) => ({ ...r, id })).sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : a.id < b.id ? 1 : -1);
  // Si dos celulares vendieron a la vez sin internet, puede repetirse el número: el segundo se muestra como 0012-2.
  S.rep = {}; const vis = {}; for (let i = S.recs.length - 1; i >= 0; i--) { const r = S.recs[i]; if (r.t === 'venta') { vis[r.num] = (vis[r.num] || 0) + 1; if (vis[r.num] > 1) S.rep[r.id] = vis[r.num]; } }
  derivar(); S.cats = categorias(); S.lotes = null;
}

// Un producto que se abre se cuenta siempre en unidades: 28 con paquete x12 son 2 cerrados y 4 sueltas. En una venta, pk dice cuántas trae el paquete que se vendió completo.
const unds = i => i.q * (i.pk || 1), sinPaq = i => i.pk ? i.n.replace(/ \(paquete x[^)]*\)$/, '') : i.n;
const partes = (p, s) => { if (p.pres !== 'suelto' || !(p.paq > 1)) return null; const c = Math.max(0, Math.floor(s / p.paq)); return [c, Math.round((s - c * p.paq) * 1000) / 1000]; };
const dosFormas = p => p.pres === 'suelto' && p.paq > 1 && p.pvp > 0;
function derivar() {
  const st = S.stock = {}, ab = S.abonado = {}, cont = S.cont = {}; // cont: productos a los que ya se les escribió cuántos hay
  const mas = (p, s, q) => { if (!p) return; (st[p] ||= {})[s || 'principal'] = Math.round(((st[p][s || 'principal'] || 0) + q) * 1000) / 1000; };
  for (const r of S.recs) {
    if (r.an) continue;
    if (r.t === 'venta') r.items.forEach(i => mas(i.p, r.s, -unds(i)));
    else if (r.t === 'compra' || r.t === 'ajuste') r.items.forEach(i => { mas(i.p, r.s, i.q); cont[i.p] = true; });
    else if (r.t === 'traslado') r.items.forEach(i => { cont[i.p] = true; mas(i.p, r.s, -i.q); mas(i.p, r.s2, i.q); });
    else if (r.t === 'abono') ab[r.ref] = (ab[r.ref] || 0) + r.total;
  }
  S.deudas = [];
  for (const r of S.recs) {
    if (r.an) continue;
    const debe = r.t === 'deuda' ? r.total : (r.fiado || 0);
    if (!debe) continue;
    const lado = r.t === 'deuda' ? r.lado : r.t === 'venta' ? 'cobrar' : 'pagar';
    const pagado = Math.min(ab[r.id] || 0, debe);
    S.deudas.push({ id: r.id, lado, cli: r.cli || '', cliN: r.cliN || 'Sin nombre', total: debe, pagado, saldo: debe - pagado, vence: r.vence || '', f: r.f, r,
      concepto: r.t === 'venta' ? `Venta No. ${numV(r)}` : r.t === 'compra' ? 'Compra de mercancía' : r.concepto || (lado === 'cobrar' ? 'Préstamo' : 'Deuda') });
  }
}
const negocioN = () => S.conf.nombre || 'Papelería Kash';
const numTxt = n => String(n || 0).padStart(4, '0');
const numV = r => numTxt(r?.num) + (S.rep?.[r?.id] ? '-' + S.rep[r.id] : '');
const sigNum = () => S.recs.reduce((m, r) => r.t === 'venta' ? Math.max(m, r.num || 0) : m, 0) + 1;

/* ---------- tiendas, equipo, permisos ---------- */
const tiendas = () => { const t = Object.entries(S.conf.tiendas || {}).filter(([, v]) => v).map(([id, v]) => ({ id, n: v.n })); return t.some(x => x.id === 'principal') ? t : [{ id: 'principal', n: 'Principal' }, ...t]; };
const tiendaN = id => tiendas().find(t => t.id === (id || 'principal'))?.n || 'Principal';
let _tienda = ls.get('tienda', 'principal'), _yo = ls.get('yo', '');
const tienda = () => tiendas().some(t => t.id === _tienda) ? _tienda : 'principal';
const ponTienda = id => { _tienda = id; ls.set('tienda', id); };
const equipo = () => Object.entries(S.conf.equipo || {}).filter(([, v]) => v).map(([id, v]) => ({ id, ...v }));
const yo = () => equipo().find(e => e.id === _yo) || null;
const ponYo = id => { _yo = id; ls.set('yo', id); };
const puede = k => { if (S.soloVer) return k === 'costos'; const y = yo(); return !y || !!y[k]; }; // k: costos | anular | inventario
const stockDe = (p, s) => s ? (S.stock[p]?.[s] || 0) : Object.values(S.stock[p] || {}).reduce((a, b) => a + b, 0);
const productos = () => Object.entries(S.prods).filter(([, p]) => p && !p.arch).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.n.localeCompare(b.n, 'es'));
const contactos = () => Object.entries(S.conts).filter(([, c]) => c && !c.arch).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.n.localeCompare(b.n, 'es'));
const categorias = () => [...new Set(productos().map(p => p.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
// Sin contar: nunca se escribió cuántos hay, o se vendieron más de los que decía. Ahí no se muestra un número, porque sería mentira.
const porContar = p => !p.libre && (!S.cont[p.id] || stockDe(p.id, tienda()) < 0);
// Avisa que se agota cuando quedan 3, en todos. Si alguien escribe otro número en el producto, se usa ese; min0 = escribió 0 a propósito.
const minDe = p => p.min || (p.min0 ? 0 : 3);
const pocos = () => productos().filter(p => !p.libre && !porContar(p) && stockDe(p.id, tienda()) <= minDe(p));

const dormir = ms => new Promise(r => setTimeout(r, ms));

/* ---------- cálculos ---------- */
// Si al vender el producto aún no tenía costo, se usa el que tenga ahora.
const costoDe = i => i.c || (S.prods[i.p]?.pc || 0) * (i.pk || 1);
const ganancia = r => r.items.reduce((a, i) => a + i.q * (i.v - costoDe(i)), 0) - (r.desc || 0);
// Plata que entró (+) o salió (−) de verdad, por forma de pago.
function flujos(r) {
  if (r.an) return [];
  if (r.t === 'venta') return (r.pagos || []).map(p => ({ m: p.m, v: p.v }));
  if (r.t === 'ingreso') return (r.pagos || []).map(p => ({ m: p.m, v: p.v }));
  if (r.t === 'gasto' || r.t === 'compra') return (r.pagos || []).map(p => ({ m: p.m, v: -p.v }));
  if (r.t === 'abono') return [{ m: r.m, v: r.lado === 'cobrar' ? r.total : -r.total }];
  if (r.t === 'deuda' && r.caja) return [{ m: r.m || 'Efectivo', v: r.lado === 'cobrar' ? -r.total : r.total }];
  return [];
}
function resumen(recs) {
  const o = { entro: 0, salio: 0, fact: 0, n: 0, gan: 0, dom: 0, gastos: 0, otros: 0, aporte: 0, und: 0, formas: {}, prods: {}, vend: {}, cats: {}, ingr: {} };
  for (const r of recs) {
    if (r.an) continue;
    for (const x of flujos(r)) {
      if (x.v > 0) o.entro += x.v; else o.salio -= x.v;
      if (x.v > 0) o.formas[x.m] = (o.formas[x.m] || 0) + x.v;
    }
    if (r.t === 'venta') {
      o.fact += r.total; o.n++; o.gan += ganancia(r); o.dom += r.dom || 0;
      const f = r.sub ? 1 - (r.desc || 0) / r.sub : 1;
      for (const i of r.items) { const p = o.prods[i.p || i.n] ||= { n: sinPaq(i), q: 0, v: 0, g: 0 }; p.q += unds(i); p.v += i.q * i.v * f; p.g += i.q * (i.v * f - costoDe(i)); o.und += unds(i); }
      const v = r.venN || 'Dueño'; (o.vend[v] ||= { v: 0, n: 0 }); o.vend[v].v += r.total; o.vend[v].n++;
    } else if (r.t === 'gasto') { o.gastos += r.total; o.cats[r.cat] = (o.cats[r.cat] || 0) + r.total; }
    else if (r.t === 'ingreso') { o[r.cat === 'Aporte propio' ? 'aporte' : 'otros'] += r.total; o.ingr[r.cat] = (o.ingr[r.cat] || 0) + r.total; } // la plata que pone el dueño entra a la caja, pero no es ganancia
  }
  o.neta = o.gan + o.otros - o.gastos; o.prom = o.n ? o.fact / o.n : 0;
  o.margen = o.fact - o.dom ? o.gan / (o.fact - o.dom) * 100 : 0;
  return o;
}
// Cuentas de la pestaña Recargas (ver recargas.js). s = tienda. Son dos cajas aparte: fis (efectivo en tienda) + rec (efectivo en recargas) = total.
// deb: plata de la tienda que se usó en recargas y hay que devolver.
// ant: lo que viene de días anteriores. det: lo de hoy, separado por concepto. ant + det = la cuenta.
function caja(s) {
  const o = { fis: 0, rec: 0, deb: 0, ant: { fis: 0, rec: 0 }, det: { fis: {}, rec: {} } }, h = hoy();
  for (const r of S.recs) {
    if (r.an || (r.s || 'principal') !== s) continue; const d = r.f.slice(0, 10) === h, v = r.total;
    const mas = (k, n, x) => { if (!x) return; o[k] += x; if (d && n) o.det[k][n] = (o.det[k][n] || 0) + x; else o.ant[k] += x; };
    mas('fis', { venta: 'Ventas en efectivo', ingreso: 'Otros ingresos', gasto: 'Gastos', compra: 'Compras', abono: 'Abonos', deuda: 'Préstamos' }[r.t], flujos(r).reduce((a, x) => a + (x.m === 'Efectivo' ? x.v : 0), 0));
    if (r.t === 'caja') {
      if (r.que === 'entra') mas('rec', 'Recargas que entraron', v); else if (r.que === 'sale') mas('rec', 'Salió de recargas', -v);
      else if (r.que === 'coge') { mas('fis', 'Se cogió para recargas', -v); mas('rec', 'Se cogió de la tienda', v); o.deb += v; }
      else if (r.que === 'paga') { mas('fis', 'Devolvió recargas', v); mas('rec', 'Se devolvió a la tienda', -v); o.deb -= v; }
      else if (r.que === 'toma') mas('fis', 'Plata tomada', -v); else if (r.que === 'devuelve') mas('fis', 'Plata tomada', v);
    } else if (r.t === 'descuadre') { for (const k of ['fis', 'rec']) mas(k, r.motivo === 'Base para empezar' ? '' : 'Correcciones', (r.queda?.[k] || 0) - (r.antes?.[k] || 0)); o.deb += (r.queda?.deb || 0) - (r.antes?.deb || 0); }
  }
  o.total = o.fis + o.rec; return o;
}
const porDia = recs => { const o = {}; for (const r of recs) (o[r.f.slice(0, 10)] ||= []).push(r); return o; };
function mejorDia(recs) {
  let m = null;
  for (const [d, l] of Object.entries(porDia(recs.filter(r => r.t === 'venta' && !r.an)))) { const x = resumen(l); if (!m || x.fact > m.fact) m = { ...x, d }; }
  return m;
}
// Cuentas de una venta: valor real, descuento y total.
function cuenta(c) {
  const sub = Math.round(c.items.reduce((a, i) => a + i.q * i.v, 0));
  const desc = c.dt === '%' ? Math.round(sub * Math.min(c.dv || 0, 100) / 100) : Math.min(c.dv || 0, sub);
  return { sub, desc, total: sub - desc + (c.dom || 0) };
}

/* ---------- datos de ejemplo (solo en memoria) ---------- */
let guardado = null;
function entrarDemo() {
  guardado = { ...crudo, modo: S.modo }; S.modo = 'demo'; S.listo = true;
  let x = 7; const az = () => (x = (x * 16807) % 2147483647) / 2147483647, el = l => l[Math.floor(az() * l.length)];
  // nombre, precio, costo, categoría, cantidad, extras
  const P = [['Cuaderno argollado 100 hojas', 8500, 5600, 'Cuadernos', 24, { marca: 'Andino', pm: 7200, mq: 12, specs: [{ k: 'Dimensiones', v: '21 x 28 cm' }, { k: 'Rayado', v: 'Cuadriculado' }] }], ['Esfero negro', 1500, 800, 'Esferos y lápices', 60, { marca: 'Trazo', pm: 1100, mq: 12, pres: 'suelto', paq: 12, specs: [{ k: 'Punta', v: '1.0 mm' }] }], ['Lápiz HB', 1200, 600, 'Esferos y lápices', 55, { marca: 'Trazo', pm: 900, mq: 12, pres: 'suelto', paq: 12 }], ['Resma de papel carta', 19500, 15200, 'Papel y cartulina', 18, { marca: 'Blanco', pm: 17800, mq: 5, pres: 'paq', paq: 500, specs: [{ k: 'Gramaje', v: '75 g' }] }], ['Colores', 14500, 9800, 'Colores y arte', 12, { marca: 'Arcoíris', pres: 'paq', paq: 12 }], ['Marcador borrable', 4200, 2700, 'Oficina', 30, { marca: 'Trazo', pm: 3600, mq: 10, specs: [{ k: 'Color', v: 'Azul' }] }], ['Carpeta con gancho', 1800, 1000, 'Carpetas y archivo', 3, {}], ['Cartulina pliego', 1600, 900, 'Papel y cartulina', 26, { specs: [{ k: 'Dimensiones', v: '70 x 100 cm' }] }], ['Pegante en barra', 3800, 2300, 'Manualidades', 36, { marca: 'Une' }], ['Borrador de nata', 900, 400, 'Esferos y lápices', 60, { pres: 'suelto', paq: 20 }], ['Tijeras escolares', 5200, 3300, 'Manualidades', 15, {}], ['Témperas x6', 9800, 6900, 'Colores y arte', 0, {}]];
  crudo.productos = {}; crudo.contactos = {}; crudo.config = { negocio: { nombre: 'Papelería de ejemplo', tel: '300 555 0100', dir: 'Calle 10 # 5-20', ciudad: 'Bogotá', msg: '¡Gracias por su compra! Vuelva pronto.' } };
  P.forEach((p, i) => crudo.productos['p' + i] = { n: p[0], pv: p[1], pc: p[2], cat: p[3], min: 5, uni: p[5].pres === 'paq' ? 'paquete' : 'und', catal: true, ...p[5], cod: '770000000' + (100 + i) });
  ['Marta Rojas', 'Don Hernán', 'Yuli Peña', 'Distribuidora La 14'].forEach((n, i) => crudo.contactos['c' + i] = { n, tel: '300 555 010' + (i + 1), tipo: i === 3 ? 'proveedor' : 'cliente' });
  const r = {}, usado = {}; let num = 0, k = 0;
  for (let a = 34; a >= 0; a--) {
    const d = masDias(hoy(), -a), dow = deIso(d).getDay(), n = a ? 2 + Math.floor(az() * 4) + (dow === 6 || dow === 5 ? 3 : 0) : 3;
    for (let j = 0; j < n; j++) {
      const h = a ? 7 + Math.floor(az() * 12) : Math.min(new Date().getHours(), 7 + j), its = [...new Set(Array.from({ length: 1 + Math.floor(az() * 4) }, () => Math.floor(az() * 11)))].map(i => { const q = 1 + Math.floor(az() * 3); usado[i] = (usado[i] || 0) + q; return { p: 'p' + i, n: nomVenta(crudo.productos['p' + i]), q, v: P[i][1], c: P[i][2] }; });
      const c = { items: its, dt: az() < .12 ? '%' : 'v', dv: 0, dom: 0 }; if (c.dt === '%') c.dv = 10;
      const t = cuenta(c), m = el(['Efectivo', 'Efectivo', 'Efectivo', 'Nequi', 'Nequi', 'Daviplata', 'Débito', 'Crédito']), fia = az() < .06, ci = Math.floor(az() * 3), con = fia || az() < .4;
      const rec = m === 'Efectivo' && !fia ? Math.ceil(t.total / 10000) * 10000 : 0;
      r['v' + (++num)] = { t: 'venta', f: `${d}T${dd(h)}:${dd(Math.floor(az() * 59))}:00`, num, ...c, ...t, pagos: fia ? [] : [{ m, v: t.total }], recibido: rec, cambio: rec ? rec - t.total : 0, fiado: fia ? t.total : 0, vence: fia ? masDias(d, 15) : '', cli: con ? 'c' + ci : '', cliN: con ? crudo.contactos['c' + ci].n : '', ven: '', venN: '', s: 'principal', nota: '', an: false };
    }
    if (az() < .35) r['g' + (++k)] = { t: 'gasto', f: `${d}T09:10:00`, cat: el(['Transporte', 'Empaques', 'Servicios públicos', 'Domicilios']), concepto: '', total: 8000 + Math.floor(az() * 40) * 1000, pagos: [], fiado: 0, cli: '', cliN: '', s: 'principal', an: false };
  }
  Object.values(r).forEach(g => { if (g.t === 'gasto') g.pagos = [{ m: 'Efectivo', v: g.total }]; });
  r.i1 = { t: 'ingreso', f: masDias(hoy(), -1) + 'T11:20:00', cat: 'Fotocopias', concepto: '30 fotocopias', total: 6000, pagos: [{ m: 'Efectivo', v: 6000 }], cli: '', cliN: '', s: 'principal', an: false }; r.i2 = { ...r.i1, f: hoy() + 'T07:30:00', cat: 'Impresiones', concepto: 'Trabajo a color', total: 9000, pagos: [{ m: 'Nequi', v: 9000 }] };
  r.k0 = { t: 'descuadre', f: masDias(hoy(), -3) + 'T08:00:00', antes: { fis: 0, tom: 0, rec: 0, deb: 0 }, queda: { fis: 100000, tom: 0, rec: 60000, deb: 0 }, motivo: 'Base para empezar', concepto: '', s: 'principal', an: false };
  r.k2 = { t: 'caja', que: 'entra', f: hoy() + 'T07:40:00', total: 10000, quien: '', concepto: 'Claro', s: 'principal', an: false }; r.k3 = { ...r.k2, f: masDias(hoy(), -1) + 'T15:10:00', total: 20000, concepto: 'Tigo' };
  r.d1 = { t: 'deuda', lado: 'pagar', f: masDias(hoy(), -9) + 'T10:00:00', total: 320000, concepto: 'Pedido de útiles escolares', cli: 'c3', cliN: 'Distribuidora La 14', vence: masDias(hoy(), 6), caja: false, m: '', an: false };
  r.a0 = { t: 'ajuste', f: masDias(hoy(), -35) + 'T06:00:00', s: 'principal', motivo: 'Inventario inicial', items: P.map((p, i) => ({ p: 'p' + i, n: p[0], q: p[4] + (usado[i] || 0) })), an: false };
  crudo.movs = r; avisar();
}
function salirDemo() {
  for (const c of ['productos', 'contactos', 'config', 'movs']) crudo[c] = guardado[c];
  S.modo = guardado.modo; guardado = null; avisar();
}
