'use strict';
/* ¿Cuándo llegó?: la fecha y las cuentas de cada compra de un producto, y la campanita de notificaciones.
   Nada de esto se guarda aparte: se calcula con los registros. La primera compra es la del día en que se creó el producto.
   Una compra nueva es un registro {t:'compra'} o {t:'ajuste', motivo:'Llegó mercancía'} con nu:true en el artículo; c0 y v0 son el costo y el precio que tenía antes.
   Se vende primero lo más viejo. lle, mes (en el producto) y fl, mes (en el artículo) son la fecha y los meses de aviso cambiados a mano. */

IC.reloj = 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3.500 2'; IC.campana = 'M5.500 17.500V11a6.500 6.500 0 0113 0v6.500zM3.500 17.500h17M10 21h4';
const mesesG = () => S.conf.meses || 6, mesesTxt = n => n === 1 ? '1 mes' : `${n} meses`;
const masMeses = (s, n) => { const d = deIso(s), x = new Date(d.getFullYear(), d.getMonth() + n, 1), u = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(d.getDate(), u)); return isoDe(x); };
const fechaAno = s => `${fechaCorta(s)} ${s.slice(0, 4)}`;
const ORD = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima'], compraN = k => ORD[k] ? ORD[k] + ' compra' : `Compra ${k + 1}`;
const red3 = n => Math.round(n * 1000) / 1000;

/* ---------- cuentas de cada compra ---------- */
function calcLotes() {
  const o = {}, nuevo = x => ({ q: 0, rem: 0, ven: 0, plata: 0, ...x });
  for (const id in S.prods) { const p = S.prods[id]; if (p && !p.arch) o[id] = { l: [nuevo({ f: p.lle || p.f || hoy(), mes: p.mes || 0 })], falta: 0 }; }
  const entra = (x, u, q) => { const d = Math.min(x.falta, q); x.falta = red3(x.falta - d); u.rem = red3(u.rem + q - d); };
  const sale = (x, q, v) => { for (const u of x.l) { const t = Math.min(u.rem, q); if (t > 0) { u.rem = red3(u.rem - t); q = red3(q - t); if (v != null) { u.ven = red3(u.ven + t); u.plata += t * v; } } } if (q > 0) { x.falta = red3(x.falta + q); if (v != null) { const u = x.l.at(-1); u.ven = red3(u.ven + q); u.plata += q * v; } } };
  for (let k = S.recs.length - 1; k >= 0; k--) {
    const r = S.recs[k]; if (r.an || !r.items || !/^(venta|compra|ajuste)$/.test(r.t)) continue;
    r.items.forEach((i, n) => {
      const x = o[i.p]; if (!x) return; let u = x.l.at(-1);
      if (r.t === 'venta') return sale(x, unds(i), i.v / (i.pk || 1));
      if (r.t === 'compra' || i.nu) {
        const d = { f: i.fl || r.f, mes: i.mes || 0, r: r.id, k: n, prov: r.cliN || '', c: i.c || 0, c0: i.c0, v0: i.v0, q: i.q };
        if (x.l.length === 1 && !u.q && !u.ven) Object.assign(u, d); else x.l.push(u = nuevo(d)); // si se creó sin cantidad, esta es la primera
        return entra(x, u, i.q);
      }
      if (i.q > 0) { if (!u.r) u.q = red3(u.q + i.q); entra(x, u, i.q); } else sale(x, -i.q);
    });
  }
  for (const id in o) { // costo y precio de cada compra: la última usa los del producto; las otras, los que tenía al llegar la siguiente
    const p = S.prods[id], l = o[id].l; l.forEach((u, k) => { const s = l[k + 1]; u.costo = s ? u.c || (s.c0 ?? p.pc) || 0 : p.pc || u.c || 0; u.precio = s ? s.v0 ?? p.pv ?? 0 : p.pv || 0; u.n = k; u.id = id; u.meses = u.mes || mesesG(); u.cumple = masMeses(u.f, u.meses); });
  }
  return o;
}
const lotesDe = id => (S.lotes ||= calcLotes())[id]?.l || [];
// Lo que cuesta la unidad que se está vendiendo: sale primero la compra más vieja que todavía tiene.
const costoAhora = id => { const l = lotesDe(id), u = l.length > 1 && l.find(x => x.rem > 0); return u && u.costo || S.prods[id]?.pc || 0; };
const cuTxt = (p, q) => partes(p, q) ? hayCorto(p, q) : cantTxt(q);
const llegaron = u => u.r ? u.q : red3(u.rem + u.ven);

