const MENUS = {
  estudiante: [
    ['inicio', 'inicio.html', 'fa-house', 'Inicio'],
    ['retos', 'retos.html', 'fa-compass', 'Explorar retos'],
    ['postulaciones', 'postulaciones.html', 'fa-file-lines', 'Mis postulaciones'],
    ['proyectos', 'proyectos.html', 'fa-folder-open', 'Mis proyectos'],
    ['certificados', 'certificados.html', 'fa-award', 'Mis certificados'],
    ['perfil', 'perfil.html', 'fa-user', 'Mi perfil']
  ],
  organizacion: [
    ['inicio', 'inicio.html', 'fa-house', 'Inicio'],
    ['retos', 'retos.html', 'fa-briefcase', 'Mis retos'],
    ['publicar', 'publicar.html', 'fa-circle-plus', 'Publicar reto'],
    ['postulaciones', 'postulaciones.html', 'fa-file-lines', 'Postulaciones'],
    ['proyectos', 'proyectos.html', 'fa-folder-open', 'Proyectos'],
    ['perfil', 'perfil.html', 'fa-building', 'Mi organización'],
    ['planes', 'planes.html', 'fa-gem', 'Planes']
  ],
  reclutador: [
    ['inicio', 'inicio.html', 'fa-users', 'Talento certificado'],
    ['verificar', '../verificar.html', 'fa-qrcode', 'Verificar certificado'],
    ['perfil', 'perfil.html', 'fa-user-tie', 'Mi perfil']
  ],
  admin: [
    ['inicio', 'inicio.html', 'fa-chart-pie', 'Resumen'],
    ['cuentas', 'cuentas.html', 'fa-shield-halved', 'Verificar cuentas'],
    ['certificados', 'certificados.html', 'fa-award', 'Certificados'],
    ['auditoria', 'auditoria.html', 'fa-clock-rotate-left', 'Auditoría']
  ]
};

const PLACEHOLDERS = {
  estudiante: 'Buscar retos, empresas o tecnologías...',
  organizacion: 'Buscar en esta página...',
  reclutador: 'Buscar por nombre, rol o proyecto...',
  admin: 'Buscar en esta página...'
};

function dibujarSidebar(tipo) {
  const actual = document.body.dataset.page;
  const enlaces = MENUS[tipo].map(([id, url, icono, texto]) =>
    '<a href="' + url + '" class="nav-item' + (id === actual ? ' active' : '') + '"' + (id === actual ? ' aria-current="page"' : '') + '>' +
    '<i class="fa-solid ' + icono + '"></i> ' + texto + '</a>'
  ).join('');

  document.getElementById('sidebar-slot').innerHTML =
    '<a href="inicio.html" class="logo"><div class="logo-mark">W</div><div class="logo-text">Workly</div></a>' +
    '<nav class="nav" aria-label="Menú principal">' + enlaces + '</nav>' +
    '<button class="nav-item logout" id="logout-link"><i class="fa-solid fa-arrow-right-from-bracket"></i> Cerrar sesión</button>';
}

function dibujarTopbar(tipo, usuario) {
  const avatarOrg = tipo === 'organizacion' ? ' style="background:#14161f;color:white;border-radius:8px;"' : '';
  document.getElementById('topbar-slot').innerHTML =
    '<button class="icon-btn menu-btn" id="menu-btn" aria-label="Abrir menú"><i class="fa-solid fa-bars"></i></button>' +
    '<div class="search"><i class="fa-solid fa-magnifying-glass"></i>' +
    '<input type="search" id="search-input" placeholder="' + PLACEHOLDERS[tipo] + '" aria-label="Buscar"></div>' +
    '<div class="topbar-actions">' +
      '<div class="dropdown-wrap">' +
        '<button class="icon-btn" data-dropdown-toggle="panel-notifications" aria-label="Notificaciones">' +
        '<i class="fa-regular fa-bell"></i><span class="badge" id="notif-badge" hidden>0</span></button>' +
        '<div class="dropdown-panel" id="panel-notifications">' +
          '<div class="dropdown-header">Notificaciones</div><div id="notif-list"><div class="dropdown-item-sub" style="padding:10px;">Cargando...</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="dropdown-wrap">' +
        '<button class="user-chip" data-dropdown-toggle="panel-user-menu">' +
          '<div class="avatar"' + avatarOrg + '>' + esc(iniciales(usuario.name)) + '</div>' +
          '<div class="user-chip-text"><div class="user-name">' + esc(usuario.name) + '</div>' +
          '<div class="user-role">' + NOMBRES_ROL[usuario.role] + '</div></div>' +
          '<i class="fa-solid fa-chevron-down" style="font-size:10px;color:var(--color-text-muted)"></i>' +
        '</button>' +
        '<div class="dropdown-panel" id="panel-user-menu" style="min-width:220px;">' +
          (tipo !== 'admin' ? '<a href="perfil.html" class="dropdown-item"><i class="fa-solid fa-user"></i><div class="dropdown-item-title">Mi perfil</div></a>' : '') +
          '<button class="dropdown-item" id="logout-link-2" style="width:100%;"><i class="fa-solid fa-arrow-right-from-bracket"></i><div class="dropdown-item-title">Cerrar sesión</div></button>' +
        '</div>' +
      '</div>' +
    '</div>';
}

