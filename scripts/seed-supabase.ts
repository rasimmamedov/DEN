/**
 * Seed тестовых аккаунтов в Supabase.
 *
 * Запуск:
 *   DATABASE_URL="postgresql://postgres.xxx:password@aws-0-eu-central-1.pooler.supabase.com:6543/postgres" npx tsx scripts/seed-supabase.ts
 *
 * Или: настройте DATABASE_URL в .env.local и запустите:
 *   npx tsx scripts/seed-supabase.ts
 *
 * Создаёт тестовые аккаунты для всех 5 ролей.
 * Пароль для всех: test123
 */

import { Pool } from 'pg';
import { randomBytes, scryptSync } from 'crypto';

const connectionString = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';

const pool = new Pool({
  connectionString,
  ssl: connectionString.includes('supabase') ? { rejectUnauthorized: false } : undefined,
});

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function seed() {
  console.log('\n🔌 Подключение к БД...');
  console.log(`   URL: ${connectionString.replace(/:[^:@]+@/, ':***@')}\n`);

  // Проверяем подключение
  const { rows: [{ now }] } = await pool.query('SELECT now()');
  console.log(`✅ Подключено, время сервера: ${now}\n`);

  // ─── Генерация хешей ──────────────────────────
  const PASSWORD = 'test123';
  const hashes = {
    owner: hashPassword(PASSWORD),
    chef: hashPassword(PASSWORD),
    cook: hashPassword(PASSWORD),
    supplier1: hashPassword(PASSWORD),
    supplier2: hashPassword(PASSWORD),
    courier1: hashPassword(PASSWORD),
    courier2: hashPassword(PASSWORD),
  };

  // ─── Убедимся что kitchen существует ──────────
  const { rows: kitchens } = await pool.query('SELECT id FROM kitchen ORDER BY id LIMIT 1');
  let kitchenId: number;

  if (kitchens.length === 0) {
    const { rows } = await pool.query(
      `INSERT INTO kitchen (name, address, lat, lng, activity_type, cuisine_types, planogram_loaded)
       VALUES ('Тестовая кухня', 'г. Астана, ул. Кенесары 40', 51.1694, 71.4491, 'dark_kitchen', '["Казахская","Европейская"]'::jsonb, true)
       RETURNING id`
    );
    kitchenId = rows[0].id;
    console.log(`🏠 Создана кухня id=${kitchenId}`);
  } else {
    kitchenId = kitchens[0].id;
    console.log(`🏠 Используем существующую кухню id=${kitchenId}`);
  }

  // ─── 1. Owner ─────────────────────────────────
  const { rows: [owner] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
     VALUES ('Тест Владелец', 'owner@test.com', $1, 'owner', $2, true)
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'owner', kitchen_id = $2, onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.owner, kitchenId]
  );
  console.log(`👑 Owner:    ${owner.email} / ${PASSWORD}  (id=${owner.id})`);

  // ─── 2. Chef ──────────────────────────────────
  const { rows: [chef] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
     VALUES ('Тест Шеф-повар', 'chef@test.com', $1, 'chef', $2, true)
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'chef', kitchen_id = $2, onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.chef, kitchenId]
  );
  console.log(`👨‍🍳 Chef:     ${chef.email} / ${PASSWORD}  (id=${chef.id})`);

  // ─── 3. Cook ──────────────────────────────────
  const { rows: [cook] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed, permissions)
     VALUES ('Тест Повар', 'cook@test.com', $1, 'cook', $2, true, '{"can_edit_recipes": true}')
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'cook', kitchen_id = $2, onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.cook, kitchenId]
  );
  console.log(`🍳 Cook:     ${cook.email} / ${PASSWORD}  (id=${cook.id})`);

  // ─── 4. Suppliers ─────────────────────────────
  const { rows: [sup1] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
     VALUES ('Алмас Поставщик', 'supplier1@test.com', $1, 'supplier', NULL, true)
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'supplier', onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.supplier1]
  );

  const { rows: [sup2] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
     VALUES ('Бахыт Снабженец', 'supplier2@test.com', $1, 'supplier', NULL, true)
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'supplier', onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.supplier2]
  );

  console.log(`🚛 Supplier: ${sup1.email} / ${PASSWORD}  (id=${sup1.id}, КазМясо)`);
  console.log(`🚛 Supplier: ${sup2.email} / ${PASSWORD}  (id=${sup2.id}, Рыба KZ)`);

  // Supplier profiles
  await pool.query(
    `INSERT INTO supplier_profiles (user_id, supplier_id, company_name, rating, total_orders, total_revenue)
     VALUES ($1, 1, 'КазМясо', 4.70, 45, 2250000.00), ($2, 2, 'Рыба KZ', 4.30, 28, 1680000.00)
     ON CONFLICT (user_id) DO UPDATE SET rating = EXCLUDED.rating, total_orders = EXCLUDED.total_orders, total_revenue = EXCLUDED.total_revenue`,
    [sup1.id, sup2.id]
  );

  // ─── 5. Couriers ──────────────────────────────
  const { rows: [cour1] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed, permissions)
     VALUES ('Серик Курьер', 'courier1@test.com', $1, 'courier', NULL, true, '{"phone":"+7 701 111 2233"}')
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'courier', onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.courier1]
  );

  const { rows: [cour2] } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed, permissions)
     VALUES ('Данияр Доставщик', 'courier2@test.com', $1, 'courier', NULL, true, '{"phone":"+7 702 444 5566"}')
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'courier', onboarding_completed = true
     RETURNING id, email, role`,
    [hashes.courier2]
  );

  console.log(`🏍️  Courier:  ${cour1.email} / ${PASSWORD}  (id=${cour1.id})`);
  console.log(`🏍️  Courier:  ${cour2.email} / ${PASSWORD}  (id=${cour2.id})`);

  // ─── 6. Token balance ─────────────────────────
  await pool.query(
    `INSERT INTO token_balances (kitchen_id, balance, updated_at)
     VALUES ($1, 500000.00, now())
     ON CONFLICT (kitchen_id) DO UPDATE SET balance = 500000.00, updated_at = now()`,
    [kitchenId]
  );

  // ─── 7. kitchen_id на существующих данных ─────
  await pool.query(`UPDATE inventory SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE orders SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE recipes SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE dishes SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE supplier_orders SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE incidents SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);
  await pool.query(`UPDATE analytics_data SET kitchen_id = $1 WHERE kitchen_id IS NULL`, [kitchenId]);

  console.log(`\n✅ kitchen_id=${kitchenId} проставлен на всех существующих записях`);

  // ─── Итог ─────────────────────────────────────
  console.log('\n' + '='.repeat(55));
  console.log('  ТЕСТОВЫЕ АККАУНТЫ — пароль для всех: test123');
  console.log('='.repeat(55));
  console.log(`  owner@test.com      — Владелец`);
  console.log(`  chef@test.com       — Шеф-повар`);
  console.log(`  cook@test.com       — Повар`);
  console.log(`  supplier1@test.com  — Поставщик (КазМясо)`);
  console.log(`  supplier2@test.com  — Поставщик (Рыба KZ)`);
  console.log(`  courier1@test.com   — Курьер`);
  console.log(`  courier2@test.com   — Курьер`);
  console.log('='.repeat(55));
  console.log('');
}

seed()
  .catch((err) => {
    console.error('❌ Ошибка:', err.message);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });
