'use strict';
/* Archivos: recibo y catálogo (imagen y PDF), Excel con gráficos, importar productos, leer códigos de barras. */

const cargarScript = url => (cargarScript[url] ||= new Promise((ok, mal) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => { delete cargarScript[url]; mal(new Error('No se pudo cargar una herramienta. Revisa tu internet.')); }; document.head.append(s); }));
const cargarZip = () => cargarScript('jszip.min.js');

const aBlob = (cv, tipo = 'image/png', q) => new Promise((ok, mal) => { try { cv.toBlob(b => b ? ok(b) : mal(new Error('imagen')), tipo, q); } catch (e) { mal(e); } });
const urlFoto = id => FU[id] || '';
const imgs = {};
const cargarImg = id => !FU[id] ? Promise.resolve(null) : (imgs[id] ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete imgs[id]; ok(null); }; i.src = urlFoto(id); }));

/* ---------- recibo ---------- */
function lineasRecibo(r, n = S.conf) {
  const abonos = S.recs.filter(a => a.t === 'abono' && a.ref === r.id && !a.an), abo = abonos.reduce((a, b) => a + b.total, 0);
  const L = [], add = (...x) => L.push(x);
  add('c', n.nombre || negocioN(), 'marca');
  if (n.nit) add('c', 'NIT ' + n.nit);
  if (n.dir) add('c', n.dir + (n.ciudad ? ', ' + n.ciudad : '')); else if (n.ciudad) add('c', n.ciudad);
  if (n.tel) add('c', 'Cel. ' + n.tel);
  add('-');
  add('c', 'RECIBO DE VENTA No. ' + numV(r), 'b');
  if (r.an) add('c', '*** ANULADA ***', 'b');
  add('lr', 'Fecha', fechaHora(r.f));
  if (r.cliN) add('lr', 'Cliente', r.cliN);
  if (r.venN) add('lr', 'Atendió', r.venN);
  if (tiendas().length > 1) add('lr', 'Tienda', tiendaN(r.s));
  add('-');
  for (const i of r.items) { add('l', i.n, 'b'); add('lr', `${cantTxt(i.q)} x ${plata(i.v)}${i.may ? ' por mayor' : ''}`, plata(i.q * i.v)); }
  add('-');
  if (r.desc || r.dom) add('lr', 'Subtotal', plata(r.sub));
  if (r.desc) add('lr', 'Descuento' + (r.dt === '%' ? ` ${cantTxt(r.dv)}%` : ''), '−' + plata(r.desc));
  if (r.dom) add('lr', 'Domicilio', plata(r.dom));
  add('lr', 'TOTAL', plata(r.total), 'xl');
  add('-');
  for (const p of r.pagos || []) if (p.v) add('lr', formaTxt(p.m), plata(p.v));
  if (r.recibido) { add('lr', 'Recibido', plata(r.recibido)); add('lr', 'Cambio', plata(r.cambio), 'b'); }
  if (r.fiado) {
    add('lr', 'Queda debiendo', plata(r.fiado));
    if (abo) add('lr', 'Abonos', '−' + plata(abo));
    add('lr', 'Saldo pendiente', plata(Math.max(0, r.fiado - abo)), 'b');
    if (r.vence) add('lr', 'Paga antes del', fechaHora(r.vence + 'T00:00').slice(0, 10));
  }
  if (r.nota) { add('-'); add('l', 'Nota: ' + r.nota); }
  add('-');
  add('c', n.msg || '¡Gracias por su compra! Vuelva pronto.', 'b');
  add('c', 'Recibo de venta. No es factura electrónica.', 's');
  return L;
}
async function dibujarRecibo(r, sinLogo, n = S.conf) { // n: datos del negocio (logo, nombre, NIT, mensaje)
  const W = 640, M = 40, F = MC.texto, cv = document.createElement('canvas'), g = cv.getContext('2d');
  await cargarLetras();
  const T = { marca: [44, 850], xl: [38, 850], b: [26, 700], s: [21, 450], n: [26, 450] }, logo = n.logo && !sinLogo ? await cargarImg(n.logo) : null;
  const partir = (t, w) => { const o = []; let l = ''; for (let p of String(t).split(/\s+/)) { while (g.measureText(p).width > w) { let k = p.length - 1; while (k > 1 && g.measureText(p.slice(0, k)).width > w) k--; if (l) { o.push(l); l = ''; } o.push(p.slice(0, k)); p = p.slice(k); } const x = l ? l + ' ' + p : p; if (g.measureText(x).width > w) { o.push(l); l = p; } else l = x; } o.push(l); return o; };
  const pinta = real => {
    let y = 46;
    if (logo) { const h = 130, w = Math.min(W - 2 * M, logo.width * h / logo.height), hh = w * logo.height / logo.width; if (real) g.drawImage(logo, (W - w) / 2, y, w, hh); y += hh + 18; }
    for (const [t, a, b, c] of lineasRecibo(r, n)) {
      if (t === '-') { if (real) { g.strokeStyle = '#1b1b1b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(M, y + 12); g.lineTo(W - M, y + 12); g.stroke(); } y += 28; continue; }
      const [tz, pe] = T[t === 'lr' ? c || 'n' : b || 'n'], al = Math.round(tz * 1.38); g.font = `${pe} ${tz}px ${b === 'marca' ? MC.letra : F}`; g.fillStyle = '#1b1b1b'; g.textBaseline = 'middle';
      if (t === 'lr') {
        const wb = g.measureText(b).width, ls = partir(a, W - 2 * M - Math.min(wb, 340) - 20), rs = partir(b, 340);
        if (real) { g.textAlign = 'left'; ls.forEach((x, i) => g.fillText(x, M, y + al * (i + .5))); g.textAlign = 'right'; rs.forEach((x, i) => g.fillText(x, W - M, y + al * (i + .5))); }
        y += al * Math.max(ls.length, rs.length);
      } else for (const x of partir(a, W - 2 * M)) { if (real) { g.textAlign = t === 'c' ? 'center' : 'left'; g.fillText(x, t === 'c' ? W / 2 : M, y + al / 2); } y += al; }
    }
    return y + 40;
  };
  cv.width = W; cv.height = 10; const H = Math.ceil(pinta(false)); cv.height = H + 14;
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H);
  for (let x = W; x > 0; x -= 20) { g.lineTo(x - 10, H + 12); g.lineTo(x - 20, H); }
  g.closePath(); g.fill(); pinta(true);
  if (logo) try { g.getImageData(0, 0, 1, 1); } catch { return dibujarRecibo(r, true, n); }
  return cv;
}
function textoRecibo(r) {
  const n = S.conf, l = [`*${negocioN()}*`, ...(n.nit ? ['NIT ' + n.nit] : []), `Recibo de venta No. ${numV(r)}`, fechaHora(r.f)];
  if (r.cliN) l.push('Cliente: ' + r.cliN);
  l.push('');
  r.items.forEach(i => l.push(`• ${cantTxt(i.q)} x ${i.n}: ${plata(i.q * i.v)}`));
  l.push('');
  if (r.desc) l.push(`Subtotal: ${plata(r.sub)}`, `Descuento${r.dt === '%' ? ` ${cantTxt(r.dv)}%` : ''}: −${plata(r.desc)}`);
  if (r.dom) l.push(`Domicilio: ${plata(r.dom)}`);
  l.push(`*TOTAL: ${plata(r.total)}*`);
  if (r.pagos?.length) l.push('Pago: ' + r.pagos.map(p => r.pagos.length > 1 || r.fiado ? `${formaTxt(p.m)} ${plata(p.v)}` : formaTxt(p.m)).join(', '));
  if (r.fiado) { const d = S.deudas.find(x => x.id === r.id); l.push(`*Saldo pendiente: ${plata(d ? d.saldo : 0)}*`); }
  l.push('', n.msg || '¡Gracias por su compra! Vuelva pronto.');
  return l.join('\n');
}
const telWa = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 && d[0] === '3' ? '57' + d : d; };
const enlaceWa = (t, tel) => `https://wa.me/${telWa(tel)}?text=${encodeURIComponent(t)}`;

