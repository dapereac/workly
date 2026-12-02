const API_URL = window.location.protocol === 'file:' ? 'http://localhost:3000/api/v1' : '/api/v1';
const RAIZ = document.body.dataset.userType ? '../' : '';

const CARPETAS = {
  Estudiante: 'estudiante',
  Organizacion: 'organizacion',
  Reclutador: 'reclutador',
  Administrador: 'admin'
};

const NOMBRES_ROL = {
  Estudiante: 'Estudiante',
  Organizacion: 'Organización',
  Reclutador: 'Reclutador',
  Administrador: 'Administrador'
};

const CAMPOS = {
  name: 'Nombre', email: 'Correo', password: 'Contraseña', university: 'Universidad',
  career: 'Carrera', semester: 'Semestre', skills: 'Habilidades', nit: 'NIT', sector: 'Sector',
  organizationType: 'Tipo de organización', company: 'Empresa', position: 'Cargo',
  title: 'Título', description: 'Descripción', technologies: 'Tecnologías', milestones: 'Hitos',
  startDate: 'Fecha de inicio', endDate: 'Fecha de fin', dueDate: 'Fecha límite', message: 'Propuesta',
  evidenceUrl: 'Enlace de GitHub', reason: 'Comentario', score: 'Calificación', comment: 'Comentario',
  role: 'Rol', repositoryUrl: 'Repositorio', deploymentUrl: 'Despliegue', experienceMonths: 'Meses de experiencia',
  githubUrl: 'GitHub', linkedinUrl: 'LinkedIn', portfolioUrl: 'Portafolio', website: 'Sitio web',
  availabilityHours: 'Horas disponibles', payment: 'Apoyo económico', bio: 'Sobre mí'
};

function obtenerSesion() {
  try {
    return JSON.parse(localStorage.getItem('workly_sesion'));
  } catch {
    return null;
  }
}

function guardarSesion(datos) {
  localStorage.setItem('workly_sesion', JSON.stringify({
    accessToken: datos.accessToken,
    refreshToken: datos.refreshToken,
    user: datos.user
  }));
}

function usuarioActual() {
  const sesion = obtenerSesion();
  return sesion ? sesion.user : null;
}

function actualizarUsuario(user) {
  const sesion = obtenerSesion();
  if (!sesion) return;
  sesion.user = user;
  localStorage.setItem('workly_sesion', JSON.stringify(sesion));
}

function panelDe(rol) {
  return RAIZ + CARPETAS[rol] + '/inicio.html';
}

async function cerrarSesion() {
  const sesion = obtenerSesion();
  localStorage.removeItem('workly_sesion');
  if (sesion) {
    fetch(API_URL + '/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: sesion.refreshToken })
    }).catch(() => {});
  }
  window.location.href = RAIZ + 'login.html';
}

async function renovarToken() {
  const sesion = obtenerSesion();
  if (!sesion) return false;
  const respuesta = await fetch(API_URL + '/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: sesion.refreshToken })
  });
  if (!respuesta.ok) return false;
  const datos = await respuesta.json();
  guardarSesion(datos.data);
  return true;
}

function mensajeDeError(datos, status) {
  const error = datos && datos.error;
  if (!error) return 'No se pudo conectar con el servidor (' + status + ')';
  const issues = error.details && error.details.issues;
  if (issues && issues.length) {
    return issues.slice(0, 3).map((issue) => {
      const partes = issue.path.split('.');
      const campo = CAMPOS[partes[partes.length - 1]] || CAMPOS[partes[0]] || issue.path;
      return campo ? campo + ': ' + issue.message : issue.message;
    }).join(' · ');
  }
  return error.message;
}

async function api(ruta, opciones = {}) {
  const sesion = opciones.sinSesion ? null : obtenerSesion();
  const headers = { 'Content-Type': 'application/json' };
  if (sesion) headers.Authorization = 'Bearer ' + sesion.accessToken;

  let respuesta;
  try {
    respuesta = await fetch(API_URL + ruta, {
      method: opciones.method || 'GET',
      headers,
      body: opciones.body ? JSON.stringify(opciones.body) : undefined
    });
  } catch {
    throw new Error('No hay conexión con el servidor. ¿Está corriendo el backend?');
  }

  if (respuesta.status === 401 && sesion && !opciones.reintento) {
    if (await renovarToken()) return api(ruta, { ...opciones, reintento: true });
    localStorage.removeItem('workly_sesion');
    window.location.href = RAIZ + 'login.html?expirada=1';
    throw new Error('Tu sesión expiró');
  }

  if (respuesta.status === 204) return null;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(mensajeDeError(datos, respuesta.status));
  return datos;
}

function esc(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fecha(valor) {
  if (!valor) return '—';
  const texto = String(valor).length === 10 ? valor + 'T12:00:00' : valor;
  return new Date(texto).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

function haceCuanto(valor) {
  const segundos = Math.floor((Date.now() - new Date(valor).getTime()) / 1000);
  if (segundos < 60) return 'hace un momento';
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return 'hace ' + minutos + ' min';
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return 'hace ' + horas + (horas === 1 ? ' hora' : ' horas');
  const dias = Math.floor(horas / 24);
  if (dias < 30) return 'hace ' + dias + (dias === 1 ? ' día' : ' días');
  const meses = Math.floor(dias / 30);
  return 'hace ' + meses + (meses === 1 ? ' mes' : ' meses');
}

function diasHasta(valor) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(valor + 'T00:00:00') - hoy) / 86400000);
}

