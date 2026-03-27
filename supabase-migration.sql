-- ================================================
-- DEN (Digital Eating Dashboard) — Full Migration
-- Run this in Supabase SQL Editor
-- ================================================

-- ─── Tables ──────────────────────────────────────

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

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  kitchen_id INT,
  onboarding_completed BOOLEAN DEFAULT false,
  permissions JSONB DEFAULT '{}',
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
  weight TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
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

CREATE TABLE IF NOT EXISTS catalog_recipes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  cuisine TEXT,
  category TEXT,
  cost INT,
  price INT,
  margin DOUBLE PRECISION,
  cook_time INT DEFAULT 25,
  image_url TEXT DEFAULT '',
  weight TEXT DEFAULT '',
  ingredients JSONB DEFAULT '[]',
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

-- ─── Seed Data ───────────────────────────────────

-- Kitchen
INSERT INTO kitchen (address, lat, lng, activity_type, cuisine_types, planogram_loaded)
SELECT 'г. Астана, ул. Кенесары 40', 51.1694, 71.4491, 'dark_kitchen', '["Казахская","Европейская"]'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM kitchen LIMIT 1);

-- Suppliers
INSERT INTO suppliers (name, city, delivery_days, categories)
SELECT * FROM (VALUES
  ('КазМясо', 'Караганда', 2, '["Мясо"]'::jsonb),
  ('Рыба KZ', 'Алматы', 3, '["Рыба","Морепродукты"]'::jsonb),
  ('Молочный Двор', 'Костанай', 4, '["Молочные"]'::jsonb),
  ('Фермерский Сад', 'Астана', 1, '["Овощи","Фрукты"]'::jsonb),
  ('Мясной Базар', 'Астана', 1, '["Мясо"]'::jsonb),
  ('Хлебная Лавка', 'Астана', 1, '["Хлеб","Выпечка"]'::jsonb),
  ('БакалеяПлюс', 'Астана', 2, '["Бакалея","Специи"]'::jsonb)
) AS v(name, city, delivery_days, categories)
WHERE NOT EXISTS (SELECT 1 FROM suppliers LIMIT 1);

-- Inventory
INSERT INTO inventory (name, zone, amount, unit, min_stock, days_left, status, supplier)
SELECT * FROM (VALUES
  ('Говядина', 'Мясо', 25.0, 'кг', 10.0, 5.0, 'В наличии', 'КазМясо'),
  ('Баранина', 'Мясо', 8.0, 'кг', 10.0, 3.0, 'Мало', 'КазМясо'),
  ('Курица', 'Мясо', 30.0, 'кг', 15.0, 4.0, 'В наличии', 'Мясной Базар'),
  ('Мука', 'Бакалея', 50.0, 'кг', 20.0, 30.0, 'В наличии', 'БакалеяПлюс'),
  ('Рис', 'Бакалея', 3.0, 'кг', 10.0, 2.0, 'Мало', 'БакалеяПлюс'),
  ('Масло растительное', 'Бакалея', 15.0, 'л', 5.0, 20.0, 'В наличии', 'БакалеяПлюс'),
  ('Лук репчатый', 'Овощи', 20.0, 'кг', 10.0, 7.0, 'В наличии', 'Фермерский Сад'),
  ('Морковь', 'Овощи', 15.0, 'кг', 8.0, 5.0, 'В наличии', 'Фермерский Сад'),
  ('Картофель', 'Овощи', 40.0, 'кг', 15.0, 10.0, 'В наличии', 'Фермерский Сад'),
  ('Помидоры', 'Овощи', 5.0, 'кг', 8.0, 2.0, 'Мало', 'Фермерский Сад'),
  ('Зира', 'Специи', 2.0, 'кг', 1.0, 60.0, 'В наличии', 'БакалеяПлюс'),
  ('Перец чёрный', 'Специи', 1.5, 'кг', 0.5, 90.0, 'В наличии', 'БакалеяПлюс'),
  ('Соль', 'Специи', 10.0, 'кг', 3.0, 120.0, 'В наличии', 'БакалеяПлюс'),
  ('Лавровый лист', 'Специи', 0.5, 'кг', 0.3, 180.0, 'В наличии', 'БакалеяПлюс')
) AS v(name, zone, amount, unit, min_stock, days_left, status, supplier)
WHERE NOT EXISTS (SELECT 1 FROM inventory LIMIT 1);

