'use strict';
/* Ingresos que no son ventas y pestaña Recargas.
   La pestaña lleva tres cuentas por tienda (ver caja() en datos.js) y su total:
   fis  plata en físico: lo que entra y sale en efectivo
   tom  plata tomada: lo que alguien sacó de la caja y no ha devuelto
   rec  plata de recargas: caja aparte con lo que pagan por los planes de Claro, Tigo y demás. No se mezcla con la de la tienda.
   Si recargas usa plata de la tienda (por ejemplo para dar vueltas), queda debiéndola: deb.
   Registros nuevos: {t:'ingreso'}, {t:'caja', que:toma|devuelve|entra|sale|coge|paga} y {t:'descuadre', antes, queda}. */

const INGRESOS = ['Fotocopias', 'Impresiones', 'Trabajos', 'Devolución', 'Aporte propio', 'Otros'];
const QUE = { toma: 'Tomaron plata', devuelve: 'Devolvieron plata', entra: 'Entró una recarga', sale: 'Salió plata de recargas', coge: 'Se cogió de la plata en físico', paga: 'Se devolvió a la plata en físico' };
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
const tituloCaja = r => r.t === 'descuadre' ? r.motivo === BASE ? BASE : 'No cuadran las cuentas' : QUE[r.que] || 'Caja';
let topeC = 40;
const R = { per: 'mes', d1: '', d2: '', seg: 'mov' }; // periodo y vista de esta pestaña
const filaCaja = r => {
  const d = r.t === 'descuadre', b = r.motivo === BASE, pasa = r.que === 'coge' || r.que === 'paga', e = r.que === 'entra' || r.que === 'devuelve', m = r.que === 'toma' || r.que === 'sale';
  const sub = d ? cambios(r).map(([, n, v]) => b ? `${n} ${plata(r.queda[CTA.find(x => x[1] === n)[0]])}` : `${n} ${conSigno(v)}`).join(', ') : [r.quien || r.op, r.concepto].filter(Boolean).join(': ') || hora(r.f);
  return `<button class="mv${r.an ? ' an' : ''}" data-a="verCaja" data-v="${esc(r.id)}"><span class="mi ${d && !b || m || r.que === 'coge' ? 's' : e ? 'e' : ''}">${ic(d ? b ? 'lista' : 'alerta' : pasa ? 'mover' : e ? 'ent' : 'sal')}</span><span><b>${esc(tituloCaja(r))}</b><span class="sua">${esc(sub)}</span></span><span class="v num ${d ? b ? '' : 'roj' : m ? 'roj' : e ? 'azu' : ''}">${d ? fechaCorta(r.f) : (m ? '−' : '') + plata(r.total)}<small>${r.an ? 'Anulado' : hora(r.f)}</small></span></button>`;
};
IC.recarga = 'M7 2.500h10a1 1 0 011 1v17a1 1 0 01-1 1H7a1 1 0 01-1-1v-17a1 1 0 011-1zM12.500 6.500l-3 4.500h5l-3 4.500M11 18.700h2'; IC.alerta = 'M12 3.500L22 20.500H2zM12 10v5M12 17.800h.01';
TABS.splice(-1, 0, ['recargas', 'Recargas', 'recarga']);
const abreCaja = (v, id, t, i = '', cl = '') => `<button class="bt${cl}" data-a="abrir" data-v="${v}"${id ? ` data-id="${id}"` : ''}>${i ? ic(i) : ''}${t}</button>`;
const debeTxt = d => `Devuelva ${plata(d)} de la plata de recargas a la plata en físico`;
V.recargas = {
  shell: () => `<div id="cj-av"></div><div class="cajas" id="cajas"></div><button class="bt rj w" id="cj-no" data-a="abrir" data-v="cuadre">${ic('alerta')}No está como debería</button><div class="chips" id="rpers" style="margin-top:22px"></div><div class="fila" style="margin:12px 0 4px"><div class="g">${seg('rSeg', [['mov', 'Registros'], ['est', 'Gráficos']], R.seg)}</div><button class="bt" data-a="excelRec" aria-label="Excel de recargas">${ic('tabla')}Excel</button></div><div id="lista"></div>`,
  pinta() {
    const c = caja(tienda()), n = v => `<strong class="num${v < 0 ? ' neg' : ''}">${plata(v)}</strong>`;
    $('#cj-av').innerHTML = (c.base ? '' : `<div class="avr"><b>Para empezar</b><span>Escribe cuánta plata hay ahora en la tienda y cuánta hay en recargas.</span>${abreCaja('cuadre', 'base', 'Escribir los valores', '', ' p')}</div>`)
      + (c.deb > 0 ? `<div class="avr"><b>${debeTxt(c.deb)}</b><span>Recargas usó esa plata de la tienda y la está debiendo.</span>${abreCaja('paga', '', 'Ya la devolví', '', ' p')}</div>` : '');
    $('#cajas').innerHTML = `<div class="cj f"><span>Plata en físico en la tienda</span>${n(c.fis)}<small>Hoy en ventas: ${plata(c.hoyV)}, de eso ${plata(c.hoyE)} en efectivo</small></div><div class="cj"><span>Plata tomada</span>${n(c.tom)}${abreCaja('toma', '', 'Tomar plata')}<small>${c.hoyT ? `Hoy tomaron ${plata(c.hoyT)}` : 'La que alguien sacó y no ha devuelto'}</small></div><div class="cj"><span>Plata de recargas</span>${n(c.rec)}<small>${c.hoyR ? `Hoy entraron ${plata(c.hoyR)} por recargas` : 'Caja aparte: no se mezcla con la tienda'}</small><div class="cjb">${abreCaja('recarga', '', 'Entró recarga')}${abreCaja('coge', '', 'Coger de físico')}</div></div><div class="cj t"><span>Total</span>${n(c.total)}<small>Plata en físico + plata tomada + plata de recargas</small></div>`;
    $('#rpers').innerHTML = chipsPer('rPer', R); const l = recsRec();
    if (R.seg === 'est') { $('#lista').innerHTML = estRec(l); dibujaGraf(l, R, mueveRec); return; }
    $('#lista').innerHTML = l.length ? Object.entries(porDia(l.slice(0, topeC))).map(([d, x]) => `<div class="dia"><span>${fechaLarga(d)}</span><span class="num">${plata(resumenRec(x).entro)}</span></div>${x.map(filaCaja).join('')}`).join('') + (l.length > topeC ? `<button class="bt w" style="margin-top:14px" data-a="masCaja">Ver más (${l.length - topeC})</button>` : '') : `<p class="sua" style="padding:14px 0">${S.recs.some(r => esCaja(r) && deTienda(r)) ? 'No hay registros en estas fechas.' : 'Aquí queda la fecha de cada recarga, de la plata que toman o pasan de un lado a otro y de cada vez que no cuadran las cuentas.'}</p>`;
  }
};

