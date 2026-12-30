/* Fotos de los productos: cada foto se guarda entera, con la forma que tenga. Lo que se ve en la portada es un encuadre aparte:
   enc = [cx, cy, z, a]  → centro de lo que se ve (0 a 1), acercamiento (1 = llena el cuadro) y forma de la foto (ancho / alto).
   Así se puede volver a ajustar cuando quieran, y al tocarla siempre se ve completa. */
const marcoEnc = ([cx, cy, z, a]) => { const w = Math.max(a, 1) * z, h = Math.max(1 / a, 1) * z; return { w, h, x: .5 - cx * w, y: .5 - cy * h }; };
const estiloEnc = e => { const m = marcoEnc(e), p = n => (n * 100).toFixed(2) + '%'; return `width:${p(m.w)};height:${p(m.h)};left:${p(m.x)};top:${p(m.y)}`; };
const encOk = e => Array.isArray(e) && e.length === 4 && e.every(n => Number.isFinite(n)) && e[2] > 0 && e[3] > 0;
const imgProd = p => `<img src="${esc(urlFoto(p.foto))}" alt="" loading="lazy" draggable="false"${encOk(p.enc) ? ` class="enc" style="${estiloEnc(p.enc)}"` : ''}>`;
const pintaEnc = (g, im, e, x, y, s) => { const m = marcoEnc(encOk(e) ? e : [.5, .5, 1, im.width / im.height]); g.drawImage(im, x + m.x * s, y + m.y * s, m.w * s, m.h * s); };

/* Dedos: uno mueve, dos acercan. En computador, la rueda del mouse. */
function gestos(el, { mueve, escala, doble }) {
  const d = new Map(); let ult = 0, quieto = true; const c = p => { const r = el.getBoundingClientRect(); return [p[0] - r.left - r.width / 2, p[1] - r.top - r.height / 2]; };
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; el.setPointerCapture?.(e.pointerId); if (!d.size) quieto = true; else quieto = false; d.set(e.pointerId, [e.clientX, e.clientY]); e.preventDefault(); });
  el.addEventListener('pointermove', e => {
    const v = d.get(e.pointerId); if (!v) return; const n = [e.clientX, e.clientY], dx = n[0] - v[0], dy = n[1] - v[1]; if (Math.hypot(dx, dy) > 3) quieto = false;
    if (d.size === 1) { d.set(e.pointerId, n); return mueve(dx, dy); }
    if (d.size > 2) return d.set(e.pointerId, n); const o = [...d].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(v[0] - o[0], v[1] - o[1]), b = Math.hypot(n[0] - o[0], n[1] - o[1]); d.set(e.pointerId, n); mueve(dx / 2, dy / 2); if (a > 8) escala(b / a, ...c([(n[0] + o[0]) / 2, (n[1] + o[1]) / 2]));
  });
  const fin = e => { if (!d.delete(e.pointerId) || d.size || !quieto || e.type !== 'pointerup') return; const t = Date.now(); if (doble && t - ult < 320) { ult = 0; doble(...c([e.clientX, e.clientY])); } else ult = t; };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin); el.addEventListener('wheel', e => { e.preventDefault(); escala(Math.exp(-e.deltaY / 400), ...c([e.clientX, e.clientY])); }, { passive: false });
}

