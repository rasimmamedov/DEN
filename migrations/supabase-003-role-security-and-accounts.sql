-- ================================================
-- DEN — Supabase Migration 003: Role security
-- Добавление kitchen_id, индексов, новых таблиц
-- Run this in Supabase SQL Editor BEFORE seed script
-- ================================================

-- ─── 1. kitchen_id на существующих таблицах ─────

ALTER TABLE inventory ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE dishes ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE supplier_orders ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);
ALTER TABLE analytics_data ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

-- Поля доставки в orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_address TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;

-- ─── 2. Индексы для мультитенантности ───────────

CREATE INDEX IF NOT EXISTS idx_inventory_kitchen_id ON inventory(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_orders_kitchen_id ON orders(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_recipes_kitchen_id ON recipes(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_dishes_kitchen_id ON dishes(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_supplier_orders_kitchen_id ON supplier_orders(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_incidents_kitchen_id ON incidents(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_analytics_data_kitchen_id ON analytics_data(kitchen_id);

-- ─── 3. Новые таблицы (идемпотентно) ───────────

CREATE TABLE IF NOT EXISTS deliveries (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  courier_id INT REFERENCES users(id) ON DELETE SET NULL,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  pickup_photo TEXT,
  delivery_photo TEXT,
  comment TEXT,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS token_transactions (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('topup', 'payment', 'refund', 'payout')),
  amount DECIMAL(12,2) NOT NULL,
  balance_after DECIMAL(12,2) NOT NULL,
  description TEXT,
  reference_type TEXT CHECK (reference_type IS NULL OR reference_type IN ('order', 'supplier_order', 'delivery')),
  reference_id INT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS token_balances (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE UNIQUE,
  balance DECIMAL(12,2) DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supplier_profiles (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  supplier_id INT REFERENCES suppliers(id) ON DELETE SET NULL,
  company_name TEXT,
  rating DECIMAL(3,2) DEFAULT 5.00,
  total_orders INT DEFAULT 0,
  total_revenue DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supplier_ratings (
  id SERIAL PRIMARY KEY,
  supplier_id INT REFERENCES suppliers(id) ON DELETE CASCADE,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  order_id INT REFERENCES supplier_orders(id) ON DELETE SET NULL,
  score INT NOT NULL CHECK (score >= 1 AND score <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender_id INT REFERENCES users(id) ON DELETE SET NULL,
  receiver_id INT REFERENCES users(id) ON DELETE SET NULL,
  kitchen_id INT,
  supplier_id INT,
  text TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS demand_forecasts (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  dish_id INT REFERENCES dishes(id) ON DELETE CASCADE,
  forecast_date DATE NOT NULL,
  predicted_quantity INT NOT NULL,
  confidence DECIMAL(5,2),
  actual_quantity INT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS super_admins (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Индексы новых таблиц
CREATE INDEX IF NOT EXISTS idx_deliveries_courier_id ON deliveries(courier_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_kitchen_id ON deliveries(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);
CREATE INDEX IF NOT EXISTS idx_token_transactions_kitchen_id ON token_transactions(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_token_transactions_created_at ON token_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_ratings_supplier_id ON supplier_ratings(supplier_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_read ON messages(read) WHERE read = false;
CREATE INDEX IF NOT EXISTS idx_demand_forecasts_kitchen_date ON demand_forecasts(kitchen_id, forecast_date);

-- ─── 4. Привязка kitchen_id к данным ────────────

UPDATE inventory SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE orders SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE recipes SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE dishes SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE supplier_orders SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE incidents SET kitchen_id = 1 WHERE kitchen_id IS NULL;
UPDATE analytics_data SET kitchen_id = 1 WHERE kitchen_id IS NULL;

-- ─── 5. Добавить адреса доставки ────────────────

UPDATE orders
SET delivery_address = 'ул. Кенесары 40, Астана',
    delivery_lat = 51.1694,
    delivery_lng = 71.4491
WHERE delivery_address IS NULL;

-- ================================================
-- ПОСЛЕ этой миграции запустите seed-скрипт:
--   DATABASE_URL="your_supabase_url" npx tsx scripts/seed-supabase.ts
-- Он создаст тестовые аккаунты с правильными хешами паролей
-- ================================================
