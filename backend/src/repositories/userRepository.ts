import type { Pool, PoolClient } from "pg";
import { withTransaction } from "../db/pool";
import type { Role, VerificationStatus } from "../types";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  failedAttempts: number;
  lockedUntil: Date | null;
}

export interface StudentProfile {
  university: string;
  career: string;
  semester: number;
  skills: string[];
  subscriptionLevel: string;
  bio: string | null;
  location: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  availabilityHours: number;
}

export interface OrganizationProfile {
  nit: string;
  sector: string;
  organizationType: string;
  subscriptionLevel: string;
  verificationStatus: VerificationStatus;
  verifiedAt: Date | null;
  description: string | null;
  website: string | null;
  location: string | null;
}

export interface RecruiterProfile {
  company: string;
  position: string;
  verificationStatus: VerificationStatus;
  verifiedAt: Date | null;
}

export type Profile = StudentProfile | OrganizationProfile | RecruiterProfile | null;

export interface UserProfile extends UserRecord {
  profile: Profile;
}

export interface StudentWithProfile extends UserRecord {
  profile: StudentProfile;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: Date;
  failed_attempts: number;
  locked_until: Date | null;
}

interface ProfileRow extends UserRow {
  university: string | null;
  career: string | null;
  semester: number | null;
  skills: string[] | null;
  student_subscription: string | null;
  bio: string | null;
  student_location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  availability_hours: number | null;
  nit: string | null;
  sector: string | null;
  organization_type: string | null;
  organization_subscription: string | null;
  verification_status: VerificationStatus | null;
  verified_at: Date | null;
  description: string | null;
  website: string | null;
  organization_location: string | null;
  company: string | null;
  position: string | null;
  recruiter_status: VerificationStatus | null;
  recruiter_verified_at: Date | null;
}

const PROFILE_SELECT = `
  SELECT u.*,
         sp.university, sp.career, sp.semester, sp.skills,
         sp.subscription_level AS student_subscription,
         sp.bio, sp.location AS student_location, sp.github_url, sp.linkedin_url,
         sp.portfolio_url, sp.availability_hours,
         op.nit, op.sector, op.organization_type,
         op.subscription_level AS organization_subscription,
         op.verification_status, op.verified_at,
         op.description, op.website, op.location AS organization_location,
         rp.company, rp.position,
         rp.verification_status AS recruiter_status, rp.verified_at AS recruiter_verified_at
    FROM users u
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN organization_profiles op ON op.user_id = u.id
    LEFT JOIN recruiter_profiles rp ON rp.user_id = u.id
`;

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    failedAttempts: row.failed_attempts ?? 0,
    lockedUntil: row.locked_until ?? null
  };
}

function mapProfile(row: ProfileRow): Profile {
  switch (row.role) {
    case "Estudiante":
      if (!row.university) return null;
      return {
        university: row.university,
        career: row.career ?? "",
        semester: row.semester ?? 1,
        skills: row.skills ?? [],
        subscriptionLevel: row.student_subscription ?? "Gratuito",
        bio: row.bio,
        location: row.student_location,
        githubUrl: row.github_url,
        linkedinUrl: row.linkedin_url,
        portfolioUrl: row.portfolio_url,
        availabilityHours: row.availability_hours ?? 10
      };
    case "Organizacion":
      if (!row.nit) return null;
      return {
        nit: row.nit,
        sector: row.sector ?? "",
        organizationType: row.organization_type ?? "Otro",
        subscriptionLevel: row.organization_subscription ?? "Gratuito",
        verificationStatus: row.verification_status ?? "Pendiente",
        verifiedAt: row.verified_at,
        description: row.description,
        website: row.website,
        location: row.organization_location
      };
    case "Reclutador":
      if (!row.company) return null;
      return {
        company: row.company,
        position: row.position ?? "",
        verificationStatus: row.recruiter_status ?? "Pendiente",
        verifiedAt: row.recruiter_verified_at
      };
    default:
      return null;
  }
}

export interface CreateStudentInput {
  name: string;
  email: string;
  passwordHash: string;
  university: string;
  career: string;
  semester: number;
  skills: string[];
}