/* ---------- ver la foto grande ---------- */
H.foto = {
  cls: 'vf', t: a => esc(a.n || 'Foto'), h: a => `<div class="vfm"><img src="${esc(urlFoto(a.foto))}" alt="${esc(a.n || 'Foto')}" draggable="false"></div>`, p: a => (a.ubi ? `<p class="va">${ic('lugar')}<b>${esc(a.ubi)}</b></p>` : '') + (a.ubf && FU[a.ubf] ? `<button class="bt w" data-a="verLugar" data-v="${esc(a.id)}">Ver dónde va</button>` : '<p>Acércala con dos dedos o con dos toques.</p>'),
  ini(_, d) {
    const m = $('.vfm', d), i = $('img', m); let s = 1, x = 0, y = 0;
    const pon = () => { const w = m.clientWidth, h = m.clientHeight, e = i.naturalWidth ? Math.min(w / i.naturalWidth, h / i.naturalHeight) : 1, mx = Math.max(0, (i.naturalWidth * e * s - w) / 2), my = Math.max(0, (i.naturalHeight * e * s - h) / 2); x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); i.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    const esc2 = (f, px, py) => { const n = Math.min(6, Math.max(1, s * f)), k = n / s; x = px - (px - x) * k; y = py - (py - y) * k; s = n; pon(); };
    gestos(m, { mueve: (dx, dy) => { x += dx; y += dy; pon(); }, escala: esc2, doble: (px, py) => { i.style.transition = 'transform .2s'; esc2(s > 1.05 ? 1 / s : 2.5, px, py); setTimeout(() => i.style.transition = '', 220); } });
  }
};
const verGrande = p => { if (p?.foto && FU[p.foto]) abrir('foto', { foto: p.foto, n: p.n ? nomVenta(p) : '', ...(p.id ? { id: p.id, ubi: p.ubi, ubf: p.ubf } : {}) }); };
A.verFoto = v => { if (v) return verGrande({ id: v, ...S.prods[v] }); if (X.foto && FU[X.foto]) verGrande({ foto: X.foto, n: $('#p-n')?.value.trim() || '', marca: $('#p-ma')?.value.trim() || '' }); else if (puede('inventario') && !S.soloVer) $('#p-ff')?.click(); };
// En Vender un toque agrega a la venta: para ver la foto se deja el dedo encima o se toca la lupa.
{
  let t = 0, o = null, largo = 0; const no = () => { clearTimeout(t); t = 0; };
  document.addEventListener('pointerdown', () => { largo = 0; }, true);
  $('#vista').addEventListener('pointerdown', e => { no(); const b = e.target.closest('.pr[data-a=tocar]'); if (!b || e.button > 0 || e.target.closest('.lup') || !$('.f img', b)) return; o = [e.clientX, e.clientY]; t = setTimeout(() => { t = 0; largo = Date.now(); navigator.vibrate?.(12); A.verFoto(b.dataset.v); }, 450); });
  $('#vista').addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - o[0], e.clientY - o[1]) > 9) no(); }); for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, no);
  $('#vista').addEventListener('contextmenu', e => { if (e.target.closest('.pr,.mi')) e.preventDefault(); });
  document.addEventListener('click', e => { if (largo && Date.now() - largo < 1500 && e.target.closest('.pr')) { e.stopPropagation(); e.preventDefault(); } largo = 0; }, true);
}

