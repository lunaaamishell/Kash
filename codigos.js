'use strict';
/* Códigos de barras: escáner en vivo (con foto de respaldo), lector Bluetooth, códigos propios y etiquetas.
   ctx dice a dónde va lo escaneado: venta (carrito), k (hoja de cobrar), x (compra, conteo o traslado), inv (abrir producto), campo (código del producto), et (etiquetas). */

/* ---------- códigos ---------- */
const digito = d12 => (10 - [...d12].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0) % 10) % 10;
const ean = c => /^\d{13}$/.test(c) && digito(c.slice(0, 12)) === +c[12];
const formatoDe = c => ean(c) ? 'EAN13' : /^\d{12}$/.test(c) && ean('0' + c) ? 'UPC' : /^\d{8}$/.test(c) && ean('00000' + c) ? 'EAN8' : 'CODE128';
// Un mismo código puede leerse con o sin ceros a la izquierda (UPC y EAN).
const mismoCod = (a, b) => a.toLowerCase() === b.toLowerCase() || /^\d{8,}$/.test(a) && /^\d{8,}$/.test(b) && a.replace(/^0+/, '') === b.replace(/^0+/, '');
const porCodigo = c => c ? productos().find(p => p.cod && mismoCod(p.cod, c)) : null;
// Código propio: tres letras de la categoría y un número seguido (CUA-001). Cuenta también los productos eliminados, para no repetir etiquetas ya impresas.
function nuevoCodigo(cat, nombre) {
  const letras = t => norm(t).replace(/[^a-z]/g, '').toUpperCase().slice(0, 3), a = letras(cat).length === 3 ? letras(cat) : letras(nombre).length === 3 ? letras(nombre) : 'KAS', re = new RegExp(`^${a}-(\\d+)$`, 'i');
  const n = Object.values(S.prods).reduce((m, p) => Math.max(m, +(p?.cod || '').match(re)?.[1] || 0), 0) + 1; return n > 9999 ? 'K' + String(n).padStart(7, '0') : `${a}-${String(n).padStart(3, '0')}`;
}
// Lo que se escribe a mano: sin ñ, tildes ni espacios. Con letras, máximo 8. Solo números, hasta 14 (códigos de fábrica).
const limpiaCod = v => { const c = String(v).normalize('NFD').toUpperCase().replace(/[^A-Z0-9-]/g, ''); return c.slice(0, /^\d+$/.test(c) ? 14 : 8); };

/* ---------- a dónde va lo escaneado ---------- */
function codigoEn(ctx, c) {
  if (ctx === 'campo') { const e = $('#p-b'); if (e) { e.value = c; X.codEsc = c; verCodigo(); } return { n: 'Código ' + c }; }
  const p = porCodigo(c); if (!p) return null;
  if (ctx === 'inv') { abrir('producto', p.id); return { n: p.n }; }
  if (ctx === 'et') { ET.n[p.id] = (ET.n[p.id] || 0) + 1; pintaEt(); return { n: p.n, q: ET.n[p.id] }; }
  if (ctx === 'x') { let i = X.items.find(i => i.p === p.id); if (!i) X.items.unshift(i = lineaX(p, 0, $('#x-l').dataset.k)); i.q = Math.round(((i.q || 0) + 1) * 1000) / 1000; pintaX(); return { n: p.n, q: i.q }; }
  const k = ctx === 'k' ? K : C; if (ponerEnCarro(k, p.id) === false) return { n: p.n, mal: true };
  if (ctx === 'k') { pintaLineas(); pintaTotal(); } else { guardaC(); if (U.tab === 'vender') V.vender.pinta(); pintaCarro(); }
  return { n: p.n, q: k.items.filter(i => i.p === p.id).reduce((a, i) => a + i.q, 0) };
}
let codNuevo = '', alCrear = null;
const noEsta = (c, ctx) => `<div class="tt"><b>El código ${esc(c)} no está en tu inventario</b>${puede('inventario') ? `<button class="bt p w" data-a="crearCod" data-v="${esc(c)}" data-c="${ctx}">${ic('add')}Crear producto con este código</button>` : '<span class="sua">Pídele al dueño que lo agregue.</span>'}</div>`;
H.nocod = { t: () => 'Código nuevo', h: a => noEsta(a.c, a.ctx), p: () => '<button class="bt w" data-a="cerrar">Cancelar</button>' };
A.crearCod = (c, b) => { const ctx = b.dataset.c; if (pila.at(-1)?.nom === 'nocod') cerrar(); else cierraCam(); codNuevo = c; alCrear = { ctx, c }; abrir('producto'); };
A.codPropio = (_, b) => { const f = () => { const p = S.prods[X.id] || {}; $('#p-b').value = nuevoCodigo($('#p-k')?.value ?? p.cat, $('#p-n')?.value ?? p.n); verCodigo(); }; $('#p-b').value.trim() ? dosToques(b, f, 'Ya tiene código. Toca otra vez para cambiarlo') : f(); };
A.guardaImprime = () => { if (!$('#p-b').value.trim()) return avisoHoja('Primero ponle un código.'); const id = A.okProducto(); if (id) abrir('etiquetas', id); };
I.codP = e => { const c = limpiaCod(e.value); if (c !== e.value) e.value = c; clearTimeout(I.codP.t); I.codP.t = setTimeout(verCodigo, 350); };
// Dibuja el código en la ficha del producto apenas se crea, se escribe o se escanea.
async function verCodigo() {
  const e = $('#p-cv'), c = $('#p-b')?.value.trim(); if (!e) return; if (!c) { e.hidden = true; return; }
  try { await cargarBarras(); } catch { return; }
  if (!e.isConnected || $('#p-b').value.trim() !== c) return; const m = modulos(c); e.hidden = !m; if (!m) return;
  const cv = document.createElement('canvas'), u = 3; cv.width = (m.length + 20) * u; cv.height = 150; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, 150); g.fillStyle = '#000'; for (let i = 0; i < m.length; i++) if (m[i] === '1') g.fillRect((i + 10) * u, 14, u, 96); g.font = '500 28px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(c, cv.width / 2, 138);
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Código de barras ' + c); e.replaceChildren(cv);
}