/* ---------- dentro del producto: una pestaña por compra ---------- */
function pintaLotes() {
  const e = $('#p-lo'), p = { id: X.id, ...S.prods[X.id] }; if (!e) return; e.hidden = !!p.libre; if (p.libre) return;
  const l = lotesDe(X.id), k = Math.min(X.lo ?? l.length - 1, l.length - 1), u = l[k], sc = porContar(p), varias = l.length > 1, inv = puede('inventario'), cos = puede('costos'), fi = (a, b, c = '') => b ? `<div${c ? ` class="${c}"` : ''}><span>${a}</span><b style="text-align:right">${b}</b></div>` : '', ya = u.cumple <= hoy();
  e.innerHTML = `<div class="tt num lo">${varias ? `<div class="chips">${chips('loteV', l.map((_, i) => [String(i), compraN(i)]), String(k))}</div>` : ''}${fi('Llegó', fechaAno(u.f))}${fi('Proveedor', esc(u.prov))}${varias ? fi('Llegaron', cuTxt(p, llegaron(u))) + (cos ? fi(p.pres === 'suelto' ? 'Costo de cada unidad' : 'Te costó cada uno', u.costo ? plata(u.costo) : '') : '') + fi('Precio de venta', u.precio ? plata(u.precio) : '') : ''}${fi('Vendidos', u.ven ? `${cantTxt(u.ven)}, por ${plata(u.plata)}` : varias ? 'Ninguno todavía' : '')}${varias && cos && u.costo && u.ven ? fi('Ganancia', plata(u.plata - u.ven * u.costo)) : ''}${varias || !sc ? fi('Quedan', sc && k === l.length - 1 ? 'Sin contar' : u.rem ? cuTxt(p, u.rem) : 'Se acabó') : ''}${fi(ya ? 'Cumplió ' + mesesTxt(u.meses) : 'Te aviso a los ' + mesesTxt(u.meses), fechaAno(u.cumple), ya && (u.rem || sc) ? 'roj' : '')}${inv ? `<div class="lob"><button class="bt a" data-a="llego">${ic('add')}Llegó más mercancía</button><button class="bt" data-a="loteEd" data-v="${k}">Cambiar fecha</button></div>` : ''}</div>`;
  const on = $('.chips .on', e); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 20;
}
const huellaP = () => { leeP(); const { f, lle, mes, ...p } = armaP(); return JSON.stringify([p, X.fm]); };
Object.assign(A, {
  loteV: v => { X.lo = +v; pintaLotes(); }, loteEd: v => abrir('lote', { id: X.id, k: +v }),
  llego: () => huellaP() !== X.ini ? avisoHoja('Primero guarda los cambios que hiciste en este producto.', 4500) : abrir('llego', { id: X.id })
});
const opMeses = v => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map(n => `<option value="${n}"${n === v ? ' selected' : ''}>${mesesTxt(n)}</option>`).join('');
H.lote = {
  t: a => lotesDe(a.id).length > 1 ? compraN(a.k) : '¿Cuándo llegó?',
  h: a => { const u = lotesDe(a.id)[a.k]; return `<p><b>${esc(nomVenta(S.prods[a.id]))}</b></p>` + campo('lo-f', 'Fecha en que llegó', `<input type="date" id="lo-f" max="${hoy()}" value="${u.f.slice(0, 10)}">`) + campo('lo-m', 'Avisarme cuando cumpla', `<select id="lo-m"><option value="0">Como todos (${mesesTxt(mesesG())})</option>${opMeses(u.mes)}</select>`); },
  p: () => '<button class="bt p w" data-a="okLote">Guardar</button>'
};
A.okLote = () => {
  const { id, k } = pila.at(-1).arg, u = lotesDe(id)[k], d = $('#lo-f').value, mes = +$('#lo-m').value; if (!d) return avisoHoja('Elige la fecha.'); if (d > hoy()) return avisoHoja('Esa fecha todavía no llega.');
  const f = d === u.f.slice(0, 10) ? u.f : d + 'T12:00:00', pon = (o, c) => { o = { ...o }; if (f !== u.f) o[c] = f; if (mes) o.mes = mes; else delete o.mes; return o; };
  if (u.r) { const r = S.rec[u.r]; guardar('movs', u.r, { ...r, items: r.items.map((i, n) => n === u.k ? pon(i, 'fl') : i) }); } else guardar('productos', id, pon(S.prods[id], 'lle'));
  cerrar(); if ($('#p-lo')) pintaLotes(); avisoHoja('Guardado.');
};