export interface CreateOrganizationInput {
  name: string;
  email: string;
  passwordHash: string;
  nit: string;
  sector: string;
  organizationType: string;
}

export interface CreateRecruiterInput {
  name: string;
  email: string;
  passwordHash: string;
  company: string;
  position: string;
  verified?: boolean;
}

export class UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const result = await this.pool.query<UserRow>(
      "SELECT * FROM users WHERE lower(email) = lower($1)",
      [email]
    );
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const result = await this.pool.query<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async getProfileById(id: string): Promise<UserProfile | null> {
    const result = await this.pool.query<ProfileRow>(`${PROFILE_SELECT} WHERE u.id = $1`, [id]);
    const row = result.rows[0];
    if (!row) return null;
    return { ...mapUser(row), profile: mapProfile(row) };
  }

  async createStudent(input: CreateStudentInput): Promise<UserRecord> {
    return withTransaction(this.pool, async (client) => {
      const user = await this.insertUser(client, {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: "Estudiante"
      });
      await client.query(
        `INSERT INTO student_profiles (user_id, university, career, semester, skills)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, input.university, input.career, input.semester, input.skills]
      );
      return user;
    });
  }

  async createOrganization(input: CreateOrganizationInput): Promise<UserRecord> {
    return withTransaction(this.pool, async (client) => {
      const user = await this.insertUser(client, {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: "Organizacion"
      });
      await client.query(
        `INSERT INTO organization_profiles (user_id, nit, sector, organization_type)
         VALUES ($1, $2, $3, $4)`,
        [user.id, input.nit, input.sector, input.organizationType]
      );
      return user;
    });
  }

  async createRecruiter(input: CreateRecruiterInput): Promise<UserRecord> {
    return withTransaction(this.pool, async (client) => {
      const user = await this.insertUser(client, {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: "Reclutador"
      });
      await client.query(
        `INSERT INTO recruiter_profiles (user_id, company, position, verification_status)
         VALUES ($1, $2, $3, $4)`,
        [user.id, input.company, input.position, input.verified ? "Verificado" : "Pendiente"]
      );
      return user;
    });
  }

  async createAdmin(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    return this.insertUser(this.pool, {
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: "Administrador"
    });
  }

  async listStudents(): Promise<StudentWithProfile[]> {
    const result = await this.pool.query<ProfileRow>(
      `${PROFILE_SELECT} WHERE u.role = 'Estudiante' AND sp.user_id IS NOT NULL ORDER BY u.name ASC`
    );
    return result.rows.map((row) => ({
      ...mapUser(row),
      profile: mapProfile(row) as StudentProfile
    }));
  }

  async verifyOrganization(
    organizationId: string,
    status: Exclude<VerificationStatus, "Pendiente">,
    verifiedBy: string
  ): Promise<OrganizationProfile | null> {
    const result = await this.pool.query(
      `UPDATE organization_profiles
          SET verification_status = $2,
              verified_at = CASE WHEN $2 = 'Verificado' THEN now() ELSE NULL END,
              verified_by = $3
        WHERE user_id = $1
        RETURNING *`,
      [organizationId, status, verifiedBy]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      nit: row.nit,
      sector: row.sector,
      organizationType: row.organization_type,
      subscriptionLevel: row.subscription_level,
      verificationStatus: row.verification_status,
      verifiedAt: row.verified_at,
      description: row.description,
      website: row.website,
      location: row.location
    };
  }

  async verifyRecruiter(
    recruiterId: string,
    status: Exclude<VerificationStatus, "Pendiente">,
    verifiedBy: string
  ): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE recruiter_profiles
          SET verification_status = $2,
              verified_at = CASE WHEN $2 = 'Verificado' THEN now() ELSE NULL END,
              verified_by = $3
        WHERE user_id = $1`,
      [recruiterId, status, verifiedBy]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async listByRole(role: Role, status?: VerificationStatus): Promise<UserProfile[]> {
    const params: unknown[] = [role];
    let filter = "";
    if (status) {
      params.push(status);
      filter =
        role === "Organizacion"
          ? " AND op.verification_status = $2"
          : " AND rp.verification_status = $2";
    }
    const result = await this.pool.query<ProfileRow>(
      `${PROFILE_SELECT} WHERE u.role = $1${filter} ORDER BY u.created_at DESC`,
      params
    );
    return result.rows.map((row) => ({ ...mapUser(row), profile: mapProfile(row) }));
  }

  async updateName(id: string, name: string): Promise<void> {
    await this.pool.query("UPDATE users SET name = $2 WHERE id = $1", [id, name.trim()]);
  }

  async updateStudentProfile(id: string, input: {
    university: string;
    career: string;
    semester: number;
    skills: string[];
    bio?: string | null;
    location?: string | null;
    githubUrl?: string | null;
    linkedinUrl?: string | null;
    portfolioUrl?: string | null;
    availabilityHours: number;
  }): Promise<void> {
    await this.pool.query(
      `UPDATE student_profiles
          SET university = $2, career = $3, semester = $4, skills = $5, bio = $6,
              location = $7, github_url = $8, linkedin_url = $9, portfolio_url = $10,
              availability_hours = $11
        WHERE user_id = $1`,
      [
        id, input.university, input.career, input.semester, input.skills,
        input.bio ?? null, input.location ?? null, input.githubUrl ?? null,
        input.linkedinUrl ?? null, input.portfolioUrl ?? null, input.availabilityHours
      ]
    );
  }

  async updateOrganizationProfile(id: string, input: {
    sector: string;
    organizationType: string;
    description?: string | null;
    website?: string | null;
    location?: string | null;
  }): Promise<void> {
    await this.pool.query(
      `UPDATE organization_profiles
          SET sector = $2, organization_type = $3, description = $4, website = $5, location = $6
        WHERE user_id = $1`,
      [id, input.sector, input.organizationType, input.description ?? null, input.website ?? null, input.location ?? null]
    );
  }

  async updateRecruiterProfile(id: string, input: { company: string; position: string }): Promise<void> {
    await this.pool.query(
      "UPDATE recruiter_profiles SET company = $2, position = $3 WHERE user_id = $1",
      [id, input.company, input.position]
    );
  }

  async setPlan(id: string, role: Role, plan: string): Promise<void> {
    const table = role === "Estudiante" ? "student_profiles" : "organization_profiles";
    await this.pool.query(`UPDATE ${table} SET subscription_level = $2 WHERE user_id = $1`, [id, plan]);
  }

  async registerFailedLogin(id: string, maxAttempts: number, lockMinutes: number): Promise<UserRecord> {
    const result = await this.pool.query<UserRow>(
      `UPDATE users
          SET failed_attempts = CASE WHEN failed_attempts + 1 >= $2 THEN 0 ELSE failed_attempts + 1 END,
              locked_until = CASE WHEN failed_attempts + 1 >= $2
                                  THEN now() + make_interval(mins => $3) ELSE locked_until END
        WHERE id = $1
        RETURNING *`,
      [id, maxAttempts, lockMinutes]
    );
    return mapUser(result.rows[0]);
  }

  async resetFailedLogins(id: string): Promise<void> {
    await this.pool.query(
      "UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = $1",
      [id]
    );
  }

  async countByRole(): Promise<Record<string, number>> {
    const result = await this.pool.query<{ role: Role; total: string }>(
      "SELECT role, count(*)::text AS total FROM users GROUP BY role"
    );
    return Object.fromEntries(result.rows.map((row) => [row.role, Number(row.total)]));
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ total: string }>("SELECT count(*)::text AS total FROM users");
    return Number(result.rows[0]?.total ?? 0);
  }

  async countAdmins(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM users WHERE role = 'Administrador'"
    );
    return Number(result.rows[0]?.total ?? 0);
  }

  private async insertUser(
    client: Pool | PoolClient,
    input: {
      name: string;
      email: string;
      passwordHash: string;
      role: Role;
    }
  ): Promise<UserRecord> {
    const result = await client.query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, lower($2), $3, $4)
       RETURNING *`,
      [input.name.trim(), input.email.trim(), input.passwordHash, input.role]
    );
    return mapUser(result.rows[0]);
  }
}