/* ---------- escáner ---------- */
let E = { ctx: 'venta', uno: false, ult: [] }, sinCam = ls.get('sincam', 0), sonido = null, camUsada = false;
const pip = (bien = true) => { try { navigator.vibrate?.(bien ? 60 : [40, 60, 40]); } catch { } try { const o = sonido.createOscillator(), g = sonido.createGain(); o.frequency.value = bien ? 1400 : 420; g.gain.value = .12; o.connect(g).connect(sonido.destination); o.start(); o.stop(sonido.currentTime + (bien ? .08 : .2)); } catch { } };
// La cámara sale en un recuadro debajo de la casilla, sin tapar la página. Solo se lee lo que se ve dentro del recuadro.
// Para los celulares que no enfocan bien en el recuadro está la cámara grande, que es opcional: ocupa toda la pantalla, acerca, cambia de lente y deja tomar una foto con la cámara del celular.
IC.grande = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'; IC.lente = 'M4 9a8.500 8.500 0 0115-2.500M20 15a8.500 8.500 0 01-15 2.500M19.500 3v4h-4M4.500 21v-4h4'; IC.camara = 'M4 8h3.500L9 5.500h6L16.500 8H20v11.500H4zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z';
const cierraCam = () => { const e = E; E = { ctx: '', ult: [] }; e.para?.(); if (e.el) { e.el.remove(); e.ojo?.disconnect(); if (e.b) marca(e.b, false); } };
function abreCam(ctx, b, auto) {
  cierraCam(); const d = document.createElement('div'); d.className = 'lec';
  d.innerHTML = `<div class="visor" id="es-v"><video id="es-video" playsinline muted aria-label="Cámara"></video><span class="foco" hidden></span><span class="mira"></span><p id="es-m">Abriendo cámara…</p><button class="bt" id="es-luz" data-a="luz" hidden>Linterna</button><button class="cx" data-a="camX" aria-label="Cerrar la cámara">${ic('x')}</button></div><div id="es-u" role="status"></div><p class="sua" id="es-n" hidden></p><div class="cgr" hidden><p>Si sale borroso, aleja un poco el celular y toca 2x.</p><div class="zoo" role="group" aria-label="Acercar">${[1, 2, 3].map(z => `<button data-a="camZoom" data-v="${z}"${z === 1 ? ' class="on"' : ''}>${z}x</button>`).join('')}</div><button class="bt" id="es-le" data-a="otroLente" hidden>${ic('lente')}Cambiar lente</button></div><button class="bt w" id="es-gr" data-a="camGrande" hidden>${ic('grande')}Abrir cámara grande</button><button class="bt w" id="es-fb" data-a="tomaFoto" hidden>${ic('camara')}Tomar foto del código</button><input type="file" id="es-f" data-i="fotoCod" accept="image/*" capture="environment" class="oculto" aria-label="Foto del código">`;
  b.closest('.barra,.fila').after(d); marca(b, true); E = { ctx, uno: ctx === 'campo' || ctx === 'inv', ult: [], c: '', t: 0, vez: '', el: d, b, auto, prof: pila.length, av: {}, dz: 1, z: 1 }; $('#es-video', d).addEventListener('click', enfoca); $('#es-f', d).addEventListener('cancel', sigueCam); if (!auto) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); camara(d);
}
A.escanear = (v, b = $(`[data-a=escanear][data-v=${v}]`, pila.at(-1)?.d || document)) => {
  if (!b) return;
  try { sonido ||= new AudioContext(); sonido.resume(); } catch { }
  if (v === 'campo') ls.set('camauto', 1); if (E.ctx === v && E.el?.isConnected) return cierraCam(); document.activeElement?.blur(); abreCam(v, b);
};
A.camX = () => { if (E.gr) return A.camGrande(); if (E.ctx === 'campo') ls.set('camauto', 0); cierraCam(); };
// En un producto sin código, el recuadro se abre solo al llegar a esa parte (si ya había dado permiso) y se pausa al pasar de largo.
async function camSola(d) {
  const b = $('[data-a=escanear][data-v=campo]', d), f = b?.closest('.fila'); if (!f || ls.get('camauto', 1) === 0 || !puede('inventario') || !navigator.mediaDevices?.getUserMedia || !('IntersectionObserver' in window)) return;
  if (!camUsada) { try { if ((await navigator.permissions.query({ name: 'camera' })).state !== 'granted') return; } catch { return; } } if (!d.isConnected) return;
  let t = 0; const o = new IntersectionObserver(l => { clearTimeout(t); if (!d.isConnected) return o.disconnect(); if (l.at(-1).isIntersecting) t = setTimeout(() => { if (d.isConnected && pila.at(-1)?.d === d && !document.hidden && !$('#p-b').value.trim() && ls.get('camauto', 1) !== 0 && !E.el?.isConnected) abreCam('campo', b, true); }, 450); }, { threshold: 1 }); o.observe(f);
}
function sinCamara(d) {
  if (E.gr) A.camGrande(); $('#es-gr', d).hidden = $('#es-v', d).hidden = true; const f = $('#es-fb', d), n = $('#es-n', d); f.hidden = false; f.classList.add('a');
  n.hidden = false; n.innerHTML = 'No se pudo abrir la cámara. Permítela para esta app en los ajustes del celular, o toma la foto de cerca y con buena luz. <button data-a="otraCam" style="color:var(--azu);font-weight:500;min-height:40px">Intentar otra vez</button> <button data-a="camX" style="color:var(--azu);font-weight:500;min-height:40px;margin-left:14px">Cerrar</button>';
}
A.otraCam = () => { sinCam = 0; ls.set('sincam', null); if (E.el) abreCam(E.ctx, E.b); };
async function camara(d) {
  const yo = E; if (!navigator.mediaDevices?.getUserMedia || sinCam >= 2) return sinCamara(d);
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, ...(ls.get('lente') ? { deviceId: { ideal: ls.get('lente') } } : {}), ...TAMV } }); }
  catch { ls.set('sincam', ++sinCam); if (d.isConnected) yo.auto ? cierraCam() : sinCamara(d); return; }
  let viva = true; const para = () => { viva = false; st.getTracks().forEach(t => t.stop()); };
  if (!d.isConnected || E !== yo) return para();
  yo.para = para; yo.tr = st.getVideoTracks()[0]; yo.cap = yo.tr.getCapabilities?.() || {}; yo.av = yo.cap.focusMode?.includes?.('continuous') ? { focusMode: 'continuous' } : {}; if (yo.av.focusMode) ajusta(); sinCam = 0; camUsada = true; ls.set('sincam', null);
  const v = $('#es-video', d), tr = st.getVideoTracks()[0], fb = $('#es-fb', d), t0 = Date.now(); v.srcObject = st; try { await v.play(); } catch { }
  $('#es-m', d).textContent = 'Pon el código aquí'; $('#es-gr', d).hidden = !!yo.gr; if (yo.cap.torch) { const b = $('#es-luz', d); b.hidden = false; yo.luz = on => { yo.av.torch = on; return ajusta(); }; if (yo.on) yo.luz(true); } if (yo.gr) { A.camZoom(yo.z); hayLentes(yo); }
  let lee; try { lee = await lectorVivo(); } catch (e) { para(); avisoHoja(e.message); return sinCamara(d); }
  // Se apaga sola si abren otra hoja, cambian de pestaña o salen de la app. Si el recuadro deja de verse queda en pausa, y sigue al volver.
  let lejos = false, fuera = 0; yo.ojo?.disconnect(); if ('IntersectionObserver' in window) { yo.ojo = new IntersectionObserver(l => { lejos = !l.at(-1).isIntersecting; if (!lejos && yo.pausa && E === yo) { yo.pausa = false; camara(d); } }); yo.ojo.observe(d); }
  while (viva && d.isConnected && pila.length === yo.prof && !document.hidden) {
    if (lejos) { if (!fuera) fuera = Date.now(); if (Date.now() - fuera > 1500) { para(); yo.para = null; yo.pausa = true; $('#es-m', d).textContent = 'Abriendo cámara…'; return; } } else fuera = 0;
    if (v.videoWidth && !lejos && !yo.foto) { let c = ''; try { c = await lee(v); } catch { } if (viva && c) visto(c); } if (fb.hidden && Date.now() - t0 > 12000 && !yo.ult.length) fb.hidden = false; await dormir(90);
  }
  if (!viva) return; if (E === yo) cierraCam(); else para();
}
const TAMV = { width: { ideal: 1920 }, height: { ideal: 1080 } };
// Foco, zoom y linterna van juntos: cada ajuste nuevo reemplaza a los anteriores.
const ajusta = () => E.tr?.applyConstraints({ ...TAMV, advanced: Object.entries(E.av).map(([k, v]) => ({ [k]: v })) }).catch(() => { });
A.camGrande = () => {
  const d = E.el; if (!d) return; E.gr = !E.gr; E.auto = false; d.classList.toggle('gr', E.gr); $('.cgr', d).hidden = !E.gr; $('#es-gr', d).hidden = E.gr; $('#es-fb', d).hidden = !E.gr; A.camZoom(1); $('.cx', d).setAttribute('aria-label', E.gr ? 'Volver al recuadro' : 'Cerrar la cámara');
  if (E.gr) { document.activeElement?.blur(); hayLentes(E); } else d.scrollIntoView({ block: 'nearest' });
};
// Acerca con el zoom de la cámara si lo tiene; si no, ampliando la imagen.
A.camZoom = z => {
  z = +z; const d = E.el, c = E.cap?.zoom; if (!d) return; E.z = z; if (c && c.max >= z * Math.max(1, c.min)) { E.av.zoom = z * Math.max(1, c.min); E.dz = 1; ajusta(); } else { if (c && E.av.zoom) { delete E.av.zoom; ajusta(); } E.dz = z; }
  $('#es-video', d).style.transform = E.dz > 1 ? `scale(${E.dz})` : ''; $$('.zoo button', d).forEach(b => b.classList.toggle('on', +b.dataset.v === z));
};
// Muchos celulares traen varias cámaras atrás y la página a veces toma una que no enfoca de cerca. La que se escoja queda guardada en este celular.
const lentes = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(x => x.kind === 'videoinput' && !/front|user|selfie|delantera/i.test(x.label)); } catch { return []; } };
const hayLentes = async yo => { const n = (await lentes()).length; if (E === yo) $('#es-le', yo.el).hidden = n < 2; };
A.otroLente = async () => { const yo = E, l = await lentes(), a = yo.tr?.getSettings?.().deviceId, x = l[(l.findIndex(y => y.deviceId === a) + 1) % l.length]; if (E !== yo || !x) return; ls.set('lente', x.deviceId); yo.para?.(); yo.para = null; $('#es-m', yo.el).textContent = 'Cambiando lente…'; camara(yo.el); };
// Tocar la imagen enfoca ahí, en los celulares que lo permiten.
function enfoca(e) {
  const yo = E, m = yo.cap?.focusMode || [], r = e.currentTarget.getBoundingClientRect(), f = $('.foco', yo.el); if (!m.includes?.('single-shot') && !yo.cap?.pointsOfInterest) return;
  const p = $('#es-v', yo.el).getBoundingClientRect(); f.style.left = e.clientX - p.left + 'px'; f.style.top = e.clientY - p.top + 'px'; f.hidden = false; yo.av.pointsOfInterest = [{ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }]; if (m.includes?.('single-shot')) yo.av.focusMode = 'single-shot'; ajusta();
  clearTimeout(enfoca.t); enfoca.t = setTimeout(() => { f.hidden = true; if (E === yo && m.includes?.('continuous')) { yo.av.focusMode = 'continuous'; ajusta(); } }, 2500);
}
// La foto se toma con la cámara del celular, que enfoca sola. Mientras tanto se suelta la cámara de la página, y si no se toma nada vuelve a prender.
A.tomaFoto = () => { if (!E.el) return; E.foto = E.para ? 2 : 1; E.para?.(); E.para = null; $('#es-f', E.el).click(); };
function sigueCam() { const yo = E, t = yo.foto; yo.foto = 0; if (t === 2 && yo.el?.isConnected) { $('#es-m', yo.el).textContent = 'Abriendo cámara…'; camara(yo.el); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && E.foto === 2) { const yo = E; setTimeout(() => { if (E === yo && yo.foto === 2 && !yo.lee) sigueCam(); }, 2500); } });
A.luz = (_, b) => { E.on = !E.on; E.luz?.(E.on)?.catch?.(() => { }); marca(b, E.on); };
// Parte del video que de verdad se ve en el recuadro (el resto queda recortado y no se lee).
// En la cámara grande se lee alrededor del cuadro amarillo.
function visible(v) {
  const W = v.offsetWidth, H = v.offsetHeight, e = (Math.max(W / v.videoWidth, H / v.videoHeight) || 1) * (E.dz || 1); let w = W / e, h = H / e, y = 0;
  if (E.gr) { const m = $('.mira', E.el), a = m.offsetWidth * 1.14 / e, b = m.offsetHeight * 1.2 / e; y = (m.offsetTop + m.offsetHeight / 2 - H / 2) / e; w = Math.min(w, a); h = Math.min(h, b); }
  w = Math.min(w, v.videoWidth); h = Math.min(h, v.videoHeight); return [(v.videoWidth - w) / 2, Math.max(0, Math.min(v.videoHeight - h, (v.videoHeight - h) / 2 + y)), w, h];
}
async function lectorVivo() {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), corta = (v, f, max) => { const [x, y, w, h] = visible(v), a = w * f, b = h * Math.min(1, f + .15), e = Math.min(1, max / a); c.width = Math.round(a * e); c.height = Math.round(b * e); g.drawImage(v, x + (w - a) / 2, y + (h - b) / 2, a, b, 0, 0, c.width, c.height); };
  if ('BarcodeDetector' in window) try { const b = new BarcodeDetector(); await b.detect(document.createElement('canvas')).catch(() => { }); const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) return async v => { corta(v, 1, 1400); return (await b.detect(c))[0]?.rawValue || ''; }; } catch { }
  await cargarZxing(); const r = lectorZ(); let k = 0;
  return v => { corta(v, [1, .78, .55][k++ % 3], 1000); return leeLienzo(r, c); }; // alterna cerca y lejos
}
// Un QR de fábrica casi siempre trae un enlace: si adentro viene el número del producto se usa ese, y si no, no sirve como código.
function deQr(c) { if (c.length <= 24 && !/[\s:/?]/.test(c)) return c; for (const x of c.match(/\d{8,14}/g) || []) { const y = x.length === 14 ? x.slice(1) : x; if (ean(y) || ean(y.padStart(13, '0'))) return y; } return ''; }
// En vivo se pide leer dos veces lo mismo, y que el código salga de cuadro antes de sumarlo otra vez.
function visto(c) { const t = Date.now(); if (c === E.c && t - E.t < 1300) { E.t = t; return; } if (E.vez !== c) { E.vez = c; return; } E.vez = ''; E.c = c; E.t = t; recibe(c); }
function recibe(t) {
  t = String(t).trim(); if (!t) return; const { ctx, uno } = E, c = porCodigo(t) ? t : deQr(t); if (!c) { pip(false); return avisoHoja('Ese QR es un enlace y no trae el número del producto. Usa el código de barras de rayitas.', 5000); }
  const pr = porCodigo(c), sinP = pr && /^(venta|k)$/.test(ctx) && (faltaPrecio(ctx === 'k' ? K : C, pr) || faltaCant(ctx === 'k' ? K : C, pr) || dosFormas(pr));
  if (sinP || uno && (ctx === 'campo' || pr)) { pip(); cierraCam(); const r = codigoEn(ctx, c); if (ctx === 'campo') avisoHoja(pr && pr.id !== X.id ? `Ese código ya es de ${pr.n}.` : r.n); return; }
  const r = codigoEn(ctx, c), u = $('#es-u'); pip(!!r && !r.mal); if (!u || r?.mal) return;
  if (!r) { u.innerHTML = noEsta(c, ctx); return; }
  E.ult = [r, ...E.ult.filter(x => x.n !== r.n)].slice(0, 2);
  u.innerHTML = E.ult.map((x, i) => `<div class="li"><b${i ? ' style="font-weight:500"' : ''}>${esc(x.n)}</b><span class="to num azu">${cantTxt(x.q)}</span></div>`).join('');
}
Cambio.fotoCod = async e => {
  const f = e.files[0], yo = E; if (!f) return sigueCam(); const t = $('#es-fb'), h = t.innerHTML; t.textContent = 'Leyendo código…'; yo.lee = true;
  try { const c = await leerCodigo(f); yo.c = c; yo.t = Date.now() + 4000; if (t.isConnected) c ? recibe(c) : (pip(false), avisoHoja('No se ve bien el código. Acércate, con buena luz, y toma otra foto.', 5000)); } catch (er) { avisoHoja(er?.message || 'No se pudo leer el código.'); }
  yo.lee = false; if (t.isConnected) t.innerHTML = h; e.value = ''; if (E === yo) sigueCam();
};