-- Supplier orders
INSERT INTO supplier_orders (supplier, items, delivery_date, delivery_status, timing_status, route)
SELECT * FROM (VALUES
  ('КазМясо', 'Говяжий фарш 15 кг, Рибай стейк 5 кг', '14 февр., 18:00', 'В пути', 'успеваем', 'Караганда → Астана'),
  ('Рыба KZ', 'Креветки тигровые 8 кг, Филе лосося 5 кг', '15 февр., 12:00', 'В пути', 'задерживаемся', 'Алматы → Астана'),
  ('Молочный Двор', 'Сливки 33% 5 л, Моцарелла 3 кг', '17 февр., 10:00', 'Подтверждён', 'по графику', 'Костанай → Астана'),
  ('КазМясо', 'Бекон 6 кг', '', 'Ожидаем подтверждения', 'ожидаем', '')
) AS v(supplier, items, delivery_date, delivery_status, timing_status, route)
WHERE NOT EXISTS (SELECT 1 FROM supplier_orders LIMIT 1);

-- Orders
INSERT INTO orders (order_number, table_info, items, total, status, created_at)
SELECT * FROM (VALUES
  ('D-001', 'Доставка', '[{"name":"Бешбармак","quantity":2,"price":3500},{"name":"Плов","quantity":1,"price":2500}]'::jsonb, 9500, 'Новый', '2025-01-15T14:30:00Z'::timestamptz),
  ('D-002', 'Доставка', '[{"name":"Лагман","quantity":3,"price":2200}]'::jsonb, 6600, 'Готовится', '2025-01-15T14:15:00Z'::timestamptz),
  ('D-003', 'Доставка', '[{"name":"Манты","quantity":4,"price":2800}]'::jsonb, 11200, 'Выдан', '2025-01-15T13:45:00Z'::timestamptz)
) AS v(order_number, table_info, items, total, status, created_at)
WHERE NOT EXISTS (SELECT 1 FROM orders LIMIT 1);

-- Incidents
INSERT INTO incidents (title, description, severity, order_number, status, type, date, time, timeline, ai_cause, ai_recommendation, ai_policy, ai_data)
SELECT * FROM (VALUES
  (
    'Жалоба: холодный стейк',
    'Клиент жалуется на холодный стейк. Просит замену или возврат.',
    'Высокий', '#1238', 'Решён', 'complaint', '2025-02-14', '12:30',
    '[{"time":"12:30","text":"Получена жалоба от клиента"},{"time":"12:28","text":"Заказ #1238 выдан на стол 8"}]'::jsonb,
    'Недостаточное время на согревание блюда перед подачей.',
    'Реализовать автоматическую проверку температуры блюд перед подачей.',
    'Все мясные блюда должны проверяться на температуру перед подачей.',
    'Тип блюда: Мясо | Статус: Завершено'
  ),
  (
    'Ошибка: перепутаны блюда',
    'Посетителю выданы неправильные блюда.',
    'Средний', '#1241', 'Решён', 'error', '2025-02-14', '09:15',
    '[{"time":"09:15","text":"Обнаружена ошибка при подаче"},{"time":"09:10","text":"Блюда выданы на стол 5"}]'::jsonb,
    'Ошибка при подаче из-за отсутствия маркировки.',
    'Ввести систему автоматической маркировки заказов.',
    'Каждая тарелка должна иметь видимую маркировку номера стола.',
    'Затронутые столы: 5, 6'
  ),
  (
    'Качество: просроченные сливки',
    'Обнаружены просроченные сливки в десерте.',
    'Критический', '', 'Решён', 'quality', '2025-02-13', '16:00',
    '[{"time":"16:00","text":"Обнаружено истечение срока"},{"time":"15:50","text":"Десерты приготовлены с этими сливками"}]'::jsonb,
    'Отсутствие системы отслеживания сроков.',
    'Внедрить FIFO систему. Использовать этикетки с датой.',
    'Все скоропортящиеся продукты должны быть помечены датой.',
    'Продукт: Сливки | Дата истечения: 14 февр. 2025'
  ),
  (
    'Жалоба: длительное ожидание',
    'Клиент ждал заказ более 45 минут.',
    'Низкий', '#1235', 'Решён', 'complaint', '2025-02-13', '13:45',
    '[{"time":"13:45","text":"Клиент пожаловался"},{"time":"13:40","text":"Заказ выдан клиенту"}]'::jsonb,
    'Высокая нагрузка на кухне.',
    'Внедрить динамическую систему приоритизации заказов.',
    'Время обработки не должно превышать 25 минут.',
    'Время принятия: 13:00 | Время выдачи: 13:40'
  )
) AS v(title, description, severity, order_number, status, type, date, time, timeline, ai_cause, ai_recommendation, ai_policy, ai_data)
WHERE NOT EXISTS (SELECT 1 FROM incidents LIMIT 1);