/* ---------- gráficos y Excel: solo recargas ---------- */
const recsRec = () => { const [a, b] = rango(R); return S.recs.filter(r => esCaja(r) && deTienda(r) && r.f.slice(0, 10) >= a && r.f.slice(0, 10) <= b); };
// Lo que entra y sale de recargas de verdad. Lo que se presta de la tienda se cuenta aparte.
const mueveRec = r => r.an ? [] : r.que === 'entra' ? [{ v: r.total }] : r.que === 'sale' ? [{ v: -r.total }] : [];
const OPER = ['Claro', 'Tigo', 'Movistar', 'WOM', 'Otro'];
const operDe = r => r.op || OPER.find(o => o !== 'Otro' && norm(r.concepto).split(/[^a-z]+/).includes(norm(o))) || 'Sin operador';
function resumenRec(recs) {
  const o = { entro: 0, n: 0, salio: 0, cogio: 0, pago: 0, tomo: 0, dev: 0, ops: {}, por: {}, sem: Array(7).fill(0), malas: 0, dif: { fis: 0, tom: 0, rec: 0 } };
  for (const r of recs) {
    if (r.an) continue; const v = r.total;
    if (r.t === 'descuadre') { if (r.motivo !== BASE) { o.malas++; cambios(r).forEach(([k, , d]) => o.dif[k] += d); } continue; }
    if (r.que === 'entra') { o.entro += v; o.n++; const p = o.ops[operDe(r)] ||= { v: 0, n: 0 }; p.v += v; p.n++; const q = o.por[r.venN || r.por || 'Sin nombre'] ||= { v: 0, n: 0 }; q.v += v; q.n++; o.sem[deIso(r.f).getDay()] += v; }
    else { const k = { sale: 'salio', coge: 'cogio', paga: 'pago', toma: 'tomo', devuelve: 'dev' }[r.que]; if (k) o[k] += v; }
  }
  o.prom = o.n ? o.entro / o.n : 0; return o;
}
const mejorRec = recs => Object.entries(porDia(recs)).map(([d, l]) => ({ d, ...resumenRec(l) })).filter(x => x.entro > 0).sort((a, b) => b.entro - a.entro)[0] || null;
function estRec(recs) {
  const x = resumenRec(recs), [a, b, q] = rango(R), nd = diasPeriodo(recs, R), mias = S.recs.filter(r => esCaja(r) && deTienda(r)), base = a === b ? mias.filter(r => r.f.slice(0, 7) === hoy().slice(0, 7)) : recs, md = mejorRec(base), h = resumenRec(mias.filter(r => r.f.slice(0, 10) === hoy()));
  const k = (t, v, n = '') => `<div><span class="sua">${t}</span><strong class="num">${v}</strong>${n ? `<span class="sua">${n}</span>` : ''}</div>`, fil = (t, f) => `<tr><th scope="row">${t}</th><td>${f(h)}</td><td>${md ? f(md) : '–'}</td></tr>`, orden = o => Object.entries(o).sort((p, z) => z[1].v - p[1].v).map(([n, p]) => [`${n} (${p.n})`, p.v]);
  return `<div class="cif num"><div><span class="sua">Entró por recargas ${q}</span><strong>${plata(x.entro)}</strong></div><div><span class="sua">Salió</span><strong class="roj">${plata(x.salio)}</strong></div><div><span class="sua">Quedó</span><strong class="${x.entro < x.salio ? 'roj' : 'azu'}">${plata(x.entro - x.salio)}</strong></div></div>
  <div class="kpi">${k('Recargas', x.n, nd > 1 ? `${cantTxt(Math.round(x.n / nd * 10) / 10)} por día` : 'ese día')}${k('Promedio', plata(x.prom), 'cada recarga')}${k('Se cogió de la tienda', plata(x.cogio), `y se devolvió ${plata(x.pago)}`)}${k('No cuadró', x.malas === 1 ? '1 vez' : x.malas + ' veces', x.dif.rec ? `en recargas ${x.dif.rec < 0 ? 'faltó' : 'sobró'} ${plata(Math.abs(x.dif.rec))}` : '')}</div>
  <section class="st"><h2>Entró y salió ${a === b ? 'por hora' : nd > 70 ? 'por mes' : 'por día'}</h2><div class="ley" id="ley"></div><div class="graf"><svg id="g1" role="img" aria-label="Barras de lo que entró y salió en recargas"></svg></div></section>
  <section class="st"><h2>Hoy frente al mejor día</h2><table class="cmp num"><thead><tr><th scope="col"></th><th scope="col">Hoy</th><th scope="col">${md ? fechaCorta(md.d) : 'Mejor día'}</th></tr></thead><tbody>${fil('Entró', o => plata(o.entro))}${fil('Recargas', o => o.n)}${fil('Promedio', o => plata(o.prom))}</tbody></table></section>
  <section class="st"><h2>Por operador</h2>${barras(orden(x.ops), 'Aún no hay recargas en estas fechas.')}</section>
  ${nd > 6 ? `<section class="st"><h2>Por día de la semana</h2>${barras([1, 2, 3, 4, 5, 6, 0].map(i => [DIA[i][0].toUpperCase() + DIA[i].slice(1), x.sem[i]]), 'Aún no hay recargas.')}</section>` : ''}
  ${Object.keys(x.por).length > 1 ? `<section class="st"><h2>Quién las hizo</h2>${barras(orden(x.por), '')}</section>` : ''}`;
}
function hojasRecargas(recs, titulo) {
  const as = [...recs].sort((a, b) => a.f < b.f ? -1 : 1), viv = as.filter(r => !r.an), x = resumenRec(viv), c = caja(tienda()), est = r => r.an ? 'Anulado' : 'Activo', md = mejorRec(viv);
  const dia = Object.entries(porDia(viv)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, l]) => { const o = resumenRec(l); return [d, o.n, o.entro, o.salio, o.entro - o.salio, o.cogio, o.pago]; }), ops = Object.entries(x.ops).sort((a, b) => b[1].v - a[1].v), por = Object.entries(x.por).sort((a, b) => b[1].v - a[1].v);
  const gDia = en => ({ tipo: 'col', titulo: 'Entró y salió por día', hoja: 'Por día', n: dia.length, cat: 0, fecha: true, series: [['Entró', 2, '1C3EAC'], ['Salió', 3, 'C13536']], datos: dia.map(d => [d[0], d[2], d[3]]), en });
  const gOp = en => ({ tipo: 'pie', titulo: 'Recargas por operador', hoja: 'Por operador', n: ops.length, cat: 0, series: [['Entró', 2, '1C3EAC']], datos: ops.map(o => [o[0], o[1].v]), en });
  const otros = as.filter(r => r.t === 'caja' && r.que !== 'entra'), mal = as.filter(r => r.t === 'descuadre');
  return [
    { n: 'Resumen', anchos: [36, 18, 4, 14, 14, 14, 14, 14, 14], libre: [[[negocioN() + ': recargas', 'tit']], [[titulo, 't']], [], [['Entró por recargas', 'b'], [x.entro, 'pb']], [['Número de recargas', 't'], [x.n, 'q']], [['Promedio de cada recarga', 't'], [Math.round(x.prom), 'p']], [['Salió de recargas', 't'], [x.salio, 'p']], [['Quedó', 'b'], [x.entro - x.salio, 'pb']], [], [['Se cogió de la plata en físico', 't'], [x.cogio, 'p']], [['Se devolvió a la plata en físico', 't'], [x.pago, 'p']], [['Veces que no cuadró', 't'], [x.malas, 'q']], [], [['Mejor día', 't'], [md ? md.d : '', 'd']], [['Entró ese día', 't'], [md ? md.entro : 0, 'p']], [], [['Ahora mismo', 'b']], [['Plata en físico en la tienda', 't'], [c.fis, 'p']], [['Plata tomada', 't'], [c.tom, 'p']], [['Plata de recargas', 't'], [c.rec, 'p']], [['Total', 'b'], [c.total, 'pb']], [['Falta devolver a la plata en físico', 't'], [Math.max(0, c.deb), 'p']]], graf: [gDia([3, 1, 12, 18]), gOp([3, 19, 10, 36])] },
    { n: 'Por día', tot: true, cols: [['Fecha', 'd', 13], ['Recargas', 'q', 11, 1], ['Entró', 'p', 15], ['Salió', 'p', 15], ['Quedó', 'p', 15], ['Cogido de la tienda', 'p', 20], ['Devuelto a la tienda', 'p', 20]], filas: dia, graf: [gDia([8, 1, 17, 20])] },
    { n: 'Recargas', cols: [['Fecha', 'f', 18], ['Operador', 't', 16], ['Valor', 'p', 14], ['Nota', 't', 34], ['Lo anotó', 't', 28], ['Estado', 't', 10]], filas: as.filter(r => r.que === 'entra').map(r => [r.f, operDe(r), r.total, r.concepto, r.venN || r.por || '', est(r)]) },
    { n: 'Por operador', cols: [['Operador', 't', 20], ['Recargas', 'q', 11], ['Entró', 'p', 15]], filas: ops.map(([o, p]) => [o, p.n, p.v]), graf: [gOp([4, 1, 11, 18])] },
    { n: 'Quién las hizo', cols: [['Persona', 't', 30], ['Recargas', 'q', 11], ['Entró', 'p', 15]], filas: por.map(([o, p]) => [o, p.n, p.v]) },
    { n: 'Otros movimientos', cols: [['Fecha', 'f', 18], ['Registro', 't', 32], ['Valor', 'p', 14], ['Persona', 't', 18], ['Nota', 't', 34], ['Lo anotó', 't', 28], ['Estado', 't', 10]], filas: otros.map(r => [r.f, tituloCaja(r), r.total, r.quien || '', r.concepto, r.venN || r.por || '', est(r)]) },
    { n: 'No cuadraron', cols: [['Fecha', 'f', 18], ['Registro', 't', 24], ['Motivo', 't', 18], ['Nota', 't', 28], ['Físico decía', 'p', 14], ['Físico había', 'p', 14], ['Tomada decía', 'p', 14], ['Tomada había', 'p', 14], ['Recargas decía', 'p', 15], ['Recargas había', 'p', 15], ['Total decía', 'p', 14], ['Total había', 'p', 14], ['Lo anotó', 't', 28], ['Estado', 't', 10]], filas: mal.map(r => [r.f, tituloCaja(r), r.motivo === BASE ? '' : r.motivo, r.concepto, ...CTA.flatMap(([k]) => [r.antes[k], r.queda[k]]), suma3(r.antes), suma3(r.queda), r.venN || r.por || '', est(r)]) }
  ];
}
Object.assign(A, {
  rPer: v => { if (v === 'rango') return abrir('fechas'); R.per = v; topeC = 40; V.recargas.pinta(); }, rSeg: (v, b) => { R.seg = v; elegir(b); V.recargas.pinta(); },
  excelRec: () => exportar(recsRec(), `Recargas ${rango(R)[2]}`, hojasRecargas, 'Recargas ')
});
Object.assign(A, { verCaja: v => abrir('detCaja', v), masCaja: () => { topeC += 80; V.recargas.pinta(); } });
const guardaCaja = o => guardarRec({ t: 'caja', f: leeFecha('x-f'), quien: '', concepto: '', ...o, ...firma() });
const finCaja = antes => { cerrar(); const d = caja(tienda()).deb, x = d > 0 && d !== antes; avisoHoja(x ? `Guardado. ${debeTxt(d)}.` : 'Guardado.', x ? 6000 : 3600); };