/* ---------- lector Bluetooth o USB: escribe muy rápido y termina con Enter ---------- */
const CTX_HOJA = { cobrar: 'k', compra: 'x', conteo: 'x', traslado: 'x', producto: 'campo', codigo: 'campo', etiquetas: 'et' };
function delLector(c) {
  const h = pila.at(-1)?.nom;
  const ctx = h ? CTX_HOJA[h] : U.tab === 'inv' ? 'inv' : 'venta'; if (!ctx) return avisoHoja('Cierra esta ventana para escanear.');
  const r = codigoEn(ctx, c); if (!r) return abrir('nocod', { c, ctx }); if (ctx !== 'inv' && !r.mal) avisoHoja(r.q ? `${r.n}: ${cantTxt(r.q)}` : r.n, 1800);
}
let _buf = '', _tb = 0;
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const t = performance.now(), a = document.activeElement, campo = a && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || a.tagName === 'INPUT' && a.type !== 'checkbox');
  if (e.key === 'Enter') { const c = _buf; _buf = ''; if (!campo && c.length >= 4 && t - _tb < 150) { e.preventDefault(); e.stopImmediatePropagation(); delLector(c); } return; }
  if (e.key.length === 1) { if (t - _tb > 120) _buf = ''; if (!campo) _buf += e.key; _tb = t; }
}, true);
// Enter dentro de un buscador: si es un código, lo usa de una vez.
function enterCodigo(e) {
  const ctx = { bv: 'venta', bi: 'inv', 'cb-b': 'k', 'x-b': 'x', 'et-b': 'et' }[e.id], c = e.value.trim(); if (!ctx || !c) return false;
  if (!porCodigo(c) && !/^\d{7,14}$/.test(c)) return false;
  e.value = ''; I[e.dataset.i]?.(e); const r = codigoEn(ctx, c); if (!r) abrir('nocod', { c, ctx }); else if (ctx !== 'inv' && !r.mal) avisoHoja(r.q ? `${r.n}: ${cantTxt(r.q)}` : r.n, 1800); return true;
}

