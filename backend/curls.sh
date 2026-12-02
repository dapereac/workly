#!/usr/bin/env bash
# Archivo generado desde openapi/openapi.yaml. No editar a mano.
# Uso:
#   export BASE_URL="http://localhost:3000"
#   export TOKEN="<accessToken>"
#   export BOOTSTRAP_TOKEN="<token>"
#   Los IDs se pueden obtener de las respuestas de los endpoints de creación.
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
TOKEN="${TOKEN:-}"
BOOTSTRAP_TOKEN="${BOOTSTRAP_TOKEN:-}"
PROJECT_ID="${PROJECT_ID:-11111111-1111-4111-8111-111111111111}"
APPLICATION_ID="${APPLICATION_ID:-22222222-2222-4222-8222-222222222222}"
MILESTONE_ID="${MILESTONE_ID:-33333333-3333-4333-8333-333333333333}"
CERTIFICATE_ID="${CERTIFICATE_ID:-44444444-4444-4444-8444-444444444444}"
QR_CODE="${QR_CODE:-cert_5f2a9c7d4e1b8a6f3c0d9e2a7b4c1d8e}"
RECRUITER_ID="${RECRUITER_ID:-66666666-6666-4666-8666-666666666666}"
ORGANIZATION_ID="${ORGANIZATION_ID:-55555555-5555-4555-8555-555555555555}"

# getHealth — GET /health
# Estado del servicio
curl -sS -X GET "$BASE_URL/health" \
  -H "Accept: application/json"

# getReady — GET /ready
# Disponibilidad de la base de datos
curl -sS -X GET "$BASE_URL/ready" \
  -H "Accept: application/json"

# getPrometheusMetrics — GET /metrics
# Métricas en formato Prometheus
curl -sS -X GET "$BASE_URL/metrics" \
  -H "Accept: application/json"

# registerStudent — POST /api/v1/auth/register/student
# Registrar estudiante
curl -sS -X POST "$BASE_URL/api/v1/auth/register/student" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "name": "Ana María Restrepo",
  "email": "ana.restrepo@udea.edu.co",
  "password": "Estudiante123!",
  "university": "Universidad de Antioquia",
  "career": "Ingeniería de Sistemas",
  "semester": 8,
  "skills": [
    "React",
    "Node.js",
    "PostgreSQL",
    "Git"
  ]
}'

# registerOrganization — POST /api/v1/auth/register/organization
# Registrar organización
curl -sS -X POST "$BASE_URL/api/v1/auth/register/organization" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "name": "Fundación Semilla Digital",
  "email": "contacto@fundacionsemilla.org",
  "password": "Organizacion123!",
  "nit": "900123456-7",
  "sector": "Educación",
  "organizationType": "Fundación"
}'

# registerRecruiter — POST /api/v1/auth/register/recruiter
# Registrar reclutador
curl -sS -X POST "$BASE_URL/api/v1/auth/register/recruiter" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "name": "Carlos Gómez",
  "email": "carlos.gomez@techcolombia.co",
  "password": "Reclutador123!",
  "company": "Tech Colombia",
  "position": "Líder de selección"
}'

# bootstrapAdmin — POST /api/v1/auth/bootstrap-admin
# Crear el primer administrador
curl -sS -X POST "$BASE_URL/api/v1/auth/bootstrap-admin" \
  -H "Accept: application/json" \
  -H "X-Bootstrap-Token: $BOOTSTRAP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "name": "Administrador Del Aula",
  "email": "admin@del-aula.local",
  "password": "Admin123!"
}'

# login — POST /api/v1/auth/login
# Iniciar sesión
curl -sS -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "email": "ana.restrepo@udea.edu.co",
  "password": "Estudiante123!"
}'

# refreshToken — POST /api/v1/auth/refresh
# Renovar tokens
curl -sS -X POST "$BASE_URL/api/v1/auth/refresh" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "refreshToken": "6f1c2f3a9c4e5b6d7a8f9e0c1d2b3a4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d"
}'

