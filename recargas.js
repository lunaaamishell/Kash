'use strict';
/* Ingresos que no son ventas y pestaña Recargas.
   La pestaña lleva estas cuentas por tienda (ver caja() en datos.js):
   fis  efectivo en tienda: lo que entra y sale en efectivo
   rec  plata de recargas: caja aparte para los planes de Claro, Tigo y demás. No se mezcla con la de la tienda.
   tom  plata tomada: lo que la dueña saca de los ingresos. No vuelve a la tienda, así que no hace parte del total (fis + rec).
   Si recargas usa efectivo de la tienda (para hacer la recarga o dar vueltas), queda debiéndolo: deb.
   'devuelve' solo existe en registros viejos.
   Registros nuevos: {t:'ingreso'}, {t:'caja', que:toma|devuelve|entra|sale|coge|paga} y {t:'descuadre', antes, queda}. */

const INGRESOS = ['Fotocopias', 'Impresiones', 'Trabajos', 'Devolución', 'Aporte propio', 'Otros'];
const QUE = { toma: 'Plata tomada', devuelve: 'Devolvieron plata', entra: 'Recarga', sale: 'Egreso de recargas', coge: 'Se cogió del efectivo en tienda', paga: 'Se devolvió al efectivo en tienda' };
const CTA = [['fis', 'Efectivo en tienda'], ['rec', 'Plata de recargas']];
const CON = { fis: 'Hecha con efectivo en tienda', rec: 'Hecha con plata de recargas' };
// Ingresos y egresos de recargas: lo que pagan los clientes y lo que cuesta hacerlas. Pasar plata entre cajas no es ni ingreso ni egreso.
const flujosRec = r => r.an || r.t !== 'caja' ? [] : r.que === 'entra' ? [{ v: r.total }, ...(r.de ? [{ v: -r.total }] : [])] : r.que === 'sale' ? [{ v: -r.total }] : [];
const BASE = 'Base para empezar';
const quienAnota = () => yo()?.n || Nube.cfg && Nube.email || '';
const firma = () => ({ por: X.id ? X.por || '' : quienAnota(), ven: X.id ? X.ven || '' : yo()?.id || '', venN: X.id ? X.venN || '' : yo()?.n || '', s: X.s || tienda(), an: false });
const conSigno = n => (n > 0 ? '+' : '') + plata(n);
const sugeridos = (a, l, v) => `<div class="sug">${l.map(c => `<button data-a="${a}" data-v="${esc(c)}" style="${c === v ? 'background:var(--ink);color:var(--bg)' : ''}">${esc(c)}</button>`).join('')}</div>`;

/* ---------- ingreso ---------- */
H.ingreso = {
  pre: id => { X = id ? { ...S.rec[id], m: S.rec[id].pagos?.[0]?.m || 'Efectivo', id } : { m: 'Efectivo', cat: 'Otros' }; }, t: id => id ? 'Editar ingreso' : 'Registrar ingreso',
  h: () => campo('x-t', 'Valor', inPlata('x-t', X.total), 'Para plata que entra sin vender un producto. Las ventas se anotan en Vender.') + `<div class="campo"><span class="et">¿De qué?</span>${sugeridos('xCat', [...new Set([...INGRESOS, ...S.recs.filter(r => r.t === 'ingreso').map(r => r.cat)])], X.cat)}</div>` + campo('x-c', 'Concepto (opcional)', `<input id="x-c" autocomplete="off" value="${esc(X.concepto || '')}" placeholder="Ej.: 20 fotocopias a color">`) + `<div class="campo"><span class="et">¿Cómo te pagaron?</span>${formasHtml('xForma', X.m)}</div>` + campoFecha('x-f', X.f),
  p: () => '<button class="bt p w" data-a="okIngreso">Guardar ingreso</button>'
};
A.okIngreso = () => { const total = aPlata($('#x-t').value); if (!total) return avisoHoja('Escribe el valor del ingreso.'); guardarRec({ id: X.id, t: 'ingreso', f: leeFecha('x-f'), cat: X.cat, concepto: $('#x-c').value.trim(), total, pagos: [{ m: X.m, v: total }], cli: '', cliN: '', ...firma() }); cerrar(); avisoHoja('Ingreso guardado.'); };