async function cargarNotificaciones() {
  try {
    const respuesta = await api('/me/notifications?limit=8');
    const badgeEl = document.getElementById('notif-badge');
    badgeEl.hidden = respuesta.meta.unread === 0;
    badgeEl.textContent = respuesta.meta.unread > 9 ? '9+' : respuesta.meta.unread;

    const lista = document.getElementById('notif-list');
    if (!respuesta.data.length) {
      lista.innerHTML = '<div class="dropdown-item-sub" style="padding:10px;">No tienes notificaciones todavía.</div>';
      return;
    }
    lista.innerHTML = respuesta.data.map((n) => {
      const [icono, texto] = textoNotificacion(n);
      return '<div class="dropdown-item' + (n.readAt ? '' : ' unread') + '"><i class="fa-solid ' + icono + '"></i><div>' +
        '<div class="dropdown-item-title">' + esc(texto) + '</div>' +
        '<div class="dropdown-item-sub">' + haceCuanto(n.createdAt) + '</div></div></div>';
    }).join('');
  } catch (error) {
    console.warn(error.message);
  }
}

function activarDropdowns() {
  document.addEventListener('click', (event) => {
    const boton = event.target.closest('[data-dropdown-toggle]');
    if (boton) {
      event.stopPropagation();
      const panel = document.getElementById(boton.dataset.dropdownToggle);
      if (!panel) return;
      const estabaAbierto = panel.classList.contains('open');
      cerrarDropdowns();
      if (!estabaAbierto) {
        panel.classList.add('open');
        if (panel.id === 'panel-notifications' && !document.getElementById('notif-badge').hidden) {
          api('/me/notifications/read', { method: 'PATCH' }).then(() => {
            document.getElementById('notif-badge').hidden = true;
          }).catch(() => {});
        }
      }
      return;
    }
    if (!event.target.closest('.dropdown-panel')) cerrarDropdowns();
  });
}

function cerrarDropdowns() {
  document.querySelectorAll('.dropdown-panel').forEach((p) => p.classList.remove('open'));
}

function activarBuscador() {
  const input = document.getElementById('search-input');
  let espera;
  input.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const texto = input.value.trim().toLowerCase();
      if (typeof window.alBuscar === 'function') {
        window.alBuscar(texto);
        return;
      }
      document.querySelectorAll('[data-searchable]').forEach((item) => {
        item.style.display = item.dataset.searchable.toLowerCase().includes(texto) ? '' : 'none';
      });
    }, 250);
  });
}

function activarPastillas(contenedor, alCambiar) {
  contenedor.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    contenedor.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    alCambiar(pill.dataset.filter);
  });
}

async function iniciarPanel(rolEsperado) {
  const sesion = obtenerSesion();
  if (!sesion) {
    window.location.href = RAIZ + 'login.html';
    return new Promise(() => {});
  }
  if (sesion.user.role !== rolEsperado) {
    window.location.href = panelDe(sesion.user.role);
    return new Promise(() => {});
  }

  const tipo = document.body.dataset.userType;
  dibujarSidebar(tipo);
  dibujarTopbar(tipo, sesion.user);
  activarDropdowns();
  activarBuscador();

  document.getElementById('logout-link').addEventListener('click', cerrarSesion);
  document.getElementById('logout-link-2').addEventListener('click', cerrarSesion);
  document.getElementById('menu-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('sidebar-slot').classList.toggle('open');
  });
  document.querySelector('.main').addEventListener('click', () => {
    document.getElementById('sidebar-slot').classList.remove('open');
  });

  const respuesta = await api('/auth/me');
  actualizarUsuario(respuesta.data);
  cargarNotificaciones();
  return respuesta.data;
}