/* ---------- llegó más mercancía de un producto que ya está ---------- */
H.llego = {
  pre: a => { X = { id: a.id, m: 'Efectivo', a }; }, t: () => 'Llegó más mercancía',
  h: a => {
    const p = { id: a.id, ...S.prods[a.id] }, s = p.pres === 'suelto' && p.paq > 1, sc = porContar(p), num = (id, v, ph) => `<input id="${id}" data-i="llegoQ" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${v ? cantTxt(v) : ''}">`, cos = puede('costos');
    return `<p><b>${esc(nomVenta(p))}</b><br><span class="sua">${sc ? 'Todavía no está contado.' : `Ahora hay ${cuTxt(p, stockDe(p.id, tienda()))}.`} Queda guardada la compra anterior y esta, cada una con su fecha.</span></p>${sc ? campo('ll-an', '¿Cuántos tenías antes de que llegara?', num('ll-an', 0, '0'), s ? 'Cuéntalos en unidades. Si no quedaba nada, déjalo en 0.' : 'Si no quedaba nada, déjalo en 0.') : ''}
    ${s ? `<div class="col2">${campo('ll-np', `Paquetes de ${cantTxt(p.paq)} que llegaron`, num('ll-np', a.np, '0'))}${campo('ll-q', 'Unidades sueltas', num('ll-q', a.q, '0'))}</div>` : campo('ll-q', p.pres === 'paq' ? '¿Cuántos paquetes llegaron?' : '¿Cuántos llegaron?', num('ll-q', a.q, 'Ej.: 12'))}
    <div class="col2">${campo('ll-v', s ? 'Precio de cada unidad' : 'Lo vendes a', inPlata('ll-v', a.v || p.pv))}${s ? campo('ll-vp', 'Precio del paquete', inPlata('ll-vp', a.vp || p.pvp)) + '</div><div class="col2">' : ''}${cos ? campo('ll-c', s ? 'Te costó cada paquete' : 'Te costó cada uno', inPlata('ll-c', a.c || Math.round((p.pc || 0) * (s ? p.paq : 1)), 'llegoQ')) : ''}</div>
    ${campoPersona('x-p', 'Proveedor (opcional)', '')}${campoFecha('x-f')}${cos ? sw('ll-pg', 'Anotar lo que pagué', false, 'Lo resta en Balance, como una compra', 'llegoPg') + '<div id="ll-pa" style="display:grid;gap:14px" hidden></div>' : ''}<p class="tt sua num" id="ll-t" hidden></p>`;
  },
  p: () => '<button class="bt p w" data-a="okLlego">Guardar y sumar al inventario</button>', ini: () => I.llegoQ()
};
const leeLlego = () => { const p = S.prods[X.id], s = p.pres === 'suelto' && p.paq > 1, g = id => aCant($('#' + id)?.value), np = s ? g('ll-np') : 0, q = red3(np * (p.paq || 0) * s + g('ll-q')), c = $('#ll-c') ? aPlata($('#ll-c').value) : Math.round((p.pc || 0) * (s ? p.paq : 1)); return { p, s, q, an: g('ll-an'), c: s ? Math.round(c / p.paq * 100) / 100 : c, total: Math.round(s ? q * c / p.paq : q * c), v: aPlata($('#ll-v').value), vp: s ? aPlata($('#ll-vp').value) : 0 }; };
I.llegoQ = () => { const e = $('#ll-t'), x = leeLlego(), p = { id: X.id, ...x.p }; e.hidden = !x.q; e.innerHTML = `<span>Van a quedar <b>${cuTxt(p, red3((porContar(p) ? x.an : stockDe(X.id, tienda())) + x.q))}</b>.${x.total ? ` Esta compra costó ${plata(x.total)}.` : ''}</span>`; };
Cambio.llegoPg = e => { const d = $('#ll-pa'); d.hidden = !e.checked; d.innerHTML = e.checked ? pagoSale(X) : ''; };
A.okLlego = async () => {
  const { p, s, q, an, c, total, v, vp } = leeLlego(), id = X.id, paga = $('#ll-pg')?.checked; if (!(q > 0)) { $(s ? '#ll-np' : '#ll-q').focus(); return avisoHoja('Escribe cuántos llegaron.'); }
  if (paga && !total) { $('#ll-c').focus(); return avisoHoja('Escribe cuánto te costó.'); } if (paga && X.m === 'Lo debo' && !$('#x-p').value.trim()) return avisoHoja('Escribe a quién le debes.');
  const f = leeFecha('x-f'), pago = paga ? pagoDe(total) : null, sc = porContar({ id, ...p }), hay = stockDe(id, tienda()), per = await personaDe($('#x-p').value, '', 'proveedor');
  if (sc) { const d = new Date(f); d.setSeconds(d.getSeconds() - 1); guardarRec({ t: 'ajuste', f: `${isoDe(d)}T${dd(d.getHours())}:${dd(d.getMinutes())}:${dd(d.getSeconds())}`, s: tienda(), motivo: 'Conteo antes de una compra', items: [{ p: id, n: nomVenta(p), q: red3(an - hay) }], an: false }); }
  const items = [{ p: id, n: nomVenta(p), q, c, nu: true, c0: p.pc || 0, v0: p.pv || 0 }], quien = { ven: yo()?.id || '', venN: yo()?.n || '' };
  guardarRec(pago ? { t: 'compra', f, items, total, ...pago, ...per, ...quien, s: tienda(), an: false } : { t: 'ajuste', f, motivo: 'Llegó mercancía', items, ...per, ...quien, s: tienda(), an: false });
  const n = { ...S.prods[id], pv: v || p.pv || 0, pc: c || p.pc || 0, ...(s && vp ? { pvp: vp } : {}) }; if (n.pv !== p.pv || n.pc !== p.pc || n.pvp !== p.pvp) guardar('productos', id, n);
  cerrar(); if (pila.at(-1)?.nom === 'producto' && X.id === id) { cerrar(); abrir('producto', id); } avisoHoja(`Listo. Ahora hay ${cuTxt({ id, ...n }, stockDe(id, tienda()))} y quedó la fecha de esta compra.`, 4500);
};
// Al crear un producto que ya existe se ofrece sumarle la mercancía al que está.
H.yaesta = {
  t: () => 'Ya tienes este producto', h: a => { const p = { id: a.id, ...S.prods[a.id] }; return `<div class="mv" style="border:0">${mini(p)}<span><b>${esc(nomVenta(p))}</b><span class="sua">${esc([pTxt(p), porContar(p) ? 'sin contar' : 'hay ' + cuTxt(p, stockDe(p.id, tienda()))].join(' · '))}</span></span></div><p>${a.cod ? 'Ese código ya es de este producto. ' : ''}Si es mercancía nueva del mismo, súmala aquí: quedan las dos fechas y no se repite en tu inventario.</p>`; },
  p: a => `<button class="bt p w" data-a="sumaYa">Sumarla al que ya tengo</button>${a.cod ? '<button class="bt w" data-a="cerrar">Volver</button>' : '<button class="bt w" data-a="otroYa">Es otro distinto, crearlo aparte</button>'}`
};
Object.assign(A, { sumaYa: () => { const a = pila.at(-1).arg; cerrar(); cerrar(); abrir('llego', a); }, otroYa: () => { cerrar(); X.yaOk = true; A.okProducto(); } });

