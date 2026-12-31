'use strict';
/* Productos: marca, especificaciones, precio al por mayor y paquetes.
   pres: ''        individual
         'suelto'  llega en paquete y se vende por unidad. Precio, costo e inventario se guardan POR UNIDAD; paq = unidades que trae.
         'paq'     se vende el paquete completo. Precio, costo e inventario son POR PAQUETE; paq es solo informativo.
   pm = precio al por mayor, mq = desde qué cantidad se aplica solo. */

const CATS = ['Cuadernos', 'Esferos y lápices', 'Colores y arte', 'Papel y cartulina', 'Carpetas y archivo', 'Oficina', 'Manualidades', 'Impresiones'];
const ESPECS = ['Dimensiones', 'Color', 'Material', 'Hojas', 'Gramaje', 'Punta', 'Rayado'];
const specsTxt = p => (p.specs || []).map(s => s.k ? `${s.k}: ${s.v}` : s.v).join(', ');
const nomP = p => p.n + (p.marca && !norm(p.n).includes(norm(p.marca)) ? ' ' + p.marca : '');
const paqTxt = p => p.pres === 'paq' ? 'paquete' + (p.paq ? ' x' + cantTxt(p.paq) : '') : '';
const nomVenta = p => nomP(p) + (p.pres === 'paq' ? ` (${paqTxt(p)})` : '');
const uniTxt = p => p.pres === 'paq' ? 'paquetes' : p.uni || 'und';

/* ---------- precio al por mayor ---------- */
const precioDe = (p, q, may) => p.pm && (may || p.mq && q >= p.mq) ? p.pm : p.pv;
// Ajusta precios del carrito según cantidad. No toca los que alguien escribió a mano (man).
const repreciar = c => c.items.forEach(i => { const p = S.prods[i.p]; if (p?.pm && !i.man && !i.pk) i.v = precioDe(p, i.q, c.may); });
const notaMayor = i => { if (i.pk) return ''; const p = S.prods[i.p]; if (!p?.pm || i.man) return ''; return i.v === p.pm ? '<span class="azu" style="font-size:14px;font-weight:500">Precio al por mayor</span>' : p.mq ? `<span class="sua">Al por mayor desde ${cantTxt(p.mq)}: ${plata(p.pm)}</span>` : ''; };
const ponMayor = on => { K.may = on; if (on) K.items.forEach(i => { if (S.prods[i.p]?.pm) i.man = false; }); repreciar(K); pintaLineas(); pintaTotal(); };
I.mayor = e => ponMayor(e.checked);

/* ---------- compra por paquetes ---------- */
const lineaX = (p, q, modo) => { const pk = modo === 'compra' && p.pres === 'suelto' && p.paq > 1; return { p: p.id, n: nomVenta(p), q, c: pk ? Math.round((p.pc || 0) * p.paq) : p.pc || 0, ...(pk ? { pk: p.paq } : {}) }; };
const equivale = i => i.pk ? `= ${cantTxt((i.q || 0) * i.pk)} unidades${i.c ? `, a ${plata(i.c / i.pk)} cada una` : ''}` : '';
A.xPaq = (v, b) => { const i = X.items[v], n = S.prods[i.p].paq; if (b.dataset.m === 'p' && !i.pk) { i.c = Math.round(i.c * n); i.pk = n; } else if (b.dataset.m === 'u' && i.pk) { i.c = i.c / i.pk; delete i.pk; } pintaX(); };