/* ---------- etiquetas ---------- */
const TAM = { carta: ['Hoja carta de 30 etiquetas', 2550, 3300, 612, 'Etiquetas de 66 x 25 mm'], r50: ['Rollo 50 x 30 mm', 591, 354, 141.73, 'Impresora de etiquetas'], r40: ['Rollo 40 x 25 mm', 472, 295, 113.39, 'Impresora de etiquetas'] };
const ET = { n: {}, fmt: 'carta', tipo: 'barras', precio: true, neg: false, q: '', ...ls.get('etiq', {}) };
const etLista = () => productos().flatMap(p => p.cod && ET.n[p.id] > 0 ? Array(ET.n[p.id]).fill(p) : []);
H.etiquetas = {
  alta: true, pre: id => { ET.n = id ? { [id]: 1 } : {}; ET.q = ''; }, t: () => 'Etiquetas con código',
  h: () => campo('et-f', 'Papel', `<select id="et-f" data-i="etOp">${Object.entries(TAM).map(([k, t]) => `<option value="${k}"${ET.fmt === k ? ' selected' : ''}>${t[0]}</option>`).join('')}</select>`) + seg('etTipo', [['barras', 'Código de barras'], ['qr', 'QR']], ET.tipo) + `<div>${sw('et-p', 'Poner el precio', ET.precio, '', 'etOp')}${sw('et-g', 'Poner el nombre del negocio', ET.neg, '', 'etOp')}</div><div id="et-x"></div><div class="fila">${conX(`<input type="search" id="et-b" data-i="etBusca" placeholder="Buscar producto" aria-label="Buscar producto" autocomplete="off">`)}<button class="bt" data-a="escanear" data-v="et" aria-label="Escanear código de barras">${ic('cod')}</button></div><div class="chips"><button data-a="etTodos" data-v="1">Una de cada uno</button><button data-a="etTodos" data-v="s">Según lo que hay</button><button data-a="etTodos" data-v="0">Quitar todas</button></div><div id="et-l"></div>`,
  p: () => '<button class="bt p w" id="et-ok" data-a="etVer"></button>', ini: () => pintaEt()
};
function pintaEt() {
  const l = buscaProd(ET.q), sin = productos().filter(p => !p.cod).length, inv = puede('inventario'); if (!$('#et-l')) return;
  $('#et-x').innerHTML = sin && puede('inventario') ? `<button class="bt a w" data-a="etCrear">${ic('cod')}Crear código a ${sin} ${sin === 1 ? 'producto que no tiene' : 'productos que no tienen'}</button>` : '';
  $('#et-l').innerHTML = l.map(p => `<div class="li"><div><b>${esc(p.n)}</b><br><span class="sua">${p.cod ? esc(p.cod) + (inv ? `<button class="pts" data-a="codEd" data-v="${esc(p.id)}" aria-label="Más opciones del código">${ic('puntos')}</button>` : '') : 'Sin código'}</span></div>${p.cod ? `<div class="can"><button data-a="etMas" data-v="${esc(p.id)}" data-d="-1" aria-label="Quitar una">${ic('menos')}</button><input id="et-${esc(p.id)}" data-i="etN" data-k="${esc(p.id)}" inputmode="numeric" aria-label="Cantidad de etiquetas" value="${ET.n[p.id] || 0}"><button data-a="etMas" data-v="${esc(p.id)}" data-d="1" aria-label="Agregar una">${ic('add')}</button></div>` : inv ? `<button class="bt" data-a="codEd" data-v="${esc(p.id)}">Agregar código</button>` : ''}</div>`).join('') || '<p class="sua">No hay productos con ese nombre.</p>'; botonEt();
}
const botonEt = () => { const n = etLista().length, b = $('#et-ok'); b.disabled = !n; b.textContent = `Crear ${n} ${n === 1 ? 'etiqueta' : 'etiquetas'}`; };
const guardaEt = () => ls.set('etiq', { fmt: ET.fmt, tipo: ET.tipo, precio: ET.precio, neg: ET.neg });
Object.assign(A, {
  etTipo: (v, b) => { ET.tipo = v; elegir(b); guardaEt(); }, etMas: (v, b) => { ET.n[v] = Math.max(0, (ET.n[v] || 0) + +b.dataset.d); $('#et-' + CSS.escape(v)).value = ET.n[v]; botonEt(); },
  etTodos: v => { ET.n = {}; if (v !== '0') buscaProd(ET.q).forEach(p => { if (p.cod) ET.n[p.id] = v === '1' ? 1 : p.libre ? 1 : Math.max(0, Math.floor(stockDe(p.id, tienda()))); }); pintaEt(); },
  etCrear: (_, b) => dosToques(b, () => { let n = 0; for (const p of productos()) if (!p.cod) { guardar('productos', p.id, { ...S.prods[p.id], cod: nuevoCodigo(p.cat, p.n) }); n++; } pintaEt(); avisoHoja(`${n} ${n === 1 ? 'código creado' : 'códigos creados'}.`); }, 'Se crean todos. Toca otra vez para confirmar'),
  etVer: async (_, b) => { const l = etLista(); if (l.length > 600) return avisoHoja('Son demasiadas. Haz máximo 600 a la vez.'); b.disabled = true; b.textContent = 'Creando etiquetas…'; try { await cargarBarras(); etPag = paginasEt(l); etUno = await etPag[0](); abrir('etver'); } catch (e) { console.error(e); avisoHoja(e?.message || 'No se pudieron crear las etiquetas.'); } finally { if ($('#et-ok')) botonEt(); } },
  etPdf: async (_, b) => { const h = b.innerHTML; b.disabled = true; b.textContent = 'Preparando PDF…'; try { await bajar(`Etiquetas ${nomNeg()}.pdf`, await hacerPdf(etPag, TAM[ET.fmt][3])); } finally { b.disabled = false; b.innerHTML = h; } }, etImg: async () => bajar(`Etiqueta ${nomNeg()}.png`, await aBlob(etUno))
});
Object.assign(I, { etOp: () => { ET.fmt = $('#et-f').value; ET.precio = $('#et-p').checked; ET.neg = $('#et-g').checked; guardaEt(); }, etBusca: e => { ET.q = e.value; pintaEt(); }, etN: e => { ET.n[e.dataset.k] = Math.min(600, aPlata(e.value)); botonEt(); } });
let etPag = [], etUno = null;
/* ---------- agregar o cambiar el código de un producto ----------
   Para cambiarlo hay que tocar los tres puntos, escribir el nuevo y confirmar: un toque sin querer no daña el que ya tenía. */
