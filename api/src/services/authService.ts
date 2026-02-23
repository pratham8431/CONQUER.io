import bcrypt from 'bcryptjs';
import type { Pool } from 'pg';
import type { User } from '@conquer/shared';

// Random palette of territory colors assigned at registration
const COLORS = [
  '#FF4500', '#FF6B35', '#FFD700', '#00C853', '#00BCD4',
  '#2979FF', '#AA00FF', '#F50057', '#FF6D00', '#76FF03',
];

function randomColor(): string {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

export async function registerUser(
  db: Pool,
  handle: string,
  email: string,
  password: string
): Promise<User> {
  const passwordHash = await bcrypt.hash(password, 12);
  const color = randomColor();

  const result = await db.query<User & { created_at: string }>(
    `INSERT INTO users (handle, email, password_hash, color)
     VALUES ($1, $2, $3, $4)
     RETURNING id, handle, color, created_at`,
    [handle, email, passwordHash, color]
  );

  const row = result.rows[0];
  return { id: row.id, handle: row.handle, color: row.color, createdAt: row.created_at };
}

export async function loginUser(
  db: Pool,
  email: string,
  password: string
): Promise<User | null> {
  const result = await db.query<{
    id: string;
    handle: string;
    color: string;
    password_hash: string;
    created_at: string;
  }>(
    'SELECT id, handle, color, password_hash, created_at FROM users WHERE email = $1',
    [email]
  );

  if (!result.rows[0]) return null;
  const row = result.rows[0];
  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) return null;

  return { id: row.id, handle: row.handle, color: row.color, createdAt: row.created_at };
}