/* ---------- ajustar cómo se ve en la portada ---------- */
const Z_MAX = 5, zMin = a => Math.min(a, 1 / a);
H.encuadre = {
  alta: true, t: () => 'Ajustar la foto', pre: a => { X = { foto: a.foto, bg: a.bg, enc: a.enc, ang: 0 }; }, fin() { },
  h: () => `<p class="sua">Así se verá en Vender, en Inventario y en el catálogo. Muévela con un dedo y acércala con dos.</p><div class="mar" id="ec" style="background:${X.bg}"><img alt="La foto que estás ajustando" draggable="false" hidden></div>
  <div class="fila zum"><button class="bt" data-a="encZ" data-v="-1" aria-label="Alejar">${ic('menos')}</button><input type="range" id="ec-z" data-i="encZ" min="0" max="100" step="any" aria-label="Acercar o alejar"><button class="bt" data-a="encZ" data-v="1" aria-label="Acercar">${ic('add')}</button></div>
  <div class="col2" id="ec-f"><button class="bt" data-a="encModo" data-v="todo">Foto completa</button><button class="bt" data-a="encModo" data-v="llena">Llenar el cuadro</button></div><button class="bt w" data-a="encGira">${ic('girar')}Girar</button>`,
  p: () => '<button class="bt p w" data-a="okEnc" disabled>Usar así</button>',
  async ini(_, d) {
    const x = X, im = await cargarImg(x.foto); if (X !== x || !d.isConnected) return; if (!im) { cerrar(); return avisoHoja('No se pudo abrir la foto.'); }
    x.im = im; const e = encOk(x.enc) ? x.enc : null; x.a = im.width / im.height; [x.cx, x.cy, x.z] = e ? e : [.5, .5, 1]; const i = $('#ec img'); i.src = im.src; i.hidden = false; $('[data-a=okEnc]', d).disabled = false; pintaMarco();
    gestos($('#ec'), { mueve: (dx, dy) => { const s = $('#ec').clientWidth, m = marcoEnc([x.cx, x.cy, x.z, x.a]); x.cx -= dx / s / m.w; x.cy -= dy / s / m.h; pintaMarco(); }, escala: (f, px, py) => encEscala(x.z * f, px, py) });
  }
};
function pintaMarco() {
  const x = X, m = marcoEnc([x.cx, x.cy, x.z, x.a]), tope = (c, n) => n > 1.0001 ? Math.min(1 - .5 / n, Math.max(.5 / n, c)) : .5; x.cx = tope(x.cx, m.w); x.cy = tope(x.cy, m.h);
  $('#ec img').style.cssText = estiloEnc([x.cx, x.cy, x.z, x.a]); const r = $('#ec-z'), k = zMin(x.a); if (document.activeElement !== r || !r.matches(':active')) r.value = Math.log(x.z / k) / Math.log(Z_MAX / k) * 100;
  const cu = Math.abs(x.a - 1) < .02; $('#ec-f').hidden = cu; for (const b of $$('#ec-f button')) b.classList.toggle('on', Math.abs(x.z - (b.dataset.v === 'todo' ? k : 1)) < .004);
}
function encEscala(z, px = 0, py = 0) { const x = X, s = $('#ec').clientWidth, a = marcoEnc([x.cx, x.cy, x.z, x.a]), u = x.cx + px / s / a.w, v = x.cy + py / s / a.h; x.z = Math.min(Z_MAX, Math.max(zMin(x.a), z)); const b = marcoEnc([x.cx, x.cy, x.z, x.a]); x.cx = u - px / s / b.w; x.cy = v - py / s / b.h; pintaMarco(); }
I.encZ = e => { if (X.im) { const k = zMin(X.a); encEscala(k * (Z_MAX / k) ** (e.value / 100)); } };
A.encZ = v => { if (X.im) encEscala(X.z * (v > 0 ? 1.2 : 1 / 1.2)); };
A.encModo = v => { if (!X.im) return; X.cx = X.cy = .5; X.z = v === 'todo' ? zMin(X.a) : 1; pintaMarco(); };
A.encGira = () => { const x = X; if (!x.im) return; x.ang = (x.ang + 1) % 4; x.a = 1 / x.a; [x.cx, x.cy] = [1 - x.cy, x.cx]; const c = giraImg(x.im, x.ang); $('#ec img').src = x.ang ? c.toDataURL('image/jpeg', .8) : x.im.src; pintaMarco(); };
const giraImg = (im, n) => { const c = document.createElement('canvas'), v = n % 2; c.width = v ? im.height : im.width; c.height = v ? im.width : im.height; const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(n * Math.PI / 2); g.drawImage(im, -im.width / 2, -im.height / 2); return c; };
A.okEnc = (_, b) => ocupa(b, async () => {
  const x = X; let foto = x.foto; if (!x.im) return; if (x.ang) foto = (await FOTOS.upload(await aBlob(giraImg(x.im, x.ang), 'image/jpeg', .88))).id; if (X !== x) return;
  const enc = [x.cx, x.cy, x.z, x.a].map(n => Math.round(n * 1e4) / 1e4); cerrar(); X.foto = foto; X.enc = enc; pintaFotoP();
  if (X.id && S.prods[X.id]) { guardar('productos', X.id, { ...S.prods[X.id], foto, enc }); avisoHoja('Foto guardada.'); }
});

/* ---------- la foto dentro del producto ---------- */
function pintaFotoP() {
  const hay = X.foto && FU[X.foto], c = colorDe($('#p-k')?.value || X.cat || X.n), n = $('#p-n')?.value || X.n; if (!$('#p-fo')) return;
  $('#p-fo').innerHTML = `<button type="button" class="mi zoom" id="p-fv" data-a="verFoto" style="background:${c}" aria-label="${hay ? 'Ver la foto grande' : 'Poner foto'}">${fotoHtml({ ...X, n })}${hay ? `<span class="lup">${ic('lupa')}</span>` : ''}</button><div style="flex:1;display:grid;gap:8px">${hay ? `<button class="bt" data-a="ajustaFoto">${ic('ajuste')}Ajustar foto</button>` : ''}<label class="bt" for="p-ff">${ic('img')}<span id="p-ft">${X.foto ? 'Cambiar foto' : 'Poner foto'}</span></label>${X.foto ? '<button class="bt r" data-a="sinFoto">Quitar foto</button>' : ''}</div>`;
}
A.ajustaFoto = () => { if (X.foto && FU[X.foto]) abrir('encuadre', { foto: X.foto, enc: X.enc, bg: colorDe($('#p-k').value || $('#p-n').value) }); };
A.sinFoto = () => { X.foto = ''; X.enc = null; pintaFotoP(); };
Cambio.fotoP = async e => {
  const f = e.files[0], x = X; e.value = ''; if (!f) return; x.subiendo = true; $('#p-ft').textContent = 'Abriendo…'; let bien = false;
  try { x.foto = await subirFoto(f, 1200); x.enc = null; bien = true; } catch (er) { console.error(er); avisoHoja('Este celular no pudo abrir esa foto. Ábrela en la galería, tómale una captura de pantalla y sube la captura.', 7000); }
  x.subiendo = false; if (X !== x || !$('#p-fo')) return; pintaFotoP(); if (bien) A.ajustaFoto();
};