/* ---------- catálogo ---------- */
const PAL = ['#ffe594', '#c3d7fc', '#f8cdc9', '#cfe8d4', '#e1d8f5', '#ffd9b5'];
const colorDe = t => { const k = S.cats.indexOf(t); if (k >= 0) return PAL[k % PAL.length]; let h = 0; for (const c of String(t || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
async function dibujarCatalogo(ps, o, sinFotos) {
  await cargarLetras();
  const POR = 6, W = 1080, pag = [], F = MC.texto, D = MC.letra, tot = Math.ceil(ps.length / POR);
  const caben = (g, t, w, max) => { const o = []; let l = ''; for (const p of t.split(/\s+/)) { const x = l ? l + ' ' + p : p; if (l && g.measureText(x).width > w) { o.push(l); l = p; } else l = x; } o.push(l); if (o.length > max) { o.length = max; o[max - 1] += '…'; } return o.map(x => { while (x.length > 2 && g.measureText(x).width > w) x = x.slice(0, -2) + '…'; return x; }); };
  for (let k = 0; k < tot; k++) {
    const l = ps.slice(k * POR, k * POR + POR), fs = []; for (let i = 0; i < l.length; i += 2) fs.push(!sinFotos && [l[i], l[i + 1]].some(p => p?.foto && FU[p.foto]) ? 468 : 200); // las fotos van en cuadro, igual que en Vender
    const H = 276 + fs.reduce((a, h) => a + h + 142, 0), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = MC.amarillo; g.fillRect(0, 0, W, 188); feston(g, 0, 187.5, W, 21); g.fillStyle = MC.tinta; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    const lg = S.conf.logo && !sinFotos ? await cargarImg(S.conf.logo) : null; if (lg) { const e = Math.min(110 / lg.height, 700 / lg.width); g.drawImage(lg, (W - lg.width * e) / 2, 28, lg.width * e, lg.height * e); } else { g.font = `850 76px ${D}`; g.fillText(caben(g, negocioN(), 960, 1)[0], W / 2, 104); }
    g.font = `600 32px ${F}`; g.fillText(caben(g, o.nota || 'Catálogo de productos', 960, 1)[0], W / 2, 158); g.textAlign = 'left';
    const cw = 468;
    for (let i = 0; i < l.length; i++) {
      const p = l[i], x = 56 + (i % 2) * (cw + 32), f = i >> 1, y = 236 + fs.slice(0, f).reduce((a, h) => a + h + 142, 0), ih = fs[f], im = p.foto && !sinFotos ? await cargarImg(p.foto) : null;
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, cw, ih, 10) : g.rect(x, y, cw, ih); g.clip(); g.fillStyle = colorDe(p.cat || p.n); g.fillRect(x, y, cw, ih);
      if (im) pintaEnc(g, im, p.enc, x, y, cw);
      else { g.fillStyle = MC.tinta; g.font = `850 120px ${D}`; g.textAlign = 'center'; g.fillText(p.n.slice(0, 1).toUpperCase(), x + cw / 2, y + ih / 2 + 42); g.textAlign = 'left'; }
      g.restore(); g.fillStyle = MC.tinta; g.font = `650 30px ${F}`;
      const nm = caben(g, nomVenta(p), cw, 2), es = o.desc ? specsTxt(p) || p.desc : ''; nm.forEach((t, j) => g.fillText(t, x, y + ih + 36 + j * 33)); if (nm.length === 1 && es) { g.fillStyle = MC.gris; g.font = `450 25px ${F}`; g.fillText(caben(g, es, cw, 1)[0], x, y + ih + 69); }
      if (o.precio && p.pv) { g.fillStyle = MC.acento; g.font = `850 38px ${F}`; const yp = y + ih + (nm.length > 1 || es ? 108 : 78), t = plata(p.pv) + (p.uni && p.uni !== 'und' && p.pres !== 'paq' ? ' / ' + p.uni : ''); g.fillText(t, x, yp); if (o.mayor && p.pm) { const w = g.measureText(t).width + 16; g.fillStyle = MC.tinta; g.font = `450 25px ${F}`; g.fillText(caben(g, mayorTxt(p), cw - w, 1)[0], x + w, yp); } }
    }
    g.fillStyle = MC.linea; g.fillRect(56, H - 60, W - 112, 1.5); g.fillStyle = MC.tinta; g.font = `600 27px ${F}`; g.fillText(S.conf.tel ? 'Pedidos por WhatsApp: ' + S.conf.tel : 'Haz tu pedido por WhatsApp', 56, H - 18);
    if (tot > 1) { g.textAlign = 'right'; g.fillText(`${k + 1} de ${tot}`, W - 56, H - 18); }
    try { g.getImageData(0, 0, 1, 1); } catch { return dibujarCatalogo(ps, o, true); }
    pag.push(cv);
  }
  return pag;
}
const mayorTxt = p => `Por mayor ${plata(p.pm)}${p.mq ? ` desde ${cantTxt(p.mq)}` : ''}`;
function textoCatalogo(ps, o) {
  const l = [`*${negocioN()}*`]; if (o.nota) l.push(o.nota);
  const g = {}; ps.forEach(p => (g[p.cat || 'Otros'] ||= []).push(p));
  for (const [c, x] of Object.entries(g)) { l.push('', `*${c.toUpperCase()}*`); x.forEach(p => l.push(`• ${nomVenta(p)}${o.precio && p.pv ? ': ' + plata(p.pv) + (p.uni && p.uni !== 'und' && p.pres !== 'paq' ? ' / ' + p.uni : '') : ''}${o.precio && o.mayor && p.pm ? `\n   ${mayorTxt(p)}` : ''}${o.desc && (specsTxt(p) || p.desc) ? `\n   _${[specsTxt(p), p.desc].filter(Boolean).join('. ')}_` : ''}`)); }
  l.push('', 'Escríbeme qué quieres y la cantidad, y te confirmo el pedido.');
  return l.join('\n');
}

/* ---------- PDF: una imagen por página ---------- */
async function hacerPdf(cvs, anchoPt) {
  const enc = new TextEncoder(), partes = [], off = []; let pos = 0;
  const w = x => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); pos += b.length; }, obj = (n, f) => { off[n] = pos; w(`${n} 0 obj\n`); f(); w('\nendobj\n'); };
  w('%PDF-1.4\n%\u00e2\u00e3\n');
  const N = cvs.length;
  obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => w(`<</Type/Pages/Count ${N}/Kids[${cvs.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
  for (let i = 0; i < N; i++) {
    const o = typeof cvs[i] === 'function' ? await cvs[i]() : cvs[i], c = document.createElement('canvas'); c.width = o.width; c.height = o.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(o, 0, 0); if (o !== cvs[i]) o.width = 0;
    const jpg = new Uint8Array(await (await aBlob(c, 'image/jpeg', .9)).arrayBuffer()), a = anchoPt, h = +(a * c.height / c.width).toFixed(2), k = 3 + i * 3, s = `q ${a} 0 0 ${h} 0 0 cm /I Do Q`;
    obj(k, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${a} ${h}]/Resources<</XObject<</I ${k + 1} 0 R>>>>/Contents ${k + 2} 0 R>>`));
    obj(k + 1, () => { w(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); w(jpg); w('\nendstream'); });
    obj(k + 2, () => w(`<</Length ${s.length}>>stream\n${s}\nendstream`));
  }
  const x = pos, n = 3 + N * 3; w(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) w(String(off[i]).padStart(10, '0') + ' 00000 n \n');
  w(`trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

/* ---------- Excel (.xlsx) con gráficos propios de Excel ---------- */
const col = n => { let s = ''; n++; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const xml = s => esc(String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''));
const serie = f => { const [a, m, d, h, i] = [f.slice(0, 4), f.slice(5, 7), f.slice(8, 10), f.slice(11, 13) || 0, f.slice(14, 16) || 0].map(Number); return Date.UTC(a, m - 1, d, h, i) / 864e5 + 25569; };
const EST = { t: 0, h: 1, p: 2, f: 3, q: 4, tit: 5, pct: 6, pb: 7, d: 8, b: 9 };
// hoja: {n, cols:[[titulo, tipo, ancho]], filas:[[...]], tot?:bool, graf?:[...], libre?:[[celda...]]}
async function hacerExcel(hojas) {
  await cargarZip(); const z = new JSZip(), NS = 'http://schemas.openxmlformats.org/', D = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', gr = [];
  const celda = (v, e, c, r) => { const ref = col(c) + r, s = EST[e] ? ` s="${EST[e]}"` : ''; if (v == null || v === '') return EST[e] ? `<c r="${ref}"${s}/>` : ''; if (v.f) return `<c r="${ref}"${s}><f>${xml(v.f)}</f><v>${v.v}</v></c>`; if (typeof v === 'number') return `<c r="${ref}"${s}><v>${v}</v></c>`; if ((e === 'f' || e === 'd') && /^\d{4}-/.test(v)) return `<c r="${ref}"${s}><v>${serie(v)}</v></c>`; return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`; };
  hojas.forEach((h, k) => {
    let filas = '', r = 0, filtro = '', congela = '';
    if (h.libre) for (const f of h.libre) { r++; filas += `<row r="${r}">${f.map((x, c) => x == null ? '' : celda(x[0], x[1], c, r)).join('')}</row>`; }
    else {
      r = 1; filas = `<row r="1">${h.cols.map((c, i) => celda(c[0], 'h', i, 1)).join('')}</row>`;
      for (const f of h.filas) { r++; filas += `<row r="${r}">${f.map((v, i) => celda(v, h.cols[i][1], i, r)).join('')}</row>`; }
      filtro = `<autoFilter ref="A1:${col(h.cols.length - 1)}${Math.max(r, 2)}"/>`; congela = '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>';
      if (h.tot && h.filas.length) { r += 2; filas += `<row r="${r}">${h.cols.map((c, i) => i === 0 ? celda('Total', 'b', 0, r) : c[1] === 'p' || c[1] === 'q' && c[3] ? celda({ f: `SUM(${col(i)}2:${col(i)}${r - 2})`, v: h.filas.reduce((a, f) => a + (+f[i] || 0), 0) }, c[1] === 'p' ? 'pb' : 'q', i, r) : '').join('')}</row>`; }
    }
    const an = (h.libre ? h.anchos : h.cols.map(c => c[2] || 14)).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const g = (h.graf || []).filter(x => x.n > 0);
    z.file(`xl/worksheets/sheet${k + 1}.xml`, `${D}<worksheet xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"${h.libre ? ' showGridLines="0"' : ''}${k ? '' : ' tabSelected="1"'}>${congela}</sheetView></sheetViews><cols>${an}</cols><sheetData>${filas}</sheetData>${filtro}${g.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`);
    if (g.length) {
      const dn = z.file(/^xl\/drawings\/drawing/).length + 1;
      z.file(`xl/worksheets/_rels/sheet${k + 1}.xml.rels`, `${D}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/drawing" Target="../drawings/drawing${dn}.xml"/></Relationships>`);
      let a = '', rel = '';
      g.forEach((x, i) => {
        gr.push(x); const cn = gr.length, [c0, r0, c1, r1] = x.en;
        a += `<xdr:twoCellAnchor><xdr:from><xdr:col>${c0}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS}drawingml/2006/chart"><c:chart xmlns:c="${NS}drawingml/2006/chart" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
        rel += `<Relationship Id="rId${i + 1}" Type="${NS}officeDocument/2006/relationships/chart" Target="../charts/chart${cn}.xml"/>`; z.file(`xl/charts/chart${cn}.xml`, D + graficoXml(x, NS));
      });
      z.file(`xl/drawings/drawing${dn}.xml`, `${D}<xdr:wsDr xmlns:xdr="${NS}drawingml/2006/spreadsheetDrawing" xmlns:a="${NS}drawingml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships">${a}</xdr:wsDr>`);
      z.file(`xl/drawings/_rels/drawing${dn}.xml.rels`, `${D}<Relationships xmlns="${NS}package/2006/relationships">${rel}</Relationships>`);
    }
  });
  const nd = z.file(/^xl\/drawings\/drawing/).length, ct = 'application/vnd.openxmlformats-officedocument.';
  z.file('[Content_Types].xml', `${D}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}spreadsheetml.worksheet+xml"/>`).join('')}${Array.from({ length: nd }, (_, i) => `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="${ct}drawing+xml"/>`).join('')}${gr.map((_, i) => `<Override PartName="/xl/charts/chart${i + 1}.xml" ContentType="${ct}drawingml.chart+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', `${D}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `${D}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `${D}<Relationships xmlns="${NS}package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  const xf = (n, f, l, al = '') => `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${al ? ` applyAlignment="1">${al}</xf>` : '/>'}`;
  z.file('xl/styles.xml', `${D}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0;[Red]\\-&quot;$&quot;#,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/><numFmt numFmtId="166" formatCode="#,##0.###"/><numFmt numFmtId="167" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF1C3EAC"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1C3EAC"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">${xf(0, 0, 0)}${xf(0, 1, 2)}${xf(164, 0, 0)}${xf(165, 0, 0, '<alignment horizontal="left"/>')}${xf(0, 0, 0)}${xf(0, 2, 0)}${xf(10, 0, 0)}${xf(164, 3, 0)}${xf(167, 0, 0, '<alignment horizontal="left"/>')}${xf(0, 3, 0)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
// graf: {tipo:'col'|'bar'|'pie', titulo, hoja, n (filas), cat:col, series:[[nombre,col,color]], en:[c0,f0,c1,f1], datos:[[cat,...vals]], fecha}
function graficoXml(x, NS) {
  const ref = c => `'${x.hoja}'!$${col(c)}$2:$${col(c)}$${x.n + 1}`, t = (s, z) => `<c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="${z}" b="1"/></a:pPr><a:r><a:rPr lang="es-CO" sz="${z}" b="1"/><a:t>${xml(s)}</a:t></a:r></a:p></c:rich></c:tx>`;
  const cat = x.fecha ? `<c:cat><c:numRef><c:f>${ref(x.cat)}</c:f><c:numCache><c:formatCode>dd/mm</c:formatCode><c:ptCount val="${x.n}"/>${x.datos.map((d, i) => `<c:pt idx="${i}"><c:v>${serie(d[0])}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:cat>` : `<c:cat><c:strRef><c:f>${ref(x.cat)}</c:f><c:strCache><c:ptCount val="${x.n}"/>${x.datos.map((d, i) => `<c:pt idx="${i}"><c:v>${xml(d[0])}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  const TON = ['1C3EAC', 'F8D34E', 'C13536', '6791F7', '19203A', 'E9A23B', '9AA0B5'], pie = x.tipo === 'pie';
  const ser = x.series.map((s, k) => `<c:ser><c:idx val="${k}"/><c:order val="${k}"/><c:tx><c:v>${xml(s[0])}</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="${s[2]}"/></a:solidFill></c:spPr>${pie ? x.datos.map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${TON[i % 7]}"/></a:solidFill></c:spPr></c:dPt>`).join('') + '<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/></c:dLbls>' : '<c:invertIfNegative val="0"/>'}${cat}<c:val><c:numRef><c:f>${ref(s[1])}</c:f><c:numCache><c:formatCode>"$"#,##0</c:formatCode><c:ptCount val="${x.n}"/>${x.datos.map((d, i) => `<c:pt idx="${i}"><c:v>${Math.round(d[k + 1])}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val></c:ser>`).join('');
  const h = x.tipo === 'bar', ax = pie ? '' : `<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="${h ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${h ? 'l' : 'b'}"/>${x.fecha ? '<c:numFmt formatCode="dd/mm" sourceLinked="0"/>' : ''}<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="2"/><c:crosses val="autoZero"/></c:catAx><c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${h ? 'b' : 'l'}"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E2E4EA"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="&quot;$&quot;#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="1"/><c:crosses val="${h ? 'max' : 'autoZero'}"/></c:valAx>`;
  const pl = pie ? `<c:pieChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/></c:pieChart>` : `<c:barChart><c:barDir val="${h ? 'bar' : 'col'}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="60"/><c:axId val="1"/><c:axId val="2"/></c:barChart>`;
  return `<c:chartSpace xmlns:c="${NS}drawingml/2006/chart" xmlns:a="${NS}drawingml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart><c:title>${t(x.titulo, 1300)}<c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${pl}${ax}</c:plotArea>${pie || x.series.length > 1 ? `<c:legend><c:legendPos val="${pie ? 'r' : 'b'}"/><c:overlay val="0"/></c:legend>` : ''}<c:plotVisOnly val="1"/></c:chart></c:chartSpace>`;
}
function hojasExcel(recs, titulo, conCostos) {
  const todo = [...recs].sort((a, b) => a.f < b.f ? -1 : 1), as = todo.filter(r => !esCaja(r)), cj = todo.filter(esCaja), viv = as.filter(r => !r.an), x = resumen(viv), dias = Object.entries(porDia(viv)).sort((a, b) => a[0] < b[0] ? -1 : 1), est = r => r.an ? 'Anulada' : 'Activa', $c = l => conCostos ? l : [];
  const dia = dias.map(([d, l]) => { const o = resumen(l); return [d, o.n, o.fact, ...$c([o.gan]), o.entro, o.salio, o.entro - o.salio]; }), io = conCostos ? 4 : 3;
  const pr = Object.values(x.prods).sort((a, b) => b.v - a.v), fo = Object.entries(x.formas).sort((a, b) => b[1] - a[1]), md = mejorDia(viv);
  const gDia = en => ({ tipo: 'col', titulo: 'Ingresos y egresos por día', hoja: 'Por día', n: dia.length, cat: 0, fecha: true, series: [['Ingresos', io, '1C3EAC'], ['Egresos', io + 1, 'C13536']], datos: dia.map(d => [d[0], d[io], d[io + 1]]), en });
  const gPro = en => ({ tipo: 'bar', titulo: 'Productos que más venden', hoja: 'Productos vendidos', n: Math.min(10, pr.length), cat: 0, series: [['Vendido', 2, '1C3EAC']], datos: pr.slice(0, 10).map(p => [p.n, p.v]), en });
  const gFor = en => ({ tipo: 'pie', titulo: 'Ingresos por forma de pago', hoja: 'Formas de pago', n: fo.length, cat: 0, series: [['Ingresos', 1, '1C3EAC']], datos: fo.map(f => [formaTxt(f[0]), f[1]]), en });
  const v = as.filter(r => r.t === 'venta');
  return [
    { n: 'Resumen', anchos: [30, 18, 4, 14, 14, 14, 14, 14, 14], libre: [[[negocioN(), 'tit']], [[titulo, 't']], [], [['Facturación', 'b'], [x.fact, 'pb']], [['Número de ventas', 't'], [x.n, 'q']], [['Venta promedio', 't'], [Math.round(x.prom), 'p']], ...$c([[['Ganancia en ventas', 'b'], [x.gan, 'pb']], [['Margen de ganancia', 't'], [x.margen / 100, 'pct']]]), [['Otros ingresos', 't'], [x.otros, 'p']], ...(x.aporte ? [[['Aportes propios', 't'], [x.aporte, 'p']]] : []), [['Gastos', 't'], [x.gastos, 'p']], ...$c([[['Ganancia después de gastos', 'b'], [x.neta, 'pb']]]), [], [['Entró en caja', 't'], [x.entro, 'p']], [['Salió de caja', 't'], [x.salio, 'p']], [['Balance', 'b'], [x.entro - x.salio, 'pb']], [], [['Mejor día', 't'], [md ? md.d : '', 'd']], [['Vendido ese día', 't'], [md ? md.fact : 0, 'p']]], graf: [gDia([3, 1, 12, 18]), gFor([3, 19, 8, 36]), gPro([8, 19, 15, 36])] },
    { n: 'Por día', tot: true, cols: [['Fecha', 'd', 13], ['Ventas', 'q', 9, 1], ['Facturación', 'p', 15], ...$c([['Ganancia', 'p', 15]]), ['Ingresos', 'p', 15], ['Egresos', 'p', 15], ['Balance', 'p', 15]], filas: dia, graf: [gDia([8, 1, 17, 20])] },
    { n: 'Ventas', cols: [['No.', 't', 9], ['Fecha', 'f', 18], ['Cliente', 't', 22], ['Atendió', 't', 16], ['Tienda', 't', 14], ['Productos', 't', 44], ['Subtotal', 'p', 13], ['Descuento', 'p', 13], ['Domicilio', 'p', 13], ['Total', 'p', 13], ...$c([['Ganancia', 'p', 13]]), ['Forma de pago', 't', 24], ['Fiado', 'p', 13], ['Estado', 't', 10], ['Nota', 't', 24]], filas: v.map(r => [numV(r), r.f, r.cliN, r.venN, tiendaN(r.s), r.items.map(i => `${cantTxt(i.q)} x ${i.n}`).join(', '), r.sub, r.desc, r.dom, r.total, ...$c([ganancia(r)]), [...(r.pagos || []).filter(p => p.v).map(p => formaTxt(p.m)), ...(r.fiado ? ['Fiado'] : [])].join(' + '), r.fiado || 0, est(r), r.nota]) },
    { n: 'Detalle de ventas', cols: [['No.', 't', 9], ['Fecha', 'f', 18], ['Producto', 't', 32], ['Cantidad', 'q', 10], ['Precio', 'p', 13], ...$c([['Costo', 'p', 13]]), ['Valor', 'p', 13], ['Estado', 't', 10]], filas: v.flatMap(r => r.items.map(i => [numV(r), r.f, i.n, i.q, i.v, ...$c([costoDe(i)]), i.q * i.v, est(r)])) },
    { n: 'Productos vendidos', cols: [['Producto', 't', 32], ['Cantidad', 'q', 11], ['Vendido', 'p', 15], ...$c([['Ganancia', 'p', 15]])], filas: pr.map(p => [p.n, p.q, Math.round(p.v), ...$c([Math.round(p.g)])]), graf: [gPro([5, 1, 13, 20])] },
    { n: 'Formas de pago', cols: [['Forma de pago', 't', 22], ['Ingresos', 'p', 15]], filas: fo.map(f => [formaTxt(f[0]), f[1]]), graf: [gFor([3, 1, 10, 18])] },
    ...(as.some(r => r.t === 'ingreso') ? [{ n: 'Otros ingresos', cols: [['Fecha', 'f', 18], ['Tipo', 't', 20], ['Concepto', 't', 32], ['Total', 'p', 14], ['Forma de pago', 't', 18], ['Lo anotó', 't', 26], ['Estado', 't', 10]], filas: as.filter(r => r.t === 'ingreso').map(r => [r.f, r.cat, r.concepto, r.total, (r.pagos || []).map(p => formaTxt(p.m)).join(' + '), r.por || '', est(r)]) }] : []),
    { n: 'Gastos', cols: [['Fecha', 'f', 18], ['Categoría', 't', 20], ['Concepto', 't', 32], ['Proveedor', 't', 22], ['Total', 'p', 14], ['Por pagar', 'p', 14], ['Forma de pago', 't', 18], ['Estado', 't', 10]], filas: as.filter(r => r.t === 'gasto').map(r => [r.f, r.cat, r.concepto, r.cliN, r.total, r.fiado || 0, (r.pagos || []).map(p => formaTxt(p.m)).join(' + '), est(r)]) },
    ...$c([{ n: 'Compras', cols: [['Fecha', 'f', 18], ['Proveedor', 't', 22], ['Producto', 't', 32], ['Cantidad', 'q', 10], ['Costo', 'p', 13], ['Valor', 'p', 13], ['Tienda', 't', 14], ['Estado', 't', 10]], filas: as.filter(r => r.t === 'compra').flatMap(r => r.items.map(i => [r.f, r.cliN, i.n, i.q, i.c, i.q * i.c, tiendaN(r.s), est(r)])) }]),
    ...(cj.length ? [{ n: 'Recargas y caja', cols: [['Fecha', 'f', 18], ['Registro', 't', 24], ['Valor', 'p', 14], ['Persona', 't', 18], ['Nota', 't', 28], ['Tienda decía', 'p', 14], ['Tienda había', 'p', 14], ['Recargas decía', 'p', 15], ['Recargas había', 'p', 15], ['Total decía', 'p', 14], ['Total había', 'p', 14], ['Lo anotó', 't', 26], ['Estado', 't', 10]], filas: cj.map(r => [r.f, tituloCaja(r), r.t === 'caja' ? r.total : '', r.quien || '', [r.motivo, r.concepto].filter(Boolean).join(': '), ...CTA.flatMap(([k]) => r.t === 'descuadre' ? [r.antes[k], r.queda[k]] : ['', '']), ...(r.t === 'descuadre' ? [suma3(r.antes), suma3(r.queda)] : ['', '']), r.por || '', est(r)]) }] : []),
    { n: 'Deudas', cols: [['Tipo', 't', 13], ['Persona', 't', 24], ['Concepto', 't', 26], ['Fecha', 'f', 18], ['Vence', 'd', 13], ['Total', 'p', 14], ['Abonado', 'p', 14], ['Saldo', 'p', 14]], filas: S.deudas.map(d => [d.lado === 'cobrar' ? 'Por cobrar' : 'Por pagar', d.cliN, d.concepto, d.f, d.vence, d.total, d.pagado, d.saldo]) },
    { n: 'Inventario', cols: [['Producto', 't', 32], ['Marca', 't', 16], ['Presentación', 't', 24], ['Categoría', 't', 18], ['Código', 't', 18], ['Precio', 'p', 13], ['Precio por mayor', 'p', 17], ['Por mayor desde', 'q', 16], ...$c([['Costo', 'p', 13]]), ...tiendas().map(t => [tiendas().length > 1 ? 'Cantidad ' + t.n : 'Cantidad', 'q', 14]), ['Mínimo', 'q', 10], ...$c([['Valor a costo', 'p', 15]]), ['Valor a precio de venta', 'p', 22], ['Especificaciones', 't', 40], ['Precio del paquete', 'p', 18], ['Ubicación', 't', 26]], filas: productos().map(p => { const s = Math.max(0, stockDe(p.id)); return [p.n, p.marca, p.pres === 'suelto' ? `Unidad (paquete de ${cantTxt(p.paq)})` : p.pres === 'paq' ? 'P' + paqTxt(p).slice(1) : 'Individual', p.cat, p.cod, p.pv, p.pm || '', p.mq || '', ...$c([p.pc || 0]), ...tiendas().map(t => p.libre || porContar(p) ? '' : stockDe(p.id, t.id)), p.min || 0, ...$c([s * (p.pc || 0)]), s * p.pv, specsTxt(p), p.pvp || '', p.ubi || '']; }) }
  ];
}

/* ---------- importar productos ---------- */
async function leerTabla(file) {
  if (/\.(csv|txt)$/i.test(file.name)) {
    let t = await file.text(); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(await file.arrayBuffer()); t = t.replace(/^\ufeff/, '');
    const l1 = t.split('\n')[0], s = [';', '\t', ','].sort((a, b) => l1.split(b).length - l1.split(a).length)[0], filas = [[]]; let c = '', q = false;
    for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === s) { filas.at(-1).push(c); c = ''; } else if (x === '\n') { filas.at(-1).push(c.replace(/\r$/, '')); c = ''; filas.push([]); } else c += x; }
    filas.at(-1).push(c); return filas.filter(f => f.some(Boolean));
  }
  await cargarZip(); let z; try { z = await JSZip.loadAsync(file); } catch { throw new Error('Ese archivo no es un Excel .xlsx ni un .csv.'); }
  const P = s => new DOMParser().parseFromString(s, 'application/xml'), tx = e => [...e.getElementsByTagNameNS('*', 't')].filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const ss = z.file('xl/sharedStrings.xml'), str = ss ? [...P(await ss.async('string')).getElementsByTagNameNS('*', 'si')].map(tx) : [];
  const hj = z.file(/^xl\/worksheets\/[^/]+\.xml$/).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })); let mejor = [];
  for (const h of hj) {
    const filas = [...P(await h.async('string')).getElementsByTagNameNS('*', 'row')].map(r => { const o = []; [...r.children].forEach((c, k) => { const m = (c.getAttribute('r') || '').match(/^[A-Z]+/); const i = m ? [...m[0]].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : k, t = c.getAttribute('t'), v = c.getElementsByTagNameNS('*', 'v')[0]?.textContent; o[i] = t === 's' ? str[+v] : t === 'inlineStr' ? tx(c) : v ?? ''; }); return Array.from(o, x => x ?? ''); }).filter(f => f.some(x => x !== ''));
    if (adivinar(filas).puntos > adivinar(mejor).puntos || !mejor.length) mejor = filas;
  }
  return mejor;
}
const CAMPOS = { pm: ['Precio al por mayor', /(mayor|wholesale)/], marca: ['Marca', /(marca|brand)/], n: ['Nombre', /^(nombre|producto|articulo|item|name|descripcion del|title)/], pv: ['Precio de venta', /(precio.*venta|^precio|venta|sale|^price|selling)/], pc: ['Costo', /(costo|coste|compra|purchase|cost)/], q: ['Cantidad', /(cantidad|stock|existencia|inventario|qty|quantity|saldo)/], cod: ['Código de barras', /(codigo|barra|barcode|sku|ean|code)/], cat: ['Categoría', /(categoria|grupo|group|category|folder|carpeta)/], min: ['Mínimo', /(minim)/], desc: ['Descripción', /^(descripcion|description|detalle)$/] };
function adivinar(filas) {
  let m = { puntos: 0, fila: 0, mapa: {} };
  filas.slice(0, 12).forEach((f, k) => { const mapa = {}, us = new Set(); for (const [c, [, re]] of [['min', CAMPOS.min], ...Object.entries(CAMPOS)]) { if (c in mapa) continue; const i = f.findIndex((x, j) => !us.has(j) && re.test(norm(x))); if (i >= 0) { mapa[c] = i; us.add(i); } } const p = Object.keys(mapa).length + ('n' in mapa ? 2 : 0); if (p > m.puntos) m = { puntos: p, fila: k, mapa }; });
  return m;
}
const aNumero = v => { let s = String(v ?? '').replace(/[^\d.,-]/g, ''); if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.'); return parseFloat(s) || 0; };

/* ---------- fotos y códigos ---------- */
const abrirImg = f => new Promise((ok, mal) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 4000); }; i.onerror = () => mal(new Error('No se pudo abrir la foto.')); i.src = u; });
const aLienzo = (im, max, giro) => { const e = Math.min(1, max / Math.max(im.width, im.height)), w = Math.round(im.width * e), h = Math.round(im.height * e), c = document.createElement('canvas'); c.width = giro ? h : w; c.height = giro ? w : h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (giro) { g.translate(h, 0); g.rotate(Math.PI / 2); } g.drawImage(im, 0, 0, w, h); return c; };
async function subirFoto(file, max = 1200, cal = .72) { const im = await abrirImg(file), b = await aBlob(aLienzo(im, max), 'image/jpeg', cal); return (await FOTOS.upload(b)).id; }
async function leerCodigo(file) {
  const im = await abrirImg(file);
  if ('BarcodeDetector' in window) try { const r = await new BarcodeDetector().detect(aLienzo(im, 1600)); if (r[0]) return r[0].rawValue; } catch { }
  await cargarZxing(); const r = lectorZ();
  for (const [max, g] of [[1000, 0], [1700, 0], [1000, 1], [600, 0], [1700, 1]]) { const t = leeLienzo(r, aLienzo(im, max, g)); if (t) return t; }
  return '';
}
const cargarZxing = () => cargarScript('zxing.min.js');
const lectorZ = () => { const Z = window.ZXing, B = Z.BarcodeFormat, r = new Z.MultiFormatReader(); r.setHints(new Map([[Z.DecodeHintType.TRY_HARDER, true], [Z.DecodeHintType.POSSIBLE_FORMATS, [B.EAN_13, B.EAN_8, B.UPC_A, B.UPC_E, B.CODE_128, B.CODE_39, B.QR_CODE]]])); return r; };
const leeLienzo = (r, c) => { const Z = window.ZXing; try { return r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch { return ''; } };
