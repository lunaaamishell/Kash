'use strict';
/* Ingresos que no son ventas y pestaña Recargas.
   La pestaña lleva tres cuentas por tienda (ver caja() en datos.js):
   fis  plata en físico: todo lo que entra y sale en efectivo, menos la plata tomada
   tom  plata tomada: lo que alguien sacó de la caja y no ha devuelto
   rec  plata de recarga: lo que pagan por recargas. Va aparte: no suma en ventas ni en el físico.
   Registros nuevos: {t:'ingreso'}, {t:'caja', que:toma|devuelve|recarga|pagarec} y {t:'descuadre', antes, queda}. */

const INGRESOS = ['Fotocopias', 'Impresiones', 'Trabajos', 'Devolución', 'Aporte propio', 'Otros'];
const QUE = { toma: 'Tomaron plata', devuelve: 'Devolvieron plata', recarga: 'Recarga vendida', pagarec: 'Salió plata de recargas' };
const CTA = [['fis', 'Plata en físico'], ['tom', 'Plata tomada'], ['rec', 'Plata de recarga']];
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
const tituloCaja = r => r.t === 'descuadre' ? 'No cuadran las cuentas' : QUE[r.que] || 'Caja';
let topeC = 40;
const filaCaja = r => {
  const d = r.t === 'descuadre', ch = d ? cambios(r) : [], e = !d && (r.que === 'recarga' || r.que === 'devuelve');
  const sub = d ? ch.map(([, n, v]) => `${n} ${conSigno(v)}`).join(', ') : [r.quien, r.concepto].filter(Boolean).join(': ') || hora(r.f);
  return `<button class="mv${r.an ? ' an' : ''}" data-a="verCaja" data-v="${esc(r.id)}"><span class="mi ${e ? 'e' : 's'}">${ic(d ? 'alerta' : e ? 'ent' : 'sal')}</span><span><b>${esc(tituloCaja(r))}</b><span class="sua">${esc(sub)}</span></span><span class="v num ${d || !e ? 'roj' : 'azu'}">${d ? fechaCorta(r.f) : (e ? '' : '−') + plata(r.total)}<small>${r.an ? 'Anulado' : hora(r.f)}</small></span></button>`;
};
IC.recarga = 'M7 2.500h10a1 1 0 011 1v17a1 1 0 01-1 1H7a1 1 0 01-1-1v-17a1 1 0 011-1zM12.500 6.500l-3 4.500h5l-3 4.500M11 18.700h2'; IC.alerta = 'M12 3.500L22 20.500H2zM12 10v5M12 17.800h.01';
TABS.splice(-1, 0, ['recargas', 'Recargas', 'recarga']);
V.recargas = {
  shell: () => `<div class="cajas" id="cajas"></div><button class="bt rj w" id="cj-no" data-a="abrir" data-v="cuadre">${ic('alerta')}No está como debería</button><section class="st"><h2>Registros</h2><div id="lista"></div></section>`,
  pinta() {
    const c = caja(tienda()), n = v => `<strong class="num${v < 0 ? ' neg' : ''}">${plata(v)}</strong>`, b = (q, t) => `<button class="bt" data-a="abrir" data-v="${q}">${ic('add')}${t}</button>`;
    $('#cajas').innerHTML = `<div class="cj f"><span>Plata en físico en la tienda</span>${n(c.fis)}<small>Hoy en ventas: ${plata(c.hoyV)}, de eso ${plata(c.hoyE)} en efectivo</small></div><div class="cj"><span>Plata tomada</span>${n(c.tom)}${b('toma', 'Anotar')}<small>${c.hoyT ? `Hoy tomaron ${plata(c.hoyT)}` : 'Lo que sacan de la caja'}</small></div><div class="cj"><span>Plata de recarga</span>${n(c.rec)}${b('recarga', 'Anotar')}<small>${c.hoyR ? `Hoy en recargas: ${plata(c.hoyR)}` : 'Va aparte de las ventas'}</small></div>`;
    const l = S.recs.filter(r => esCaja(r) && deTienda(r));
    $('#lista').innerHTML = l.length ? Object.entries(porDia(l.slice(0, topeC))).map(([d, x]) => `<div class="dia"><span>${fechaLarga(d)}</span></div>${x.map(filaCaja).join('')}`).join('') + (l.length > topeC ? `<button class="bt w" style="margin-top:14px" data-a="masCaja">Ver más (${l.length - topeC})</button>` : '') : '<p class="sua">Aquí queda la fecha de cada recarga, de la plata que toman y de cada vez que no cuadran las cuentas.</p>';
  }
};
Object.assign(A, { verCaja: v => abrir('detCaja', v), masCaja: () => { topeC += 80; V.recargas.pinta(); } });