function iniciales(nombre) {
  return (nombre || '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

function colorDe(texto) {
  const colores = ['#2f5fe0', '#7a3fe0', '#17974f', '#c1740b', '#2547b3', '#14161f', '#d14b8f'];
  let suma = 0;
  for (const letra of texto || '') suma += letra.charCodeAt(0);
  return colores[suma % colores.length];
}

function dinero(valor) {
  if (!valor) return 'Voluntariado';
  return '$' + Number(valor).toLocaleString('es-CO') + ' COP';
}

function colorEstado(estado) {
  const colores = {
    Pendiente: 'gray', Borrador: 'gray', Publicado: 'blue', 'En Proceso': 'amber', 'En Revisión': 'amber',
    Aceptada: 'green', Completado: 'green', Finalizado: 'green', Vigente: 'green', Verificado: 'green',
    Rechazada: 'red', Rechazado: 'red', Cancelado: 'red', Revocado: 'red', Retirada: 'gray'
  };
  return colores[estado] || 'gray';
}

function badge(estado) {
  return '<span class="status-badge ' + colorEstado(estado) + '">' + esc(estado) + '</span>';
}

function colorDificultad(dificultad) {
  return { Principiante: 'green', Intermedio: 'amber', Avanzado: 'purple' }[dificultad] || 'gray';
}

function iconoCategoria(categoria) {
  const iconos = {
    'Desarrollo Web': ['fa-code', 'amber'],
    'Datos': ['fa-chart-column', 'green'],
    'Diseño UI/UX': ['fa-palette', 'purple'],
    'Automatización': ['fa-robot', 'blue'],
    'Móvil': ['fa-mobile-screen', 'blue']
  };
  return iconos[categoria] || ['fa-code', 'blue'];
}

function estrellas(puntaje) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += '<i class="fa-' + (i <= puntaje ? 'solid' : 'regular') + ' fa-star"></i>';
  }
  return '<span class="stars" aria-label="' + puntaje + ' de 5">' + html + '</span>';
}

function textoNotificacion(n) {
  const textos = {
    APPLICATION_RECEIVED: ['fa-user-plus', 'Recibiste una nueva postulación'],
    APPLICATION_ACCEPTED: ['fa-circle-check', '¡Tu postulación fue aceptada! Ya puedes empezar el proyecto'],
    APPLICATION_REJECTED: ['fa-circle-xmark', 'Tu postulación no fue seleccionada esta vez'],
    APPLICATION_WITHDRAWN: ['fa-user-minus', 'Un estudiante retiró su postulación'],
    MILESTONE_COMPLETED: ['fa-flag-checkered', 'Un estudiante entregó un hito para revisión'],
    MILESTONE_REOPENED: ['fa-rotate-left', 'La organización pidió cambios en un hito'],
    MILESTONE_APPROVED: ['fa-thumbs-up', 'La organización aprobó tu hito'],
    CERTIFICATE_ISSUED: ['fa-award', '¡Tu certificado fue emitido!'],
    EXPERIENCE_RATED: ['fa-star', 'Un estudiante calificó la experiencia en tu reto'],
    ACCOUNT_VERIFIED: ['fa-shield-halved', 'El administrador revisó tu cuenta: ' + ((n.payload && n.payload.status) || '')]
  };
  return textos[n.type] || ['fa-bell', 'Tienes una nueva notificación'];
}

function toast(mensaje, tipo = 'ok') {
  let contenedor = document.getElementById('toasts');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.id = 'toasts';
    contenedor.setAttribute('aria-live', 'polite');
    document.body.appendChild(contenedor);
  }
  const aviso = document.createElement('div');
  aviso.className = 'toast ' + tipo;
  aviso.innerHTML = '<i class="fa-solid ' + (tipo === 'ok' ? 'fa-circle-check' : 'fa-circle-exclamation') + '"></i> ' + esc(mensaje);
  contenedor.appendChild(aviso);
  setTimeout(() => aviso.remove(), tipo === 'ok' ? 3500 : 6000);
}

function abrirModal(titulo, contenidoHtml) {
  cerrarModal();
  const fondo = document.createElement('div');
  fondo.className = 'modal-bg';
  fondo.id = 'modal';
  fondo.innerHTML =
    '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(titulo) + '">' +
      '<div class="modal-header"><h3>' + esc(titulo) + '</h3>' +
      '<button class="icon-btn" data-cerrar-modal aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>' +
      '<div class="modal-body">' + contenidoHtml + '</div>' +
    '</div>';
  fondo.addEventListener('click', (e) => {
    if (e.target === fondo || e.target.closest('[data-cerrar-modal]')) cerrarModal();
  });
  document.body.appendChild(fondo);
  const primerCampo = fondo.querySelector('input, textarea, select');
  if (primerCampo) primerCampo.focus();
  return fondo;
}

function cerrarModal() {
  const modal = document.getElementById('modal');
  if (modal) modal.remove();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cerrarModal();
});

async function conBoton(boton, accion) {
  const textoOriginal = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Un momento...';
  try {
    return await accion();
  } finally {
    boton.disabled = false;
    boton.innerHTML = textoOriginal;
  }
}

function vacio(icono, texto, enlace) {
  return '<div class="empty-state"><i class="fa-solid ' + icono + '"></i><p>' + esc(texto) + '</p>' + (enlace || '') + '</div>';
}

function parametro(nombre) {
  return new URLSearchParams(window.location.search).get(nombre);
}
