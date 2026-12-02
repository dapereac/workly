# Workly — Del Aula al Mercado

Plataforma de voluntariado técnico que conecta a estudiantes de Ingeniería de Sistemas con fundaciones, microempresas y PYMES que necesitan soluciones tecnológicas. El estudiante trabaja en un reto real, entrega sus hitos con enlaces de GitHub, la organización lo evalúa y la plataforma le emite un certificado digital con firma y código QR que cualquier reclutador puede verificar.

Proyecto académico — Ingeniería de Sistemas.

## Estructura

```
del-aula-al-mercado/
├── backend/            API REST (Node.js + Express + TypeScript + PostgreSQL)
│   ├── src/            rutas, servicios, repositorios, dominio e integraciones
│   ├── db/migrations/  tablas de la base de datos (001 y 002)
│   ├── tests/          pruebas unitarias, de contrato, integración y aceptación
│   ├── openapi/        contrato OpenAPI (se ve en http://localhost:3000/docs)
│   └── curls.sh        un curl de ejemplo por cada endpoint
├── frontend/           páginas HTML, CSS y JavaScript
│   ├── index.html      página principal
│   ├── login.html      inicio de sesión y registro
│   ├── verificar.html  verificación pública de certificados (QR)
│   ├── estudiante/     panel del estudiante
│   ├── organizacion/   panel de la organización
│   ├── reclutador/     panel del reclutador
│   └── admin/          panel del administrador
└── docker-compose.yml  base de datos + aplicación con un solo comando
```

El backend también sirve el frontend, así que todo queda en **http://localhost:3000**.

## Cómo correrlo

### Opción 1: con Docker (lo más fácil)

```bash
docker compose up --build
```

Esto crea la base de datos, corre las migraciones, carga los datos de prueba y deja la app en http://localhost:3000.

### Opción 2: con Supabase (sin Docker)

Necesitas Node.js 20 o superior y un proyecto en Supabase.

1. En Supabase abre **SQL Editor → New query**, pega todo el archivo `backend/db/supabase.sql` y dale **Run**. Eso crea todas las tablas.
2. En Supabase dale al botón **Connect** (arriba), elige **Session pooler** y copia la conexión.
3. Abre `backend/.env` y pega esa conexión en `DATABASE_URL`, cambiando `[YOUR-PASSWORD]` por la contraseña de tu base de datos. Usa una contraseña solo con letras y números (si tiene `@`, `#` o `/` la conexión falla; la puedes cambiar en el mismo botón Connect). Las demás variables ya están listas.
4. En la terminal:

```bash
cd backend
npm install
npm run db:seed           # carga los datos de prueba
npm run dev               # arranca en http://localhost:3000
```

Si no pegas el SQL, `npm run db:seed` crea las tablas solo. Para borrar todo y volver a los datos de prueba: `npm run db:reset`.

## Cuentas de prueba

En la pantalla de inicio de sesión hay botones para llenarlas automáticamente.

| Rol | Correo | Contraseña |
|---|---|---|
| Estudiante | estudiante@udea.edu.co | Demo1234! |
| Estudiante Premium | carlos@udea.edu.co | Demo1234! |
| Organización verificada | org@del-aula.local | Demo1234! |
| Organización con plan Destacado | techsolutions@del-aula.local | Demo1234! |
| Organización sin verificar | laespiga@del-aula.local | Demo1234! |
| Reclutador verificado | reclutador@techcolombia.co | Demo1234! |
| Reclutador sin verificar | sofia@talentoandino.co | Demo1234! |
| Administrador | admin@del-aula.local | Admin1234! |

## Recorrido para la demostración

