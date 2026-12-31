'use strict';
/* Pantallas propias de la app instalable: instalar, copia de seguridad, cuentas y actualizaciones. */

const instalada = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
// Botones que cambian datos: quien solo puede ver no los usa.
const CAMBIA = /^(tocar|yaEsta|masV|menosV|vendeF|duplicar|cobrar|finalizar|ok(Enc|Libre|Gasto|Ingreso|Caja|Cuadre|Recarga|Coge|Paga|Compra|Conteo|Traslado|Producto|Precio|Deuda|Abono|Contacto|Negocio|Tienda|Miembro|Importar|Llego|Lote)|guardaImprime|archivarC?|quitaMiembro|editar(Venta|Mov)|anular|crearCod|codPropio|ajustaFoto|sinFoto|sinLugar|etCrear|codEd|okCodigo|llego|sumaYa|loteEd|reponer)$/;
const dias = f => Math.round((deIso(hoy()) - deIso(f)) / 864e5);

/* ---------- avisos de arriba ---------- */
function avisoExtra() {
  if (S.nueva) return ['Hay una versión nueva de la app.', 'actualizar', 'Actualizar'];
  if (Nube.cfg) { if (Nube.error) return [Nube.error, 'verNube', 'Ver']; if (Nube.rol === 'dueno' && Nube.leido && !Nube.rescate()) return ['Guarda un código de rescate por si olvidas tu clave.', 'verNube', 'Crear']; if (esIos && !instalada()) return ['Agrégala a tu pantalla de inicio para abrirla con su ícono.', 'verInstalar', 'Cómo']; }
  else if (esIos && !instalada()) return ['Instálala antes de usarla: lo que guardes aquí en el navegador no pasa al ícono.', 'verInstalar', 'Cómo'];
  else if (S.recs.length > 15 && (!S.respaldo || dias(S.respaldo) >= 7)) return [S.respaldo ? `Hace ${dias(S.respaldo)} días no guardas una copia.` : 'Aún no has guardado una copia de tus datos.', 'verRespaldo', 'Guardar'];
  return null;
}
Object.assign(A, { verInstalar: () => abrir('instalar'), verNube: () => abrir('nube'), verRespaldo: () => abrir('respaldo') });

/* ---------- instalar ---------- */
let pideInstalar = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); pideInstalar = e; avisar(); }); addEventListener('appinstalled', () => { pideInstalar = null; avisar(); });
H.instalar = { t: () => 'Instalar Kash', h: () => pideInstalar ? '<p>Queda con su ícono y abre aunque no tengas internet.</p>' : esIos ? `<ol class="pasos"><li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba).</li><li>Elige <b>Agregar a pantalla de inicio</b> y luego <b>Agregar</b>.</li><li>Desde ahora abre Kash siempre con su ícono.</li></ol><p class="sua">${Nube.cfg ? 'La primera vez que la abras por el ícono te pide el correo y la clave otra vez.' : 'El iPhone guarda por separado lo que haces en Safari y lo que haces en la app instalada. Si ya anotaste algo aquí, guarda una copia en Más y restáurala en la app instalada.'}</p>` : '<ol class="pasos"><li>Abre el menú del navegador (los tres puntos).</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li><li>Abre Kash con su ícono.</li></ol>', p: () => pideInstalar ? '<button class="bt p w" data-a="instalaYa">Instalar</button>' : '<button class="bt p w" data-a="cerrar">Entendido</button>' };
A.instalaYa = async () => { const p = pideInstalar; pideInstalar = null; await p.prompt(); cerrar(); avisar(); };

/* ---------- archivo que el celular no dejó compartir de una vez ---------- */
H.archivo = { t: () => 'Tu archivo está listo', h: () => `<p>${esc(porMandar?.name)}</p>`, p: () => `<button class="bt p w" data-a="mandaYa">Guardar o compartir</button>` };
A.mandaYa = async () => { const f = porMandar; try { await navigator.share({ files: [f] }); if (/^Respaldo/.test(f.name)) marcaRespaldo(); cerrar(); } catch (e) { if (e?.name !== 'AbortError') avisoHoja('No se pudo compartir el archivo.'); } };

