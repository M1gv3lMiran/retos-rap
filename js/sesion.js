/* Botón de inicio de sesión en la cabecera + ventana de login. Usa window.Datos. */
(() => {
  const yo = document.currentScript;
  const ARENA = yo && yo.dataset.arena;          // enlace a la Arena (vacío = ya estamos en ella)

  const css = `
.sesion-zona{display:flex;align-items:center;gap:8px;font:600 12px/1 var(--mono);letter-spacing:.06em}
.sesion-zona a,.sesion-zona button{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:8px 14px;font:inherit;letter-spacing:.08em;
  text-transform:uppercase;color:var(--tinta);background:var(--velo);border:1px solid var(--borde);cursor:pointer;text-decoration:none;
  clip-path:polygon(0 0,calc(100% - 9px) 0,100% 9px,100% 100%,9px 100%,0 calc(100% - 9px))}
.sesion-zona a:hover,.sesion-zona button:hover{background:rgba(var(--acento-rgb),.18)}
.sesion-zona .s-arena{color:#fff;background:rgba(var(--acento-rgb),.28);border-color:var(--rojo)}
.sesion-zona .s-quien{color:var(--gris);text-transform:none;letter-spacing:.02em;padding:0 4px}
.sesion-zona .s-quien b{color:var(--tinta)} .sesion-zona .s-quien i{font-style:normal;color:var(--rojo-suave)}
dialog.login{border:1px solid var(--borde);background:linear-gradient(160deg,var(--tarjeta-a),var(--tarjeta-b));color:var(--tinta);padding:0;width:min(400px,92vw);
  clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}
dialog.login::backdrop{background:rgba(0,0,0,.72);backdrop-filter:blur(3px)}
dialog.login form{padding:28px 26px 24px;display:grid;gap:14px}
dialog.login h2{margin:0;font:700 26px/1.1 var(--display)}
dialog.login p{margin:0;color:var(--gris);font-size:14px}
dialog.login label{display:grid;gap:6px;font:600 11px/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--rojo-suave)}
dialog.login input{font:500 15px/1 var(--mono);color:var(--tinta);background:var(--pre);border:1px solid var(--borde);padding:12px}
dialog.login input:focus{outline:none;border-color:var(--rojo);box-shadow:0 0 0 3px rgba(var(--acento-rgb),.18)}
dialog.login .l-botones{display:flex;gap:8px;justify-content:flex-end;margin-top:4px}
dialog.login button{font:600 12px/1 var(--mono);letter-spacing:.1em;text-transform:uppercase;padding:13px 18px;cursor:pointer;border:1px solid var(--borde);background:none;color:var(--gris)}
dialog.login button[type=submit]{color:#fff;background:var(--rojo);border-color:var(--rojo)}
dialog.login .l-err{min-height:1.4em;color:#ffb35a;font:500 13px/1.4 var(--mono)}
.toast-pts{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);opacity:0;z-index:50;padding:12px 18px;font:600 13px/1.3 var(--mono);
  color:#fff;background:rgba(var(--acento-rgb),.9);box-shadow:0 10px 40px rgba(0,0,0,.5);transition:opacity .3s,transform .3s;pointer-events:none}
.toast-pts.ver{opacity:1;transform:translate(-50%,0)}
@media (max-width:1020px){.barra{flex-wrap:wrap}.sesion-zona{width:100%;justify-content:flex-end}}
.sesion-zona .s-quien{white-space:nowrap}
@media (max-width:560px){.sesion-zona .s-quien{display:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const dlg = document.createElement('dialog');
  dlg.className = 'login';
  dlg.innerHTML = `<form method="dialog" novalidate>
    <h2>Iniciar sesión</h2>
    <p>Entra para ganar puntos con cada flag y mejorar tu stickman en la Arena.</p>
    <label>Usuario<input name="u" autocomplete="username" spellcheck="false" required></label>
    <label>Contraseña<input name="p" type="password" autocomplete="current-password" required></label>
    <div class="l-err" role="alert"></div>
    <div class="l-botones"><button type="button" value="x">Cancelar</button><button type="submit">Entrar</button></div>
  </form>`;
  document.body.appendChild(dlg);
  const fm = dlg.querySelector('form'), err = dlg.querySelector('.l-err');
  dlg.querySelector('button[value=x]').onclick = () => dlg.close();
  fm.addEventListener('submit', async e => {
    e.preventDefault();
    err.textContent = 'Comprobando…';
    try { await Datos.iniciarSesion(fm.u.value, fm.p.value); fm.reset(); err.textContent = ''; dlg.close(); }
    catch (x) { err.textContent = x.message; fm.p.select(); }
  });

  const zona = document.createElement('div');
  zona.className = 'sesion-zona';
  (document.querySelector('.barra') || document.body).appendChild(zona);

  function pintar() {
    const s = Datos.sesion();
    zona.textContent = '';
    if (!s) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Iniciar sesión';
      b.onclick = () => { err.textContent = ''; dlg.showModal(); fm.u.focus(); };
      zona.append(b);
      return;
    }
    const p = Datos.progreso();
    const q = document.createElement('span'); q.className = 's-quien';
    q.innerHTML = `<b></b> · nv <i>${Datos.nivel(p.stats)}</i> · <i>${Datos.disponibles(p)}</i> pts`;
    q.querySelector('b').textContent = s.usuario;
    zona.append(q);
    if (ARENA) { const a = document.createElement('a'); a.className = 's-arena'; a.href = ARENA; a.textContent = '⚔ Arena'; zona.append(a); }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Salir'; b.onclick = () => Datos.cerrarSesion();
    zona.append(b);
  }
  Datos.alCambiar(pintar); pintar();

  let tt;
  window.Sesion = {
    abrir() { err.textContent = ''; dlg.showModal(); fm.u.focus(); },
    aviso(txt) {
      let t = document.querySelector('.toast-pts');
      if (!t) { t = document.createElement('div'); t.className = 'toast-pts'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = txt; t.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('ver'), 3200);
    },
  };
})();