/* ---------- ficha del producto ---------- */
const hayCorto = (p, s) => { const x = partes(p, s); return !x ? cantTxt(s) : x[0] ? `${x[0]} paq${x[1] ? ' + ' + cantTxt(x[1]) : ''}` : `${cantTxt(x[1])} und`; };
const deProd = (id, x) => { const s = x.pres === 'suelto' ? x.paq || 1 : 1, q = id ? stockDe(id, tienda()) : 0, sc = !id || porContar({ id, ...x }), pa = sc ? null : partes(x, q); return { v: x.pv || 0, c: Math.round((x.pc || 0) * s), m: x.pm || 0, mq: x.mq || 0, u: x.paq || 0, vp: x.pvp || 0, np: pa ? pa[0] : '', q: sc ? '' : pa ? pa[1] : q, i: x.min || 0 }; };
function leeP() { const g = (id, f) => { const e = $('#' + id); return e ? f(e.value) : undefined; }, o = { v: g('p-v', aPlata), c: g('p-c', aPlata), m: g('p-y', aPlata), mq: g('p-mq', aCant), u: g('p-u2', aCant), vp: g('p-vp', aPlata), i: g('p-i', aCant) }; for (const k in o) if (o[k] !== undefined) X.fm[k] = o[k]; for (const k of ['q', 'np']) { const e = $('#p-' + k); if (e) X.fm[k] = e.value.trim() === '' ? '' : aCant(e.value); } }
function pintaPres() {
  const f = X.fm, pr = X.pres, paq = !!pr, s = pr === 'suelto', cant = (id, l, v, ph = '0', nota = '') => campo(id, l, `<input id="${id}" data-i="margen" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${v === '' || v == null || v === 0 && id !== 'p-q' && id !== 'p-np' ? '' : cantTxt(v).replace('−', '-')}">`, nota), en = tiendas().length > 1 ? ' en ' + esc(tiendaN(tienda())) : '', cu = s ? 'cada unidad' : pr === 'paq' ? 'el paquete' : 'cada uno';
  const op = (v, t, d) => `<button class="opc${pr === v ? ' on' : ''}" data-a="pPres" data-v="${v}" aria-pressed="${pr === v}"><b>${t}</b><span>${d}</span></button>`;
  $('#p-pr').innerHTML = `<div class="campo"><span class="et">¿Cómo es este producto?</span>${seg('pPres', [['', 'Individual'], ['?', 'Paquete']], paq ? '?' : '')}</div>` + (paq ? `<div class="opcs">${op('suelto', 'Lo abro: vendo por unidad y por paquete', 'La app sabe cuántos hay cerrados y cuántas unidades quedan en el abierto.')}${op('paq', 'Solo vendo el paquete completo', 'No se vende por unidades sueltas.')}</div>` : '') + (pr === '?' ? '' : `
${paq ? cant('p-u2', s ? '¿Cuántas trae cada paquete?' : '¿Cuántas trae el paquete? (opcional)', f.u, 'Ej.: 12') : ''}
  <div class="col2">${campo('p-v', s ? 'Precio de cada unidad' : pr === 'paq' ? 'Precio del paquete' : 'Precio de venta', inPlata('p-v', f.v, 'margen'))}${s ? campo('p-vp', 'Precio del paquete completo', inPlata('p-vp', f.vp, 'margen')) + '</div><div class="col2">' : ''}${puede('costos') ? campo('p-c', s ? 'Te cuesta el paquete' : `Te cuesta ${cu}`, inPlata('p-c', f.c, 'margen')) : ''}</div>
  ${puede('costos') ? `<button class="bt w" data-a="pCalc">${ic('pct')}Añadir precio fijo o porcentaje</button>` : ''}
  <div class="col2">${campo('p-y', 'Precio al por mayor', inPlata('p-y', f.m, 'margen', 'Opcional'))}${cant('p-mq', `Desde cuántas ${pr === 'paq' ? 'paquetes' : 'unidades'}`.replace('cuántas paquetes', 'cuántos paquetes'), f.mq, 'Ej.: 12')}</div>
  <p class="tt sua" id="p-m"></p>
  ${s ? `<div class="col2">${cant('p-np', 'Paquetes cerrados' + en, f.np, '¿Cuántos?')}${cant('p-q', 'Unidades sueltas' + en, f.q, '¿Cuántas?')}</div><p class="sua">Si ya hay un paquete abierto, escribe cuántas unidades quedan en él, aunque no esté completo. Si no quedan paquetes cerrados, pon 0.</p>` : ''}<div class="col2">${s ? '' : cant('p-q', (pr === 'paq' ? 'Paquetes que tienes' : 'Cantidad') + en, f.q, '¿Cuántos?')}${cant('p-i', s ? 'Avisar cuando queden (unidades)' : 'Avisar cuando queden', f.i)}</div>`);
  I.margen();
}
I.margen = () => {
  if (!$('#p-m')) return; leeP(); const f = X.fm, s = X.pres === 'suelto', cu = s ? (f.u > 1 ? f.c / f.u : 0) : f.c, por = X.pres === 'paq' ? 'por paquete' : 'por unidad', l = [], g = (t, v) => { const d = v - cu; l.push(d < 0 ? `<span class="roj">Ojo: ${t} pierdes ${plata(-d)} ${por}.</span>` : `${t[0].toUpperCase() + t.slice(1)} ganas ${plata(d)} ${por} (${pct(d / v * 100)}).`); };
  if (s && f.u > 1) { const t = (f.np || 0) * f.u + (f.q || 0); if (f.np || f.q) l.push(`<b>En total hay ${cantTxt(t)} unidades.</b>`); if (f.v && !f.vp) l.push('Si no pones el precio del paquete, solo se vende por unidad.'); if (f.vp && f.v && f.vp > f.v * f.u) l.push('<span class="roj">Ojo: el paquete sale más caro que las unidades sueltas.</span>'); if (f.c && puede('costos')) l.push(`Cada unidad te cuesta ${plata(cu)}.`); }
  if (puede('costos') && cu) { if (f.v) g('al detal', f.v); if (f.m) g('al por mayor', f.m); if (s && f.vp && f.c) { const d = f.vp - f.c; l.push(d < 0 ? `<span class="roj">Ojo: en el paquete completo pierdes ${plata(-d)}.</span>` : `En el paquete completo ganas ${plata(d)} (${pct(d / f.vp * 100)}).`); } }
  if (f.m && f.v && f.m >= f.v) l.push('<span class="roj">El precio al por mayor debería ser menor que el normal.</span>');
  if (f.m && f.v && !f.mq) l.push('Sin cantidad, el precio al por mayor lo activas tú al cobrar.');
  $('#p-m').innerHTML = l.map(x => `<span>${x}</span>`).join(''); $('#p-m').hidden = !l.length;
};
A.pPres = v => {
  if (v === '?' && X.pres) return; if (v === X.pres) return; leeP(); const f = X.fm, de = X.ult || '', u = f.u;
  if (v !== '?' && v !== de) {
    if (de === 'paq' && v === 'suelto') { f.np = f.q === '' ? '' : (f.np || 0) + (f.q || 0); f.q = f.np === '' ? '' : 0; f.vp = f.v; f.v = 0; f.m = 0; }
    if (de === 'suelto' && v === 'paq') { f.q = f.np === '' && f.q === '' ? '' : (f.np || 0) + (u > 1 ? Math.floor((f.q || 0) / u) : 0); f.np = ''; f.v = f.vp || 0; f.m = 0; }
    if (de === 'suelto' && v === '') { f.q = f.np === '' && f.q === '' ? '' : (f.q || 0) + (f.np || 0) * (u || 0); f.np = ''; f.c = u > 1 ? Math.round(f.c / u) : f.c; }
    if (de === '' && v === 'suelto' && X.id) f.c = u > 1 ? f.c * u : 0;
    X.ult = v;
  }
  X.pres = v; pintaPres();
};
/* ---------- precio de venta = lo que cuesta + un valor fijo o un porcentaje ---------- */
IC.pct = 'M19 5L5 19M6.500 4a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM17.500 15a2.500 2.500 0 100 5 2.500 2.500 0 000-5z';
A.pCalc = () => { leeP(); if (X.pres === 'suelto' && !(X.fm.u > 1)) return avisoHoja('Escribe primero cuántas trae el paquete.'); abrir('calc'); };
H.calc = {
  pre: () => { const P = X, f = P.fm, s = P.pres === 'suelto', g = P.gan || ls.get('gan') || {}; X = { P, s, c: Math.round(s ? f.c / f.u : f.c), t: g.t === 'fijo' ? 'fijo' : 'pct', v: P.gan ? g.v || 0 : 0, red: !!g.red }; },
  t: () => 'Calcular el precio de venta',
  h: () => campo('k-c', X.s ? 'Lo que te cuesta cada unidad' : X.P.pres === 'paq' ? 'Lo que te cuesta el paquete' : 'Lo que te cuesta', inPlata('k-c', X.c, 'calc')) + `<div class="campo"><span class="et">¿Cuánto le añades?</span>${seg('kT', [['fijo', 'Precio fijo'], ['pct', 'Porcentaje']], X.t)}</div><div id="k-q"></div><div id="k-r"></div>` + sw('k-red', 'Redondear a múltiplos de $50', X.red, 'Para que sea fácil dar vueltas', 'calcR'),
  p: () => '<button class="bt p w" data-a="okCalc">Usar este precio</button>', ini: () => { pintaCalcV(); pintaCalc(); }
};
function pintaCalcV() {
  const p = X.t === 'pct'; $('#k-q').innerHTML = campo('k-v', p ? 'Porcentaje' : 'Precio fijo que le sumas', p ? `<div class="fila"><input id="k-v" class="g" data-i="calc" inputmode="decimal" autocomplete="off" placeholder="0" value="${X.v ? cantTxt(X.v) : ''}"><b style="font-size:22px">%</b></div>` : inPlata('k-v', X.v, 'calc')) + `<div class="sug">${(p ? [20, 30, 40, 50, 100] : [500, 1000, 2000, 5000]).map(v => `<button data-a="kV" data-v="${v}">${p ? v + '%' : plata(v)}</button>`).join('')}</div>`;
}
const calcPrecio = () => { const c = aPlata($('#k-c').value), v = X.t === 'pct' ? aCant($('#k-v').value) : aPlata($('#k-v').value), mas = X.t === 'pct' ? Math.round(c * v / 100) : v; let t = c + mas; if (X.red) t = Math.ceil(t / 50) * 50; return { c, v, mas, t, gana: t - c }; };
function pintaCalc() {
  const k = calcPrecio(); $('#k-r').innerHTML = `<div class="tt num"><div><span>Te cuesta</span><b>${plata(k.c)}</b></div><div><span>Le añades${X.t === 'pct' && k.v ? ` ${cantTxt(k.v)}%` : ''}</span><b>+${plata(k.mas)}</b></div>${k.t !== k.c + k.mas ? `<div><span>Redondeo</span><b>+${plata(k.t - k.c - k.mas)}</b></div>` : ''}<div class="T"><span>Se vende a</span><span id="k-t">${plata(k.t)}</span></div><div class="azu"><span>Ganas en cada ${X.P.pres === 'paq' ? 'paquete' : 'uno'}</span><b>${plata(k.gana)}</b></div></div>`;
}
I.calc = pintaCalc; Cambio.calcR = e => { X.red = e.checked; pintaCalc(); };
Object.assign(A, {
  kT: (v, b) => { if (v === X.t) return; X.t = v; X.v = 0; elegir(b); pintaCalcV(); pintaCalc(); }, kV: v => { $('#k-v').value = X.t === 'pct' ? v : miles(v); pintaCalc(); },
  okCalc: () => {
    const k = calcPrecio(), P = X.P, s = X.s; if (!k.c) return avisoHoja('Escribe cuánto te cuesta.'); if (!k.v) return avisoHoja(X.t === 'pct' ? 'Escribe el porcentaje.' : 'Escribe el precio fijo que le añades.');
    P.gan = { t: X.t, v: k.v, ...(X.red ? { red: true } : {}) }; ls.set('gan', P.gan); const cambia = k.c !== X.c; cerrar(); $('#p-v').value = miles(k.t); if (cambia) $('#p-c').value = miles(s ? Math.round(k.c * P.fm.u) : k.c); I.margen(); avisoHoja(`Precio de venta: ${plata(k.t)}. Ganas ${plata(k.gana)}.`);
  }
});