/* ---------- plata tomada ---------- */
const NOTA = { toma: 'Se resta de la plata en físico. El total no cambia.', devuelve: 'Vuelve a la plata en físico. El total no cambia.', entra: 'Suma en plata de recargas. No cuenta como venta de la tienda.', sale: 'Se resta de plata de recargas, por ejemplo cuando le pagas a la página.' };
H.toma = {
  pre: () => { X = { que: 'toma' }; }, t: () => 'Plata tomada',
  h: () => `<div class="campo">${seg('cjQue', [['toma', 'Tomaron'], ['devuelve', 'Devolvieron']], X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', 0)) + campo('x-q', '¿Quién?', '<input id="x-q" autocomplete="off" placeholder="Nombre">') + campo('x-c', '¿Para qué? (opcional)', '<input id="x-c" autocomplete="off">') + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  p: () => '<button class="bt p w" data-a="okCaja">Guardar</button>'
};
Object.assign(A, {
  cjQue: (v, b) => { X.que = v; elegir(b); $('#cj-n').textContent = NOTA[v]; $('#cj-vu')?.toggleAttribute('hidden', v !== 'entra'); pintaVueltas(); }, cjV: v => { $('#x-t').value = miles(v); pintaVueltas(); },
  okCaja: () => {
    const total = aPlata($('#x-t').value), quien = $('#x-q').value.trim(), c = caja(tienda()); if (!total) return avisoHoja('Escribe el valor.'); if (!quien) { $('#x-q').focus(); return avisoHoja('Escribe el nombre de la persona.'); }
    if (X.que === 'devuelve' && total > c.tom) return avisoHoja(`Solo hay ${plata(Math.max(0, c.tom))} de plata tomada.`); guardaCaja({ que: X.que, total, quien, concepto: $('#x-c').value.trim() }); finCaja(c.deb);
  }
});

/* ---------- plata de recargas ---------- */
H.recarga = {
  pre: () => { X = { que: 'entra', de: '', op: '', c: caja(tienda()) }; }, t: () => 'Plata de recargas',
  h: () => `<div class="campo">${seg('cjQue', [['entra', 'Entró'], ['sale', 'Salió']], X.que)}</div>` + campo('x-t', 'Valor', inPlata('x-t', 0, 'cjVu')) + `<div class="sug" style="margin-top:-12px">${[5000, 10000, 20000, 30000, 50000].map(v => `<button data-a="cjV" data-v="${v}">${plata(v)}</button>`).join('')}</div><div id="cj-vu" style="display:grid;gap:14px">${campo('x-p', '¿Con cuánto pagó el cliente? (opcional)', inPlata('x-p', 0, 'cjVu'))}<div id="cj-f"></div><div class="campo"><span class="et">Operador (opcional)</span>${sugeridos('cjOp', OPER, X.op)}</div></div>` + campo('x-c', 'Nota (opcional)', '<input id="x-c" autocomplete="off" placeholder="Ej.: plan del mes">') + campoFecha('x-f') + `<p class="sua" id="cj-n">${NOTA[X.que]}</p>`,
  p: () => '<button class="bt p w" data-a="okRecarga">Guardar</button>'
};
const vueltas = () => X.que === 'entra' ? Math.max(0, aPlata($('#x-p')?.value) - aPlata($('#x-t').value)) * !!aPlata($('#x-t').value) : 0;
// Si en recargas no hay para las vueltas, se propone cogerlas de la tienda.
const deDonde = v => X.de || (X.c.rec < v ? 'fis' : 'rec');
function pintaVueltas() {
  const e = $('#cj-f'); if (!e) return; const v = vueltas(), d = deDonde(v);
  e.innerHTML = v ? `<div class="tt num"><div class="T" style="border:0;padding:0"><span>Vueltas</span><span>${plata(v)}</span></div><span class="et">¿De dónde salen?</span>${seg('cjDe', [['rec', 'De recargas'], ['fis', 'De la tienda']], d)}<span class="sua">${d === 'fis' ? `Quedas debiendo ${plata(v)} a la plata en físico.` : X.c.rec < v ? `En recargas solo hay ${plata(Math.max(0, X.c.rec))}.` : 'Salen de la misma plata de recargas.'}</span></div>` : '';
}
I.cjVu = pintaVueltas;
const guardaCoge = (total, concepto) => guardaCaja({ que: 'coge', total, concepto });
Object.assign(A, {
  cjDe: v => { X.de = v; pintaVueltas(); }, cjOp: (v, b) => { X.op = X.op === v ? '' : v; $$('button', b.parentNode).forEach(x => x.style.cssText = x.dataset.v === X.op ? 'background:var(--ink);color:var(--bg)' : ''); },
  okRecarga: () => {
    const total = aPlata($('#x-t').value), pago = aPlata($('#x-p').value), v = vueltas(), nota = $('#x-c').value.trim(); if (!total) return avisoHoja('Escribe el valor de la recarga.');
    if (X.que === 'entra' && pago && pago < total) return avisoHoja('El cliente pagó menos de lo que vale la recarga.'); if (X.que === 'sale' && total > X.c.rec) return avisoHoja(`En recargas solo hay ${plata(Math.max(0, X.c.rec))}. Si falta, usa “Coger de físico”.`);
    guardaCaja({ que: X.que, total, concepto: nota, ...(X.que === 'entra' && X.op ? { op: X.op } : {}) }); if (v && deDonde(v) === 'fis') guardaCoge(v, `Vueltas de una recarga de ${plata(total)}`); finCaja(X.c.deb);
  }
});
H.coge = {
  pre: () => { X = { c: caja(tienda()) }; }, t: () => 'Coger de la plata en físico',
  h: () => '<p>Úsalo cuando en recargas no alcanza y coges plata de la tienda.</p>' + campo('x-t', '¿Cuánto cogiste?', inPlata('x-t', 0)) + campo('x-c', '¿Para qué? (opcional)', '<input id="x-c" autocomplete="off" placeholder="Ej.: para dar vueltas">') + campoFecha('x-f') + '<p class="sua">Queda anotado que recargas le debe esa plata a la tienda, hasta que la devuelvas.</p>',
  p: () => '<button class="bt p w" data-a="okCoge">Guardar</button>'
};
H.paga = {
  pre: () => { X = { c: caja(tienda()) }; }, t: () => 'Devolver a la plata en físico',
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
  h: a => `<p>${a === 'base' ? 'Cuenta la plata de la tienda y la de recargas por separado. Escribe lo que hay ahora.' : 'Escribe lo que hay de verdad. Queda un registro con la fecha y la hora que dice que no cuadraban las cuentas.'}</p>` + CTA.map(([k, n]) => campo('cq-' + k, n, conCeros(`<input id="cq-${k}" class="plata" data-i="cuadre" data-k="${k}" inputmode="numeric" autocomplete="off" value="${X.antes[k] < 0 ? '' : X.antes[k] ? miles(X.antes[k]) : a === 'base' ? '' : '0'}"${a === 'base' ? ' placeholder="0"' : ''}>`)) + (a === 'base' ? '' : `<p class="sua" style="margin-top:-9px">La app dice ${plata(X.antes[k])}. <span id="cd-${k}">Cuadra</span></p>`)).join('') + `<div class="tt num"><div class="T" style="border:0;padding:0"><span>Total</span><span id="cq-tot">${plata(suma3(X.antes))}</span></div></div>` + (a === 'base' ? '' : `<div class="campo"><span class="et">¿Qué pasó?</span>${sugeridos('cqMot', MOTIVOS, X.motivo)}</div>`) + campo('cq-c', 'Nota (opcional)', `<input id="cq-c" autocomplete="off"${a === 'base' ? '' : ' placeholder="Ej.: faltó anotar una venta"'}>`),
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
    const r = S.rec[id], l = (a, b) => b ? `<div><span>${a}</span><b style="text-align:right;overflow-wrap:anywhere">${b}</b></div>` : '', d = r.t === 'descuadre', b = r.motivo === BASE, fila = (n, a, q) => `<span>${n}</span><span>${plata(a)}</span><span${q !== a ? ` class="${q < a ? 'roj' : 'azu'}"` : ''}>${plata(q)}</span>`;
    return `<div class="tt num">${r.an ? '<div class="roj"><b>Anulado: no cuenta</b></div>' : ''}${l('Fecha', fechaHora(r.f))}${l('Persona', esc(r.quien))}${l('Operador', esc(r.op))}${l('Motivo', b ? '' : esc(r.motivo))}${l('Nota', esc(r.concepto))}${l('Lo anotó', esc(r.por))}${tiendas().length > 1 && r.s ? l('Tienda', esc(tiendaN(r.s))) : ''}${d ? '' : `<div class="T"><span>Valor</span><span>${plata(r.total)}</span></div>`}</div>${d ? `<div class="cq num"><span class="sua">Cuenta</span><span class="sua">Decía</span><span class="sua">Había</span>${CTA.map(([k, n]) => fila(n, r.antes[k], r.queda[k])).join('')}${fila('Total', suma3(r.antes), suma3(r.queda))}</div>${b ? '' : `<p>${cambios(r).map(([, n, v]) => `${n}: ${v < 0 ? 'faltaban' : 'sobraban'} <b>${plata(Math.abs(v))}</b>.`).join('<br>')}</p>`}` : ''}`;
  },
  p: id => puede('anular') ? `<button class="bt r w" data-a="anular" data-v="${esc(id)}">${S.rec[id].an ? 'Restaurar' : 'Anular'}</button>` : '<button class="bt w" data-a="cerrar">Cerrar</button>'
};
