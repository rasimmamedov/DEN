/**
 * PostgreSQL migration & seed script.
 *
 * Usage:
 *   npx tsx scripts/migrate.ts          — create tables + seed
 *   npx tsx scripts/migrate.ts --reset  — drop everything first, then re-create + seed
 *
 * Requires DATABASE_URL env var or defaults to postgresql://rasim@localhost:5432/dinner_app
 */

import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';

async function main() {
  const reset = process.argv.includes('--reset');

  // For Supabase or any hosted PG — connect directly, no need to create DB
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: DATABASE_URL.includes('supabase') ? { rejectUnauthorized: false } : undefined });

  try {
    if (reset) {
      console.log('🗑️  Dropping all tables...');
      await pool.query(`
        DROP TABLE IF EXISTS recipe_ingredients CASCADE;
        DROP TABLE IF EXISTS storage_zones CASCADE;
        DROP TABLE IF EXISTS invite_codes CASCADE;
        DROP TABLE IF EXISTS sessions CASCADE;
        DROP TABLE IF EXISTS users CASCADE;
        DROP TABLE IF EXISTS analytics_data CASCADE;
        DROP TABLE IF EXISTS incidents CASCADE;
        DROP TABLE IF EXISTS supplier_orders CASCADE;
        DROP TABLE IF EXISTS orders CASCADE;
        DROP TABLE IF EXISTS inventory CASCADE;
        DROP TABLE IF EXISTS recipes CASCADE;
        DROP TABLE IF EXISTS catalog_recipes CASCADE;
        DROP TABLE IF EXISTS dishes CASCADE;
        DROP TABLE IF EXISTS suppliers CASCADE;
        DROP TABLE IF EXISTS kitchen CASCADE;
        DROP TABLE IF EXISTS config CASCADE;
      `);
    }

    // ─── Schema ───────────────────────────────────────────────
    console.log('🔧 Creating tables...');

    await pool.query(`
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
    `);

    // Add columns that may be missing (safe to run multiple times)
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}';
      ALTER TABLE recipes ADD COLUMN IF NOT EXISTS weight TEXT DEFAULT '';
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS category TEXT;
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS cook_time INT DEFAULT 25;
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS weight TEXT DEFAULT '';
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS ingredients JSONB DEFAULT '[]';
    `).catch(() => {});

    // Migrate old admin role to chef
    await pool.query(`UPDATE users SET role = 'chef' WHERE role = 'admin'`).catch(() => {});

    console.log('✅ Tables created');

    // ─── Seed ─────────────────────────────────────────────────
    console.log('🌱 Seeding data...');

    // Kitchen
    const { rows: kitchenRows } = await pool.query('SELECT id FROM kitchen LIMIT 1');
    if (kitchenRows.length === 0) {
      await pool.query(`
        INSERT INTO kitchen (address, lat, lng, activity_type, cuisine_types, planogram_loaded)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, ['г. Астана, ул. Кенесары 40', 51.1694, 71.4491, 'dark_kitchen', '["Казахская","Европейская"]', true]);
    }

    // Suppliers
    const { rows: suppRows } = await pool.query('SELECT id FROM suppliers LIMIT 1');
    if (suppRows.length === 0) {
      await pool.query(`
        INSERT INTO suppliers (name, city, delivery_days, categories) VALUES
        ('КазМясо', 'Караганда', 2, '["Мясо"]'),
        ('Рыба KZ', 'Алматы', 3, '["Рыба","Морепродукты"]'),
        ('Молочный Двор', 'Костанай', 4, '["Молочные"]'),
        ('Фермерский Сад', 'Астана', 1, '["Овощи","Фрукты"]'),
        ('Мясной Базар', 'Астана', 1, '["Мясо"]'),
        ('Хлебная Лавка', 'Астана', 1, '["Хлеб","Выпечка"]'),
        ('БакалеяПлюс', 'Астана', 2, '["Бакалея","Специи"]')
      `);
    }

    // Inventory
    const { rows: invRows } = await pool.query('SELECT id FROM inventory LIMIT 1');
    if (invRows.length === 0) {
      await pool.query(`
        INSERT INTO inventory (name, zone, amount, unit, min_stock, days_left, status, supplier) VALUES
        ('Говядина', 'Мясо', 25, 'кг', 10, 5, 'В наличии', 'КазМясо'),
        ('Баранина', 'Мясо', 8, 'кг', 10, 3, 'Мало', 'КазМясо'),
        ('Курица', 'Мясо', 30, 'кг', 15, 4, 'В наличии', 'Мясной Базар'),
        ('Мука', 'Бакалея', 50, 'кг', 20, 30, 'В наличии', 'БакалеяПлюс'),
        ('Рис', 'Бакалея', 3, 'кг', 10, 2, 'Мало', 'БакалеяПлюс'),
        ('Масло растительное', 'Бакалея', 15, 'л', 5, 20, 'В наличии', 'БакалеяПлюс'),
        ('Лук репчатый', 'Овощи', 20, 'кг', 10, 7, 'В наличии', 'Фермерский Сад'),
        ('Морковь', 'Овощи', 15, 'кг', 8, 5, 'В наличии', 'Фермерский Сад'),
        ('Картофель', 'Овощи', 40, 'кг', 15, 10, 'В наличии', 'Фермерский Сад'),
        ('Помидоры', 'Овощи', 5, 'кг', 8, 2, 'Мало', 'Фермерский Сад'),
        ('Зира', 'Специи', 2, 'кг', 1, 60, 'В наличии', 'БакалеяПлюс'),
        ('Перец чёрный', 'Специи', 1.5, 'кг', 0.5, 90, 'В наличии', 'БакалеяПлюс'),
        ('Соль', 'Специи', 10, 'кг', 3, 120, 'В наличии', 'БакалеяПлюс'),
        ('Лавровый лист', 'Специи', 0.5, 'кг', 0.3, 180, 'В наличии', 'БакалеяПлюс')
      `);
    }

    // Supplier orders
    const { rows: soRows } = await pool.query('SELECT id FROM supplier_orders LIMIT 1');
    if (soRows.length === 0) {
      await pool.query(`
        INSERT INTO supplier_orders (supplier, items, delivery_date, delivery_status, timing_status, route) VALUES
        ('КазМясо', 'Говяжий фарш 15 кг, Рибай стейк 5 кг', '14 февр., 18:00', 'В пути', 'успеваем', 'Караганда → Астана'),
        ('Рыба KZ', 'Креветки тигровые 8 кг, Филе лосося 5 кг', '15 февр., 12:00', 'В пути', 'задерживаемся', 'Алматы → Астана'),
        ('Молочный Двор', 'Сливки 33% 5 л, Моцарелла 3 кг', '17 февр., 10:00', 'Подтверждён', 'по графику', 'Костанай → Астана'),
        ('КазМясо', 'Бекон 6 кг', '', 'Ожидаем подтверждения', 'ожидаем', '')
      `);
    }

    // Orders
    const { rows: ordRows } = await pool.query('SELECT id FROM orders LIMIT 1');
    if (ordRows.length === 0) {
      await pool.query(`
        INSERT INTO orders (order_number, table_info, items, total, status, created_at) VALUES
        ('D-001', 'Доставка', '[{"name":"Бешбармак","quantity":2,"price":3500},{"name":"Плов","quantity":1,"price":2500}]', 9500, 'Новый', '2025-01-15T14:30:00Z'),
        ('D-002', 'Доставка', '[{"name":"Лагман","quantity":3,"price":2200}]', 6600, 'Готовится', '2025-01-15T14:15:00Z'),
        ('D-003', 'Доставка', '[{"name":"Манты","quantity":4,"price":2800}]', 11200, 'Выдан', '2025-01-15T13:45:00Z')
      `);
    }

    // Incidents
    const { rows: incRows } = await pool.query('SELECT id FROM incidents LIMIT 1');
    if (incRows.length === 0) {
      await pool.query(`
        INSERT INTO incidents (title, description, severity, order_number, status, type, date, time, timeline, ai_cause, ai_recommendation, ai_policy, ai_data) VALUES
        (
          'Жалоба: холодный стейк',
          'Клиент жалуется на холодный стейк. Просит замену или возврат.',
          'Высокий', '#1238', 'Решён', 'complaint', '2025-02-14', '12:30',
          '[{"time":"12:30","text":"Получена жалоба от клиента"},{"time":"12:28","text":"Заказ #1238 выдан на стол 8"},{"time":"12:15","text":"Блюдо Стейк Рибай приготовлено"},{"time":"12:05","text":"Заказ #1238 принят в работу"}]',
          'Недостаточное время на согревание блюда перед подачей. Возможна проблема с температурным режимом проведения.',
          'Реализовать автоматическую проверку температуры блюд перед подачей. Обучить персонал правильной процедуре подогрева.',
          'Все мясные блюда должны проверяться на температуру перед подачей. Клиент должен быть уведомлен в течение 2 минут.',
          'Тип блюда: Мясо | Статус: Завершено | Время приготовления: 15 мин'
        ),
        (
          'Ошибка: перепутаны блюда',
          'Посетителю выданы неправильные блюда. Произошла путаница между заказами столов 5 и 6.',
          'Средний', '#1241', 'Решён', 'error', '2025-02-14', '09:15',
          '[{"time":"09:15","text":"Обнаружена ошибка при подаче"},{"time":"09:10","text":"Блюда выданы на стол 5"},{"time":"09:00","text":"Оба заказа отправлены на кухню"},{"time":"08:50","text":"Заказы #1241 и соседнего стола принял один официант"}]',
          'Ошибка при подаче из-за отсутствия четкой маркировки номера стола на тарелках.',
          'Ввести систему автоматической маркировки заказов. Обучить персонал проверке номера стола перед подачей.',
          'Каждая тарелка должна иметь видимую маркировку номера стола. Официант должен проверить номер стола перед подачей.',
          'Затронутые столы: 5, 6 | Тип ошибки: Путаница заказов | Разрешение: Замена блюд'
        ),
        (
          'Качество: просроченные сливки',
          'Обнаружены просроченные сливки, которые были использованы в приготовлении десерта.',
          'Критический', '', 'Решён', 'quality', '2025-02-13', '16:00',
          '[{"time":"16:00","text":"Обнаружено истечение срока"},{"time":"15:50","text":"Десерты приготовлены с этими сливками"},{"time":"15:30","text":"Сливки выданы из кухонного холодильника"},{"time":"10:00","text":"Сливки поступили на склад (срок истекает 14 февр.)"}]',
          'Отсутствие системы отслеживания сроков. Сливки были помещены в холодильник без видимого датирования.',
          'Внедрить FIFO систему (первым приходит - первым уходит). Использовать этикетки с датой на всех ингредиентах.',
          'Все скоропортящиеся продукты должны быть помечены датой поступления и окончания. Ежедневная проверка инвентаря.',
          'Продукт: Сливки | Производитель: ООО Молоко | Дата истечения: 14 февр. 2025'
        ),
        (
          'Жалоба: длительное ожидание',
          'Клиент ждал заказ более 45 минут при среднем времени обработки 20 минут.',
          'Низкий', '#1235', 'Решён', 'complaint', '2025-02-13', '13:45',
          '[{"time":"13:45","text":"Клиент пожаловался на время ожидания"},{"time":"13:40","text":"Заказ выдан клиенту"},{"time":"13:15","text":"Заказ отправлен на кухню"},{"time":"13:00","text":"Заказ #1235 принят"}]',
          'В момент приема заказа на кухне была высокая нагрузка. Приоритет был неправильно установлен для обычного заказа.',
          'Внедрить динамическую систему приоритизации заказов на основе длины очереди. Проинформировать клиентов о приблизительном времени.',
          'Время обработки заказа не должно превышать 25 минут. Клиент должен быть уведомлен через 20 минут.',
          'Время принятия: 13:00 | Время выдачи: 13:40 | Общее время: 40 мин'
        )
      `);
    }

    // Dishes
    const { rows: dishRows } = await pool.query('SELECT id FROM dishes LIMIT 1');
    if (dishRows.length === 0) {
      await pool.query(`
        INSERT INTO dishes (name, price, category) VALUES
        ('Бешбармак', 3500, 'Казахская кухня'),
        ('Плов', 2500, 'Азиатская кухня'),
        ('Лагман', 2200, 'Азиатская кухня'),
        ('Манты', 2800, 'Казахская кухня'),
        ('Классический бургер', 3200, 'Европейская кухня'),
        ('Стейк Рибай', 8900, 'Европейская кухня'),
        ('Чизбургер', 3500, 'Европейская кухня'),
        ('Паста Карбонара', 3000, 'Европейская кухня'),
        ('Пицца Маргарита', 2400, 'Европейская кухня')
      `);
    }

    // Catalog recipes
    const { rows: catRows } = await pool.query('SELECT id FROM catalog_recipes LIMIT 1');
    if (catRows.length === 0) {
      await pool.query(`
        INSERT INTO catalog_recipes (name, cuisine, cost, price, margin) VALUES
        ('Бешбармак', 'Казахская кухня', 1200, 3500, 65.7),
        ('Плов по-узбекски', 'Азиатская кухня', 800, 2500, 68.0),
        ('Лагман', 'Азиатская кухня', 700, 2200, 68.2),
        ('Манты', 'Казахская кухня', 900, 2800, 67.9),
        ('Классический бургер', 'Европейская кухня', 1100, 3200, 65.6),
        ('Стейк Рибай', 'Европейская кухня', 3200, 8900, 64.0),
        ('Чизбургер', 'Европейская кухня', 1000, 3500, 71.4),
        ('Паста Карбонара', 'Европейская кухня', 900, 3000, 70.0)
      `);
    }

    // Analytics (stored as JSON blob)
    const { rows: anRows } = await pool.query('SELECT id FROM analytics_data LIMIT 1');
    if (anRows.length === 0) {
      await pool.query(`INSERT INTO analytics_data (data, period) VALUES ($1, 'weekly')`, [JSON.stringify({
        kpis: [
          { label: 'Выручка', value: '4.7M ₸', change: '+12.4%', positive: true },
          { label: 'Средний чек', value: '6,800 ₸', change: '+5.1%', positive: true },
          { label: 'Заказов', value: '678', change: '+8.3%', positive: true },
          { label: 'Доля жалоб', value: '2.1%', change: '+0.5%', positive: false },
        ],
        chartData: [
          { name: 'Пн', revenue: 480000, expenses: 180000 },
          { name: 'Вт', revenue: 520000, expenses: 195000 },
          { name: 'Ср', revenue: 560000, expenses: 210000 },
          { name: 'Чт', revenue: 540000, expenses: 200000 },
          { name: 'Пт', revenue: 680000, expenses: 250000 },
          { name: 'Сб', revenue: 820000, expenses: 300000 },
          { name: 'Вс', revenue: 580000, expenses: 215000 },
        ],
        heatmapDays: ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],
        heatmapHours: ['10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00'],
        heatmapGrid: [
          [5,6,5,7,8,10,6],[8,9,10,11,12,15,9],[15,16,18,17,20,24,14],
          [18,19,20,22,25,28,16],[12,13,14,15,18,22,12],[6,7,7,8,10,12,7],
          [10,11,12,13,16,20,11],[14,15,16,18,22,26,14],[16,17,18,20,24,28,15],
          [10,11,12,14,18,22,10],[16,17,18,20,24,28,15],[10,11,12,14,18,22,10],
        ],
        topDishes: [
          { rank:1, name:'Классический бургер', sales:487, revenue:'1.6M ₸', revenueShort:'1.6M₸', trend:[58,62,65,70,72,75,82], margin:'72%', marginColor:'text-blue-600' },
          { rank:2, name:'Стейк Рибай', sales:124, revenue:'1.1M ₸', revenueShort:'1.1M₸', trend:[14,16,18,17,19,20,22], margin:'68%', marginColor:'text-blue-600' },
          { rank:3, name:'Чизбургер', sales:312, revenue:'1.1M ₸', revenueShort:'1.1M₸', trend:[38,40,42,44,46,48,50], margin:'74%', marginColor:'text-blue-600' },
          { rank:4, name:'Паста Карбонара', sales:178, revenue:'534K ₸', revenueShort:'534K₸', trend:[24,25,26,25,26,25,26], margin:'65%', marginColor:'text-blue-600' },
          { rank:5, name:'Пицца Маргарита', sales:215, revenue:'516K ₸', revenueShort:'516K₸', trend:[28,30,31,32,30,31,32], margin:'70%', marginColor:'text-blue-600' },
        ],
        weakDishes: [
          { name:'Том Ям с креветками', sales:42, revenue:'189K ₸', revenueShort:'189K₸', margin:'63.3%', marginColor:'text-red-600', trend:[12,10,8,7,4,2,1], recommendation:'Том Ям: критическое падение спроса (−83% за неделю). Рекомендуем УБРАТЬ из меню.' },
          { name:'Фиш энд Чипс', sales:58, revenue:'232K ₸', revenueShort:'232K₸', margin:'59.4%', marginColor:'text-red-600', trend:[14,12,10,8,6,5,4], recommendation:'Фиш энд Чипс: продажи упали с 14 до 4 за неделю (−71%). Рассмотрите замену.' },
        ],
        recommendations: [
          { id:1, text:'Бургер: абсолютный лидер! 487 продаж (+48% за неделю). Оптимизируйте закупку фарша и булочек.', color:'amber' },
          { id:2, text:'Чизбургер: стабильный рост, 312 продаж. Второе место в рейтинге — рассмотрите спец. предложения.', color:'green' },
          { id:3, text:'Том Ям: критическое падение спроса (−83% за неделю). Рекомендуем УБРАТЬ из меню.', color:'red' },
          { id:4, text:'Фиш энд Чипс: продажи упали с 14 до 4 за неделю (−71%). Рассмотрите замену.', color:'red' },
          { id:5, text:'Стейк Рибай: самый высокий чек (8900₸). Растущий тренд — увеличьте закупку мраморной говядины.', color:'green' },
        ],
      })]);
    }

    // Config (onboarding options)
    await pool.query(`
      INSERT INTO config (key, value) VALUES
      ('cuisine_options', $1::jsonb),
      ('activity_types', $2::jsonb)
      ON CONFLICT (key) DO NOTHING
    `, [
      JSON.stringify(['Бургеры и стритфуд','Паста и итальянская','Азиатская кухня','Стейки и гриль','Пицца','Десерты','Смешанная']),
      JSON.stringify([
        { value: '', label: 'Выберите тип' },
        { value: 'dark_kitchen', label: 'Dark Kitchen' },
        { value: 'restaurant', label: 'Ресторан' },
        { value: 'cafe', label: 'Кафе' },
        { value: 'canteen', label: 'Столовая' },
        { value: 'catering', label: 'Кейтеринг' },
        { value: 'food_truck', label: 'Фуд-трак' },
      ]),
    ]);

    console.log('✅ Seed complete!');
    console.log('');
    console.log('Tables created:');
    const { rows: tables } = await pool.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
    );
    tables.forEach((t: any) => console.log(`  • ${t.tablename}`));

  } finally {
    await pool.end();
  }
}

main().catch(err => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