/* ---------- copia de seguridad ---------- */
const respaldoTxt = () => S.respaldo ? 'Última: ' + fechaLarga(S.respaldo).toLowerCase() : 'Aún no has guardado ninguna';
const marcaRespaldo = () => { S.respaldo = hoy(); bd.meta('respaldo', S.respaldo); avisar(); };
let REST = null;
H.respaldo = {
  viva: true, igual: true, // no se vuelve a pintar si nada cambió: se perdería el archivo que están eligiendo
  pre: () => { REST = null; }, t: () => 'Copia de seguridad',
  h: () => { const hay = Object.keys(crudo.productos).length + Object.keys(crudo.movs).length; return `${S.modo === 'demo' ? '' : `<p>Guarda todo en un archivo: productos con fotos, ventas, gastos, deudas y ajustes. Mándalo a tu correo, a WhatsApp o a la nube, fuera de este dispositivo.</p><p class="sua">${Nube.cfg ? 'Tus datos ya quedan en tu cuenta de Supabase. Este archivo es una copia aparte, por si acaso.' : 'Si se daña o se pierde este dispositivo y no tienes copia, los datos no se pueden recuperar.'}</p><button class="bt p w" data-a="respalda"${hay ? '' : ' disabled'}>${ic('sal')}Guardar copia</button>`}
  <div class="campo"><span class="et">Restaurar una copia</span><label class="bt w" for="rs-f">${ic('ent')}Elegir archivo de copia</label><input type="file" id="rs-f" data-i="copia" accept=".json,application/json" class="oculto"></div><div id="rs-r">${REST ? `<div class="tt"><b>Copia del ${fechaHora(REST.f)}</b><span class="sua">${[[REST.items.filter(i => i[0] === 'productos').length, 'producto'], [REST.items.filter(i => i[0] === 'movs').length, 'registro'], [REST.fotos.length, 'foto']].map(([n, t]) => `${n} ${t}${n === 1 ? '' : 's'}`).join(', ')}</span><button class="bt p w" data-a="restaura" data-v="">${hay ? 'Juntar con lo que hay aquí' : 'Restaurar'}</button>${hay && !Nube.cfg ? '<button class="bt r w" data-a="restaura" data-v="1">Borrar lo de aquí y usar la copia</button>' : ''}</div>` : ''}</div>`; }
};
A.respalda = async (_, b) => { b.disabled = true; try { if (await bajar(`Respaldo ${nomNeg()} ${hoy()}.json`, await hacerRespaldo())) { marcaRespaldo(); avisoHoja('Copia guardada.'); } } catch (e) { console.error(e); avisoHoja('No se pudo crear la copia.'); } if (b.isConnected) b.disabled = false; };
Cambio.copia = async e => { const f = e.files[0]; if (!f) return; try { REST = leerRespaldo(await f.text()); } catch (er) { REST = null; avisoHoja(er.message); } refresca(); };
A.restaura = (v, b) => { const f = async () => { const j = REST; b.disabled = true; try { await restaurar(j, !!v); REST = null; clave = ''; cerrarTodo(); dibuja(); avisoHoja('Listo. Tus datos ya están aquí.'); } catch (e) { console.error(e); avisoHoja('No se pudo restaurar la copia.'); b.disabled = false; } }; if (S.soloVer) return avisoHoja('Tu acceso es solo para ver.'); return v ? dosToques(b, f, 'Se borra lo de aquí. Toca otra vez') : f(); };