# logout — POST /api/v1/auth/logout
# Cerrar sesión
curl -sS -X POST "$BASE_URL/api/v1/auth/logout" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
  "refreshToken": "6f1c2f3a9c4e5b6d7a8f9e0c1d2b3a4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d"
}'

# getMe — GET /api/v1/auth/me
# Perfil del usuario autenticado
curl -sS -X GET "$BASE_URL/api/v1/auth/me" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listProjects — GET /api/v1/projects
# Catálogo de retos publicados
curl -sS -X GET "$BASE_URL/api/v1/projects?page=1&limit=10&q=inventario&technology=React" \
  -H "Accept: application/json"

# createProject — POST /api/v1/projects
# Crear un reto técnico
curl -sS -X POST "$BASE_URL/api/v1/projects" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "title": "Automatización de inventario para fundación",
  "description": "Digitalizar el control de inventario y donaciones de la fundación con una aplicación web.",
  "technologies": [
    "React",
    "Node.js",
    "PostgreSQL",
    "Docker"
  ],
  "startDate": "2027-01-15",
  "endDate": "2027-04-30",
  "milestones": [
    {
      "description": "Modelo de datos y API de inventario",
      "dueDate": "2027-02-15"
    },
    {
      "description": "Panel web de inventario y reportes",
      "dueDate": "2027-03-30"
    },
    {
      "description": "Despliegue y capacitación",
      "dueDate": "2027-04-30"
    }
  ]
}'

# getProject — GET /api/v1/projects/{projectId}
# Detalle de un proyecto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# updateDraftProject — PUT /api/v1/projects/{projectId}
# Editar un reto en borrador
curl -sS -X PUT "$BASE_URL/api/v1/projects/${PROJECT_ID}" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "title": "Dashboard de donaciones",
  "description": "Tablero con las donaciones por mes y por sede de la fundación.",
  "technologies": [
    "Python",
    "SQL"
  ],
  "category": "Datos",
  "modality": "Remoto",
  "difficulty": "Intermedio",
  "milestones": [
    {
      "description": "Tablero publicado",
      "dueDate": "2030-03-01"
    }
  ]
}'

# publishProject — PATCH /api/v1/projects/{projectId}/publish
# Publicar un reto
curl -sS -X PATCH "$BASE_URL/api/v1/projects/${PROJECT_ID}/publish" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# cancelProject — PATCH /api/v1/projects/{projectId}/cancel
# Cancelar un proyecto
curl -sS -X PATCH "$BASE_URL/api/v1/projects/${PROJECT_ID}/cancel" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listProjectApplications — GET /api/v1/projects/{projectId}/applications
# Postulaciones de un proyecto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}/applications?page=1&limit=10" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# applyToProject — POST /api/v1/projects/{projectId}/applications
# Postularse a un reto
curl -sS -X POST "$BASE_URL/api/v1/projects/${PROJECT_ID}/applications" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "message": "Me interesa aportar en el módulo de inventario con React y Node.js. Tengo experiencia en proyectos académicos y disponibilidad de 12 horas semanales."
}'

# listProjectMilestones — GET /api/v1/projects/{projectId}/milestones
# Hitos de un proyecto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}/milestones" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listProjectMatches — GET /api/v1/projects/{projectId}/matches
# Estudiantes recomendados para un reto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}/matches?page=1&limit=10" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# getProjectEvaluation — GET /api/v1/projects/{projectId}/evaluation
# Evaluación y calificación de un proyecto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}/evaluation" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# evaluateProject — POST /api/v1/projects/{projectId}/evaluation
# Evaluar y cerrar un proyecto
curl -sS -X POST "$BASE_URL/api/v1/projects/${PROJECT_ID}/evaluation" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "score": 5,
  "comment": "Cumplió todos los hitos con calidad, buena comunicación y documentación impecable.",
  "role": "Desarrolladora Full Stack",
  "repositoryUrl": "https://github.com/fundacion-semilla/inventario",
  "deploymentUrl": "https://inventario.fundacionsemilla.org",
  "experienceMonths": 4
}'