-- Dishes
INSERT INTO dishes (name, price, category)
SELECT * FROM (VALUES
  ('Бешбармак', 3500, 'Казахская кухня'),
  ('Плов', 2500, 'Азиатская кухня'),
  ('Лагман', 2200, 'Азиатская кухня'),
  ('Манты', 2800, 'Казахская кухня'),
  ('Классический бургер', 3200, 'Европейская кухня'),
  ('Стейк Рибай', 8900, 'Европейская кухня'),
  ('Чизбургер', 3500, 'Европейская кухня'),
  ('Паста Карбонара', 3000, 'Европейская кухня'),
  ('Пицца Маргарита', 2400, 'Европейская кухня')
) AS v(name, price, category)
WHERE NOT EXISTS (SELECT 1 FROM dishes LIMIT 1);

-- Catalog recipes (with images and ingredients)
INSERT INTO catalog_recipes (name, cuisine, category, cost, price, margin, cook_time, weight, image_url, ingredients)
SELECT * FROM (VALUES
  ('Классический бургер', 'Европейская кухня', 'Основное', 1050, 3200, 67.2, 15, '1 порция (320г)', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop', '[{"name":"Говяжья котлета","amount":150,"unit":"г","cost":540},{"name":"Булочка бриошь","amount":1,"unit":"шт","cost":190},{"name":"Сыр чеддер","amount":40,"unit":"г","cost":200},{"name":"Томат","amount":50,"unit":"г","cost":65}]'::jsonb),
  ('Чизбургер', 'Европейская кухня', 'Основное', 1180, 3500, 66.3, 15, '1 порция (350г)', 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&h=300&fit=crop', '[{"name":"Говяжья котлета","amount":150,"unit":"г","cost":540},{"name":"Булочка","amount":1,"unit":"шт","cost":150},{"name":"Двойной чеддер","amount":60,"unit":"г","cost":300}]'::jsonb),
  ('Паста Карбонара', 'Европейская кухня', 'Паста', 1050, 3000, 65.0, 20, '1 порция (280г)', 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400&h=300&fit=crop', '[{"name":"Спагетти","amount":120,"unit":"г","cost":80},{"name":"Гуанчиале","amount":60,"unit":"г","cost":350},{"name":"Пармезан","amount":40,"unit":"г","cost":280}]'::jsonb),
  ('Цезарь с курицей', 'Европейская кухня', 'Салаты', 900, 2700, 66.7, 12, '1 порция (250г)', 'https://images.unsplash.com/photo-1546793665-c74683f339c1?w=400&h=300&fit=crop', '[{"name":"Куриное филе","amount":120,"unit":"г","cost":300},{"name":"Романо","amount":80,"unit":"г","cost":150},{"name":"Пармезан","amount":25,"unit":"г","cost":175}]'::jsonb),
  ('Том Ям с креветками', 'Азиатская кухня', 'Супы', 1650, 4500, 63.3, 25, '1 порция (350мл)', 'https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?w=400&h=300&fit=crop', '[{"name":"Креветки тигровые","amount":120,"unit":"г","cost":680},{"name":"Кокосовое молоко","amount":100,"unit":"мл","cost":180}]'::jsonb),
  ('Стейк Рибай', 'Европейская кухня', 'Основное', 3600, 8900, 59.6, 18, '1 порция (350г)', 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=400&h=300&fit=crop', '[{"name":"Рибай стейк","amount":300,"unit":"г","cost":2800},{"name":"Масло сливочное","amount":30,"unit":"г","cost":120}]'::jsonb),
  ('Пицца Маргарита', 'Европейская кухня', 'Пицца', 750, 2400, 68.8, 22, '1 шт (30см)', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&h=300&fit=crop', '[{"name":"Тесто","amount":250,"unit":"г","cost":100},{"name":"Моцарелла","amount":150,"unit":"г","cost":350}]'::jsonb),
  ('Фиш энд Чипс', 'Европейская кухня', 'Основное', 1300, 3200, 59.4, 20, '1 порция (380г)', 'https://images.unsplash.com/photo-1579208030886-b1f5b6b0a7a3?w=400&h=300&fit=crop', '[{"name":"Филе трески","amount":200,"unit":"г","cost":600},{"name":"Картофель фри","amount":150,"unit":"г","cost":120}]'::jsonb),
  ('Тирамису', 'Европейская кухня', 'Десерты', 850, 2200, 61.4, 30, '1 порция (180г)', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&h=300&fit=crop', '[{"name":"Маскарпоне","amount":100,"unit":"г","cost":350},{"name":"Савоярди","amount":50,"unit":"г","cost":150}]'::jsonb)
) AS v(name, cuisine, category, cost, price, margin, cook_time, weight, image_url, ingredients)
WHERE NOT EXISTS (SELECT 1 FROM catalog_recipes LIMIT 1);

-- Analytics
INSERT INTO analytics_data (data, period)
SELECT '{"kpis":[{"label":"Выручка","value":"4.7M ₸","change":"+12.4%","positive":true},{"label":"Средний чек","value":"6,800 ₸","change":"+5.1%","positive":true},{"label":"Заказов","value":"678","change":"+8.3%","positive":true},{"label":"Доля жалоб","value":"2.1%","change":"+0.5%","positive":false}],"chartData":[{"name":"Пн","revenue":480000,"expenses":180000},{"name":"Вт","revenue":520000,"expenses":195000},{"name":"Ср","revenue":560000,"expenses":210000},{"name":"Чт","revenue":540000,"expenses":200000},{"name":"Пт","revenue":680000,"expenses":250000},{"name":"Сб","revenue":820000,"expenses":300000},{"name":"Вс","revenue":580000,"expenses":215000}],"topDishes":[{"rank":1,"name":"Классический бургер","sales":487,"revenue":"1.6M ₸","margin":"72%"},{"rank":2,"name":"Стейк Рибай","sales":124,"revenue":"1.1M ₸","margin":"68%"},{"rank":3,"name":"Чизбургер","sales":312,"revenue":"1.1M ₸","margin":"74%"}],"recommendations":[{"id":1,"text":"Бургер: абсолютный лидер! 487 продаж (+48% за неделю).","color":"amber"},{"id":2,"text":"Том Ям: критическое падение спроса. Рекомендуем УБРАТЬ из меню.","color":"red"}]}'::jsonb, 'weekly'
WHERE NOT EXISTS (SELECT 1 FROM analytics_data LIMIT 1);

-- Config (onboarding options)
INSERT INTO config (key, value) VALUES
  ('cuisine_options', '["Бургеры и стритфуд","Паста и итальянская","Азиатская кухня","Стейки и гриль","Пицца","Десерты","Смешанная"]'::jsonb),
  ('activity_types', '[{"value":"","label":"Выберите тип"},{"value":"dark_kitchen","label":"Dark Kitchen"},{"value":"restaurant","label":"Ресторан"},{"value":"cafe","label":"Кафе"},{"value":"canteen","label":"Столовая"},{"value":"catering","label":"Кейтеринг"},{"value":"food_truck","label":"Фуд-трак"}]'::jsonb)
ON CONFLICT (key) DO NOTHING;