/* ---------- dónde va cada producto ----------
   ubi = el lugar en palabras, ubf = la foto del lugar. Es para la tienda: no sale en el catálogo.
   Si varios productos van en el mismo sitio, la foto se comparte y no hay que tomarla otra vez. */
const lugares = () => { const m = new Map(); for (const p of productos()) if (p.ubi) { const k = norm(p.ubi), x = m.get(k) || { t: p.ubi, n: 0, f: '' }; x.n++; if (p.ubf && FU[p.ubf]) x.f = p.ubf; m.set(k, x); } return [...m.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'es')); };
const lugarDe = t => { const k = norm(t).replace(/\s+/g, ' ').trim(); return k && lugares().find(x => norm(x.t) === k); };
const ubiOk = t => { t = String(t || '').trim().replace(/\s+/g, ' '); return lugarDe(t)?.t || t; };
function pintaLugares() { const c = $('#p-us'), q = norm($('#p-u').value.trim()); if (!c) return; c.innerHTML = puede('inventario') ? lugares().filter(x => norm(x.t) !== q && norm(x.t).includes(q)).slice(0, 8).map(x => `<button type="button" data-a="pLugar" data-v="${esc(x.t)}">${esc(x.t)}</button>`).join('') : ''; }
function pintaUbi() {
  const c = $('#p-uo'); if (!c) return; const hay = X.ubf && FU[X.ubf], inv = puede('inventario'); c.hidden = !hay && !inv;
  c.innerHTML = (hay ? `<button type="button" class="mi zoom" data-a="verLugar" aria-label="Ver la foto del lugar"><img src="${esc(urlFoto(X.ubf))}" alt="Foto del lugar" draggable="false"><span class="lup">${ic('lupa')}</span></button>` : '') + `<div style="flex:1;display:grid;gap:8px"><label class="bt" for="p-uf">${ic(hay ? 'img' : 'lugar')}<span id="p-ut">${hay ? 'Cambiar foto' : 'Poner foto del lugar'}</span></label>${X.ubf ? '<button class="bt r" data-a="sinLugar">Quitar foto</button>' : ''}</div>`;
}
const mismaFoto = () => { const l = lugarDe($('#p-u').value); if (l?.f && (!X.ubf || X.ubAuto)) { X.ubf = l.f; X.ubAuto = true; pintaUbi(); } else if (X.ubAuto) { X.ubf = ''; X.ubAuto = false; pintaUbi(); } };
I.ubiP = () => { pintaLugares(); mismaFoto(); };
A.pLugar = v => { const i = $('#p-u'); i.value = v; i.blur(); mismaFoto(); $('#p-us').innerHTML = ''; };
A.sinLugar = () => { X.ubf = ''; X.ubAuto = false; pintaUbi(); };
A.verLugar = v => { const p = v ? S.prods[v] : X; if (p?.ubf && FU[p.ubf]) abrir('foto', { foto: p.ubf, n: (v ? p.ubi : $('#p-u')?.value.trim()) || 'Dónde va' }); };
Cambio.fotoU = async e => {
  const f = e.files[0], x = X; e.value = ''; if (!f) return; x.subiendo = true; $('#p-ut').textContent = 'Abriendo…';
  try { x.ubf = await subirFoto(f, 1000, .68); x.ubAuto = false; } catch (er) { console.error(er); avisoHoja('Este celular no pudo abrir esa foto. Ábrela en la galería, tómale una captura de pantalla y sube la captura.', 7000); }
  x.subiendo = false; if (X === x) pintaUbi();
};
