'use strict';
/* Pestaña Ganancias: solo lo que se gana. Por cada producto vendido: precio de venta menos lo que costó.
   También el calendario que comparten Balance, Recargas y Ganancias. */

const G = { per: 'mes', d1: '', d2: '', seg: 'mov' }; // periodo y vista de esta pestaña
IC.ganancia = 'M3 17l6-6 4 4 8-8M15 7h6v6'; IC.calendario = 'M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4';
TABS.splice(-1, 0, ['ganancias', 'Ganancias', 'ganancia']);
const ventasG = () => { const [a, b] = rango(G); return S.recs.filter(r => r.t === 'venta' && !r.an && r.f.slice(0, 10) >= a && r.f.slice(0, 10) <= b); };
const movsG = () => { const [a, b] = rango(G); return S.recs.filter(r => !r.an && (r.t === 'venta' || r.t === 'gasto' || r.t === 'ingreso') && r.f.slice(0, 10) >= a && r.f.slice(0, 10) <= b); };
const catDe = i => S.prods[i.p]?.cat || (i.p ? 'Sin categoría' : 'Venta libre');
// vendido no incluye domicilios. costo + ganancia = vendido.
function resumenG(vs) {
  const o = { gan: 0, vend: 0, costo: 0, n: 0, und: 0, prods: {}, cats: {}, sem: Array(7).fill(0), sin: {} };
  for (const r of vs) {
    const g = ganancia(r), v = r.total - (r.dom || 0); o.gan += g; o.vend += v; o.costo += v - g; o.n++; o.sem[deIso(r.f).getDay()] += g; const f = r.sub ? 1 - (r.desc || 0) / r.sub : 1;
    for (const i of r.items) { const c = costoDe(i), x = i.q * (i.v * f - c), p = o.prods[i.p || i.n] ||= { n: sinPaq(i), q: 0, v: 0, c: 0, g: 0 }; p.q += unds(i); p.v += i.q * i.v * f; p.c += i.q * c; p.g += x; o.und += unds(i); o.cats[catDe(i)] = (o.cats[catDe(i)] || 0) + x; if (!c) o.sin[i.p || i.n] = i.n; }
  }
  o.margen = o.vend ? o.gan / o.vend * 100 : 0; o.prom = o.n ? o.gan / o.n : 0; return o;
}
const mejorG = vs => Object.entries(porDia(vs)).map(([d, l]) => ({ d, ...resumenG(l) })).filter(x => x.gan > 0).sort((a, b) => b.gan - a.gan)[0] || null;
let topeG = 60;
const filaG = (r, i) => {
  const c = costoDe(i), g = i.q * (i.v - c), u = i.q === 1 ? '' : ' cada uno';
  return `<button class="mv" data-a="ver" data-v="${esc(r.id)}"><span class="mi ${g < 0 ? 's' : 'e'}">${ic('ganancia')}</span><span><b>${i.q === 1 ? '' : cantTxt(i.q) + ' x '}${esc(i.n)}</b><span class="sua">Se vendió a ${plata(i.v)}${u}, ${c ? `costó ${plata(c)}` : '<span class="roj">sin costo anotado</span>'}</span></span><span class="v num ${g < 0 ? 'roj' : 'azu'}">${g < 0 ? '' : '+'}${plata(g)}<small>${hora(r.f)}</small></span></button>`;
};
const filasG = r => r.items.map(i => filaG(r, i)).join('') + (r.desc ? `<button class="mv" data-a="ver" data-v="${esc(r.id)}"><span class="mi s">${ic('menos')}</span><span><b>Descuento</b><span class="sua">Venta No. ${numV(r)}</span></span><span class="v num roj">${plata(-r.desc)}<small>${hora(r.f)}</small></span></button>` : '');
V.ganancias = {
  shell: () => `<div class="chips" id="gpers"></div><div id="cifras"></div><div class="fila" style="margin:14px 0 4px"><div class="g">${seg('gSeg', [['mov', 'Registros'], ['est', 'Gráficos']], G.seg)}</div><button class="bt" data-a="excelGan" aria-label="Excel de ganancias">${ic('tabla')}Excel</button></div><div id="lista"></div>${botCalendario()}`,
  pinta() {
    const vs = ventasG(), x = resumenG(vs), sin = Object.keys(x.sin).length; $('#gpers').innerHTML = chipsPer('gPer', G);
    $('#cifras').innerHTML = `<div class="cif num"><div><span class="sua">Ganaste ${rango(G)[2]}</span><strong class="${x.gan < 0 ? 'roj' : ''}">${plata(x.gan)}</strong></div><div><span class="sua">Vendiste</span><strong>${plata(x.vend)}</strong></div><div><span class="sua">Te costó</span><strong class="roj">${plata(x.costo)}</strong></div></div>${sin ? `<div class="avr" style="margin-top:12px"><b>${sin === 1 ? 'A 1 producto le falta el costo' : `A ${sin} productos les falta el costo`}</b><span>Por eso toda su venta sale como ganancia. Escribe cuánto te costaron y se corrige solo.</span><button class="bt" data-a="abrir" data-v="sinCosto">Ver cuáles son</button></div>` : ''}`;
    if (G.seg === 'est') { $('#lista').innerHTML = estG(vs, x); dibujaGraf(vs, G, mueveG, ['Ganancia', 'Pérdida', 1]); return; }
    $('#lista').innerHTML = vs.length ? Object.entries(porDia(vs.slice(0, topeG))).map(([d, l]) => `<div class="dia"><span>${fechaLarga(d)}</span><span class="num">${plata(resumenG(l).gan)}</span></div>${l.map(filasG).join('')}`).join('') + (vs.length > topeG ? `<button class="bt w" style="margin-top:14px" data-a="masG">Ver más (${vs.length - topeG})</button>` : '') : '<p class="sua" style="padding:14px 0">Aún no hay ventas en estas fechas. Cuando vendas, aquí sale cuánto ganaste con cada producto.</p>';
  }
};
const mueveG = r => [{ v: ganancia(r) }];
function estG(vs, x) {
  const [a, b] = rango(G), nd = diasPeriodo(vs, G), todas = S.recs.filter(r => r.t === 'venta' && !r.an), base = a === b ? todas.filter(r => r.f.slice(0, 7) === hoy().slice(0, 7)) : vs, md = mejorG(base), h = resumenG(todas.filter(r => r.f.slice(0, 10) === hoy())), m = resumen(movsG());
  const k = (t, v, n = '') => `<div><span class="sua">${t}</span><strong class="num">${v}</strong>${n ? `<span class="sua">${n}</span>` : ''}</div>`, fil = (t, f) => `<tr><th scope="row">${t}</th><td>${f(h)}</td><td>${md ? f(md) : '–'}</td></tr>`, pr = Object.values(x.prods).sort((p, q) => q.g - p.g), perd = pr.filter(p => p.g < 0).reverse();
  return `<div class="kpi">${k('De cada $1.000 que vendes', plata(x.margen * 10), 'son ganancia')}${k('Ganancia por venta', plata(x.prom), `en ${x.n} ${x.n === 1 ? 'venta' : 'ventas'}`)}${k('Ganancia por día', plata(x.gan / nd), nd > 1 ? 'en promedio' : 'ese día')}${k('Te queda', plata(x.gan + m.otros - m.gastos), 'después de ingresos y gastos')}</div>
  <section class="st"><h2>Ganancia ${a === b ? 'por hora' : nd > 70 ? 'por mes' : 'por día'}</h2><div class="ley" id="ley"></div><div class="graf"><svg id="g1" role="img" aria-label="Barras de ganancia"></svg></div></section>
  <section class="st"><h2>Los que más te dejan</h2>${barras(pr.slice(0, 8).map(p => [`${p.n} (${cantTxt(p.q)})`, p.g]), 'Aún no hay ganancias en estas fechas.')}</section>
  ${perd.length ? `<section class="st"><h2>Con estos pierdes</h2>${perd.slice(0, 8).map(p => `<div class="ps"><span>${esc(p.n)}</span><b class="roj num">${plata(p.g)}</b></div>`).join('')}</section>` : ''}
  <section class="st"><h2>Hoy frente al mejor día</h2><table class="cmp num"><thead><tr><th scope="col"></th><th scope="col">Hoy</th><th scope="col">${md ? fechaCorta(md.d) : 'Mejor día'}</th></tr></thead><tbody>${fil('Ganancia', o => plata(o.gan))}${fil('Vendido', o => plata(o.vend))}${fil('Te costó', o => plata(o.costo))}${fil('Ventas', o => o.n)}</tbody></table></section>
  <section class="st"><h2>Ganancia por categoría</h2>${barras(Object.entries(x.cats).sort((p, q) => q[1] - p[1]).slice(0, 8), 'Aún no hay ganancias en estas fechas.')}</section>
  ${nd > 6 ? `<section class="st"><h2>Por día de la semana</h2>${barras([1, 2, 3, 4, 5, 6, 0].map(i => [DIA[i][0].toUpperCase() + DIA[i].slice(1), x.sem[i]]), 'Aún no hay ganancias.')}</section>` : ''}`;
}
H.sinCosto = {
  viva: true, t: () => 'Productos sin costo',
  h: () => { const o = Object.entries(resumenG(ventasG()).sin); return o.length ? `<p>Toca un producto y escribe cuánto te costó.</p><div>${o.map(([id, n]) => S.prods[id] ? `<button class="mv" data-a="abrir" data-v="producto" data-id="${esc(id)}">${mini({ id, ...S.prods[id] })}<span><b>${esc(n)}</b><span class="sua">Se vende a ${plata(S.prods[id].pv)}</span></span>${ic('ir')}</button>` : `<div class="mv"><span class="mi">${ic('ganancia')}</span><span><b>${esc(n)}</b><span class="sua">Venta libre. El costo se escribe al venderla.</span></span></div>`).join('')}</div>` : '<p>Listo, todos tienen costo.</p>'; }
};
function hojasGanancias(vs, titulo) {
  const as = [...vs].sort((a, b) => a.f < b.f ? -1 : 1), x = resumenG(as), m = resumen(movsG()), md = mejorG(as), pr = Object.values(x.prods).sort((a, b) => b.g - a.g), pos = pr.filter(p => p.g > 0), cats = Object.entries(x.cats).sort((a, b) => b[1] - a[1]);
  const dia = Object.entries(porDia(as)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, l]) => { const o = resumenG(l); return [d, o.n, Math.round(o.vend), Math.round(o.costo), Math.round(o.gan)]; });
  const gDia = en => ({ tipo: 'col', titulo: 'Ganancia por día', hoja: 'Por día', n: dia.length, cat: 0, fecha: true, series: [['Ganancia', 4, '1C3EAC']], datos: dia.map(d => [d[0], d[4]]), en }), gPro = en => ({ tipo: 'bar', titulo: 'Productos que más te dejan', hoja: 'Por producto', n: Math.min(10, pos.length), cat: 0, series: [['Ganancia', 4, '1C3EAC']], datos: pos.slice(0, 10).map(p => [p.n, p.g]), en });
  return [
    { n: 'Resumen', anchos: [36, 18, 4, 14, 14, 14, 14, 14, 14], libre: [[[negocioN() + ': ganancias', 'tit']], [[titulo, 't']], [], [['Ganancia en ventas', 'b'], [Math.round(x.gan), 'pb']], [['Vendido', 't'], [Math.round(x.vend), 'p']], [['Lo que costó', 't'], [Math.round(x.costo), 'p']], [['Margen de ganancia', 't'], [x.margen / 100, 'pct']], [['Número de ventas', 't'], [x.n, 'q']], [['Ganancia por venta', 't'], [Math.round(x.prom), 'p']], [], [['Otros ingresos', 't'], [m.otros, 'p']], [['Gastos', 't'], [m.gastos, 'p']], [['Te queda', 'b'], [Math.round(x.gan + m.otros - m.gastos), 'pb']], [], [['Mejor día', 't'], [md ? md.d : '', 'd']], [['Ganancia ese día', 't'], [md ? Math.round(md.gan) : 0, 'p']], [['Productos sin costo anotado', 't'], [Object.keys(x.sin).length, 'q']]], graf: [gDia([3, 1, 12, 18]), gPro([3, 19, 12, 38])] },
    { n: 'Por día', tot: true, cols: [['Fecha', 'd', 13], ['Ventas', 'q', 10, 1], ['Vendido', 'p', 15], ['Costó', 'p', 15], ['Ganancia', 'p', 15]], filas: dia, graf: [gDia([6, 1, 15, 20])] },
    { n: 'Registro', cols: [['Fecha', 'f', 18], ['Venta', 't', 9], ['Producto', 't', 34], ['Cantidad', 'q', 10], ['Se vendió a', 'p', 14], ['Costó', 'p', 14], ['Ganancia de cada uno', 'p', 20], ['Ganancia', 'p', 14]], filas: as.flatMap(r => [...r.items.map(i => { const c = costoDe(i); return [r.f, numV(r), i.n, i.q, i.v, c, i.v - c, Math.round(i.q * (i.v - c))]; }), ...(r.desc ? [[r.f, numV(r), 'Descuento', '', '', '', '', -r.desc]] : [])]) },
    { n: 'Por producto', cols: [['Producto', 't', 34], ['Cantidad', 'q', 11], ['Vendido', 'p', 15], ['Costó', 'p', 15], ['Ganancia', 'p', 15]], filas: pr.map(p => [p.n, p.q, Math.round(p.v), Math.round(p.c), Math.round(p.g)]), graf: [gPro([6, 1, 14, 22])] },
    { n: 'Por categoría', cols: [['Categoría', 't', 26], ['Ganancia', 'p', 15]], filas: cats.map(([n, g]) => [n, Math.round(g)]) }
  ];
}
Object.assign(A, {
  gPer: v => { if (v === 'rango') return abrir('fechas'); G.per = v; topeG = 60; V.ganancias.pinta(); }, gSeg: (v, b) => { G.seg = v; elegir(b); V.ganancias.pinta(); }, masG: () => { topeG += 120; V.ganancias.pinta(); },
  excelGan: () => exportar(ventasG(), `Ganancias ${rango(G)[2]}`, hojasGanancias, 'Ganancias ')
});