/* ---------- cuentas: entrar ---------- */
const ROL = { dueno: 'Dueña', editor: 'Puede editar', lector: 'Solo puede ver' };
const mailOk = c => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(c);
const copia = async t => { try { await navigator.clipboard.writeText(t); avisoHoja('Copiado.'); } catch { avisoHoja('No se pudo copiar. Mantén presionado el texto y cópialo.'); } };
const ocupa = async (b, f) => { const h = b.innerHTML; b.disabled = true; b.textContent = 'Un momento…'; try { return await f(); } finally { if (b.isConnected) { b.disabled = false; b.innerHTML = h; } } };
const PU = { paso: 'entrar', codigo: '', correo: '', inv: null };
const campoClave = (id, t, auto, sua = '') => `<div class="campo"><label for="${id}">${t}</label><div class="clv"><input id="${id}" type="password" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false"><button type="button" data-a="puVer" data-v="${id}"></button></div>${sua ? `<p class="sua">${sua}</p>` : ''}</div>`;
// La clave se ve mientras se escribe. Si la llena el celular solo, queda tapada hasta que toquen Ver.
function verClave(i, si) {
  const f = document.activeElement === i, a = i.selectionStart, z = i.selectionEnd, b = i.nextElementSibling; i.type = si ? 'text' : 'password'; if (f) { i.focus(); i.setSelectionRange(a, z); }
  b.innerHTML = ic(si ? 'ojono' : 'ojo') + (si ? 'Ocultar' : 'Ver'); b.setAttribute('aria-label', si ? 'Ocultar la clave' : 'Ver la clave');
}
const alistaClaves = d => $$('.clv input', d).forEach(i => verClave(i, true));
document.addEventListener('input', e => { const i = e.target; if (i.matches('.clv input') && i.type === 'text' && i.value.length > 1 && (!e.inputType || i.matches(':autofill'))) verClave(i, false); });
const PASO = {
  entrar: () => `<p>Entra con tu correo y tu clave.</p>${campo('pu-e', 'Correo', `<input id="pu-e" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(PU.correo || Nube.email)}">`)}${campoClave('pu-k', 'Clave', 'current-password')}<button class="bt p w" data-a="puEntrar" id="pu-ok">Entrar</button><button class="bt w" data-a="puPaso" data-v="codigo">Tengo una invitación o un código</button><button class="bt w li0" data-a="puPaso" data-v="olvido">Olvidé mi clave</button>`,
  codigo: () => `<p>Pega el enlace o el código que te mandaron.</p>${campo('pu-c', 'Enlace o código', `<textarea id="pu-c" rows="3" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KASH-…">${esc(PU.codigo)}</textarea>`)}<button class="bt p w" data-a="puMirar" id="pu-ok">Continuar</button><button class="bt w" data-a="puPaso" data-v="entrar">Ya tengo cuenta</button>`,
  crear: () => `<p>${PU.inv.correo ? `Esta invitación es para <b>${esc(PU.inv.correo)}</b>.` : 'Crea la cuenta de la dueña del negocio.'}</p>${PU.inv.correo ? '' : campo('pu-e', 'Tu correo', `<input id="pu-e" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(PU.correo)}">`, 'Con este correo vas a entrar siempre.')}${campoClave('pu-k', 'Crea tu clave', 'new-password', 'Mínimo 8 letras o números. Es solo para Kash: no uses la de tu correo.')}<button class="bt p w" data-a="puCrear" id="pu-ok">Guardar y entrar</button><button class="bt w" data-a="puPaso" data-v="entrar">Volver</button>`,
  olvido: () => `<p>Para poner una clave nueva necesitas un código.</p><ul class="pasos"><li><b>Si trabajas en el negocio:</b> pídele a la dueña que abra Más, Cuentas y acceso, y te mande un enlace nuevo.</li><li><b>Si eres la dueña:</b> usa el código de rescate que guardaste.</li></ul><button class="bt p w" data-a="puPaso" data-v="codigo">Ya tengo el código</button><button class="bt w" data-a="puPaso" data-v="entrar">Volver</button>`,
  sinacceso: () => `<p><b>${esc(Nube.email)}</b> no tiene acceso a este negocio.</p><p class="sua">Pídele a la dueña que te mande una invitación.</p><button class="bt p w" data-a="puRevisa">Revisar otra vez</button><button class="bt w" data-a="nvSalir">Entrar con otra cuenta</button>`,
  elegir: () => `<p>Este dispositivo ya tiene datos guardados. ¿Qué hago con ellos?</p>${Nube.rol === 'editor' ? '<button class="bt p w" data-a="nvElige" data-v="">Juntarlos con los del negocio</button>' : ''}<button class="bt r w" data-a="nvElige" data-v="1">Borrarlos y usar los del negocio</button><button class="bt w" data-a="nvSalir">Cerrar sesión</button>`,
  conectando: () => `<p>${Nube.error ? esc(Nube.error) : navigator.onLine ? 'Abriendo tu negocio…' : 'Necesitas internet para entrar por primera vez.'}</p>${Nube.estado === 'conectando' ? '<button class="bt w" data-a="puRevisa">Intentar otra vez</button><button class="bt w" data-a="nvSalir">Entrar con otra cuenta</button>' : ''}`
};
function pintaPuerta() {
  const d = $('#puerta'), f = S.listo && Nube.afuera(); if (d.hidden !== !f) { d.hidden = !f; for (const x of ['header', '#vista', '#carro', '#nav', '#aviso']) $(x).inert = f; if (f) cerrarTodo(); else { d.dataset.k = ''; d.innerHTML = ''; } } if (!f) return;
  const p = Nube.estado === 'sinsesion' ? PU.paso : PASO[Nube.estado] ? Nube.estado : 'conectando', k = [p, Nube.error, Nube.email, Nube.rol, p === 'conectando' && navigator.onLine, negocioN()].join('|'); if (d.dataset.k === k) return; const mismo = d.dataset.p === p, va = mismo && $('#pu-k')?.value, ve = $('#pu-e')?.value, fo = d.contains(document.activeElement) && document.activeElement.id; d.dataset.k = k; d.dataset.p = p;
  d.innerHTML = `<div class="ptop"><h1 class="nn">${esc(negocioN())}</h1></div><div class="pin">${p === 'entrar' || p === 'conectando' ? DIBUJO : ''}${Nube.error && p !== 'conectando' ? `<p class="roj">${esc(Nube.error)}</p>` : ''}${PASO[p]()}</div>`; alistaClaves(d);
  if (mismo) { if (ve && $('#pu-e')) $('#pu-e').value = ve; if (va && $('#pu-k')) $('#pu-k').value = va; if (/^pu-[ek]$/.test(fo)) $('#' + fo)?.focus(); } // si algo falla, no se borra lo escrito
}
alCambiar(pintaPuerta);
$('#puerta').addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.stopPropagation(); if (e.target.id === 'pu-e') $('#pu-k')?.focus(); else $('#pu-ok')?.click(); });
const alPaso = p => { PU.paso = p; pintaPuerta(); $('#puerta').scrollTop = 0; };
const miraCodigo = async () => { const r = await Nube.mirar(PU.codigo); if (r) { PU.inv = r; alPaso('crear'); } return r; };
Object.assign(A, {
  puPaso: v => { if ($('#pu-e')) PU.correo = $('#pu-e').value.trim().toLowerCase(); alPaso(v); }, puRevisa: (_, b) => ocupa(b, async () => { await Nube.inicia(); await Nube.revisa(); }),
  puVer: v => { const i = $('#' + v); verClave(i, i.type !== 'text'); },
  puEntrar: (_, b) => { const c = $('#pu-e').value.trim().toLowerCase(), k = $('#pu-k').value; PU.correo = c; if (!mailOk(c)) return avisoHoja('Revisa el correo.'); if (!k) return avisoHoja('Escribe tu clave.'); return ocupa(b, () => Nube.entrar(c, k)); },
  puMirar: (_, b) => { const c = Nube.leerCodigo($('#pu-c').value); if (!c) return avisoHoja('Ese código está incompleto. Pega el mensaje entero.'); PU.codigo = c; return ocupa(b, miraCodigo); },
  puCrear: (_, b) => { const c = PU.inv.correo || $('#pu-e').value.trim().toLowerCase(), k = $('#pu-k').value; PU.correo = c; if (!mailOk(c)) return avisoHoja('Revisa el correo.'); if (k.length < 8) return avisoHoja('La clave debe tener al menos 8 letras o números.'); return ocupa(b, async () => { if (await Nube.canjear(PU.codigo, k, c)) Object.assign(PU, { paso: 'entrar', codigo: '', inv: null }); }); },
  nvElige: (v, b) => v ? dosToques(b, () => Nube.decidir(true), 'Se borran de aquí. Toca otra vez') : Nube.decidir(false),
  nvSalir: (_, b) => { const n = Nube.faltan(), f = () => { cerrarTodo(); PU.paso = 'entrar'; return Nube.salir(); }; return n && b && !Nube.afuera() ? dosToques(b, f, `Hay ${n} ${n === 1 ? 'cambio' : 'cambios'} sin subir. Toca otra vez`) : f(); }
});
// Enlace de invitación: …/#KASH-XXXX-…
function abreEnlace() {
  const c = Nube.leerCodigo(decodeURIComponent(location.hash.slice(1))); if (!Nube.cfg || !c) return; history.replaceState(null, '', location.pathname + location.search);
  if (Nube.uid) return avisoHoja(`Ya entraste como ${Nube.email}. Para usar la invitación, cierra sesión en Más, Cuentas y acceso.`, 7000); PU.codigo = c; alPaso('codigo'); miraCodigo();
}
addEventListener('hashchange', abreEnlace);

