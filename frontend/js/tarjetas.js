function normalizar(texto) {
  return String(texto).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function calcularMatch(habilidades, tecnologias) {
  const requeridas = [...new Set((tecnologias || []).map(normalizar))];
  if (!requeridas.length) return 0;
  const mias = new Set((habilidades || []).map(normalizar));
  const coinciden = requeridas.filter((t) => mias.has(t)).length;
  return Math.round((coinciden / requeridas.length) * 100);
}

function htmlMatch(porcentaje) {
  const clase = porcentaje >= 70 ? '' : porcentaje >= 40 ? ' medium' : ' low';
  return '<span class="match' + clase + '" title="Coincidencia con tus habilidades">' + porcentaje + '% match</span>';
}

function chipsTecnologias(tecnologias, habilidades) {
  const mias = new Set((habilidades || []).map(normalizar));
  return tecnologias.map((t) => {
    const tengo = mias.has(normalizar(t));
    return '<span class="tag ' + (tengo ? 'green' : 'gray') + '">' + (tengo ? '<i class="fa-solid fa-check"></i> ' : '') + esc(t) + '</span>';
  }).join('');
}

function tarjetaReto(reto, usuario, postulados) {
  const perfil = usuario.profile || {};
  const bloqueado = reto.payment && perfil.subscriptionLevel !== 'Premium';
  const [icono, color] = iconoCategoria(reto.category);
  const match = calcularMatch(perfil.skills, reto.technologies);
  const yaPostulado = postulados && postulados[reto.id];

  const candado = bloqueado ? (
    '<div class="locked-overlay">' +
      '<i class="fa-solid fa-lock"></i>' +
      '<span>Reto con apoyo económico · solo Premium</span>' +
      '<a href="perfil.html#plan">Hazte Premium →</a>' +
      '<a href="reto.html?id=' + reto.id + '" style="color:var(--color-text-secondary);">Ver detalle</a>' +
    '</div>'
  ) : '';

  return '<div class="reto-card">' + candado +
    '<div class="reto-card-top">' +
      '<div class="stat-icon ' + color + '" style="margin-bottom:0;"><i class="fa-solid ' + icono + '"></i></div>' +
      '<div class="actions-row">' + (reto.organizationFeatured ? '<span class="featured-tag">Destacado</span>' : '') + htmlMatch(match) + '</div>' +
    '</div>' +
    '<a href="reto.html?id=' + reto.id + '" class="posting-title">' + esc(reto.title) + '</a>' +
    '<div class="posting-company">' + esc(reto.organizationName) + ' · ' + esc(reto.category) + '</div>' +
    '<div class="posting-tags">' +
      '<span class="tag gray">' + esc(reto.modality) + '</span>' +
      '<span class="tag ' + colorDificultad(reto.difficulty) + '">' + esc(reto.difficulty) + '</span>' +
      '<span class="tag gray">' + reto.milestoneCount + ' hitos</span>' +
    '</div>' +
    '<div class="posting-tags" style="margin-top:8px;">' + chipsTecnologias(reto.technologies.slice(0, 4), perfil.skills) + '</div>' +
    '<div class="posting-extra">' +
      '<span class="price-tag">' + dinero(reto.payment) + '</span>' +
      (yaPostulado
        ? '<a href="postulaciones.html" class="btn-apply">' + esc(yaPostulado) + '</a>'
        : '<a href="reto.html?id=' + reto.id + '" class="btn-apply">Ver y postularme</a>') +
    '</div>' +
  '</div>';
}

function filaReto(reto, usuario) {
  const perfil = usuario.profile || {};
  return '<a href="reto.html?id=' + reto.id + '" class="posting-card">' +
    '<div class="posting-logo" style="background:' + colorDe(reto.organizationName) + ';">' + esc(iniciales(reto.organizationName)) + '</div>' +
    '<div class="posting-info">' +
      '<div class="posting-title">' + esc(reto.title) + '</div>' +
      '<div class="posting-company">' + esc(reto.organizationName) + '</div>' +
      '<div class="posting-tags"><span class="tag gray">' + esc(reto.modality) + '</span>' +
      '<span class="tag ' + colorDificultad(reto.difficulty) + '">' + esc(reto.difficulty) + '</span>' +
      '<span class="tag gray">' + dinero(reto.payment) + '</span></div>' +
    '</div>' +
    '<div class="posting-meta"><div class="posting-time">' + haceCuanto(reto.createdAt) + '</div>' +
    htmlMatch(calcularMatch(perfil.skills, reto.technologies)) + '</div>' +
  '</a>';
}

function porcentajeProyecto(p) {
  return p.milestoneCount ? Math.round((p.completedMilestones / p.milestoneCount) * 100) : 0;
}

function tarjetaProyecto(p, rol) {
  const pct = porcentajeProyecto(p);
  const subtitulo = rol === 'Organizacion'
    ? (p.assignedStudentName ? 'Estudiante a cargo: ' + esc(p.assignedStudentName) : 'Sin estudiante asignado')
    : esc(p.organizationName) + ' · ' + esc(p.category);

  let pie = '<span>' + pct + '% completado (' + p.completedMilestones + '/' + p.milestoneCount + ' hitos)</span>';
  if (p.status === 'Finalizado') pie = '<span>Finalizado</span>';

  return '<div class="project-card" data-searchable="' + esc(p.title + ' ' + p.organizationName + ' ' + (p.assignedStudentName || '')) + '">' +
    '<div class="project-top"><div>' +
      '<a href="proyecto.html?id=' + p.id + '" class="project-title">' + esc(p.title) + '</a>' +
      '<div class="project-org">' + subtitulo + '</div>' +
    '</div>' + badge(p.status) + '</div>' +
    (p.status === 'En Proceso' ? '<div class="progress-bar-track"><div class="progress-bar-fill" style="width:' + pct + '%;"></div></div>' : '') +
    '<div class="project-meta-row" style="margin-top:8px;">' + pie +
      '<a href="proyecto.html?id=' + p.id + '" class="stat-link">' +
      (p.status === 'Finalizado' ? 'Ver resultado' : 'Abrir seguimiento') + ' <i class="fa-solid fa-arrow-right"></i></a>' +
    '</div>' +
  '</div>';
}

function urlCertificado(qr) {
  return RAIZ + 'verificar.html?codigo=' + encodeURIComponent(qr);
}

function urlPdf(qr) {
  return API_URL + '/certificates/verify/' + encodeURIComponent(qr) + '/download?formato=pdf';
}

function tarjetaCertificado(c) {
  const revocado = c.status === 'Revocado';
  return '<div class="certificate-card" data-searchable="' + esc(c.role + ' ' + c.organizationName + ' ' + c.projectTitle) + '">' +
    '<div class="certificate-kicker">Certificado oficial · Workly</div>' +
    '<div class="certificate-role">' + esc(c.role) + '</div>' +
    '<div class="certificate-org">' + esc(c.projectTitle) + ' · Emitido por ' + esc(c.organizationName) + '</div>' +
    '<div class="certificate-stats">' +
      '<div><div class="certificate-stat-label">Duración</div><div class="certificate-stat-value">' + c.experienceMonths + ' meses</div></div>' +
      '<div><div class="certificate-stat-label">Emitido</div><div class="certificate-stat-value">' + fecha(c.issuedAt) + '</div></div>' +
      '<div><div class="certificate-stat-label">Calificación</div><div class="certificate-stat-value">' + (c.evaluationScore ? c.evaluationScore + ' / 5' : '—') + '</div></div>' +
      '<div><div class="certificate-stat-label">Estado</div><div class="certificate-stat-value" style="color:' + (revocado ? '#ff8a84' : '#7dd3a0') + ';">' + (revocado ? '✕ Revocado' : '✓ Vigente') + '</div></div>' +
    '</div>' +
    '<div class="certificate-actions">' +
      '<a href="' + urlCertificado(c.qrCode) + '" class="certificate-btn primary"><i class="fa-solid fa-eye"></i> Ver certificado</a>' +
      '<a href="' + urlPdf(c.qrCode) + '" target="_blank" class="certificate-btn ghost"><i class="fa-solid fa-file-pdf"></i> PDF</a>' +
      '<a href="' + esc(c.repositoryUrl) + '" target="_blank" rel="noopener" class="certificate-btn ghost"><i class="fa-brands fa-github"></i> Repositorio</a>' +
      '<button class="certificate-btn ghost" data-copiar="' + esc(c.verificationUrl) + '"><i class="fa-solid fa-link"></i> Copiar enlace</button>' +
    '</div>' +
  '</div>';
}

document.addEventListener('click', async (e) => {
  const boton = e.target.closest('[data-copiar]');
  if (!boton) return;
  try {
    await navigator.clipboard.writeText(boton.dataset.copiar);
    toast('Enlace de verificación copiado');
  } catch {
    abrirModal('Enlace de verificación', '<input class="form-input" value="' + esc(boton.dataset.copiar) + '" readonly>');
  }
});

function tiempoExperiencia(inicio) {
  if (!inicio) return { meses: 0, dias: 0 };
  const dias = Math.max(0, Math.floor((Date.now() - new Date(inicio).getTime()) / 86400000));
  return { meses: Math.floor(dias / 30), dias: dias % 30, total: dias };
}

function htmlCronometro(inicio) {
  const t = tiempoExperiencia(inicio);
  return '<div class="timer">' +
    '<div><strong>' + t.meses + '</strong><span>meses</span></div>' +
    '<div><strong>' + t.dias + '</strong><span>días</span></div>' +
  '</div>';
}

function entradaEstrellas(id) {
  let html = '<div class="star-input" id="' + id + '" data-valor="0" role="radiogroup" aria-label="Calificación">';
  for (let i = 1; i <= 5; i++) {
    html += '<button type="button" data-estrella="' + i + '" aria-label="' + i + ' estrellas"><i class="fa-solid fa-star"></i></button>';
  }
  return html + '</div>';
}

document.addEventListener('click', (e) => {
  const estrella = e.target.closest('[data-estrella]');
  if (!estrella) return;
  const grupo = estrella.parentElement;
  const valor = Number(estrella.dataset.estrella);
  grupo.dataset.valor = valor;
  grupo.querySelectorAll('[data-estrella]').forEach((b) => b.classList.toggle('on', Number(b.dataset.estrella) <= valor));
});