# getProjectCertificate — GET /api/v1/projects/{projectId}/certificate
# Certificado de un proyecto
curl -sS -X GET "$BASE_URL/api/v1/projects/${PROJECT_ID}/certificate" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# acceptApplication — PATCH /api/v1/applications/{applicationId}/accept
# Aceptar una postulación
curl -sS -X PATCH "$BASE_URL/api/v1/applications/${APPLICATION_ID}/accept" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# rejectApplication — PATCH /api/v1/applications/{applicationId}/reject
# Rechazar una postulación
curl -sS -X PATCH "$BASE_URL/api/v1/applications/${APPLICATION_ID}/reject" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# withdrawApplication — PATCH /api/v1/applications/{applicationId}/withdraw
# Retirar una postulación
curl -sS -X PATCH "$BASE_URL/api/v1/applications/${APPLICATION_ID}/withdraw" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# completeMilestone — PATCH /api/v1/milestones/{milestoneId}/complete
# Completar un hito con evidencia
curl -sS -X PATCH "$BASE_URL/api/v1/milestones/${MILESTONE_ID}/complete" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "evidenceUrl": "https://github.com/fundacion-semilla/inventario/pull/12"
}'

# reopenMilestone — PATCH /api/v1/milestones/{milestoneId}/reopen
# Reabrir un hito
curl -sS -X PATCH "$BASE_URL/api/v1/milestones/${MILESTONE_ID}/reopen" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "reason": "La evidencia no incluye las pruebas del módulo de reportes."
}'

# verifyCertificate — GET /api/v1/certificates/verify/{qrCode}
# Verificar un certificado por QR
curl -sS -X GET "$BASE_URL/api/v1/certificates/verify/${QR_CODE}" \
  -H "Accept: application/json"

# getCertificate — GET /api/v1/certificates/{certificateId}
# Consultar un certificado por ID
curl -sS -X GET "$BASE_URL/api/v1/certificates/${CERTIFICATE_ID}" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# revokeCertificate — POST /api/v1/certificates/{certificateId}/revoke
# Revocar un certificado
curl -sS -X POST "$BASE_URL/api/v1/certificates/${CERTIFICATE_ID}/revoke" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "reason": "La evidencia del repositorio fue alterada después de la emisión."
}'

# listTalent — GET /api/v1/talent
# Catálogo de talento con certificados vigentes
curl -sS -X GET "$BASE_URL/api/v1/talent?page=1&limit=10&q=inventario&skill=Node.js&technology=React" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listMyProjects — GET /api/v1/me/projects
# Proyectos del usuario autenticado
curl -sS -X GET "$BASE_URL/api/v1/me/projects?page=1&limit=10&q=inventario&technology=React" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listMyApplications — GET /api/v1/me/applications
# Postulaciones del estudiante autenticado
curl -sS -X GET "$BASE_URL/api/v1/me/applications?page=1&limit=10" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listMyNotifications — GET /api/v1/me/notifications
# Notificaciones del usuario autenticado
curl -sS -X GET "$BASE_URL/api/v1/me/notifications?page=1&limit=10" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# verifyOrganization — PATCH /api/v1/admin/organizations/{organizationId}/verify
# Verificar o rechazar una organización
curl -sS -X PATCH "$BASE_URL/api/v1/admin/organizations/${ORGANIZATION_ID}/verify" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "status": "Verificado"
}'