IC.puntos = 'M5 12h.01M12 12h.01M19 12h.01';
H.codigo = {
  pre: id => { X = { id, codEsc: '' }; }, t: id => S.prods[id].cod ? 'Cambiar código' : 'Agregar código',
  h: id => { const p = S.prods[id]; return `<p><b>${esc(nomVenta(p))}</b></p>${p.cod ? `<div class="tt"><div><span>Código de ahora</span><b>${esc(p.cod)}</b></div><span class="sua">Si lo cambias, las etiquetas que ya imprimiste con ese código dejan de servir.</span></div>` : ''}<div class="campo"><label for="p-b">${p.cod ? 'Código nuevo' : 'Código'}</label><div class="fila"><input id="p-b" class="g" data-i="codP" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Ej.: CUA-001"><button class="bt" data-a="escanear" data-v="campo" aria-label="Escanear código">${ic('cod')}</button></div><div class="sug"><button data-a="codPropio">Crear código propio</button></div><p class="sua">Con letras, máximo 8 y sin ñ ni tildes. Si es de fábrica, escanéalo.</p><div class="tira" id="p-cv" style="margin-top:8px" hidden></div></div>`; },
  p: id => S.prods[id].cod ? '<div class="col2"><button class="bt" data-a="cerrar">Dejar como está</button><button class="bt p" data-a="okCodigo">Cambiarlo</button></div>' : '<button class="bt p w" data-a="okCodigo">Guardar código</button>'
};
Object.assign(A, {
  codEd: v => abrir('codigo', v),
  okCodigo: (_, b) => {
    const id = X.id, p = S.prods[id], c = $('#p-b').value.trim(), o = c && productos().find(x => x.id !== id && x.cod && mismoCod(x.cod, c)); if (!c) { $('#p-b').focus(); return avisoHoja(p.cod ? 'Escribe el código nuevo.' : 'Escribe o escanea el código.'); }
    if (o) return avisoHoja(`Ese código ya es de ${o.n}.`); if (p.cod === c) return avisoHoja('Es el mismo código que ya tiene.'); if (c !== X.codEsc && limpiaCod(c) !== c) return avisoHoja('El código con letras lleva máximo 8, sin ñ ni tildes.');
    const f = () => { guardar('productos', id, { ...S.prods[id], cod: c }); cerrar(); pintaEt(); avisoHoja(p.cod ? `Código cambiado: ${c}.` : `Código guardado: ${c}.`); }; return p.cod ? dosToques(b, f, 'Toca otra vez') : f();
  }
});
H.etver = { alta: true, t: () => 'Tus etiquetas', h: () => `<p class="sua">${etPag.length === 1 ? 'Una página' : etPag.length + ' páginas'}. ${TAM[ET.fmt][4]}. Al imprimir elige tamaño real (100%), sin ajustar a la página, para que el código se lea bien.</p><div class="tira" id="et-v"></div>`, p: () => `${etPag.length === 1 ? `<button class="bt w" data-a="etImg">${ic('img')}Guardar imagen</button>` : ''}<button class="bt p w" data-a="etPdf">${ic('doc')}Guardar PDF</button>`, ini(_, d) { etUno.setAttribute('role', 'img'); etUno.setAttribute('aria-label', 'Vista de la primera página de etiquetas'); $('#et-v', d).append(etUno); } };