/* ---------- pestaña ---------- */
const esCaja = r => r.t === 'caja' || r.t === 'descuadre';
const deTienda = r => (r.s || 'principal') === tienda();
const cambios = r => CTA.map(([k, n]) => [k, n, (r.queda?.[k] || 0) - (r.antes?.[k] || 0)]).filter(x => x[2]);
const suma3 = o => CTA.reduce((a, [k]) => a + (o?.[k] || 0), 0);
const tituloCaja = r => r.t === 'descuadre' ? r.motivo === BASE ? BASE : 'No cuadran las cuentas' : QUE[r.que] || 'Caja';
let topeC = 40;
const filaCaja = r => {
  const d = r.t === 'descuadre', b = r.motivo === BASE, pasa = r.que === 'coge' || r.que === 'paga', e = r.que === 'entra' || r.que === 'devuelve', m = r.que === 'toma' || r.que === 'sale';
  const sub = d ? cambios(r).map(([, n, v]) => b ? `${n} ${plata(r.queda[CTA.find(x => x[1] === n)[0]])}` : `${n} ${conSigno(v)}`).join(', ') : [r.quien, r.concepto, CON[r.de]].filter(Boolean).join(' · ') || hora(r.f);
  return `<button class="mv${r.an ? ' an' : ''}" data-a="verCaja" data-v="${esc(r.id)}"><span class="mi ${d && !b || m || r.que === 'coge' ? 's' : e ? 'e' : ''}">${ic(d ? b ? 'lista' : 'alerta' : pasa ? 'mover' : e ? 'ent' : 'sal')}</span><span><b>${esc(tituloCaja(r))}</b><span class="sua">${esc(sub)}</span></span><span class="v num ${d ? b ? '' : 'roj' : m ? 'roj' : e ? 'azu' : ''}">${d ? fechaCorta(r.f) : (m ? '−' : '') + plata(r.total)}<small>${r.an ? 'Anulado' : hora(r.f)}</small></span></button>`;
};
IC.recarga = 'M7 2.500h10a1 1 0 011 1v17a1 1 0 01-1 1H7a1 1 0 01-1-1v-17a1 1 0 011-1zM12.500 6.500l-3 4.500h5l-3 4.500M11 18.700h2'; IC.alerta = 'M12 3.500L22 20.500H2zM12 10v5M12 17.800h.01';
TABS.splice(-1, 0, ['recargas', 'Recargas', 'recarga']);
const abreCaja = (v, id, t, i = '', cl = '') => `<button class="bt${cl}" data-a="abrir" data-v="${v}"${id ? ` data-id="${id}"` : ''}>${i ? ic(i) : ''}${t}</button>`;
const debeTxt = d => `Devuelve ${plata(d)} al efectivo en tienda`;
V.recargas = {
  shell: () => `<div id="cj-av"></div><div class="cajas" id="cajas"></div><button class="bt rj w" id="cj-no" data-a="abrir" data-v="cuadre">${ic('alerta')}No está como debería</button><section class="st"><h2>Ingresos y egresos de recargas</h2><div class="chips" id="persC"></div><div id="cifR"></div><div class="barra">${abreCaja('recarga', '', 'Ingreso', 'ent', ' p g1b')}${abreCaja('recarga', 'sale', 'Egreso', 'sal', ' rj g1b')}</div><div id="grafR"></div></section><section class="st"><h2>Registros</h2><div id="lista"></div></section>`,
  pinta() {
    const c = caja(tienda()), n = v => `<strong class="num${v < 0 ? ' neg' : ''}">${plata(v)}</strong>`;
    $('#cj-av').innerHTML = (c.base ? '' : `<div class="avr"><b>Para empezar</b><span>Escribe cuánta plata hay ahora en la tienda y cuánta hay en recargas.</span>${abreCaja('cuadre', 'base', 'Escribir los valores', '', ' p')}</div>`)
      + (c.deb > 0 ? `<div class="avr"><b>${debeTxt(c.deb)}</b><span>Recargas usó ese efectivo y se lo debe a la tienda.</span>${abreCaja('paga', '', 'Ya la devolví', '', ' p')}</div>` : '');
    $('#cajas').innerHTML = `<div class="cj f"><span>Efectivo en tienda</span>${n(c.fis)}<small>Hoy en ventas: ${plata(c.hoyV)}, de eso ${plata(c.hoyE)} en efectivo</small></div><div class="cj"><span>Plata tomada</span>${n(c.tom)}${abreCaja('toma', '', 'Anotar')}<small>Lo que la dueña ha tomado de los ingresos. Ya no está en la tienda.${c.mesT ? ` Este mes: ${plata(c.mesT)}.` : ''}</small></div><div class="cj"><span>Plata de recargas</span>${n(c.rec)}<small>${c.hoyR ? `Hoy entraron ${plata(c.hoyR)} por recargas` : 'Caja aparte: no se mezcla con la tienda'}</small><div class="cjb">${abreCaja('recarga', '', 'Anotar recarga')}${abreCaja('coge', '', 'Coger de la tienda')}</div></div><div class="cj t"><span>Total</span>${n(c.total)}<small>Efectivo en tienda + plata de recargas</small></div>`;
    $('#persC').innerHTML = chips('perC', PERS, U.perC);
    const [a, b, q] = rango(), l = S.recs.filter(r => esCaja(r) && deTienda(r) && r.f.slice(0, 10) >= a && r.f.slice(0, 10) <= b), fl = l.flatMap(flujosRec), en = fl.reduce((s, x) => s + Math.max(0, x.v), 0), sa = fl.reduce((s, x) => s - Math.min(0, x.v), 0), cr = l.filter(r => flujosRec(r).length);
    $('#cifR').innerHTML = `<div class="cif num" style="grid-template-columns:1fr 1fr"><div style="grid-column:auto"><span class="sua">Ingresos ${q}</span><strong class="azu" style="font-size:26px">${plata(en)}</strong></div><div><span class="sua">Egresos ${q}</span><strong class="roj" style="font-size:26px">${plata(sa)}</strong></div></div>`;
    $('#grafR').innerHTML = grafHtml(cr, flujosRec, false); dibujaGraf(cr, flujosRec);
    $('#lista').innerHTML = l.length ? Object.entries(porDia(l.slice(0, topeC))).map(([d, x]) => `<div class="dia"><span>${fechaLarga(d)}</span></div>${x.map(filaCaja).join('')}`).join('') + (l.length > topeC ? `<button class="bt w" style="margin-top:14px" data-a="masCaja">Ver más (${l.length - topeC})</button>` : '') : '<p class="sua">No hay registros en estas fechas. Aquí quedan las recargas, la plata tomada y cada vez que no cuadran las cuentas.</p>';
  }
};
Object.assign(A, { perC: v => { U.perC = v; topeC = 40; V.recargas.pinta(); }, verCaja: v => abrir('detCaja', v), masCaja: () => { topeC += 80; V.recargas.pinta(); } });
const guardaCaja = o => guardarRec({ t: 'caja', f: leeFecha('x-f'), quien: '', concepto: '', ...o, ...firma() });
const finCaja = antes => { cerrar(); const d = caja(tienda()).deb, x = d > 0 && d !== antes; avisoHoja(x ? `Guardado. ${debeTxt(d)}.` : 'Guardado.', x ? 6000 : 3600); };

