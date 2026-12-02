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
