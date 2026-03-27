import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';

let pool: Pool;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: DATABASE_URL });
  }
  return pool;
}

export async function createTables() {
  const p = getPool();
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      kitchen_id INT,
      onboarding_completed BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS invite_codes (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      kitchen_id INT NOT NULL,
      role TEXT NOT NULL DEFAULT 'cook',
      created_by INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      used_by INT REFERENCES users(id),
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS kitchen (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL DEFAULT 'Моя кухня',
      address TEXT NOT NULL DEFAULT 'г. Астана, ул. Кенесары, 40',
      lat DOUBLE PRECISION DEFAULT 51.1694,
      lng DOUBLE PRECISION DEFAULT 71.4491,
      activity_type TEXT,
      cuisine_types JSONB DEFAULT '[]',
      planogram_loaded BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS storage_zones (
        id SERIAL PRIMARY KEY,
        kitchen_id INT NOT NULL REFERENCES kitchen(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#3B82F6',
        border_color TEXT NOT NULL DEFAULT '#2563EB',
        sort_order INT DEFAULT 0,
        camera_id TEXT,
        camera_url TEXT,
        scale_id TEXT,
        scale_unit TEXT DEFAULT 'кг',
        last_weight DOUBLE PRECISION,
        last_item_count INT,
        last_sync_at TIMESTAMPTZ,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now()
      );

    CREATE TABLE IF NOT EXISTS suppliers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT,
      delivery_days INT DEFAULT 1,
      categories JSONB DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      zone TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      unit TEXT NOT NULL DEFAULT 'кг',
      min_stock DOUBLE PRECISION DEFAULT 0,
      days_left DOUBLE PRECISION,
      status TEXT,
      supplier TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS supplier_orders (
      id SERIAL PRIMARY KEY,
      supplier TEXT NOT NULL,
      items TEXT NOT NULL,
      delivery_date TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'Ожидаем подтверждения',
      timing_status TEXT NOT NULL DEFAULT 'ожидаем',
      route TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      cost INT,
      price INT,
      cook_time INT DEFAULT 25,
      margin DOUBLE PRECISION,
      image_url TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS catalog_recipes (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      cuisine TEXT,
      cost INT,
      price INT,
      margin DOUBLE PRECISION,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS dishes (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price INT NOT NULL,
      category TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT NOT NULL,
      table_info TEXT DEFAULT 'Доставка',
      items JSONB NOT NULL DEFAULT '[]',
      total INT NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Новый',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      severity TEXT NOT NULL,
      order_number TEXT,
      status TEXT NOT NULL DEFAULT 'Активный',
      type TEXT,
      date TEXT,
      time TEXT,
      timeline JSONB DEFAULT '[]',
      ai_cause TEXT,
      ai_recommendation TEXT,
      ai_policy TEXT,
      ai_data TEXT,
      resolution TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS analytics_data (
      id SERIAL PRIMARY KEY,
      data JSONB NOT NULL,
      period TEXT DEFAULT 'weekly',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id SERIAL PRIMARY KEY,
      recipe_id INT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      unit TEXT NOT NULL DEFAULT 'г',
      cost DOUBLE PRECISION DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);
}