/* ---------- calendario: tocar un día y ver sus registros ---------- */
const corto = v => { const a = Math.abs(v), t = a >= 1e6 ? cantTxt(Math.round(a / 1e5) / 10) + ' M' : a >= 1e4 ? Math.round(a / 1e3) + ' mil' : a >= 1e3 ? cantTxt(Math.round(a / 100) / 10) + ' mil' : String(Math.round(a)); return (v < 0 ? '−' : '') + t; };
// Qué registros y qué valor se ve en cada día, según la pestaña abierta.
const CAL = {
  balance: ['lo que entró menos lo que salió', r => TIPOS[r.t], l => { const x = resumen(l); return x.entro - x.salio; }], recargas: ['lo que entró por recargas', r => esCaja(r) && deTienda(r), l => resumenRec(l).entro],
  ganancias: ['lo que ganaste', r => r.t === 'venta' && !r.an, l => resumenG(l).gan]
};
const mesTxt = m => ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const otroMes = (m, n) => isoDe(new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).slice(0, 7);
H.calendario = {
  pre: () => { const f = deQuien(); X = { m: (f.per === 'rango' ? f.d1 : hoy()).slice(0, 7) }; }, t: () => 'Calendario',
  h: () => {
    const f = deQuien(), [que, si, val] = CAL[U.tab] || CAL.balance, g = porDia(S.recs.filter(r => r.f.slice(0, 7) === X.m && si(r))), d1 = deIso(X.m + '-01'), n = new Date(d1.getFullYear(), d1.getMonth() + 1, 0).getDate();
    return `<div class="fila"><button class="bt" data-a="calMes" data-v="-1" aria-label="Mes anterior" style="transform:scaleX(-1)">${ic('ir')}</button><b class="g" style="text-align:center;font-size:18px;font-weight:800;text-transform:capitalize">${mesTxt(X.m)}</b><button class="bt" data-a="calMes" data-v="1" aria-label="Mes siguiente"${X.m >= hoy().slice(0, 7) ? ' disabled' : ''}>${ic('ir')}</button></div>
    <div class="cal num">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat((d1.getDay() + 6) % 7)}${Array.from({ length: n }, (_, i) => { const d = `${X.m}-${dd(i + 1)}`, l = g[d], v = l ? val(l) : 0; return `<button data-a="calDia" data-v="${d}" class="${l ? 'si' : ''}${d === hoy() ? ' hoy' : ''}${f.per === 'rango' && f.d1 === d && f.d2 === d ? ' on' : ''}" aria-label="${fechaCorta(d)}${l ? ', ' + plata(v) : ', sin registros'}"${d > hoy() ? ' disabled' : ''}>${i + 1}<small class="${v < 0 ? 'n' : ''}">${l ? v ? corto(v) : '·' : '&nbsp;'}</small></button>`; }).join('')}</div><p class="sua">Toca un día para ver sus registros. El valor de cada día es ${que}.</p>`;
  },
  p: () => `<button class="bt p w" data-a="calTodo">Ver todo ${mesTxt(X.m)}</button>`
};
const verDias = (a, b) => { const f = deQuien(); Object.assign(f, { per: 'rango', d1: a, d2: b }); if (f === F) { U.seg = 'mov'; tope = 80; } else f.seg = 'mov'; clave = ''; cerrar(); $({ recargas: '#rpers', ganancias: '#gpers' }[U.tab] || '#pers')?.scrollIntoView({ block: 'start' }); };
Object.assign(A, {
  calMes: v => { X.m = otroMes(X.m, +v); refresca(); }, calDia: v => verDias(v, v),
  calTodo: () => { const a = X.m + '-01', b = masDias(otroMes(X.m, 1) + '-01', -1); verDias(a, b > hoy() ? hoy() : b); }
});