const cargarBarras = () => Promise.all([cargarScript('jsbarcode.min.js'), cargarScript('qrcode.js'), ...['800 40px', '600 30px', '500 24px'].map(f => document.fonts.load(`${f} Archivo`).catch(() => { }))]);
// Con ñ o tildes no se puede dibujar en barras: devuelve '' y la etiqueta sale en QR.
const modulos = c => { const o = {}; let ok = true; try { JsBarcode(o, c, { format: formatoDe(c), flat: true, valid: v => { ok = v; } }); return ok ? o.encodings.map(e => e.data).join('') : ''; } catch { return ''; } };
function paginasEt(l) {
  const [, W, H_] = TAM[ET.fmt], por = ET.fmt === 'carta' ? 30 : 1;
  return Array.from({ length: Math.ceil(l.length / por) }, (_, k) => async () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H_; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H_);
    l.slice(k * por, k * por + por).forEach((p, i) => por === 1 ? etiqueta(g, p, 0, 0, W, H_) : etiqueta(g, p, 56 + (i % 3) * 825, 150 + Math.floor(i / 3) * 300, 788, 300)); return c;
  });
}
function etiqueta(g, p, x, y, w, h) {
  const F = 'Archivo, "Helvetica Neue", Arial, sans-serif', m = Math.round(h * .07), cabe = (t, a) => { if (g.measureText(t).width <= a) return t; while (t.length > 2 && g.measureText(t + '…').width > a) t = t.slice(0, -1); return t + '…'; };
  const mods = ET.tipo === 'qr' ? '' : modulos(p.cod); g.fillStyle = '#000'; g.textBaseline = 'middle';
  if (!mods) { // QR a la izquierda y texto al lado
    const q = qrcode(0, 'M'); q.addData(p.cod); q.make(); const n = q.getModuleCount(), u = Math.floor(Math.min(h - 2 * m, w * .43) / (n + 4)), t = u * n, x0 = x + m + u * 2, y0 = y + Math.round((h - t) / 2), xt = x0 + t + u * 4, a = x + w - m - xt; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x0 + c * u, y0 + r * u, u, u);
    const f = []; if (ET.neg) f.push([negocioN(), 500, .09]); g.font = `700 ${h * .13}px ${F}`; const pal = nomVenta(p).split(/\s+/); let l1 = pal.shift(); while (pal.length && g.measureText(l1 + ' ' + pal[0]).width <= a) l1 += ' ' + pal.shift(); f.push([l1, 700, .13]); if (pal.length) f.push([pal.join(' '), 700, .13]); if (ET.precio && p.pv) f.push([plata(p.pv), 800, .2]); f.push([p.cod, 500, .085]);
    let yy = y + (h - f.reduce((s, z) => s + z[2] * h * 1.18, 0)) / 2; g.textAlign = 'left'; f.forEach(([t, pe, z], i) => { let q = z * h; const corta = i < f.length - 1 && t !== plata(p.pv); do g.font = `${pe} ${q}px ${F}`; while (!corta && g.measureText(t).width > a && (q *= .95) > 8); g.fillText(corta ? cabe(t, a) : t, xt, yy + z * h * .59); yy += z * h * 1.18; }); return;
  }
  let y0 = y + m, y1 = y + h - m; const cx = x + w / 2, a = w - 2 * m; g.textAlign = 'center'; const lin = (t, pe, z, abajo) => { g.font = `${pe} ${z * h}px ${F}`; const al = z * h * 1.12; g.fillText(cabe(t, a), cx, abajo ? y1 - al / 2 : y0 + al / 2); if (abajo) y1 -= al; else y0 += al; };
  if (ET.neg) lin(negocioN(), 500, .085); lin(nomVenta(p), 700, .125); if (ET.precio && p.pv) lin(plata(p.pv), 800, .17, true); lin(p.cod, 500, .095, true);
  const u = Math.max(1, Math.min(5, Math.floor(w / (mods.length + 20)))), x0 = Math.round(cx - mods.length * u / 2); y0 = Math.round(y0 + h * .015); y1 = Math.round(y1 - h * .01);
  for (let i = 0; i < mods.length; i++) if (mods[i] === '1') g.fillRect(x0 + i * u, y0, u, y1 - y0);
}

/* ---------- arranque ---------- */
function arrancar() { dibuja(); conectar().then(abreEnlace); }
arrancar();