1. **Estudiante**: explora retos con filtros (categoría, nivel, tipo de organización, tecnología) y ve su % de match. Se postula con una propuesta de mínimo 20 caracteres.
2. **Organización**: publica un reto con hitos y fechas, revisa postulaciones y talento sugerido, acepta a un estudiante (el reto pasa a *En Proceso*).
3. **Estudiante**: en el panel de seguimiento pega el enlace de GitHub de cada hito y lo marca como completado. Ve la barra de progreso y el cronómetro de meses de experiencia.
4. **Organización**: revisa los hitos (puede pedir cambios con un comentario o aprobar), y cuando todos están completos registra la evaluación. Se emite el certificado.
5. **Estudiante**: descarga el certificado en PDF, comparte el enlace de verificación y califica la experiencia con la organización.
6. **Reclutador**: busca talento por habilidad o tecnología y verifica certificados escaneando el QR.
7. **Administrador**: verifica organizaciones y reclutadores, revoca certificados y revisa la auditoría.

## Qué del documento de diseño está implementado

| Requisito del documento | Dónde está |
|---|---|
| Registro y roles (Estudiante, Organización, Reclutador, Administrador) | `login.html`, `backend/src/services/authService.ts` |
| Contraseñas con Argon2id, JWT de 15 min y refresh de 7 días | `backend/src/auth/` |
| Bloqueo temporal tras 5 intentos fallidos | `authService.login` (15 minutos) |
| Verificación de organizaciones antes de publicar | `admin/cuentas.html`, `projectService.publish` |
| Reclutador solo ve talento con cuenta verificada | `certificateService.listTalent` |
| Publicación de retos con tecnologías, hitos y fechas | `organizacion/publicar.html` |
| Catálogo con búsqueda y filtros | `estudiante/retos.html`, `GET /projects` |
| Emparejamiento por habilidades (75 % con 3 de 4) y desempate por disponibilidad | `backend/src/domain/matching.ts` |
| Postulación con propuesta motivacional (mínimo 20 caracteres) | `estudiante/reto.html` |
| Seguimiento de hitos con evidencia en GitHub y cronómetro de experiencia | `estudiante/proyecto.html` |
| Revisión de hitos por la organización (reabrir con comentario o aprobar) | `organizacion/proyecto.html` |
| Evaluación final (1 a 5) y emisión automática del certificado | `evaluationService.evaluate` |
| El estudiante califica la experiencia | `POST /projects/:id/rating` |
| Certificado con hash SHA-256, firma digital, QR y PDF | `certificateService`, `integrations/certificadoFactory.ts` |
| Verificación pública y revocación | `verificar.html`, `admin/certificados.html` |
| Notificaciones (y correo opcional con SMTP) | campana del panel, `integrations/emailObserver.ts` |
| Panel administrativo, métricas y auditoría | `admin/` |
| Patrones GoF: Factory, Facade, Strategy y Observer | `CertificadoFactory`, `GitHubFacade`, `MatchingPorHabilidadesStrategy` / `MatchingPorDisponibilidadStrategy`, `EmailObserver` |
| Planes (Gratuito / Premium / Destacado) | `estudiante/perfil.html#plan`, `organizacion/planes.html` |

Los pagos reales están fuera del alcance (así lo dice el documento), por eso la activación de planes es de prueba.

## Variables importantes del `.env`

| Variable | Para qué sirve |
|---|---|
| `DATABASE_URL` | Conexión a Supabase (Connect → Session pooler) o a PostgreSQL local. Es la única que tienes que llenar |
| `JWT_SECRET` y `CERT_SIGNING_SECRET` | Claves secretas inventadas para los tokens y la firma de certificados (ya vienen generadas en el `.env`) |
| `CERT_PUBLIC_BASE_URL` | Página a la que lleva el QR del certificado |
| `GITHUB_VALIDATION` | `true` revisa en GitHub que el repositorio exista al entregar un hito |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Opcionales, para enviar las notificaciones por correo |

## Pruebas

```bash
cd backend
npm test                  # unitarias y de contrato
npm run test:integration  # integración y aceptación (usa Docker con Testcontainers)
```

Si no tienes Docker, puedes correr las de integración contra una base de datos de pruebas vacía:

```bash
TEST_DATABASE_URL=postgres://usuario:clave@localhost:5432/del_aula_test npm run test:integration
```

La documentación de la API está en http://localhost:3000/docs.
