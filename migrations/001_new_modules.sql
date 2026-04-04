-- ================================================
-- DEN — Миграция 001: Новые модули
-- Доставки, токен-система, профили поставщиков,
-- рейтинги, чат, прогнозы спроса
-- Идемпотентная миграция (IF NOT EXISTS / IF NOT EXISTS)
-- ================================================

-- ─── 1. Доставки курьеров ───────────────────────

CREATE TABLE IF NOT EXISTS deliveries (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  courier_id INT REFERENCES users(id) ON DELETE SET NULL,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  pickup_photo TEXT,            -- URL фото при получении заказа
  delivery_photo TEXT,          -- URL фото при доставке заказа
  comment TEXT,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 2. Токен-система финансов ──────────────────

CREATE TABLE IF NOT EXISTS token_transactions (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL
    CHECK (type IN ('topup', 'payment', 'refund', 'payout')),
  amount DECIMAL(12,2) NOT NULL,
  balance_after DECIMAL(12,2) NOT NULL,
  description TEXT,
  reference_type TEXT            -- тип связанной сущности: order, supplier_order, delivery
    CHECK (reference_type IS NULL OR reference_type IN ('order', 'supplier_order', 'delivery')),
  reference_id INT,             -- ID связанной сущности
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 3. Текущий баланс токенов ──────────────────

CREATE TABLE IF NOT EXISTS token_balances (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE UNIQUE,
  balance DECIMAL(12,2) DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 4. Профили поставщиков (связь с users) ─────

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

-- ─── 5. Рейтинги поставщиков ────────────────────

CREATE TABLE IF NOT EXISTS supplier_ratings (
  id SERIAL PRIMARY KEY,
  supplier_id INT REFERENCES suppliers(id) ON DELETE CASCADE,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  order_id INT REFERENCES supplier_orders(id) ON DELETE SET NULL,
  score INT NOT NULL CHECK (score >= 1 AND score <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 6. Чат между кухней и поставщиком ──────────

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender_id INT REFERENCES users(id) ON DELETE SET NULL,
  receiver_id INT REFERENCES users(id) ON DELETE SET NULL,
  kitchen_id INT,               -- ID кухни (контекст чата)
  supplier_id INT,              -- ID поставщика (контекст чата)
  text TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 7. Прогнозы спроса ─────────────────────────

CREATE TABLE IF NOT EXISTS demand_forecasts (
  id SERIAL PRIMARY KEY,
  kitchen_id INT REFERENCES kitchen(id) ON DELETE CASCADE,
  dish_id INT REFERENCES dishes(id) ON DELETE CASCADE,
  forecast_date DATE NOT NULL,
  predicted_quantity INT NOT NULL,
  confidence DECIMAL(5,2),      -- процент уверенности прогноза
  actual_quantity INT,           -- фактическое количество (заполняется позже)
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ─── 8. Добавление kitchen_id в существующие таблицы ──

-- Таблицы inventory, orders, recipes, dishes, supplier_orders, incidents
-- не имели kitchen_id в исходной схеме — добавляем для мультитенантности

ALTER TABLE inventory
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE dishes
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE supplier_orders
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE incidents
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

ALTER TABLE analytics_data
  ADD COLUMN IF NOT EXISTS kitchen_id INT REFERENCES kitchen(id);

-- ─── 9. Поля доставки в таблице orders ──────────

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_address TEXT;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;

-- ─── Индексы для производительности ─────────────

-- Доставки: поиск по курьеру и статусу
CREATE INDEX IF NOT EXISTS idx_deliveries_courier_id ON deliveries(courier_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_kitchen_id ON deliveries(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);

-- Токен-транзакции: история по кухне
CREATE INDEX IF NOT EXISTS idx_token_transactions_kitchen_id ON token_transactions(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_token_transactions_created_at ON token_transactions(created_at);

-- Рейтинги поставщиков: агрегация по поставщику
CREATE INDEX IF NOT EXISTS idx_supplier_ratings_supplier_id ON supplier_ratings(supplier_id);

-- Чат: быстрая загрузка сообщений
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_read ON messages(read) WHERE read = false;

-- Прогнозы: поиск по кухне и дате
CREATE INDEX IF NOT EXISTS idx_demand_forecasts_kitchen_date ON demand_forecasts(kitchen_id, forecast_date);

-- Мультитенантность: kitchen_id в существующих таблицах
CREATE INDEX IF NOT EXISTS idx_inventory_kitchen_id ON inventory(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_orders_kitchen_id ON orders(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_recipes_kitchen_id ON recipes(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_dishes_kitchen_id ON dishes(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_supplier_orders_kitchen_id ON supplier_orders(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_incidents_kitchen_id ON incidents(kitchen_id);
CREATE INDEX IF NOT EXISTS idx_analytics_data_kitchen_id ON analytics_data(kitchen_id);