/* plata tomada y recargas comparten la hoja */
const hojaCaja = (dos, tit, ini) => ({
  pre: () => { X = { que: ini }; }, t: () => tit,
  h: () => `<div class="campo">${seg('cjQue', dos, X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', 0)) + (ini === 'recarga' ? `<div class="sug" style="margin-top:-12px">${[1000, 2000, 5000, 10000, 20000].map(v => `<button data-a="cjV" data-v="${v}">${plata(v)}</button>`).join('')}</div>` : campo('x-q', '¿Quién?', `<input id="x-q" autocomplete="off" placeholder="Nombre">`)) + campo('x-c', ini === 'recarga' ? 'Número u operador (opcional)' : '¿Para qué? (opcional)', `<input id="x-c" autocomplete="off">`) + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  p: () => '<button class="bt p w" data-a="okCaja">Guardar</button>'
});
const NOTA = { toma: 'Se resta de la plata en físico.', devuelve: 'Vuelve a sumar en la plata en físico.', recarga: 'Suma solo en plata de recarga. No cuenta como venta.', pagarec: 'Para cuando usas esa plata, por ejemplo para comprar más saldo.' };
H.toma = hojaCaja([['toma', 'Tomaron'], ['devuelve', 'Devolvieron']], 'Plata tomada', 'toma');
H.recarga = hojaCaja([['recarga', 'Vendí recarga'], ['pagarec', 'Saqué plata']], 'Plata de recarga', 'recarga');
Object.assign(A, {
  cjQue: (v, b) => { X.que = v; elegir(b); $('#cj-n').textContent = NOTA[v]; }, cjV: v => { $('#x-t').value = miles(v); },
  okCaja: () => {
    const total = aPlata($('#x-t').value), quien = $('#x-q')?.value.trim() || ''; if (!total) return avisoHoja('Escribe el valor.'); if ($('#x-q') && !quien) { $('#x-q').focus(); return avisoHoja('Escribe el nombre de la persona.'); }
    const c = caja(tienda()); if (X.que === 'devuelve' && total > c.tom) return avisoHoja(`Solo hay ${plata(Math.max(0, c.tom))} de plata tomada.`); if (X.que === 'pagarec' && total > c.rec) return avisoHoja(`Solo hay ${plata(Math.max(0, c.rec))} de recargas.`);
    guardarRec({ t: 'caja', que: X.que, f: leeFecha('x-f'), total, quien, concepto: $('#x-c').value.trim(), ...firma() }); cerrar(); avisoHoja('Guardado.');
  }
});

/* ---------- no está como debería ---------- */
const MOTIVOS = ['Faltó plata', 'Sobró plata', 'Se anotó mal', 'Base para empezar'];
const difCta = k => { const t = $('#cq-' + k).value; return t === '' ? 0 : aPlata(t) - X.antes[k]; };
const difCtaTxt = d => d ? `<b class="${d < 0 ? 'roj' : 'azu'}">${d < 0 ? 'Faltan' : 'Sobran'} ${plata(Math.abs(d))}</b>` : 'Cuadra';
H.cuadre = {
  pre: () => { const c = caja(tienda()); X = { antes: { fis: c.fis, tom: c.tom, rec: c.rec }, motivo: '' }; }, t: () => 'No está como debería',
  h: () => '<p>Escribe lo que hay de verdad. Queda un registro con la fecha y la hora que dice que no cuadraban las cuentas.</p>' + CTA.map(([k, n]) => campo('cq-' + k, n, `<input id="cq-${k}" class="plata" data-i="cuadre" data-k="${k}" inputmode="numeric" autocomplete="off" value="${X.antes[k] < 0 ? '' : X.antes[k] ? miles(X.antes[k]) : '0'}">`) + `<p class="sua" style="margin-top:-9px">La app dice ${plata(X.antes[k])}. <span id="cd-${k}">Cuadra</span></p>`).join('') + `<div class="campo"><span class="et">¿Qué pasó?</span>${sugeridos('cqMot', MOTIVOS, X.motivo)}</div>` + campo('cq-c', 'Nota (opcional)', '<input id="cq-c" autocomplete="off" placeholder="Ej.: faltó anotar una venta">'),
  p: () => '<button class="bt rj w" data-a="okCuadre">Guardar registro</button>'
};
I.cuadre = e => { $('#cd-' + e.dataset.k).innerHTML = difCtaTxt(difCta(e.dataset.k)); };
Object.assign(A, {
  cqMot: (v, b) => { X.motivo = X.motivo === v ? '' : v; $$('button', b.parentNode).forEach(x => x.style.cssText = x.dataset.v === X.motivo ? 'background:var(--ink);color:var(--bg)' : ''); },
  okCuadre: () => { const d = Object.fromEntries(CTA.map(([k]) => [k, difCta(k)])); if (!Object.values(d).some(Boolean)) return avisoHoja('Los valores están iguales. Cambia el que no cuadra.'); guardarRec({ t: 'descuadre', f: ahora(), antes: X.antes, queda: Object.fromEntries(CTA.map(([k]) => [k, X.antes[k] + d[k]])), motivo: X.motivo, concepto: $('#cq-c').value.trim(), ...firma() }); cerrar(); avisoHoja('Valores corregidos. Quedó el registro con la fecha.'); }
});
H.detCaja = {
  viva: true, t: id => esc(tituloCaja(S.rec[id])),
  h: id => { const r = S.rec[id], l = (a, b) => b ? `<div><span>${a}</span><b style="text-align:right;overflow-wrap:anywhere">${b}</b></div>` : '', d = r.t === 'descuadre'; return `<div class="tt num">${r.an ? '<div class="roj"><b>Anulado: no cuenta</b></div>' : ''}${l('Fecha', fechaHora(r.f))}${l('Persona', esc(r.quien))}${l('Motivo', esc(r.motivo))}${l(r.que === 'recarga' ? 'Detalle' : 'Nota', esc(r.concepto))}${l('Lo anotó', esc(r.por))}${tiendas().length > 1 && r.s ? l('Tienda', esc(tiendaN(r.s))) : ''}${d ? '' : `<div class="T"><span>Valor</span><span>${plata(r.total)}</span></div>`}</div>${d ? `<div class="cq num"><span class="sua">Cuenta</span><span class="sua">Decía</span><span class="sua">Había</span>${CTA.map(([k, n]) => { const c = r.queda[k] - r.antes[k]; return `<span>${n}</span><span>${plata(r.antes[k])}</span><span${c ? ` class="${c < 0 ? 'roj' : 'azu'}"` : ''}>${plata(r.queda[k])}</span>`; }).join('')}</div><p>${cambios(r).map(([, n, v]) => `${n}: ${v < 0 ? 'faltaban' : 'sobraban'} <b>${plata(Math.abs(v))}</b>.`).join('<br>')}</p>` : ''}`; },
  p: id => puede('anular') ? `<button class="bt r w" data-a="anular" data-v="${esc(id)}">${S.rec[id].an ? 'Restaurar' : 'Anular'}</button>` : '<button class="bt w" data-a="cerrar">Cerrar</button>'
};
