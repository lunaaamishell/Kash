'use strict';
/* Ingresos que no son ventas y pestaña Recargas.
   La pestaña lleva tres cuentas por tienda (ver caja() en datos.js) y su total:
   fis  plata en físico: lo que entra y sale en efectivo
   tom  plata tomada: lo que alguien sacó de la caja y no ha devuelto
   rec  plata de recargas: el saldo de la página donde se hacen los planes de Claro, Tigo y demás
   Vender una recarga baja el saldo de la página y sube el efectivo. Si el saldo no alcanza, se toma de la plata en físico y queda anotado cuánto devolver.
   Registros nuevos: {t:'ingreso'}, {t:'caja', que:toma|devuelve|plan|carga|vuelve} y {t:'descuadre', antes, queda}. */

const INGRESOS = ['Fotocopias', 'Impresiones', 'Trabajos', 'Devolución', 'Aporte propio', 'Otros'];
const QUE = { toma: 'Tomaron plata', devuelve: 'Devolvieron plata', plan: 'Recarga vendida', carga: 'De físico a recargas', vuelve: 'De recargas a físico' };
const CTA = [['fis', 'Plata en físico'], ['tom', 'Plata tomada'], ['rec', 'Plata de recargas']];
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
const tituloCaja = r => r.t === 'descuadre' ? r.motivo === BASE ? BASE : 'No cuadran las cuentas' : r.que === 'carga' && r.de === 'otra' ? 'Saldo cargado en la página' : QUE[r.que] || 'Caja';
let topeC = 40;
const filaCaja = r => {
  const d = r.t === 'descuadre', b = r.motivo === BASE, pasa = r.que === 'carga' || r.que === 'vuelve', e = r.que === 'plan' || r.que === 'devuelve';
  const sub = d ? cambios(r).map(([, n, v]) => b ? `${n} ${plata(r.queda[CTA.find(x => x[1] === n)[0]])}` : `${n} ${conSigno(v)}`).join(', ') : [r.quien, r.concepto].filter(Boolean).join(': ') || hora(r.f);
  return `<button class="mv${r.an ? ' an' : ''}" data-a="verCaja" data-v="${esc(r.id)}"><span class="mi ${d && !b || r.que === 'toma' ? 's' : e ? 'e' : ''}">${ic(d ? b ? 'lista' : 'alerta' : pasa ? 'mover' : e ? 'ent' : 'sal')}</span><span><b>${esc(tituloCaja(r))}</b><span class="sua">${esc(sub)}</span></span><span class="v num ${d ? b ? '' : 'roj' : r.que === 'toma' ? 'roj' : e ? 'azu' : ''}">${d ? fechaCorta(r.f) : (r.que === 'toma' ? '−' : '') + plata(r.total)}<small>${r.an ? 'Anulado' : hora(r.f)}</small></span></button>`;
};
IC.recarga = 'M7 2.500h10a1 1 0 011 1v17a1 1 0 01-1 1H7a1 1 0 01-1-1v-17a1 1 0 011-1zM12.500 6.500l-3 4.500h5l-3 4.500M11 18.700h2'; IC.alerta = 'M12 3.500L22 20.500H2zM12 10v5M12 17.800h.01';
TABS.splice(-1, 0, ['recargas', 'Recargas', 'recarga']);
const abreCaja = (v, id, t, i = '', cl = '') => `<button class="bt${cl}" data-a="abrir" data-v="${v}"${id ? ` data-id="${id}"` : ''}>${i ? ic(i) : ''}${t}</button>`;
const debeTxt = d => `Devuelve ${plata(Math.abs(d))} a ${d > 0 ? 'recargas' : 'la plata en físico'}`;
V.recargas = {
  shell: () => `<div id="cj-av"></div><div class="cajas" id="cajas"></div><button class="bt rj w" id="cj-no" data-a="abrir" data-v="cuadre">${ic('alerta')}No está como debería</button><section class="st"><h2>Registros</h2><div id="lista"></div></section>`,
  pinta() {
    const c = caja(tienda()), n = v => `<strong class="num${v < 0 ? ' neg' : ''}">${plata(v)}</strong>`;
    $('#cj-av').innerHTML = (c.base ? '' : `<div class="avr"><b>Para empezar</b><span>Escribe cuánta plata hay ahora en la caja y cuánto saldo hay en la página de recargas.</span>${abreCaja('cuadre', 'base', 'Escribir los valores', '', ' p')}</div>`)
      + (c.deb ? `<div class="avr"><b>${debeTxt(c.deb)}</b><span>${c.deb > 0 ? 'Es el saldo de la página que ya usaste y no has repuesto.' : 'Se tomaron de la caja para ponerle saldo a la página. Baja solo cuando un cliente paga una recarga en efectivo.'}</span>${abreCaja('pasar', c.deb > 0 ? 'carga' : 'vuelve', 'Ya lo devolví', '', ' p')}</div>` : '');
    $('#cajas').innerHTML = `<div class="cj f"><span>Plata en físico en la tienda</span>${n(c.fis)}<small>Hoy en ventas: ${plata(c.hoyV)}, de eso ${plata(c.hoyE)} en efectivo</small></div><div class="cj"><span>Plata tomada</span>${n(c.tom)}${abreCaja('toma', '', 'Tomar plata')}<small>${c.hoyT ? `Hoy tomaron ${plata(c.hoyT)}` : 'La que alguien sacó y no ha devuelto'}</small></div><div class="cj"><span>Plata de recargas</span>${n(c.rec)}<small>${c.hoyR ? `Hoy vendiste ${plata(c.hoyR)} en recargas${c.hoyG > 0 ? ` y ganaste ${plata(c.hoyG)}` : ''}` : 'Saldo de la página (Claro, Tigo y demás)'}</small><div class="cjb">${abreCaja('plan', '', 'Hice una recarga')}${abreCaja('pasar', 'carga', 'Pasar plata')}</div></div><div class="cj t"><span>Total</span>${n(c.total)}<small>Plata en físico + plata tomada + plata de recargas</small></div>`;
    const l = S.recs.filter(r => esCaja(r) && deTienda(r));
    $('#lista').innerHTML = l.length ? Object.entries(porDia(l.slice(0, topeC))).map(([d, x]) => `<div class="dia"><span>${fechaLarga(d)}</span></div>${x.map(filaCaja).join('')}`).join('') + (l.length > topeC ? `<button class="bt w" style="margin-top:14px" data-a="masCaja">Ver más (${l.length - topeC})</button>` : '') : '<p class="sua">Aquí queda la fecha de cada recarga, de la plata que toman o pasan de un lado a otro y de cada vez que no cuadran las cuentas.</p>';
  }
};
Object.assign(A, { verCaja: v => abrir('detCaja', v), masCaja: () => { topeC += 80; V.recargas.pinta(); } });
const guardaCaja = o => guardarRec({ t: 'caja', f: leeFecha('x-f'), quien: '', concepto: '', ...o, ...firma() });
const finCaja = antes => { cerrar(); const d = caja(tienda()).deb; avisoHoja(d && d !== antes ? `Guardado. ${debeTxt(d)}.` : 'Guardado.', d && d !== antes ? 6000 : 3600); };