/* ---------- plata tomada ---------- */
const NOTA = { entra: 'No cuenta como venta de la tienda.', sale: 'Se resta de plata de recargas, por ejemplo cuando le pagas a la página.' };
H.toma = {
  pre: () => { X = { que: 'toma' }; }, t: () => 'Plata tomada',
  h: () => '<p>Anota la plata que la dueña toma de los ingresos. Esa plata no vuelve a la tienda.</p>' + campo('x-t', '¿Cuánto tomó?', inPlata('x-t', 0)) + campo('x-q', '¿Quién la tomó?', '<input id="x-q" autocomplete="off" value="Dueña">') + campo('x-c', '¿Para qué? (opcional)', '<input id="x-c" autocomplete="off">') + campoFecha('x-f') + '<p class="sua">Se resta del efectivo en tienda.</p>',
  p: () => '<button class="bt p w" data-a="okCaja">Guardar</button>'
};
Object.assign(A, {
  cjQue: (v, b) => { X.que = v; elegir(b); $('#cj-n').textContent = NOTA[v]; $('#cj-vu')?.toggleAttribute('hidden', v !== 'entra'); pintaVueltas(); }, cjCon: v => { X.con = v; pintaVueltas(); }, cjV: v => { $('#x-t').value = miles(v); pintaVueltas(); },
  okCaja: () => {
    const total = aPlata($('#x-t').value), quien = $('#x-q').value.trim(), c = caja(tienda()); if (!total) return avisoHoja('Escribe el valor.');
    guardaCaja({ que: X.que, total, quien, concepto: $('#x-c').value.trim() }); finCaja(c.deb);
  }
});