/* ---------- Más, ¿Cuándo llegó? ---------- */
const LL = { q: '', v: '', tope: 60 };
const todosLotes = () => productos().filter(p => !p.libre).flatMap(p => lotesDe(p.id).map(u => ({ ...u, p, queda: u.rem > 0 || porContar(p) })));
const yaCumplio = u => u.queda && u.cumple <= hoy();
H.llegadas = {
  alta: true, viva: true, pre: v => { Object.assign(LL, { q: '', v: v || '', tope: 60 }); }, t: () => '¿Cuándo llegó?',
  h: () => `<p class="sua">Aquí queda la fecha en que entró cada producto. Cuando cumpla el tiempo y todavía te quede, te sale en la campanita.</p>${campo('ll-m', 'Avisarme cuando cumpla', `<select id="ll-m" data-i="mesesG">${opMeses(mesesG())}</select>`, 'Sirve para todos. En cada producto puedes poner otro tiempo.')}${conX(`<input type="search" id="ll-b" data-i="llBusca" placeholder="Buscar producto" aria-label="Buscar producto" autocomplete="off" value="${esc(LL.q)}">`)}<div class="chips" id="ll-k"></div><div id="ll-l"></div>`, ini: () => pintaLlegadas()
};
function pintaLlegadas() {
  if (!$('#ll-l')) return; const t = todosLotes(), cu = t.filter(yaCumplio), va = t.filter(u => lotesDe(u.id).length > 1), ok = new Set(buscaProd(LL.q).map(p => p.id));
  $('#ll-k').innerHTML = chips('llVer', [['', `Todas (${t.length})`], ['ya', `Ya cumplieron (${cu.length})`], ['va', `Con varias compras (${new Set(va.map(u => u.id)).size})`]], LL.v);
  const l = (LL.v === 'ya' ? cu : LL.v === 'va' ? va : t).filter(u => ok.has(u.id)).sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : a.p.n.localeCompare(b.p.n, 'es')), por = porDia(l), dias = porDia(l.slice(0, LL.tope));
  $('#ll-l').innerHTML = Object.entries(dias).map(([d, x]) => `<div class="dia"><span>${fechaAno(d)}</span><span class="num">${por[d].length} ${por[d].length === 1 ? 'producto' : 'productos'}</span></div>${x.map(u => `<button class="mv" data-a="abrir" data-v="producto" data-id="${esc(u.id)}">${mini(u.p)}<span><b>${esc(nomP(u.p))}</b><span class="sua">${lotesDe(u.id).length > 1 ? compraN(u.n) + ' · ' : ''}${porContar(u.p) && !u.rem ? 'Sin contar' : u.rem ? `${u.rem === 1 ? 'Queda' : 'Quedan'} ${cuTxt(u.p, u.rem)}` : 'Se acabó'}</span></span><span class="v num"><small class="${yaCumplio(u) ? 'roj' : ''}">${!u.queda ? '' : u.cumple <= hoy() ? `cumplió<br>${mesesTxt(u.meses)}` : `aviso<br>${fechaAno(u.cumple)}`}</small></span></button>`).join('')}`).join('') + (l.length > LL.tope ? `<button class="bt w" style="margin-top:14px" data-a="llMas">Ver más (${l.length - LL.tope})</button>` : '') + (l.length ? '' : `<p class="sua" style="padding:14px 0">${LL.v === 'ya' ? `Nada ha cumplido el tiempo de aviso.` : LL.v === 'va' ? 'Cuando le llegue mercancía nueva a un producto que ya tienes, aparece aquí.' : 'No hay productos con ese nombre.'}</p>`);
}
Object.assign(A, { llVer: v => { LL.v = v; LL.tope = 60; pintaLlegadas(); }, llMas: () => { LL.tope += 120; pintaLlegadas(); } });
I.llBusca = e => { LL.q = e.value; LL.tope = 60; pintaLlegadas(); };
Cambio.mesesG = e => { const n = +e.value; e.blur(); if (S.soloVer && S.modo !== 'demo') { avisoHoja('Tu acceso es solo para ver.'); return refresca(); } guardarConf({ meses: n }); pintaLlegadas(); avisoHoja(`Listo. Te aviso cuando la mercancía cumpla ${mesesTxt(n)}.`); };