/* ---------- plata tomada ---------- */
const NOTA = { toma: 'Se resta de la plata en físico. El total no cambia.', devuelve: 'Vuelve a la plata en físico. El total no cambia.', carga: 'Úsalo cuando le pones saldo a la página.', vuelve: 'Úsalo cuando la plata de recargas vuelve a la caja.' };
H.toma = {
  pre: () => { X = { que: 'toma' }; }, t: () => 'Plata tomada',
  h: () => `<div class="campo">${seg('cjQue', [['toma', 'Tomaron'], ['devuelve', 'Devolvieron']], X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', 0)) + campo('x-q', '¿Quién?', '<input id="x-q" autocomplete="off" placeholder="Nombre">') + campo('x-c', '¿Para qué? (opcional)', '<input id="x-c" autocomplete="off">') + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  p: () => '<button class="bt p w" data-a="okCaja">Guardar</button>'
};
Object.assign(A, {
  cjQue: (v, b) => { X.que = v; elegir(b); $('#cj-n').textContent = NOTA[v]; $('#cj-de')?.toggleAttribute('hidden', v !== 'carga'); if ($('#cj-s')) pintaSug(); }, cjV: v => { $('#x-t').value = miles(v); pintaFalta(); },
  okCaja: () => {
    const total = aPlata($('#x-t').value), quien = $('#x-q').value.trim(), c = caja(tienda()); if (!total) return avisoHoja('Escribe el valor.'); if (!quien) { $('#x-q').focus(); return avisoHoja('Escribe el nombre de la persona.'); }
    if (X.que === 'devuelve' && total > c.tom) return avisoHoja(`Solo hay ${plata(Math.max(0, c.tom))} de plata tomada.`); guardaCaja({ que: X.que, total, quien, concepto: $('#x-c').value.trim() }); finCaja(c.deb);
  }
});

/* ---------- vender una recarga ---------- */
H.plan = {
  pre: () => { X = { m: 'Efectivo', tomar: true, c: caja(tienda()) }; }, t: () => 'Hice una recarga',
  h: () => campo('x-t', '¿Cuánto pagó el cliente?', inPlata('x-t', 0, 'cjPlan')) + `<div class="sug" style="margin-top:-12px">${[5000, 10000, 20000, 30000, 50000].map(v => `<button data-a="cjV" data-v="${v}">${plata(v)}</button>`).join('')}</div><div id="cj-f"></div>` + campo('x-c', '¿De qué? (opcional)', '<input id="x-c" autocomplete="off" placeholder="Ej.: Claro, plan del mes">') + `<div class="campo"><span class="et">¿Cómo pagó?</span>${seg('cjPago', [['Efectivo', 'Efectivo'], ['Otro', 'Nequi u otro']], X.m)}</div><details><summary>La página me descontó otro valor</summary>${campo('x-k', '¿Cuánto bajó el saldo de la página?', inPlata('x-k', 0, 'cjPlan'), 'Si te descuenta menos de lo que pagó el cliente, la diferencia es tu ganancia.')}</details>` + campoFecha('x-f'),
  p: () => '<button class="bt p w" data-a="okPlan">Guardar</button>'
};
const costoPlan = () => aPlata($('#x-k')?.value) || aPlata($('#x-t').value);
const faltaPlan = () => X.c?.base ? Math.max(0, costoPlan() - Math.max(0, X.c.rec)) : 0;
function pintaFalta() {
  const e = $('#cj-f'); if (!e) return; const f = faltaPlan();
  e.innerHTML = f ? `<div class="avr"><b>A la página le faltan ${plata(f)}</b><span>Tiene ${plata(X.c.rec)} y necesitas ${plata(costoPlan())}.</span>${sw('x-fa', `Tomar ${plata(f)} de la plata en físico`, X.tomar, 'Queda anotado y te aviso cuánto devolver', 'cjToma')}</div>` : '';
}
I.cjPlan = pintaFalta; Cambio.cjToma = e => { X.tomar = e.checked; };
Object.assign(A, {
  cjPago: (v, b) => { X.m = v; elegir(b); },
  okPlan: () => { const total = aPlata($('#x-t').value), costo = costoPlan(), f = faltaPlan(), de = $('#x-c').value.trim(); if (!total) return avisoHoja('Escribe cuánto pagó el cliente.'); if (f && X.tomar) guardaCaja({ que: 'carga', de: 'fis', total: f, concepto: `Faltaba saldo para una recarga de ${plata(total)}` }); guardaCaja({ que: 'plan', total, costo, m: X.m, concepto: de }); finCaja(X.c.deb); }
});

/* ---------- pasar plata entre la caja y la página ---------- */
H.pasar = {
  pre: q => { const c = caja(tienda()); X = { que: q || 'carga', de: 'fis', c }; X.v = X.que === 'carga' ? Math.max(0, c.deb) : Math.max(0, -c.deb); }, t: () => 'Pasar plata',
  h: () => `<div class="campo">${seg('cjQue', [['carga', 'Poner en recargas'], ['vuelve', 'Sacar de recargas']], X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', X.v)) + '<div id="cj-s"></div>' + `<div class="campo" id="cj-de"${X.que === 'carga' ? '' : ' hidden'}><span class="et">¿De dónde sale la plata?</span>${seg('cjDe', [['fis', 'Plata en físico'], ['otra', 'Nequi o banco']], X.de)}</div>` + campo('x-c', 'Nota (opcional)', '<input id="x-c" autocomplete="off">') + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  p: () => '<button class="bt p w" data-a="okPasar">Guardar</button>', ini: () => pintaSug()
};
function pintaSug() { const d = X.que === 'carga' ? X.c.deb : -X.c.deb; $('#cj-s').innerHTML = d > 0 ? `<div class="sug" style="margin-top:-12px"><button data-a="cjV" data-v="${d}">Lo que falta devolver: ${plata(d)}</button></div>` : ''; }
Object.assign(A, {
  cjDe: (v, b) => { X.de = v; elegir(b); },
  okPasar: () => { const total = aPlata($('#x-t').value); if (!total) return avisoHoja('Escribe el valor.'); if (X.que === 'vuelve' && total > X.c.rec) return avisoHoja(`En recargas solo hay ${plata(Math.max(0, X.c.rec))}.`); guardaCaja({ que: X.que, total, ...(X.que === 'carga' ? { de: X.de } : {}), concepto: $('#x-c').value.trim() }); finCaja(X.c.deb); }
});

/* ---------- no está como debería ---------- */
const MOTIVOS = ['Faltó plata', 'Sobró plata', 'Se anotó mal', BASE];
const difCta = k => { const t = $('#cq-' + k).value; return t === '' ? 0 : aPlata(t) - X.antes[k]; };
const difCtaTxt = d => d ? `<b class="${d < 0 ? 'roj' : 'azu'}">${d < 0 ? 'Faltan' : 'Sobran'} ${plata(Math.abs(d))}</b>` : 'Cuadra';
H.cuadre = {
  pre: a => { const c = caja(tienda()); X = { antes: { fis: c.fis, tom: c.tom, rec: c.rec, deb: c.deb }, motivo: a === 'base' ? BASE : '' }; }, t: a => a === 'base' ? 'Para empezar' : 'No está como debería',
  h: a => `<p>${a === 'base' ? 'Cuenta la plata de la caja y mira el saldo en la página. Escribe lo que hay ahora.' : 'Escribe lo que hay de verdad. Queda un registro con la fecha y la hora que dice que no cuadraban las cuentas.'}</p>` + CTA.map(([k, n]) => campo('cq-' + k, k === 'rec' ? n + ' (saldo de la página)' : n, `<input id="cq-${k}" class="plata" data-i="cuadre" data-k="${k}" inputmode="numeric" autocomplete="off" value="${X.antes[k] < 0 ? '' : X.antes[k] ? miles(X.antes[k]) : a === 'base' ? '' : '0'}"${a === 'base' ? ' placeholder="0"' : ''}>`) + (a === 'base' ? '' : `<p class="sua" style="margin-top:-9px">La app dice ${plata(X.antes[k])}. <span id="cd-${k}">Cuadra</span></p>`)).join('') + `<div class="tt num"><div class="T" style="border:0;padding:0"><span>Total</span><span id="cq-tot">${plata(suma3(X.antes))}</span></div></div>` + (a === 'base' ? '' : `<div class="campo"><span class="et">¿Qué pasó?</span>${sugeridos('cqMot', MOTIVOS, X.motivo)}</div>`) + campo('cq-c', 'Nota (opcional)', `<input id="cq-c" autocomplete="off"${a === 'base' ? '' : ' placeholder="Ej.: faltó anotar una venta"'}>`),
  p: a => a === 'base' ? '<button class="bt p w" data-a="okCuadre">Guardar</button>' : '<button class="bt rj w" data-a="okCuadre">Guardar registro</button>'
};
I.cuadre = e => { const x = $('#cd-' + e.dataset.k); if (x) x.innerHTML = difCtaTxt(difCta(e.dataset.k)); $('#cq-tot').textContent = plata(suma3(X.antes) + CTA.reduce((a, [k]) => a + difCta(k), 0)); };
Object.assign(A, {
  cqMot: (v, b) => { X.motivo = X.motivo === v ? '' : v; $$('button', b.parentNode).forEach(x => x.style.cssText = x.dataset.v === X.motivo ? 'background:var(--ink);color:var(--bg)' : ''); },
  okCuadre: () => { const b = X.motivo === BASE, d = Object.fromEntries(CTA.map(([k]) => [k, difCta(k)])); if (!Object.values(d).some(Boolean)) return avisoHoja(b ? 'Escribe cuánta plata hay.' : 'Los valores están iguales. Cambia el que no cuadra.'); guardarRec({ t: 'descuadre', f: ahora(), antes: X.antes, queda: { ...Object.fromEntries(CTA.map(([k]) => [k, X.antes[k] + d[k]])), deb: b ? 0 : X.antes.deb }, motivo: X.motivo, concepto: $('#cq-c').value.trim(), ...firma() }); cerrar(); avisoHoja(b ? 'Listo. Desde aquí empiezan las cuentas.' : 'Valores corregidos. Quedó el registro con la fecha.'); }
});
H.detCaja = {
  viva: true, t: id => esc(tituloCaja(S.rec[id])),
  h: id => {
    const r = S.rec[id], l = (a, b) => b ? `<div><span>${a}</span><b style="text-align:right;overflow-wrap:anywhere">${b}</b></div>` : '', d = r.t === 'descuadre', b = r.motivo === BASE, plan = r.que === 'plan', fila = (n, a, q) => `<span>${n}</span><span>${plata(a)}</span><span${q !== a ? ` class="${q < a ? 'roj' : 'azu'}"` : ''}>${plata(q)}</span>`;
    return `<div class="tt num">${r.an ? '<div class="roj"><b>Anulado: no cuenta</b></div>' : ''}${l('Fecha', fechaHora(r.f))}${l('Persona', esc(r.quien))}${l('Motivo', b ? '' : esc(r.motivo))}${l(plan ? 'Detalle' : 'Nota', esc(r.concepto))}${plan ? l('Pagó con', r.m === 'Efectivo' ? 'Efectivo' : 'Nequi u otro') + l('Bajó de la página', plata(r.costo ?? r.total)) + (r.costo < r.total ? l('Ganancia', plata(r.total - r.costo)) : '') : ''}${l('Lo anotó', esc(r.por))}${tiendas().length > 1 && r.s ? l('Tienda', esc(tiendaN(r.s))) : ''}${d ? '' : `<div class="T"><span>Valor</span><span>${plata(r.total)}</span></div>`}</div>${d ? `<div class="cq num"><span class="sua">Cuenta</span><span class="sua">Decía</span><span class="sua">Había</span>${CTA.map(([k, n]) => fila(n, r.antes[k], r.queda[k])).join('')}${fila('Total', suma3(r.antes), suma3(r.queda))}</div>${b ? '' : `<p>${cambios(r).map(([, n, v]) => `${n}: ${v < 0 ? 'faltaban' : 'sobraban'} <b>${plata(Math.abs(v))}</b>.`).join('<br>')}</p>`}` : ''}`;
  },
  p: id => puede('anular') ? `<button class="bt r w" data-a="anular" data-v="${esc(id)}">${S.rec[id].an ? 'Restaurar' : 'Anular'}</button>` : '<button class="bt w" data-a="cerrar">Cerrar</button>'
};