/* ---------- plata de recargas ---------- */
H.recarga = {
  pre: a => { X = { que: a || 'entra', con: null, de: '', c: caja(tienda()) }; }, t: () => 'Plata de recargas',
  h: () => `<div class="campo">${seg('cjQue', [['entra', 'Ingreso'], ['sale', 'Egreso']], X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', 0, 'cjVu')) + `<div class="sug" style="margin-top:-12px">${[5000, 10000, 20000, 30000, 50000].map(v => `<button data-a="cjV" data-v="${v}">${plata(v)}</button>`).join('')}</div><div id="cj-vu" style="display:grid;gap:14px"${X.que === 'sale' ? ' hidden' : ''}><div class="campo" id="cj-con"></div>${campo('x-p', '¿Con cuánto pagó el cliente? (opcional)', inPlata('x-p', 0, 'cjVu'))}<div id="cj-f"></div></div><div id="cj-q"></div>` + campo('x-c', 'Nota (opcional)', '<input id="x-c" autocomplete="off" placeholder="Ej.: Claro, plan del mes">') + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  ini: () => pintaVueltas(),
  p: () => '<button class="bt p w" data-a="okRecarga">Guardar</button>'
};
const vueltas = () => X.que === 'entra' ? Math.max(0, aPlata($('#x-p')?.value) - aPlata($('#x-t').value)) * !!aPlata($('#x-t').value) : 0;
// Con qué plata se hizo la recarga. Si en recargas no alcanza, sale del efectivo en tienda.
const conQue = () => X.con ?? (X.c.rec < aPlata($('#x-t').value) ? 'fis' : 'rec');
const quedaRec = () => X.c.rec - (conQue() === 'rec' ? aPlata($('#x-t').value) : 0);
// Si en recargas no hay para las vueltas, se propone cogerlas de la tienda.
const deDonde = v => X.de || (quedaRec() < v ? 'fis' : 'rec');
function pintaVueltas() {
  const e = $('#cj-f'); if (!e) return; const t = aPlata($('#x-t').value), con = conQue(), entra = X.que === 'entra';
  $('#cj-con').innerHTML = `<span class="et">¿Con qué plata hiciste la recarga?</span>${seg('cjCon', [['rec', 'Recargas'], ['fis', 'Tienda'], ['', 'Ya tenía saldo']], con)}<p class="sua">${con === 'fis' ? `${X.c.rec < t ? `En recargas hay ${plata(Math.max(0, X.c.rec))}: no alcanza. ` : ''}Se resta del efectivo en tienda y recargas queda debiéndolo.` : con ? 'Sale de plata de recargas y vuelve a entrar con lo que paga el cliente.' : 'No sale plata: solo entra lo que paga el cliente.'}</p>`;
  { const v = vueltas(), vf = v && deDonde(v) === 'fis' ? v : 0, R = X.c.rec + (entra ? (con ? 0 : t) + (con === 'fis' ? t : 0) + vf : -t), T = X.c.fis - (entra ? (con === 'fis' ? t : 0) + vf : 0);
    $('#cj-q').innerHTML = t ? `<div class="tt num"><span class="et">Así queda</span><div><span>Plata de recargas</span><b>${plata(R)}</b></div><div><span>Efectivo en tienda</span><b>${plata(T)}</b></div></div>` : ''; }
  const v = vueltas(), d = deDonde(v);
  e.innerHTML = v ? `<div class="tt num"><div class="T" style="border:0;padding:0"><span>Vueltas</span><span>${plata(v)}</span></div><span class="et">¿De dónde salen?</span>${seg('cjDe', [['rec', 'De recargas'], ['fis', 'De la tienda']], d)}<span class="sua">${d === 'fis' ? `Recargas queda debiendo ${plata(v)} al efectivo en tienda.` : quedaRec() < v ? `En recargas solo hay ${plata(Math.max(0, quedaRec()))}.` : 'Salen de la misma plata de recargas.'}</span></div>` : '';
}
I.cjVu = pintaVueltas;
const guardaCoge = (total, concepto) => guardaCaja({ que: 'coge', total, concepto });
Object.assign(A, {
  cjDe: v => { X.de = v; pintaVueltas(); },
  okRecarga: () => {
    const total = aPlata($('#x-t').value), pago = aPlata($('#x-p').value), v = vueltas(), nota = $('#x-c').value.trim(); if (!total) return avisoHoja('Escribe el valor de la recarga.');
    if (X.que === 'entra' && pago && pago < total) return avisoHoja('El cliente pagó menos de lo que vale la recarga.'); if (X.que === 'sale' && total > X.c.rec) return avisoHoja(`En recargas solo hay ${plata(Math.max(0, X.c.rec))}. Si falta, usa “Coger de la tienda”.`);
    guardaCaja({ que: X.que, total, de: X.que === 'entra' ? conQue() : '', concepto: nota }); if (v && deDonde(v) === 'fis') guardaCoge(v, `Vueltas de una recarga de ${plata(total)}`); finCaja(X.c.deb);
  }
});
H.coge = {
  pre: () => { X = { c: caja(tienda()) }; }, t: () => 'Coger del efectivo en tienda',
  h: () => '<p>Úsalo cuando en recargas no alcanza y coges plata de la tienda.</p>' + campo('x-t', '¿Cuánto cogiste?', inPlata('x-t', 0)) + campo('x-c', '¿Para qué? (opcional)', '<input id="x-c" autocomplete="off" placeholder="Ej.: para dar vueltas">') + campoFecha('x-f') + '<p class="sua">Queda anotado que recargas le debe esa plata a la tienda, hasta que la devuelvas.</p>',
  p: () => '<button class="bt p w" data-a="okCoge">Guardar</button>'
};
H.paga = {
  pre: () => { X = { c: caja(tienda()) }; }, t: () => 'Devolver al efectivo en tienda',
  h: () => `<p>Recargas debe <b>${plata(Math.max(0, X.c.deb))}</b> a la tienda. Si devuelves solo una parte, cambia el valor.</p>` + campo('x-t', '¿Cuánto devolviste?', inPlata('x-t', Math.max(0, X.c.deb))) + campoFecha('x-f'),
  p: () => '<button class="bt p w" data-a="okPaga">Guardar</button>'
};
Object.assign(A, {
  okCoge: () => { const total = aPlata($('#x-t').value); if (!total) return avisoHoja('Escribe cuánto cogiste.'); guardaCoge(total, $('#x-c').value.trim()); finCaja(X.c.deb); },
  okPaga: () => { const total = aPlata($('#x-t').value), d = Math.max(0, X.c.deb); if (!total) return avisoHoja('Escribe cuánto devolviste.'); if (total > d) return avisoHoja(d ? `Solo debes ${plata(d)}.` : 'No debes nada a la tienda.'); guardaCaja({ que: 'paga', total }); cerrar(); avisoHoja(total === d ? 'Listo, ya no debes nada a la tienda.' : `Guardado. Aún debes ${plata(d - total)}.`); }
});

/* ---------- no está como debería ---------- */
const MOTIVOS = ['Faltó plata', 'Sobró plata', 'Se anotó mal', BASE];
const difCta = k => { const t = $('#cq-' + k).value; return t === '' ? 0 : aPlata(t) - X.antes[k]; };
const difCtaTxt = d => d ? `<b class="${d < 0 ? 'roj' : 'azu'}">${d < 0 ? 'Faltan' : 'Sobran'} ${plata(Math.abs(d))}</b>` : 'Cuadra';
H.cuadre = {
  pre: a => { const c = caja(tienda()); X = { antes: { fis: c.fis, tom: c.tom, rec: c.rec, deb: c.deb }, motivo: a === 'base' ? BASE : '' }; }, t: a => a === 'base' ? 'Para empezar' : 'No está como debería',
  h: a => `<p>${a === 'base' ? 'Cuenta la plata de la tienda y la de recargas por separado. Escribe lo que hay ahora.' : 'Escribe lo que hay de verdad. Queda un registro con la fecha y la hora que dice que no cuadraban las cuentas.'}</p>` + CTA.map(([k, n]) => campo('cq-' + k, n, `<input id="cq-${k}" class="plata" data-i="cuadre" data-k="${k}" inputmode="numeric" autocomplete="off" value="${X.antes[k] < 0 ? '' : X.antes[k] ? miles(X.antes[k]) : a === 'base' ? '' : '0'}"${a === 'base' ? ' placeholder="0"' : ''}>`) + (a === 'base' ? '' : `<p class="sua" style="margin-top:-9px">La app dice ${plata(X.antes[k])}. <span id="cd-${k}">Cuadra</span></p>`)).join('') + `<div class="tt num"><div class="T" style="border:0;padding:0"><span>Total</span><span id="cq-tot">${plata(suma3(X.antes))}</span></div></div>` + (a === 'base' ? '' : `<div class="campo"><span class="et">¿Qué pasó?</span>${sugeridos('cqMot', MOTIVOS, X.motivo)}</div>`) + campo('cq-c', 'Nota (opcional)', `<input id="cq-c" autocomplete="off"${a === 'base' ? '' : ' placeholder="Ej.: faltó anotar una venta"'}>`),
  p: a => a === 'base' ? '<button class="bt p w" data-a="okCuadre">Guardar</button>' : '<button class="bt rj w" data-a="okCuadre">Guardar registro</button>'
};
I.cuadre = e => { const x = $('#cd-' + e.dataset.k); if (x) x.innerHTML = difCtaTxt(difCta(e.dataset.k)); $('#cq-tot').textContent = plata(suma3(X.antes) + CTA.reduce((a, [k]) => a + difCta(k), 0)); };
Object.assign(A, {
  cqMot: (v, b) => { X.motivo = X.motivo === v ? '' : v; $$('button', b.parentNode).forEach(x => x.style.cssText = x.dataset.v === X.motivo ? 'background:var(--ink);color:var(--bg)' : ''); },
  okCuadre: () => { const b = X.motivo === BASE, d = Object.fromEntries(CTA.map(([k]) => [k, difCta(k)])); if (!Object.values(d).some(Boolean)) return avisoHoja(b ? 'Escribe cuánta plata hay.' : 'Los valores están iguales. Cambia el que no cuadra.'); guardarRec({ t: 'descuadre', f: ahora(), antes: X.antes, queda: { tom: X.antes.tom, ...Object.fromEntries(CTA.map(([k]) => [k, X.antes[k] + d[k]])), deb: b ? 0 : X.antes.deb }, motivo: X.motivo, concepto: $('#cq-c').value.trim(), ...firma() }); cerrar(); avisoHoja(b ? 'Listo. Desde aquí empiezan las cuentas.' : 'Valores corregidos. Quedó el registro con la fecha.'); }
});
H.detCaja = {
  viva: true, t: id => esc(tituloCaja(S.rec[id])),
  h: id => {
    const r = S.rec[id], l = (a, b) => b ? `<div><span>${a}</span><b style="text-align:right;overflow-wrap:anywhere">${b}</b></div>` : '', d = r.t === 'descuadre', b = r.motivo === BASE, fila = (n, a, q) => `<span>${n}</span><span>${plata(a)}</span><span${q !== a ? ` class="${q < a ? 'roj' : 'azu'}"` : ''}>${plata(q)}</span>`;
    return `<div class="tt num">${r.an ? '<div class="roj"><b>Anulado: no cuenta</b></div>' : ''}${l('Fecha', fechaHora(r.f))}${l('Persona', esc(r.quien))}${l('Motivo', b ? '' : esc(r.motivo))}${l('Con qué plata', CON[r.de])}${l('Nota', esc(r.concepto))}${l('Lo anotó', esc(r.por))}${tiendas().length > 1 && r.s ? l('Tienda', esc(tiendaN(r.s))) : ''}${d ? '' : `<div class="T"><span>Valor</span><span>${plata(r.total)}</span></div>`}</div>${d ? `<div class="cq num"><span class="sua">Cuenta</span><span class="sua">Decía</span><span class="sua">Había</span>${CTA.map(([k, n]) => fila(n, r.antes[k], r.queda[k])).join('')}${fila('Total', suma3(r.antes), suma3(r.queda))}</div>${b ? '' : `<p>${cambios(r).map(([, n, v]) => `${n}: ${v < 0 ? 'faltaban' : 'sobraban'} <b>${plata(Math.abs(v))}</b>.`).join('<br>')}</p>`}` : ''}`;
  },
  p: id => puede('anular') ? `<button class="bt r w" data-a="anular" data-v="${esc(id)}">${S.rec[id].an ? 'Restaurar' : 'Anular'}</button>` : '<button class="bt w" data-a="cerrar">Cerrar</button>'
};