/* ---------- campanita ----------
   Cada aviso tiene una o varias claves. Las vistas y las quitadas quedan en este celular; si un aviso deja de aplicar, su clave se olvida y puede volver a salir. */
let memDemo = {}; const leeAv = k => S.modo === 'demo' ? memDemo[k] || [] : ls.get(k, []), ponAv = (k, v) => { if (S.modo === 'demo') memDemo[k] = v; else ls.set(k, v); };
const lista3 = (l, f) => l.slice(0, 3).map(f).join(', ') + (l.length > 3 ? ` y ${l.length - 3} más` : '');
function avisosHoy() {
  const no = new Set(leeAv('avisosNo')), l = [], h = hoy(), g = {};
  for (const u of todosLotes()) if (yaCumplio(u)) { const k = `m:${u.id}:${u.n}:${u.cumple}`; if (!no.has(k)) (g[u.cumple + '|' + u.meses] ||= []).push({ ...u, k }); }
  for (const [c, x] of Object.entries(g).sort((a, b) => a[0] < b[0] ? 1 : -1)) {
    const m = mesesTxt(x[0].meses); if (x.length > 3) l.push({ ks: x.map(u => u.k), i: 'reloj', t: `${x.length} productos cumplieron ${m} desde que llegaron`, s: `${lista3(x, u => nomP(u.p))}. Todavía te quedan.`, a: 'avLleg', f: c.slice(0, 10) });
    else x.forEach(u => l.push({ ks: [u.k], p: u.p, t: `${nomP(u.p)} cumplió ${m} desde que llegó`, s: `Llegó el ${fechaAno(u.f)}. ${porContar(u.p) && !u.rem ? 'No está contado cuántos quedan.' : `Todavía ${u.rem === 1 ? 'queda' : 'quedan'} ${cuTxt(u.p, u.rem)}.`}`, a: 'abrir', v: 'producto', id: u.id, f: u.cumple }));
  }
  for (const lado of ['cobrar', 'pagar']) for (const d of porPersona(lado)) { const k = `d:${lado}:${d.k}:${d.v}`; if (d.v && d.v < h && !no.has(k)) l.push({ ks: [k], i: 'deuda', t: lado === 'cobrar' ? `${d.n} te debe ${plata(d.s)}` : `Le debes ${plata(d.s)} a ${d.n}`, s: `Debía pagarse el ${fechaAno(d.v)}.`, a: 'avDeuda', v: d.k, id: lado, f: d.v }); }
  const po = pocos().filter(p => !no.has('p:' + p.id)).map(p => ({ ...p, h: stockDe(p.id, tienda()) })).sort((a, b) => b.h - a.h), que = p => p.h > 0 ? `${p.h === 1 ? 'queda' : 'quedan'} ${cantTxt(p.h)}` : 'se agotó';
  if (po.length > 3) { const ag = po.filter(p => p.h <= 0).length, q = po.length - ag; l.push({ ks: po.map(p => 'p:' + p.id), i: 'caja', t: [q && `${q} ${q === 1 ? 'producto se está agotando' : 'productos se están agotando'}`, ag && `${ag} ${q ? '' : ag === 1 ? 'producto ' : 'productos '}ya se ${ag === 1 ? 'agotó' : 'agotaron'}`].filter(Boolean).join(' y '), s: lista3(po, p => `${nomP(p)} (${que(p)})`), a: 'avPocos', f: '' }); }
  else po.forEach(p => l.push({ ks: ['p:' + p.id], p, t: p.h > 0 ? `${nomP(p)} se está agotando` : `${nomP(p)} se agotó`, s: p.h > 0 ? `Solo ${que(p)}.` : 'Ya no queda en el inventario.', a: 'abrir', v: 'producto', id: p.id, f: '' }));
  return l;
}
const sinVer = l => { const v = new Set(leeAv('avisosVi')); return l.filter(x => x.ks.some(k => !v.has(k))); };
function pintaCampana() {
  const b = $('#camp'); if (!b) return; b.hidden = !S.listo; const n = S.listo ? sinVer(avisosHoy()).length : 0, k = String(n); if (b.dataset.k === k) return; b.dataset.k = k;
  b.innerHTML = ic('campana') + (n ? `<i>${n > 99 ? '99+' : n}</i>` : ''); b.setAttribute('aria-label', n ? `Notificaciones: ${n} sin ver` : 'Notificaciones');
}
H.avisos = {
  alta: true, viva: true, t: () => 'Notificaciones',
  pre: () => { const l = avisosHoy(), t = l.flatMap(x => x.ks), s = new Set(t); X = { nue: new Set(sinVer(l).flatMap(x => x.ks[0])) }; ponAv('avisosVi', t); ponAv('avisosNo', leeAv('avisosNo').filter(k => aplica(k) || s.has(k))); pintaCampana(); },
  h: () => { const l = avisosHoy(); return l.length ? `<div>${l.map((x, i) => `<div class="noti${X.nue.has(x.ks[0]) ? ' nue' : ''}"><button class="mv" data-a="${x.a}" data-v="${esc(x.v || '')}" data-id="${esc(x.id || '')}">${x.p ? mini(x.p) : `<span class="mi">${ic(x.i)}</span>`}<span><b>${esc(x.t)}</b><span class="sua">${esc(x.s)}</span>${x.f ? `<span class="sua cua">${esc(haceTxt(x.f))}</span>` : ''}</span></button><button class="nx" data-a="avQuita" data-v="${i}" aria-label="Quitar esta notificación">${ic('x')}</button></div>`).join('')}</div>` : `<div class="vacio" style="padding-top:40px"><span class="camg">${ic('campana')}</span><h2>No tienes notificaciones</h2><p class="sua">Aquí te aviso cuando un producto se esté agotando, cuando una mercancía cumpla ${mesesTxt(mesesG())} sin venderse y cuando se venza una deuda.</p></div>`; }
};
// Una clave quitada se recuerda mientras siga aplicando.
const aplica = k => { const [t, id] = k.split(':'); return t === 'p' ? pocos().some(p => p.id === id) : t === 'm' ? !!S.prods[id] : true; };
const haceTxt = f => { const n = dias(f); return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : n < 60 ? `Hace ${n} días` : `Hace ${Math.floor(n / 30)} meses`; };
Object.assign(A, {
  avQuita: i => { const x = avisosHoy()[i]; if (!x) return; ponAv('avisosNo', [...new Set([...leeAv('avisosNo'), ...x.ks])]); refresca(); },
  avLleg: () => { cerrar(); abrir('llegadas', 'ya'); }, avPocos: () => { cerrarTodo(); U.inv = 'poco'; U.invq = ''; clave = ''; A.tab('inv'); }, avDeuda: (v, b) => { U.lado = b.dataset.id; abrir('persona', v); }
});