function pintaSpecs() {
  $('#p-es').innerHTML = X.specs.map((s, k) => `<div class="fila" style="margin-bottom:8px"><input id="sp-k${k}" data-i="spec" data-k="${k}" data-c="k" aria-label="Nombre de la especificación" placeholder="Nombre" style="width:38%" autocomplete="off" value="${esc(s.k)}"><input id="sp-v${k}" class="g" data-i="spec" data-k="${k}" data-c="v" aria-label="Valor" placeholder="${s.k === 'Dimensiones' ? 'Ej.: 21 x 28 cm' : 'Escribe aquí'}" autocomplete="off" value="${esc(s.v)}"><button data-a="spQuita" data-v="${k}" aria-label="Quitar" style="width:40px;height:44px;display:grid;place-items:center">${ic('x')}</button></div>`).join('') + `<div class="sug">${ESPECS.filter(e => !X.specs.some(s => s.k === e)).map(e => `<button data-a="spMas" data-v="${e}">+ ${e}</button>`).join('')}<button data-a="spMas" data-v="">+ Otra</button></div>`;
}
I.spec = e => { X.specs[e.dataset.k][e.dataset.c] = e.value; };
A.spMas = v => { X.specs.push({ k: v, v: '' }); pintaSpecs(); const k = X.specs.length - 1; $((v ? '#sp-v' : '#sp-k') + k).focus(); };
A.spQuita = v => { X.specs.splice(v, 1); pintaSpecs(); };
/* ---------- marcas ----------
   Lista: la de MARCAS o la que deje el negocio en Más, Agregar marcas (conf.marcas), más las que ya usan los productos.
   “offi esco” y “Offi-Esco” son la misma: se comparan sin tildes, espacios ni guiones, y queda como está en la lista. */
const MARCAS = ['Arcoíris', 'Benssini', 'Colbón', 'Discovery', 'Doricolor', 'Grafi', 'Grafitos', 'Keepermate', 'Kiut', 'Kores', 'Marfil', 'Mi Trencito', 'Norma', 'Offi-Esco', 'Paper Mate', 'Payasito', 'Pelikan', 'Primavera', 'Scribe', 'Sipega', 'Triz'];
const claveMa = s => norm(s).replace(/[^a-z0-9]/g, ''), ordenMa = l => l.sort((a, b) => a.localeCompare(b, 'es')), botonesMa = () => ordenMa([...(S.conf.marcas || MARCAS)]);
const marcas = () => { const m = new Map(); for (const x of [...botonesMa(), ...productos().map(p => p.marca)]) { const k = claveMa(x); if (k && !m.has(k)) m.set(k, x); } return ordenMa([...m.values()]); };
const marcaOk = t => { t = String(t || '').trim().replace(/\s+/g, ' '); const k = claveMa(t); return k && marcas().find(x => claveMa(x) === k) || t; };
const esBotonMa = t => botonesMa().some(x => claveMa(x) === claveMa(t));
// Nada de botones fijos: las marcas salen solo mientras se escribe, primero las que empiezan así.
function pintaMarcas() {
  const c = $('#p-ms'), i = $('#p-ma'); if (!c) return; const k = claveMa(i.value); if (!k || !puede('inventario')) return c.innerHTML = '';
  const t = marcas(), l = [...t.filter(x => claveMa(x).startsWith(k)), ...t.filter(x => { const y = claveMa(x); return !y.startsWith(k) && y.includes(k); })].filter(x => x !== i.value).slice(0, 8);
  c.innerHTML = l.map(x => `<button type="button" data-a="pMarca" data-v="${esc(x)}">${esc(x)}</button>`).join('');
}
A.pMarca = v => { const i = $('#p-ma'); i.value = v; i.blur(); $('#p-ms').innerHTML = ''; };
I.marcaP = () => pintaMarcas();
document.addEventListener('focusout', e => { if (e.target.id !== 'p-ma') return; e.target.value = marcaOk(e.target.value); setTimeout(() => { if (document.activeElement?.id !== 'p-ma' && $('#p-ms')) $('#p-ms').innerHTML = ''; }, 250); });
// Recibe una o varias separadas por coma o renglón, y devuelve las que de verdad se agregaron.
function ponBotones(t) {
  const l = botonesMa(), n = []; for (const x of String(t).split(/[,;\n]+/)) { const m = marcaOk(x).slice(0, 40), k = claveMa(m); if (!k || l.some(y => claveMa(y) === k)) continue; const f = m === m.toLowerCase() ? m.replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : m; l.push(f); n.push(f); }
  if (n.length) guardarConf({ marcas: ordenMa(l) }); return n;
}
H.marcas = {
  alta: true, t: () => 'Agregar marcas',
  h: () => `<p class="sua">Estas marcas te salen cuando vas escribiendo la marca de un producto.</p><div class="campo"><label for="ma-n">Marca nueva</label><div class="fila"><input id="ma-n" class="g" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Ej.: Faber-Castell"><button class="bt p" data-a="okMarca">Agregar</button></div><p class="sua">Si son varias, sepáralas con coma.</p></div><div class="campo"><span class="et" id="ma-t"></span><div class="sug mas" id="ma-l"></div></div><div class="campo" id="ma-o"></div>`,
  ini() { pintaListaMa(); $('#ma-n').addEventListener('keydown', e => { if (e.key === 'Enter') A.okMarca(); }); }
};
function pintaListaMa() {
  const l = botonesMa(), o = marcas().filter(x => !esBotonMa(x)); $('#ma-t').textContent = `Marcas guardadas (${l.length})`;
  $('#ma-l').innerHTML = l.map(x => `<span>${esc(x)}<button data-a="quitaMarca" data-v="${esc(x)}" aria-label="Quitar ${esc(x)}">${ic('x')}</button></span>`).join('') || '<p class="sua">No hay marcas. Agrega una.</p>';
  $('#ma-o').innerHTML = o.length ? `<p class="sua">También te salen las que ya usan tus productos: ${esc(o.join(', '))}.</p>` : ''; $('#ma-o').hidden = !o.length;
}
A.okMarca = () => { const i = $('#ma-n'), t = i.value.trim(); if (!t) { i.focus(); return avisoHoja('Escribe la marca.'); } const n = ponBotones(t); if (!n.length) return avisoHoja('Esa marca ya está.'); i.value = ''; pintaListaMa(); avisoHoja(n.length === 1 ? `${n[0]} quedó guardada.` : `Quedaron ${n.length} marcas nuevas.`); };
A.quitaMarca = v => { guardarConf({ marcas: botonesMa().filter(x => x !== v) }); pintaListaMa(); avisoHoja(marcas().includes(v) ? `Quité ${v} de la lista, pero sigue saliendo porque la usan tus productos.` : `Quité ${v}.`); };

