-- Base de datos completa de Workly (Del Aula al Mercado)
-- Pégalo en Supabase > SQL Editor > New query y dale Run una sola vez.

-- 001_init.sql
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('Estudiante', 'Organizacion', 'Reclutador', 'Administrador')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE student_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  university text NOT NULL,
  career text NOT NULL,
  semester integer NOT NULL CHECK (semester BETWEEN 1 AND 12),
  skills text[] NOT NULL DEFAULT '{}',
  subscription_level text NOT NULL DEFAULT 'Gratuito'
);

CREATE TABLE organization_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nit text NOT NULL UNIQUE,
  sector text NOT NULL,
  organization_type text NOT NULL CHECK (organization_type IN ('Microempresa', 'Fundación', 'PYME', 'Otro')),
  subscription_level text NOT NULL DEFAULT 'Gratuito',
  verification_status text NOT NULL DEFAULT 'Pendiente'
    CHECK (verification_status IN ('Pendiente', 'Verificado', 'Rechazado')),
  verified_at timestamptz,
  verified_by uuid REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE recruiter_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company text NOT NULL,
  position text NOT NULL
);

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_student_id uuid REFERENCES users(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL,
  technologies text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'Borrador'
    CHECK (status IN ('Borrador', 'Publicado', 'En Proceso', 'Finalizado', 'Cancelado')),
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  description text NOT NULL,
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'En Revisión', 'Completado')),
  evidence_url text,
  completed_at timestamptz,
  completed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, order_index)
);

CREATE TABLE applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'Aceptada', 'Rechazada', 'Retirada')),
  matching_score numeric(5, 2) NOT NULL DEFAULT 0 CHECK (matching_score BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, student_id)
);

CREATE TABLE evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment text NOT NULL,
  evaluator_type text NOT NULL DEFAULT 'Organización',
  role text NOT NULL,
  repository_url text NOT NULL,
  deployment_url text,
  experience_months integer NOT NULL CHECK (experience_months BETWEEN 0 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL,
  repository_url text NOT NULL,
  deployment_url text,
  experience_months integer NOT NULL,
  qr_code text NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  hash text NOT NULL UNIQUE,
  signature text NOT NULL,
  status text NOT NULL DEFAULT 'Vigente' CHECK (status IN ('Vigente', 'Revocado')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revocation_reason text
);

CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'Enviado', 'Fallido')),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX projects_status_idx ON projects (status);
CREATE INDEX projects_organization_idx ON projects (organization_id);
CREATE INDEX projects_assigned_student_idx ON projects (assigned_student_id);
CREATE INDEX projects_technologies_idx ON projects USING GIN (technologies);
CREATE INDEX projects_title_lower_idx ON projects (lower(title));

CREATE INDEX applications_project_idx ON applications (project_id);
CREATE INDEX applications_student_idx ON applications (student_id);

CREATE INDEX milestones_project_idx ON milestones (project_id);

CREATE INDEX certificates_student_idx ON certificates (student_id);
CREATE INDEX certificates_status_idx ON certificates (status);

CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_expires_idx ON refresh_tokens (expires_at);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_status_idx ON notifications (status);

CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_id);
CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id);

-- 002_mejoras.sql
ALTER TABLE users
  ADD COLUMN failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN locked_until timestamptz;

ALTER TABLE student_profiles
  ADD COLUMN bio text,
  ADD COLUMN location text,
  ADD COLUMN github_url text,
  ADD COLUMN linkedin_url text,
  ADD COLUMN portfolio_url text,
  ADD COLUMN availability_hours integer NOT NULL DEFAULT 10 CHECK (availability_hours BETWEEN 1 AND 60);

ALTER TABLE organization_profiles
  ADD COLUMN description text,
  ADD COLUMN website text,
  ADD COLUMN location text;

ALTER TABLE recruiter_profiles
  ADD COLUMN verification_status text NOT NULL DEFAULT 'Pendiente'
    CHECK (verification_status IN ('Pendiente', 'Verificado', 'Rechazado')),
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN verified_by uuid REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE projects
  ADD COLUMN category text NOT NULL DEFAULT 'Desarrollo Web'
    CHECK (category IN ('Desarrollo Web', 'Datos', 'Diseño UI/UX', 'Automatización', 'Móvil')),
  ADD COLUMN modality text NOT NULL DEFAULT 'Remoto'
    CHECK (modality IN ('Remoto', 'Híbrido', 'Presencial')),
  ADD COLUMN difficulty text NOT NULL DEFAULT 'Intermedio'
    CHECK (difficulty IN ('Principiante', 'Intermedio', 'Avanzado')),
  ADD COLUMN payment integer CHECK (payment IS NULL OR payment >= 0),
  ADD COLUMN started_at timestamptz;

ALTER TABLE milestones
  ADD COLUMN review_comment text;

ALTER TABLE notifications
  ADD COLUMN read_at timestamptz;

CREATE TABLE experience_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX projects_category_idx ON projects (category);
CREATE INDEX projects_difficulty_idx ON projects (difficulty);
CREATE INDEX experience_ratings_org_idx ON experience_ratings (organization_id);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- 003_seguridad_supabase.sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE recruiter_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE experience_ratings ENABLE ROW LEVEL SECURITY;

-- Le avisa al backend que estas tablas ya están creadas
CREATE TABLE IF NOT EXISTS schema_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;

INSERT INTO schema_migrations (name) VALUES
  ('001_init.sql'),
  ('002_mejoras.sql'),
  ('003_seguridad_supabase.sql')
ON CONFLICT (name) DO NOTHING;
