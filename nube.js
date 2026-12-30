'use strict';
/* Cuentas y base de datos compartida (Supabase).
   miembros     {id, correo, rol: dueno|editor|lector}
   invitaciones {hash del código, correo, rol, vence}   el código solo lo ve quien lo crea
   datos        {k:'col/id', c, i, j:datos en JSON, u:hora del servidor}   un renglón por registro
   fotos        {id, m:tipo, d:base64}
   El dispositivo siempre trabaja con su propia copia: aquí solo se suben los cambios (s:0) y se bajan los de los demás. */
const Nube = (() => {
  const N = { cfg: !!SUPA.url, uid: '', email: '', rol: '', cursor: '', unido: false, estado: 'off', error: '', ultima: 0, primera: false, decidido: false, miembros: [], invs: [], leido: false };
  const SES = 'kash.sesion', PAUSA = 'No hay conexión con la base de datos. Puedes seguir vendiendo. Si dura más de un día, entra a supabase.com: puede estar en pausa.';
  let sb = null, oido = null, subiendo = false, otra = false, tirando = null, otraT = false, temp = 0, tt = 0, fallos = 0; const malos = new Set(), noFoto = new Map();
  const haySesion = () => { try { return !!localStorage.getItem(SES); } catch { return false; } };
  const cambio = (e, err = '') => { N.estado = e; N.error = err; S.soloVer = N.cfg && N.rol === 'lector'; avisar(); };
  const persiste = () => bd.meta('nube', { uid: N.uid, email: N.email, rol: N.rol, cursor: N.cursor, unido: N.unido }).catch(() => { });
  const suelta = () => { if (oido) { sb.removeChannel(oido); oido = null; } N.primera = false; N.leido = false; N.miembros = []; N.invs = []; };
  const bien = r => { if (r.error) throw Object.assign(new Error(r.error.message || 'error'), { code: r.error.code, status: r.status || r.error.status }); return r.data; };
  const sinRed = e => !navigator.onLine || e?.status === 0 || e?.status >= 500 || /fetch|network|load failed|abort|timeout|timed out/i.test(e?.message || '');
  const TXT = { invalid_credentials: 'El correo o la clave no coinciden.', email_not_confirmed: 'Esa cuenta no está activa. Pide una invitación nueva.', user_banned: 'Esa cuenta está bloqueada.', over_request_rate_limit: 'Muchos intentos seguidos. Espera unos minutos.', weak_password: 'Esa clave es muy fácil. Usa una más larga.', same_password: 'Esa ya es tu clave. Escribe una distinta.', codigo: 'Ese código no sirve: ya se usó, venció o está incompleto.', clave: 'La clave debe tener al menos 8 letras o números.', correo: 'Revisa el correo.', '23505': 'Ese correo ya tiene una invitación. Intenta otra vez.', '42501': 'Tu cuenta no tiene permiso para eso.' };
  const texto = e => TXT[e?.code] || (sinRed(e) ? 'No hay conexión. Revisa el internet e intenta otra vez.' : `Algo falló${e?.code ? ` (${e.code})` : ''}. Intenta otra vez.`);

  // Antes de mostrar la app: si aquí ya entró alguien, abre de una vez aunque no haya internet.
  async function prepara() {
    if (!N.cfg) return; const g = await bd.meta('nube').catch(() => null);
    if (g) Object.assign(N, { uid: g.uid || '', email: g.email || '', rol: g.rol || '', cursor: g.cursor || '', unido: !!(g.unido || g.cursor) });
    if (!haySesion()) N.uid = ''; N.estado = N.uid ? 'conectando' : 'sinsesion'; S.soloVer = N.rol === 'lector';
  }
  async function inicia() {
    if (!N.cfg || sb) return;
    try {
      await cargarScript('supabase.js'); if (sb) return;
      sb = SB.createClient(SUPA.url, SUPA.llave, { auth: { storageKey: SES, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      sb.auth.onAuthStateChange((ev, s) => { setTimeout(() => sesion(ev, s?.user), 0); });
    } catch (e) { console.error(e); cambio(N.uid ? 'conectando' : 'sinsesion', 'No se pudo cargar una parte de la app. Revisa el internet y ábrela otra vez.'); }
  }
  function sesion(ev, u) {
    if (u) { if (u.id !== N.uid) { suelta(); Object.assign(N, { uid: u.id, email: u.email || '', rol: '' }); persiste(); } if (!N.primera && N.estado !== 'conectando') cambio('conectando'); if (!N.primera || ev !== 'TOKEN_REFRESHED') pronto(0); }
    else if (ev === 'SIGNED_OUT' || !haySesion()) { suelta(); if (N.uid) { Object.assign(N, { uid: '', rol: '' }); persiste(); } cambio('sinsesion'); }
  }

  /* bajar */
  const pronto = (ms = 400) => { clearTimeout(tt); tt = setTimeout(tira, ms); };
  function tira() {
    if (!sb || !N.uid) return; if (tirando) { otraT = true; return tirando; }
    return tirando = baja().catch(falla).finally(() => { tirando = null; if (otraT) { otraT = false; pronto(); } });
  }
  async function baja() {
    const uid = N.uid, m = bien(await sb.from('miembros').select('rol,correo').eq('id', uid).maybeSingle()); if (uid !== N.uid) return;
    if (!m) { suelta(); N.rol = ''; persiste(); return cambio('sinacceso'); }
    if (m.rol !== N.rol || m.correo !== N.email) { N.rol = m.rol; N.email = m.correo; N.leido = false; S.soloVer = m.rol === 'lector'; persiste(); avisar(); }
    if (!N.unido && N.rol !== 'dueno' && !N.decidido && Object.keys(base().productos).length + Object.keys(base().movs).length) return cambio('elegir');
    if (!oido) oido = sb.channel('datos').on('postgres_changes', { event: '*', schema: 'public', table: 'datos' }, () => pronto()).subscribe();
    const inicial = !N.unido; let desde = N.cursor ? new Date(Date.parse(N.cursor) - 12e4).toISOString() : '2000-01-01T00:00:00Z', max = N.cursor; const vistos = new Set(); // se repasan 2 minutos para no perder nada
    for (; ;) {
      const q = bien(await sb.from('datos').select('k,c,i,j,u').gte('u', desde).order('u').order('k').limit(1000)); if (uid !== N.uid) return;
      const nuevos = q.filter(x => !vistos.has(x.k + x.u)); if (!nuevos.length) break; const l = [];
      for (const x of nuevos) {
        vistos.add(x.k + x.u); if (x.u > max) max = x.u; if (!COLS.includes(x.c)) continue; const act = INFO[x.k], mio = base()[x.c][x.i], u = Date.parse(x.u);
        if (mio && JSON.stringify(mio) === x.j) { if (!act.s) l.push({ k: x.k, col: x.c, id: x.i, d: mio, t: act.t, s: 1 }); continue; }
        if (act && !act.s && act.t > u && !(x.c === 'config' && inicial)) continue; // lo de aquí es más nuevo: se sube
        let d; try { d = JSON.parse(x.j); } catch { continue; } l.push({ k: x.k, col: x.c, id: x.i, d, t: u, s: 1 });
      }
      if (l.length) await ponItems(l); if (q.length < 1000) break; desde = q.at(-1).u;
    }
    N.primera = true; N.ultima = Date.now(); fallos = 0; if (max > N.cursor || !N.unido) { N.cursor = max; N.unido = true; persiste(); } // unido: este dispositivo ya bajó los datos del negocio al menos una vez
    if (N.estado !== 'listo' || N.error) cambio('listo'); else if (pila.at(-1)?.nom === 'nube') avisar(); empuja(); bajaFotos(); if (N.rol === 'dueno' && !N.leido) equipoN();
  }
  async function falla(e) {
    console.error(e); const e2 = N.primera ? 'listo' : 'conectando';
    if (e?.status === 401 || e?.code === 'PGRST301' || e?.code === 'PGRST303') { const r = await sb.auth.refreshSession().catch(() => null); if (r?.data?.session) return pronto(1500); return; } // si la sesión ya no vale, llega SIGNED_OUT
    if (sinRed(e)) return cambio(e2, ++fallos > 2 && navigator.onLine ? PAUSA : ''); cambio(e2, texto(e));
  }
  let bajando = false;
  async function bajaFotos() {
    if (bajando) return; bajando = true;
    try {
      const b = base(), ids = [...new Set([...Object.values(b.productos).flatMap(p => [p.foto, p.ubf]), b.config.negocio?.logo])].filter(id => id && !FU[id] && !(Date.now() - noFoto.get(id) < 3e5));
      for (let i = 0; i < ids.length; i += 8) { const l = ids.slice(i, i + 8), r = bien(await sb.from('fotos').select('id,m,d').in('id', l)); l.forEach(id => noFoto.set(id, Date.now())); for (const f of r) { const buf = de64(f.d); await bd.pon('fotos', { id: f.id, b: buf, m: f.m, s: 1 }); verFoto(f.id, buf, f.m); } if (r.length) { clave = ''; avisar(); } }
    } catch (e) { console.error(e); } bajando = false;
  }

  /* subir: en grupos. Si no hay internet, queda marcado y se sube al volver. */
  function empuja() { clearTimeout(temp); temp = setTimeout(sube, 250); }
  const fila = i => ({ k: i.k, c: i.col, i: i.id, j: JSON.stringify(i.d) });
  async function sube() {
    if (!N.primera || !['dueno', 'editor'].includes(N.rol) || S.modo === 'demo') return; if (subiendo) { otra = true; return; } subiendo = true;
    try {
      for (const f of (await bd.todo('fotos')).filter(f => !f.s)) { try { bien(await sb.from('fotos').upsert({ id: f.id, m: f.m, d: a64(f.b) })); } catch (e) { if (e.code !== '23514') throw e; } await bd.pon('fotos', { ...f, s: 1 }); }
      for (; ;) {
        const l = (await bd.todo('items')).filter(i => !i.s && !malos.has(i.k)).slice(0, 200); if (!l.length) break; let hechos = l;
        try { bien(await sb.from('datos').upsert(l.map(fila), { onConflict: 'k' })); }
        catch (e) { if (e.code !== '23514') throw e; hechos = []; for (const i of l) try { bien(await sb.from('datos').upsert(fila(i), { onConflict: 'k' })); hechos.push(i); } catch (e3) { if (e3.code !== '23514') throw e3; malos.add(i.k); } }
        await bd.subidos(hechos); N.ultima = Date.now();
      }
      if (N.error) cambio('listo'); else avisar();
    } catch (e) { console.error(e); if (e?.code === '42501' || e?.status === 401) pronto(0); else if (!sinRed(e)) cambio('listo', 'No se subieron los últimos cambios. ' + texto(e)); }
    subiendo = false; if (otra) { otra = false; empuja(); }
  }
  const faltan = () => Object.values(INFO).filter(i => !i.s).length;

  /* cuenta */
  const probar = async f => { try { return await f() ?? true; } catch (e) { console.error(e); avisoHoja(texto(e), 5000); return false; } };
  const listo = async () => { if (!sb) await inicia(); if (!sb) throw new Error('network'); };
  const entrar = (c, k) => probar(async () => { await listo(); bien(await sb.auth.signInWithPassword({ email: c.trim().toLowerCase(), password: k })); });
  const pide = async b => { const r = await fetch(SUPA.url + '/functions/v1/invitacion', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPA.llave }, body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { code: j.error, status: r.status }); return j; };
  const mirar = codigo => probar(() => pide({ codigo }));
  const canjear = (codigo, clave, correo) => probar(async () => { const r = await pide({ codigo, clave, correo }); await listo(); bien(await sb.auth.signInWithPassword({ email: r.correo, password: clave })); });
  const cambiaClave = k => probar(async () => { bien(await sb.auth.updateUser({ password: k })); });
  async function salir() { const r = await sb?.auth.signOut({ scope: 'local' }).catch(e => ({ error: e })); if (r?.error || haySesion()) { try { localStorage.removeItem(SES); } catch { } sesion('SIGNED_OUT'); } }
  async function decidir(borrar) { if (borrar) { await bd.vacia(); const b = base(); COLS.forEach(c => b[c] = {}); Object.keys(INFO).forEach(k => delete INFO[k]); clave = ''; } N.decidido = true; cambio('conectando'); return tira(); }

  /* equipo: solo la dueña */
  async function equipoN() { try { N.miembros = bien(await sb.from('miembros').select('id,correo,rol').order('creado')); N.invs = bien(await sb.from('invitaciones').select('hash,correo,rol,vence')); N.leido = true; avisar(); } catch (e) { console.error(e); } }
  const ABC = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789';
  // Crea un código de un solo uso. Aquí queda solo su huella: si se pierde, se hace otro.
  const invitar = (correo, rol, dias = 7) => probar(async () => {
    const cod = [...crypto.getRandomValues(new Uint8Array(24))].map(b => ABC[b % 32]).join(''), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cod)))].map(b => b.toString(16).padStart(2, '0')).join('');
    bien(await sb.from('invitaciones').delete().eq('correo', correo)); bien(await sb.from('invitaciones').insert({ hash: h, correo, rol, vence: new Date(Date.now() + dias * 864e5).toISOString() })); await equipoN(); return 'KASH-' + cod.match(/.{4}/g).join('-');
  });
  const cancelar = hash => probar(async () => { bien(await sb.from('invitaciones').delete().eq('hash', hash)); await equipoN(); });
  const permiso = (id, rol) => probar(async () => { bien(rol ? await sb.from('miembros').update({ rol }).eq('id', id) : await sb.from('miembros').delete().eq('id', id)); await equipoN(); });
  const rescate = () => N.invs.some(i => i.rol === 'dueno' && i.correo === N.email && Date.parse(i.vence) > Date.now());
  const leerCodigo = t => { const m = String(t).toUpperCase().match(/KASH-?((?:[A-Z0-9]{4}-?){5}[A-Z0-9]{4})(?![A-Z0-9])/) || String(t).toUpperCase().trim().match(/^((?:[A-Z0-9]{4}-?){5}[A-Z0-9]{4})$/); return m ? m[1].replace(/-/g, '') : ''; };

  window.addEventListener('online', () => { fallos = 0; if (!sb) inicia(); else pronto(0); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pronto(0); });
  setInterval(() => { if (document.visibilityState === 'visible' && ['listo', 'conectando'].includes(N.estado)) tira(); }, 45000);
  return Object.assign(N, { prepara, inicia, empuja, entrar, mirar, canjear, cambiaClave, salir, decidir, equipoN, invitar, cancelar, permiso, rescate, leerCodigo, faltan, revisa: () => tira(), afuera: () => N.cfg && S.modo !== 'demo' && (['sinsesion', 'sinacceso', 'elegir'].includes(N.estado) || !N.rol) });
})();