/* ---------- cuentas: quién tiene acceso ---------- */
const nubeTxt = () => { const n = Nube.miembros.length; return Nube.estado === 'listo' ? Nube.error ? 'Hay un problema por revisar' : Nube.rol === 'dueno' && n ? `${n} ${n === 1 ? 'cuenta' : 'cuentas'}` : ROL[Nube.rol] || '' : navigator.onLine ? 'Conectando' : 'Sin internet, sigues trabajando'; };
let NV = { rol: 'editor', de: '', cod: '' };
const enlaceDe = c => location.origin + location.pathname + '#' + c;
const msjInvita = () => `Te doy acceso a ${negocioN()}.\n\n1. Abre este enlace y crea tu clave:\n${enlaceDe(NV.cod)}\n\n2. Después instala la app: en iPhone, abre el enlace en Safari, toca Compartir y Agregar a pantalla de inicio. En Android, menú de Chrome e Instalar app.\n\nTu correo para entrar es ${NV.de}. El enlace sirve una sola vez y vence en 7 días.`;
const cajaCodigo = () => !NV.cod ? '' : NV.de === Nube.email ? `<div class="tt"><b>Tu código de rescate</b><span class="cdg">${esc(NV.cod)}</span><span class="sua">Con él pones una clave nueva si la olvidas. Guárdalo donde solo tú lo veas: quien lo tenga puede entrar como dueña. No se vuelve a mostrar.</span><button class="bt" data-a="nvCopiaCod">${ic('copiar')}Copiar</button></div>` : `<div class="tt"><b>Mándale el enlace a ${esc(NV.de)}</b><span class="sua">Sirve una sola vez y vence en 7 días.</span><div class="col2"><a class="bt a" target="_blank" rel="noopener" href="${esc(enlaceWa(msjInvita(), ''))}">${ic('wa')}WhatsApp</a><button class="bt" data-a="nvCopia">${ic('copiar')}Copiar</button></div></div>`;
H.nube = {
  alta: true, viva: true, igual: true, pre: () => { NV = { rol: 'editor', de: '', cod: '' }; if (Nube.rol === 'dueno') Nube.equipoN(); }, t: () => 'Cuentas y acceso', ini: (_, d) => alistaClaves(d),
  h: () => {
    if (!Nube.cfg) return '<p>Esta copia de la app guarda todo solo en este dispositivo.</p>'; const d = Nube.rol === 'dueno', otros = Nube.miembros.filter(m => m.id !== Nube.uid), pend = Nube.invs.filter(i => i.rol !== 'dueno');
    return `${Nube.error ? `<p class="roj">${esc(Nube.error)}</p>` : Nube.estado !== 'listo' ? `<p>${navigator.onLine ? 'Conectando…' : 'No hay internet. Puedes seguir vendiendo: los cambios se suben cuando vuelva.'}</p>` : ''}<div class="tt"><div><span>Tu correo</span><b style="overflow-wrap:anywhere;text-align:right">${esc(Nube.email)}</b></div><div><span>Permiso</span><b>${ROL[Nube.rol] || ''}</b></div>${Nube.rol === 'lector' ? '' : `<div><span>Cambios por subir</span><b>${Nube.faltan()}</b></div>`}</div>
    ${d ? `${cajaCodigo()}${!Nube.leido || Nube.rescate() || NV.de === Nube.email && NV.cod ? '' : '<div class="tt"><b>Crea tu código de rescate</b><span class="sua">Es la única forma de volver a entrar si olvidas tu clave.</span><button class="bt p" data-a="nvRescate">Crear código</button></div>'}
    ${otros.length ? `<div class="campo"><span class="et">Quién más tiene acceso</span>${otros.map(m => `<div class="li"><b style="overflow-wrap:anywhere;font-weight:500">${esc(m.correo)}</b>${m.rol === 'dueno' ? '<span class="sua">Dueña</span>' : `<select id="nr-${esc(m.id)}" data-i="nvRol" data-k="${esc(m.id)}" aria-label="Permiso de ${esc(m.correo)}" style="width:150px"><option value="editor"${m.rol === 'editor' ? ' selected' : ''}>Puede editar</option><option value="lector"${m.rol === 'lector' ? ' selected' : ''}>Solo ver</option><option value="">Quitar</option></select><button class="enl" data-a="nvNuevo" data-v="${esc(m.id)}">¿Olvidó la clave? Mandar enlace nuevo</button>`}</div>`).join('')}</div>` : ''}
    ${pend.length ? `<div class="campo"><span class="et">Invitaciones sin usar</span>${pend.map(i => `<div class="li"><span style="overflow-wrap:anywhere">${esc(i.correo)}<br><span class="sua">${Date.parse(i.vence) < Date.now() ? 'Venció' : 'Vence el ' + fechaCorta(isoDe(new Date(i.vence)))}</span></span><button class="enl" data-a="nvCancela" data-v="${esc(i.hash)}">Cancelar</button></div>`).join('')}</div>` : ''}
    <div class="campo"><label for="nv-n">Invitar a otra persona</label><input id="nv-n" type="email" inputmode="email" autocomplete="off" autocapitalize="none" placeholder="correo@ejemplo.com"></div>${seg('nvTipo', [['editor', 'Puede editar'], ['lector', 'Solo ver']], NV.rol)}<button class="bt p w" data-a="nvInvita">Crear invitación</button><p class="sua">Si quitas a alguien, la app se le cierra apenas tenga internet.</p>` : ''}
    <details><summary>Cambiar mi clave</summary>${campoClave('nv-k', 'Clave nueva', 'new-password', 'Mínimo 8 letras o números.')}<button class="bt w" style="margin-top:10px" data-a="nvClave">Guardar clave</button>${d && Nube.rescate() ? '<button class="bt w" style="margin-top:8px" data-a="nvRescate">Crear otro código de rescate</button>' : ''}</details><button class="bt r w" data-a="nvSalir">Cerrar sesión</button>`;
  }
};
const invita = async (b, correo, rol, dias) => { const c = await ocupa(b, () => Nube.invitar(correo, rol, dias)); if (!c) return; NV.de = correo; NV.cod = c; refresca(); $('.hc', pila.at(-1).d).scrollTop = 0; };
Object.assign(A, {
  nvTipo: (v, b) => { NV.rol = v; elegir(b); }, nvCopia: () => copia(msjInvita()), nvCopiaCod: () => copia(`Código de rescate de ${negocioN()}: ${NV.cod}`), nvRescate: (_, b) => invita(b, Nube.email, 'dueno', 3650), nvCancela: (v, b) => dosToques(b, () => Nube.cancelar(v), 'Toca otra vez'),
  nvInvita: (_, b) => { const c = $('#nv-n').value.trim().toLowerCase(); if (!mailOk(c)) return avisoHoja('Revisa el correo.'); if (c === Nube.email) return avisoHoja('Ese es tu correo.'); if (Nube.miembros.some(m => m.correo === c)) return avisoHoja('Ese correo ya tiene acceso.'); return invita(b, c, NV.rol); },
  nvNuevo: (v, b) => { const m = Nube.miembros.find(x => x.id === v); return m && invita(b, m.correo, m.rol); },
  nvClave: async (_, b) => { const k = $('#nv-k').value; if (k.length < 8) return avisoHoja('La clave debe tener al menos 8 letras o números.'); if (await ocupa(b, () => Nube.cambiaClave(k))) { $('#nv-k').value = ''; verClave($('#nv-k'), true); avisoHoja('Clave cambiada.'); } }
});
Object.assign(I, { nvRol: async e => { const v = e.dataset.k, r = e.value; e.blur(); if (await Nube.permiso(v, r)) avisoHoja(r ? 'Permiso cambiado.' : 'Acceso quitado.'); else refresca(); } });

/* ---------- abrir sin internet y actualizar ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let recargando = false; const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargando) { recargando = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => { if (!r) return;
    const lista = w => { if (w && navigator.serviceWorker.controller) { S.nueva = w; avisar(); } }; lista(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') lista(w); }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => { }); });
  }).catch(e => console.error(e));
}
A.actualizar = () => S.nueva?.postMessage('actualizar');