# getMetrics — GET /api/v1/admin/metrics
# Métricas generales de la plataforma
curl -sS -X GET "$BASE_URL/api/v1/admin/metrics" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listAudit — GET /api/v1/admin/audit
# Registro de auditoría
curl -sS -X GET "$BASE_URL/api/v1/admin/audit?page=1&limit=10&action=CERTIFICATE_ISSUED&entity=certificate" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# rateExperience — POST /api/v1/projects/{projectId}/rating
# El estudiante califica la experiencia
curl -sS -X POST "$BASE_URL/api/v1/projects/${PROJECT_ID}/rating" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "score": 5,
  "comment": "La fundación siempre respondió rápido y me dio retroalimentación clara."
}'

# approveMilestone — PATCH /api/v1/milestones/{milestoneId}/approve
# Aprobar un hito en revisión
curl -sS -X PATCH "$BASE_URL/api/v1/milestones/${MILESTONE_ID}/approve" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# downloadCertificate — GET /api/v1/certificates/verify/{qrCode}/download
# Descargar el certificado (PDF o JSON)
curl -sS -X GET "$BASE_URL/api/v1/certificates/verify/${QR_CODE}/download?formato=pdf" \
  -H "Accept: application/json"

# getCertificateCommits — GET /api/v1/certificates/verify/{qrCode}/commits
# Últimos commits del repositorio certificado
curl -sS -X GET "$BASE_URL/api/v1/certificates/verify/${QR_CODE}/commits" \
  -H "Accept: application/json"

# markNotificationsRead — PATCH /api/v1/me/notifications/read
# Marcar mis notificaciones como leídas
curl -sS -X PATCH "$BASE_URL/api/v1/me/notifications/read" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# updateMyProfile — PATCH /api/v1/me/profile
# Editar mi perfil
curl -sS -X PATCH "$BASE_URL/api/v1/me/profile" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "name": "Ana María Restrepo",
  "university": "Universidad de Antioquia",
  "career": "Ingeniería de Sistemas",
  "semester": 8,
  "skills": [
    "React",
    "Node.js",
    "PostgreSQL"
  ],
  "bio": "Me gusta el desarrollo web",
  "location": "Medellín",
  "githubUrl": "https://github.com/ana",
  "availabilityHours": 12
}'

# changeMyPlan — PATCH /api/v1/me/plan
# Cambiar mi plan
curl -sS -X PATCH "$BASE_URL/api/v1/me/plan" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "plan": "Premium"
}'

# listMyCertificates — GET /api/v1/me/certificates
# Mis certificados
curl -sS -X GET "$BASE_URL/api/v1/me/certificates" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listMyRatings — GET /api/v1/me/ratings
# Calificaciones que recibió mi organización
curl -sS -X GET "$BASE_URL/api/v1/me/ratings" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listOrganizations — GET /api/v1/admin/organizations
# Listar organizaciones
curl -sS -X GET "$BASE_URL/api/v1/admin/organizations?status=Pendiente" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# listRecruiters — GET /api/v1/admin/recruiters
# Listar reclutadores
curl -sS -X GET "$BASE_URL/api/v1/admin/recruiters?status=Pendiente" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# verifyRecruiter — PATCH /api/v1/admin/recruiters/{recruiterId}/verify
# Verificar o rechazar un reclutador
curl -sS -X PATCH "$BASE_URL/api/v1/admin/recruiters/${RECRUITER_ID}/verify" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "status": "Verificado"
}'

# listAllCertificates — GET /api/v1/admin/certificates
# Listar todos los certificados (incluye revocados)
curl -sS -X GET "$BASE_URL/api/v1/admin/certificates?page=1&limit=10&q=inventario" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer $TOKEN"

# getQrImage — GET /api/v1/qr
# Generar un código QR en SVG
curl -sS -X GET "$BASE_URL/api/v1/qr?texto=http%3A%2F%2Flocalhost%3A3000%2Fverificar.html%3Fcodigo%3Dcert_5f2a9c7d4e1b8a6f3c0d9e2a7b4c1d8e" \
  -H "Accept: application/json"

# Total de operaciones: 53