/* ---------- el nombre se completa solo, como en Excel ----------
   Mientras se escribe sale en gris lo que falta de la palabra. Enter (o tocar lo gris) la copia; si no, se sigue escribiendo normal. */
const PALABRAS = 'cuaderno cartulina carpeta cartuchera calculadora cartón calendario caja cosedora corrector colores compás crayones cinta clip cascabeles cúter lápiz lapicero libreta libro lana letras marcador mina mochila mapa micropunta morral moño masking esfero escarcha escuadra estuche etiquetas espuma block borrador bolsa bisturí bolígrafo banda bloc brillo papel pegante pincel plastilina pinceles perforadora paleta palos pintura portaminas portafolio post-it pistola pinturas papelillo resma regla resaltador repuesto rotulador rollo tajalápiz témperas tijeras tinta tablero transportador tabla temperas sacapuntas sobre silicona sello separadores sticker stickers foami fomi folder ficha fichas forro formato fotocopia figuras gancho globo globos goma grapadora grapas archivador acuarela acuarelas agenda acetato aguja alfiler almohadilla álbum vinilo vinilos vela velas hojas hilo hoja impresión imán juego kit delantal diccionario diario nota notas ojos octavo opalina oficio carta crepé celofán contact construcción iris bond silueta silicón seda kraft regalo argollado argollada cosido cosida grapado cuadriculado cuadriculada cuadros rayado rayada doble línea ferrocarril milimetrado bisel legajadora legajador plástica plástico plastificado transparente grande pequeño pequeña mediano mediana jumbo mini surtido surtidos unidad unidades paquete permanente borrable metalizado metalizados acrílico acrílica líquido líquida barra negro negra blanco blanca azul rojo roja verde amarillo amarilla rosado rosada morado morada naranja fucsia gris café dorado dorada plateado plateada pastel neón colorido estampado estampada infantil escolar profesional punta fina gruesa redonda biselada recargable magnético adhesivo adhesiva autoadhesivo troquelado decorado'.split(' ');
function completaNombre(t) {
  const m = t.match(/(^|[\s(/-])(\p{L}{2,})$/u); if (!m) return ''; const w = m[2], k = norm(w), antes = norm(t.slice(0, -w.length)), dic = PALABRAS.filter(x => { const y = norm(x); return y.startsWith(k) && y.length > k.length; }), pt = new Map(dic.map((x, i) => [norm(x), { x, n: 0, d: true, i }]));
  for (const p of productos()) { if (p.id === X.id || p.id === X.dup) continue; const l = p.n.split(/\s+/); l.forEach((y, j) => { const z = norm(y); if (!z.startsWith(k) || z.length <= k.length || !/^\p{L}+$/u.test(y)) return; const o = pt.get(z) || { x: y.toLowerCase(), n: 0, i: 999 }; o.n += antes && norm(l.slice(0, j).join(' ')) === antes ? 20 : !antes && !j ? 3 : 1; pt.set(z, o); }); }
  const b = [...pt.values()].filter(o => o.d || !dic.length || o.n > 20).sort((a, c) => c.n - a.n || a.i - c.i || a.x.length - c.x.length)[0]; if (!b) return '';
  const may = w === w.toUpperCase() && w !== w.toLowerCase(); let f = may ? b.x.toUpperCase() : b.x; if (!may && w[0] !== w[0].toLowerCase()) f = f[0].toUpperCase() + f.slice(1); return t.slice(0, -w.length) + f;
}
I.nombreP = () => {
  const i = $('#p-n'), g = $('#p-gh'); if (!g) return; const t = i.value, s = i.selectionStart === t.length && i.scrollWidth <= i.clientWidth + 1 ? completaNombre(t) : ''; g.dataset.v = s; g.hidden = !s;
  if (s) g.innerHTML = `<i>${esc(t)}</i><span data-a="ponNombre">${esc(s.slice(t.length))}</span>`;
};
function aceptaNombre() { const i = $('#p-n'), g = $('#p-gh'), v = g && !g.hidden && g.dataset.v; if (!v) return false; i.value = v; g.hidden = true; g.dataset.v = ''; i.focus(); i.setSelectionRange(v.length, v.length); return true; }
A.ponNombre = () => { aceptaNombre(); };
document.addEventListener('focusout', e => { if (e.target.id === 'p-n') setTimeout(() => { const g = $('#p-gh'); if (g && document.activeElement?.id !== 'p-n') g.hidden = true; }, 200); });
document.addEventListener('selectionchange', () => { const i = document.activeElement, g = i?.id === 'p-n' && $('#p-gh'); if (g && !g.hidden && i.selectionStart !== i.value.length) g.hidden = true; });