/* ---------- duplicar ----------
   La copia lleva todo lo que se ve en la ficha, menos el código (es único) y la cantidad (es de cada producto). El original no se toca. */
IC.dup = 'M9 9h11v11H9zM5.500 15H4V4h11v1.500';
let dupDe = null;
const parecido = q => JSON.stringify([norm(q.n), claveMa(q.marca), q.foto || '', q.pres || '', q.paq || 0, q.specs || []]);
A.duplicar = () => {
  if (!X.id || !S.prods[X.id]) return; if (X.subiendo) return avisoHoja('Espera a que suba la foto.');
  leeP(); const { cod, f, ...p } = armaP(), id = X.id; cerrar(); dupDe = { ...p, cod: '', dup: id }; abrir('producto');
};

H.producto = {
  alta: true, t: id => id ? 'Producto' : X.dup ? 'Duplicar producto' : 'Nuevo producto', fin() { alCrear = null; },
  pre: id => { X = id ? { ...S.prods[id], id } : dupDe || { uni: 'und', catal: true, cod: codNuevo }; dupDe = null; X.codEsc = X.cod || ''; codNuevo = ''; X.pres ||= ''; X.ult = X.pres; X.fm = deProd(id, X); X.specs = (X.specs || []).map(s => ({ ...s })); },
  h: id => {
    const inv = puede('inventario'), us = categorias(), cs = [...new Set([...us, ...CATS])].filter(c => norm(c) !== 'otro').slice(0, Math.max(12, us.length)); return `${X.dup ? `<div class="tt cop"><b>Copia de ${esc(nomVenta(S.prods[X.dup]))}</b><span class="sua">Cambia lo que sea distinto: foto, nombre, marca, precio o todo. Falta poner cuántos hay y su código.</span></div>` : ''}<div class="foto" id="p-fo"></div><input type="file" id="p-ff" data-i="fotoP" accept="image/*" class="oculto" aria-label="Foto del producto">
  ${campo('p-n', 'Nombre', `<input id="p-n" autocomplete="off" placeholder="Ej.: Cuaderno argollado 100 hojas" value="${esc(X.n || '')}">`)}
  <div class="campo"><label for="p-ma">Marca (opcional)</label><input id="p-ma" data-i="marcaP" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" placeholder="Ej.: Norma" value="${esc(X.marca || '')}"><div class="sug" id="p-ms"></div></div>
  <div id="p-pr" style="display:grid;gap:14px"></div>
  <div class="campo"><span class="et">Especificaciones (opcional)</span><div id="p-es"></div></div>
  <div class="campo"><label for="p-k">Categoría</label><input id="p-k" autocomplete="off" autocapitalize="sentences" value="${esc(X.cat || '')}" placeholder="Ej.: Cuadernos">${inv ? `<div class="sug">${cs.map(c => `<button data-a="pCat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}<button class="nue" data-a="catNueva">${ic('add')}Otra</button></div><p class="sua" id="p-kn" hidden>Escribe la categoría arriba. Al guardar el producto te queda como opción para los demás.</p>` : ''}</div>
  <div class="campo"><label for="p-u">Ubicación en la tienda (opcional)</label><input id="p-u" data-i="ubiP" autocomplete="off" autocapitalize="sentences" placeholder="Ej.: Estante 2, cajón de arriba" value="${esc(X.ubi || '')}"><div class="sug" id="p-us"></div><div class="foto" id="p-uo"></div><input type="file" id="p-uf" data-i="fotoU" accept="image/*" class="oculto" aria-label="Foto del lugar"></div>
  <div class="campo"><label for="p-b">Código de barras (opcional)</label><div class="fila"><input id="p-b" class="g" data-i="codP" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Ej.: CUA-001" value="${esc(X.cod || '')}"><button class="bt" data-a="escanear" data-v="campo" aria-label="Escanear código">${ic('cod')}</button></div>${inv ? `<div class="sug"><button data-a="codPropio">Crear código propio</button><button data-a="guardaImprime">Guardar e imprimir etiqueta</button></div>` : ''}<p class="sua">Con letras, máximo 8 y sin ñ ni tildes. Si es de fábrica, escanéalo.</p><div class="tira" id="p-cv" style="margin-top:8px" hidden></div></div>
  ${campo('p-d', 'Descripción para el catálogo (opcional)', `<textarea id="p-d" rows="2">${esc(X.desc || '')}</textarea>`)}
  ${sw('p-g', 'Mostrar en el catálogo', X.catal !== false)}${sw('p-l', 'No contar inventario', X.libre, 'Para servicios como fotocopias o impresiones')}
  ${id && tiendas().length > 1 ? `<p class="sua">${tiendas().map(t => `${esc(t.n)}: ${cantTxt(stockDe(id, t.id))}`).join(', ')}</p>` : ''}${id ? `<details><summary>Ver entradas y salidas</summary>${kardex(id)}</details>${inv ? `<button class="bt r w" data-a="archivar" data-v="${esc(id)}">Eliminar producto</button>` : ''}` : ''}`;
  },
  p: id => puede('inventario') ? id ? `<div class="col2"><button class="bt" data-a="duplicar">${ic('dup')}Duplicar</button><button class="bt p" data-a="okProducto">Guardar</button></div>` : `<button class="bt p w" data-a="okProducto">${X.dup ? 'Guardar copia' : 'Guardar producto'}</button>` : '<button class="bt w" data-a="cerrar">Cerrar</button>',
  ini() { pintaFotoP(); pintaUbi(); pintaLugares(); pintaPres(); pintaSpecs(); if (X.cod) verCodigo(); else camSola(pila.at(-1).d); if (!puede('inventario')) $$('.hc input,.hc select,.hc textarea,.hc button:not(.zoom)', pila.at(-1).d).forEach(e => e.disabled = true); }
};
// Otra: deja escribir una categoría propia. Las opciones salen de los productos, así que la nueva aparece sola al guardar.
A.catNueva = () => { const i = $('#p-k'); i.value = ''; i.placeholder = 'Escribe la categoría nueva'; $('#p-kn').hidden = false; i.focus(); };
A.pCat = v => { $('#p-k').value = v; $('#p-kn').hidden = true; };
const catOk = t => { t = String(t || '').trim().replace(/\s+/g, ' '); return t && ([...categorias(), ...CATS].find(c => norm(c) === norm(t)) || t[0].toUpperCase() + t.slice(1)); };
// Lo que hay escrito en la ficha, ya listo para guardar.
function armaP() {
  const f = X.fm, s = X.pres === 'suelto', pc = $('#p-c') ? (s ? Math.round(f.c / (f.u || 1) * 100) / 100 : f.c) : X.pc || 0;
  return { n: $('#p-n').value.trim(), marca: marcaOk($('#p-ma').value), pv: f.v, pm: f.m, mq: f.m ? f.mq : 0, pc, pres: X.pres, paq: X.pres ? f.u || 0 : 0, ...(s && f.vp ? { pvp: f.vp } : {}), specs: X.specs.map(x => ({ k: x.k.trim(), v: x.v.trim() })).filter(x => x.v), cat: catOk($('#p-k').value), ...(ubiOk($('#p-u').value) ? { ubi: ubiOk($('#p-u').value) } : {}), ...(X.ubf ? { ubf: X.ubf } : {}), cod: $('#p-b').value.trim(), min: f.i || 0, uni: X.pres === 'paq' ? 'paquete' : X.pres || !X.uni || X.uni === 'paquete' ? 'und' : X.uni, desc: $('#p-d').value.trim(), foto: X.foto || '', ...(X.foto && X.enc ? { enc: X.enc } : {}), catal: $('#p-g').checked, libre: $('#p-l').checked, f: X.f || ahora(), ...(X.gan ? { gan: X.gan } : {}) };
}
A.okProducto = () => {
  leeP(); const f = X.fm, s = X.pres === 'suelto', n = $('#p-n').value.trim();
  if (!n) return avisoHoja('Escribe el nombre.'); if (X.pres === '?') return avisoHoja('Elige si vendes por unidad o el paquete completo.'); if (s && !(f.u >= 2)) { $('#p-u2').focus(); return avisoHoja('Escribe cuántas unidades trae cada paquete.'); }
  if (X.subiendo) return avisoHoja('Espera a que suba la foto.');
  const cod = $('#p-b').value.trim(), rep = cod && productos().find(p => p.cod && mismoCod(p.cod, cod) && p.id !== X.id), ac = alCrear; if (rep) return avisoHoja(`Ese código ya es de ${rep.n}.`); if (cod && cod !== X.codEsc && limpiaCod(cod) !== cod) return avisoHoja('El código con letras lleva máximo 8, sin ñ ni tildes.');
  const id = X.id || uid(), nuevo = !X.id, act = nuevo ? 0 : stockDe(id, tienda()), vacio = f.q === '' && (!s || f.np === ''), meta = vacio ? act : (f.q || 0) + (s ? (f.np || 0) * f.u : 0), dif = Math.round((meta - act) * 1000) / 1000;
  if (X.dup && !X.dupOk && S.prods[X.dup] && parecido(armaP()) === parecido(S.prods[X.dup])) { X.dupOk = true; const e = $('#p-n'); e.focus(); e.scrollIntoView({ block: 'center' }); return avisoHoja('Todavía es igual al original. Cambia el nombre, la marca o la foto. Si quieres dos iguales, toca Guardar otra vez.', 8000); }
  const falta = vacio && !$('#p-l').checked && (nuevo || porContar({ id, ...S.prods[id] }));
  if (falta && !X.sinC) { const q = $(s ? '#p-np' : '#p-q'); X.sinC = true; q.focus(); q.scrollIntoView({ block: 'center' }); return avisoHoja('¿Cuántos hay? Escribe la cantidad. Si todavía no sabes, toca Guardar otra vez.', 8000); }
  const p = armaP(), copia = !!X.dup;
  guardar('productos', id, p);
  if (dif || !vacio && !S.cont[id] && !p.libre) guardarRec({ t: 'ajuste', f: ahora(), s: tienda(), motivo: nuevo ? 'Inventario inicial' : 'Corrección a mano', items: [{ p: id, n: nomVenta(p), q: dif }], an: false });
  clave = ''; cerrar(); if (nuevo && ac && ac.ctx !== 'inv' && cod) codigoEn(ac.ctx, cod);
  avisoHoja(s && !vacio ? `Guardado: ${partes(p, meta)[0]} ${partes(p, meta)[0] === 1 ? 'paquete cerrado' : 'paquetes cerrados'} y ${cantTxt(partes(p, meta)[1])} sueltas.` : copia ? 'Copia guardada.' : nuevo ? 'Producto agregado.' : 'Producto guardado.'); return id;
};

/* ---------- productos sin precio ----------
   Al traer una lista larga pueden quedar productos sin precio. No se dejan vender en $0: se pide el precio y queda guardado. */
const sinPrecio = () => productos().filter(p => !p.pv), pTxt = p => p.pv ? plata(p.pv) : 'Sin precio', faltaPrecio = (c, p) => !p.pv && !(c.may && p.pm);
const avisoPrecios = n => `<div class="avr" style="margin:12px 0 14px"><b>${n === 1 ? 'A 1 producto le falta el precio' : `A ${n} productos les falta el precio`}</b><span>Ponlos todos aquí, o de a uno cuando los vendas.</span><button class="bt" data-a="abrir" data-v="precios">Poner precios</button></div>`;
// Si va a vender algo que la app no sabe cuántos hay (o dice que ya no queda), se pregunta una vez: 8 menos 1 deben quedar 7, no -1.
const sinPreguntar = new Set(), faltaCant = (c, p) => !p.libre && !c.edit && puede('inventario') && !sinPreguntar.has(p.id) && stockDe(p.id, tienda()) <= 0 && !c.items.some(i => i.p === p.id);
H.precio = {
  t: a => a.pr && a.ca ? 'Faltan datos' : a.pr ? 'Falta el precio' : '¿Cuántos hay?',
  h: a => { const p = S.prods[a.id], g = puede('inventario'), n = `<b>${esc(nomVenta(p))}</b>`; return `<p>${a.pr ? `${n} todavía no tiene precio.` : S.cont[a.id] ? `La app dice que ya no queda ${n}.` : `Todavía no has escrito cuántos hay de ${n}.`}</p>${a.pr ? campo('pp-v', '¿A cómo lo vendes?', inPlata('pp-v')) + (g && puede('costos') ? campo('pp-c', 'Lo que te cuesta (opcional)', inPlata('pp-c', p.pc)) : '') : ''}${a.ca && partes(p, 0) ? `<div class="col2">${campo('pp-np', 'Paquetes cerrados', '<input id="pp-np" inputmode="decimal" autocomplete="off" placeholder="0">')}${campo('pp-q', 'Unidades sueltas', '<input id="pp-q" inputmode="decimal" autocomplete="off" placeholder="0">')}</div><p class="sua">Cuenta también lo que vas a vender.</p>` : a.ca ? campo('pp-q', `¿Cuántos tienes${tiendas().length > 1 ? ' en ' + esc(tiendaN(tienda())) : ''}, contando el que vas a vender?`, '<input id="pp-q" inputmode="decimal" autocomplete="off" placeholder="Ej.: 8">', 'Si escribes 8 y vendes 1, quedan 7.') : ''}<p class="sua">${g ? 'Queda guardado para las próximas ventas.' : 'Es solo para esta venta.'}</p>`; },
  p: a => `<div style="display:grid;gap:8px"><button class="bt p w" data-a="okPrecio">Agregar a la venta</button>${a.ca ? '<button class="bt w" data-a="okPrecio" data-v="sin">Vender sin contar</button>' : ''}</div>`
};
A.okPrecio = m => {
  const { id, c, pr, ca } = pila.at(-1).arg, v = pr ? aPlata($('#pp-v').value) : 0, k = $('#pp-c') ? aPlata($('#pp-c').value) : null, p = S.prods[id], q = ca && m !== 'sin' ? aCant($('#pp-q').value) + ($('#pp-np') ? aCant($('#pp-np').value) * p.paq : 0) : 0;
  if (pr && !v) { $('#pp-v').focus(); return avisoHoja('Escribe el precio.'); } if (ca && m !== 'sin' && !(q > 0)) { $('#pp-q').focus(); return avisoHoja('Escribe cuántos hay, o toca Vender sin contar.'); }
  if (ca) { if (q) guardarRec({ t: 'ajuste', f: ahora(), s: tienda(), motivo: 'Conteo al vender', items: [{ p: id, n: nomVenta(p), q: Math.round((q - stockDe(id, tienda())) * 1000) / 1000 }], an: false }); else sinPreguntar.add(id); }
  if (puede('inventario')) { if (pr) guardar('productos', id, { ...S.prods[id], pv: v, ...(k == null ? {} : { pc: k }) }); cerrar(); ponerEnCarro(c, id); } else { cerrar(); c.items.push({ p: id, n: nomVenta(p), q: 1, v, c: p.pc || 0, man: true }); }
  trasCarro(c);
};
const trasCarro = c => { if ($('#cb-b')) { $('#cb-b').value = ''; $('#cb-bs').innerHTML = ''; pintaLineas(); pintaTotal(); } if (c === C) guardaC(); if (U.tab === 'vender') V.vender.pinta(); pintaCarro(); };
// Se vende por unidad y por paquete: se pregunta cuál, diciendo cuántos hay cerrados y cuántas unidades quedan en el abierto.
H.vende = {
  t: a => esc(nomVenta(S.prods[a.id])),
  h: ({ id, c }) => {
    const p = { id, ...S.prods[id] }, sc = porContar(p) || sinPreguntar.has(id), u = Math.max(0, stockDe(id, tienda()) - c.items.filter(i => i.p === id).reduce((a, i) => a + unds(i), 0)), [k, l] = partes(p, u), n = (x, a, b) => `<b>${cantTxt(x)} ${x === 1 ? a : b}</b>`, pq = n(k, 'paquete cerrado', 'paquetes cerrados');
    const op = (f, t, v, d, no) => `<button class="opc vd" data-a="vendeF" data-v="${f}"${no ? ' disabled' : ''}><b>${t}<i>${plata(v)}</i></b><span>${d}</span></button>`;
    return `<p>${sc ? 'Todavía no está contado cuántos hay.' : k && l ? `Hay ${pq} y ${n(l, 'unidad', 'unidades')} en el que está abierto.` : k ? `Hay ${pq}. Ninguno está abierto.` : l ? `<b class="roj">Paquetes agotados</b>, pero ${l === 1 ? 'queda' : 'quedan'} ${n(l, 'unidad', 'unidades')} en el que está abierto.` : 'Ya no queda, o ya lo agregaste todo a esta venta.'}</p><div class="opcs">${op('u', 'Una unidad', p.pv, sc ? 'Suelta' : l ? `${l === 1 ? 'Queda 1 suelta' : `Quedan ${cantTxt(l)} sueltas`}` : k ? 'Se abre un paquete nuevo' : 'Agotado', !sc && !u)}${op('p', `Paquete completo x${cantTxt(p.paq)}`, p.pvp, sc ? 'Cerrado' : k ? (k === 1 ? 'Queda 1' : `Quedan ${k}`) : l ? 'Agotado: el que está abierto no está completo' : 'Agotado', !sc && !k)}</div>${puede('inventario') ? `<button class="bt w" data-a="corrigeC" data-v="${esc(id)}">Corregir cuántos hay</button>` : ''}`;
  },
  p: () => '<button class="bt w" data-a="cerrar">Cancelar</button>'
};
A.vendeF = f => { const { id, c } = pila.at(-1).arg; cerrar(); ponerEnCarro(c, id, f); trasCarro(c); };
A.corrigeC = v => { cerrar(); abrir('producto', v); $('#p-np')?.scrollIntoView({ block: 'center' }); };
A.contarF = () => abrir('conteo', { items: productos().filter(porContar).map(p => lineaX(p, null, 'conteo')) });
H.precios = {
  alta: true, t: () => 'Poner precios', pre: () => { X = { ids: sinPrecio().map(p => p.id), cat: '', q: '', por: {} }; }, fin: () => guardaPrecios(),
  h: () => `<p class="sua">Escribe el precio y sigue con el otro. Se guarda solo.</p>${conX(`<input type="search" id="pr-q" data-i="prQ" placeholder="Buscar" aria-label="Buscar producto sin precio" autocomplete="off">`)}<div class="chips" id="pr-k"></div><div id="pr-l"></div>`, p: () => '<button class="bt p w" data-a="cerrar">Listo</button>', ini: () => pintaPrecios()
};
function pintaPrecios() {
  const l = X.ids.filter(id => S.prods[id] && !S.prods[id].arch).map(id => ({ id, ...S.prods[id] })), cs = [...new Set(l.map(p => p.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), v = buscaProd(X.q, l).filter(p => !X.cat || p.cat === X.cat), cos = puede('costos');
  $('#pr-k').innerHTML = cs.length > 1 ? chips('prCat', [['', 'Todo'], ...cs.map(c => [c, c])], X.cat) : ''; $('#pr-k').hidden = cs.length < 2;
  $('#pr-l').innerHTML = v.map(p => `<div class="prc"><b>${esc(nomVenta(p))}</b><span class="sua">${porContar(p) ? 'Sin contar' : 'Hay ' + hayCorto(p, stockDe(p.id, tienda()))}<i class="azu" id="prk-${esc(p.id)}">${p.pv ? ' · Guardado' : ''}</i></span><div class="${cos ? 'col2' : ''}">${campo('prv-' + p.id, 'Precio de venta', inPlata('prv-' + p.id, p.pv, 'prV'))}${cos ? campo('prc-' + p.id, 'Te cuesta', inPlata('prc-' + p.id, p.pc, 'prV', 'Opcional')) : ''}</div></div>`).join('') || `<p class="sua" style="padding:14px 0">${l.length ? 'No hay productos así.' : 'Listo, todos tienen precio.'}</p>`;
}
let espPrecio = 0;
function guardaPrecios() { clearTimeout(espPrecio); const por = X.por || {}; X.por = {}; for (const id in por) { const p = S.prods[id], n = { ...p, ...por[id] }; if (!p || n.pv === p.pv && n.pc === (p.pc || 0)) continue; guardar('productos', id, n); const k = $('#prk-' + id); if (k) k.textContent = n.pv ? ' · Guardado' : ''; } }
I.prV = e => { const id = e.id.slice(4); (X.por[id] ||= {})[e.id.startsWith('prv') ? 'pv' : 'pc'] = aPlata(e.value); clearTimeout(espPrecio); espPrecio = setTimeout(guardaPrecios, 700); };
I.prQ = e => { guardaPrecios(); X.q = e.value; pintaPrecios(); }; A.prCat = v => { guardaPrecios(); X.cat = v; pintaPrecios(); };
