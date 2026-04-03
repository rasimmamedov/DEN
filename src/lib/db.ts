import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';

const pool = new Pool({
  connectionString,
  ssl: connectionString.includes('supabase') ? { rejectUnauthorized: false } : undefined,
});

export async function query(text: string, params?: any[]) {
  return pool.query(text, params);
}

export async function queryRows<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const result = await pool.query(text, params);
  return (result.rows[0] as T) ?? null;
}

export default pool;
