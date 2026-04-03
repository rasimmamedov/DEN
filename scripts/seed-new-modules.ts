/**
 * Заполнение тестовыми данными новых модулей DEN.
 *
 * Запуск:
 *   npx tsx scripts/seed-new-modules.ts
 *
 * Создаёт демо-данные для: поставщиков, курьеров, доставок,
 * токен-системы, рейтингов, чата, прогнозов спроса.
 */

import pool from '../src/lib/db';
import { randomBytes, scryptSync } from 'crypto';

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function seed() {
  const counts: Record<string, number> = {};

  // ─── Хеш пароля test123 ───────────────────────
  const hash1 = hashPassword('test123');
  const hash2 = hashPassword('test123');
  const hash3 = hashPassword('test123');
  const hash4 = hashPassword('test123');

  // ─── 1. Пользователи-поставщики ───────────────
  const { rows: supplierUsers } = await pool.query(`
    INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
    VALUES
      ('Алмас Поставщик', 'supplier1@test.com', $1, 'supplier', NULL, true),
      ('Бахыт Снабженец', 'supplier2@test.com', $2, 'supplier', NULL, true)
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
    RETURNING id, name, email
  `, [hash1, hash2]);
  counts['users (suppliers)'] = supplierUsers.length;

  const supplier1Id = supplierUsers[0].id;
  const supplier2Id = supplierUsers[1].id;

  // ─── 2. Пользователи-курьеры ──────────────────
  const { rows: courierUsers } = await pool.query(`
    INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed, permissions)
    VALUES
      ('Серик Курьер', 'courier1@test.com', $1, 'courier', NULL, true, '{"phone":"+7 701 111 2233"}'),
      ('Данияр Доставщик', 'courier2@test.com', $2, 'courier', NULL, true, '{"phone":"+7 702 444 5566"}')
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
    RETURNING id, name, email
  `, [hash3, hash4]);
  counts['users (couriers)'] = courierUsers.length;

  const courier1Id = courierUsers[0].id;
  const courier2Id = courierUsers[1].id;

  // ─── 3. supplier_profiles ─────────────────────
  const { rowCount: profilesCount } = await pool.query(`
    INSERT INTO supplier_profiles (user_id, supplier_id, company_name, rating, total_orders, total_revenue)
    VALUES
      ($1, 1, 'КазМясо', 4.70, 45, 2250000.00),
      ($2, 2, 'Рыба KZ', 4.30, 28, 1680000.00)
    ON CONFLICT (user_id) DO UPDATE
      SET rating = EXCLUDED.rating,
          total_orders = EXCLUDED.total_orders,
          total_revenue = EXCLUDED.total_revenue
  `, [supplier1Id, supplier2Id]);
  counts['supplier_profiles'] = profilesCount ?? 2;

  // ─── 4. token_balances ────────────────────────
  const { rowCount: balanceCount } = await pool.query(`
    INSERT INTO token_balances (kitchen_id, balance, updated_at)
    VALUES (1, 500000.00, now())
    ON CONFLICT (kitchen_id) DO UPDATE SET balance = 500000.00, updated_at = now()
  `);
  counts['token_balances'] = balanceCount ?? 1;

  // ─── 5. token_transactions (10 штук) ──────────
  // Находим owner кухни для user_id
  const { rows: ownerRows } = await pool.query(`
    SELECT id FROM users WHERE role = 'owner' LIMIT 1
  `);
  const ownerId = ownerRows[0]?.id ?? 1;

  await pool.query(`
    DELETE FROM token_transactions WHERE kitchen_id = 1
  `);

  const txData: Array<[number, number, string, number, number, string, string | null, number | null, string]> = [
    [1, ownerId,    'topup',   200000,  200000,  'Первое пополнение баланса',          null,             null, '2026-03-05 10:00:00+06'],
    [1, ownerId,    'topup',   300000,  500000,  'Пополнение баланса',                  null,             null, '2026-03-08 14:30:00+06'],
    [1, ownerId,    'payment',  45000,  455000,  'Закупка: Говядина 10 кг',             'supplier_order', 1,    '2026-03-10 09:15:00+06'],
    [1, ownerId,    'payment',  38000,  417000,  'Закупка: Креветки 5 кг, Лосось 3 кг', 'supplier_order', 2,    '2026-03-12 11:00:00+06'],
    [1, ownerId,    'payment',  22000,  395000,  'Закупка: Сливки 5 л, Моцарелла 3 кг', 'supplier_order', 3,    '2026-03-15 16:45:00+06'],
    [1, ownerId,    'refund',   12000,  407000,  'Возврат: брак Моцарелла 1 кг',        'supplier_order', 3,    '2026-03-17 10:20:00+06'],
    [1, ownerId,    'payment',  56000,  351000,  'Закупка: Бекон 6 кг, Говядина 5 кг',  'supplier_order', 4,    '2026-03-20 08:30:00+06'],
    [1, ownerId,    'payment',  18500,  332500,  'Закупка: Мука 50 кг',                 'supplier_order', null, '2026-03-25 13:00:00+06'],
    [1, ownerId,    'payment',  31000,  301500,  'Закупка: Рис 20 кг, Масло 10 л',      'supplier_order', null, '2026-03-28 09:45:00+06'],
    [1, ownerId,    'topup',   198500,  500000,  'Пополнение до 500 000',                null,             null, '2026-04-01 12:00:00+06'],
  ];

  for (const tx of txData) {
    await pool.query(`
      INSERT INTO token_transactions
        (kitchen_id, user_id, type, amount, balance_after, description, reference_type, reference_id, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz)
    `, tx);
  }
  counts['token_transactions'] = txData.length;

  // ─── 6. deliveries (5 штук) ───────────────────
  await pool.query(`
    DELETE FROM deliveries WHERE kitchen_id = 1
  `);

  const { rowCount: deliveriesCount } = await pool.query(`
    INSERT INTO deliveries
      (order_id, courier_id, kitchen_id, status, pickup_photo, delivery_photo, comment, picked_up_at, delivered_at, created_at)
    VALUES
      (1, $1, 1, 'delivered',
        'https://placehold.co/400x300?text=Pickup+Photo+1',
        'https://placehold.co/400x300?text=Delivery+Photo+1',
        'Доставлено вовремя, клиент доволен',
        '2026-03-15 14:35:00+06'::timestamptz,
        '2026-03-15 15:10:00+06'::timestamptz,
        '2026-03-15 14:30:00+06'::timestamptz),
      (2, $1, 1, 'in_transit',
        'https://placehold.co/400x300?text=Pickup+Photo+2',
        NULL,
        'Еду по Кенесары',
        '2026-04-03 12:20:00+06'::timestamptz,
        NULL,
        '2026-04-03 12:00:00+06'::timestamptz),
      (3, $2, 1, 'assigned',
        NULL, NULL, NULL, NULL, NULL,
        '2026-04-03 13:00:00+06'::timestamptz),
      (1, $2, 1, 'picked_up',
        'https://placehold.co/400x300?text=Pickup+Photo+4',
        NULL,
        'Забрал, выезжаю',
        '2026-04-03 13:45:00+06'::timestamptz,
        NULL,
        '2026-04-03 13:30:00+06'::timestamptz),
      (2, $1, 1, 'cancelled',
        NULL, NULL,
        'Клиент отменил заказ',
        NULL, NULL,
        '2026-03-20 10:00:00+06'::timestamptz)
  `, [courier1Id, courier2Id]);
  counts['deliveries'] = deliveriesCount ?? 5;

  // ─── 7. supplier_ratings (5 штук) ─────────────
  const { rowCount: ratingsCount } = await pool.query(`
    INSERT INTO supplier_ratings (supplier_id, kitchen_id, order_id, score, comment, created_at)
    VALUES
      (1, 1, 1, 5, 'Отличное мясо, всегда свежее! Рекомендую.', '2026-03-10 12:00:00+06'::timestamptz),
      (1, 1, 4, 4, 'Хорошее качество, но доставка задержалась на час.', '2026-03-20 15:00:00+06'::timestamptz),
      (2, 1, 2, 5, 'Креветки великолепные, лосось тоже отменный.', '2026-03-12 18:00:00+06'::timestamptz),
      (2, 1, NULL, 3, 'Один раз была проблема с упаковкой, рыба подтаяла.', '2026-03-25 09:00:00+06'::timestamptz),
      (1, 1, NULL, 5, 'Бекон прекрасного качества. Спасибо!', '2026-04-01 11:00:00+06'::timestamptz)
    ON CONFLICT DO NOTHING
  `);
  counts['supplier_ratings'] = ratingsCount ?? 5;

  // ─── 8. messages (8 сообщений) ────────────────
  await pool.query(`
    DELETE FROM messages WHERE kitchen_id = 1 AND supplier_id = 1
  `);

  const { rowCount: messagesCount } = await pool.query(`
    INSERT INTO messages (sender_id, receiver_id, kitchen_id, supplier_id, text, read, created_at)
    VALUES
      ($1, $2, 1, 1, 'Здравствуйте, хотим заказать говядину 20 кг',                true, '2026-03-10 09:00:00+06'::timestamptz),
      ($2, $1, 1, 1, 'Добрый день! Есть в наличии, отправим завтра',               true, '2026-03-10 09:05:00+06'::timestamptz),
      ($1, $2, 1, 1, 'Отлично, по какой цене?',                                    true, '2026-03-10 09:08:00+06'::timestamptz),
      ($2, $1, 1, 1, 'По 4500 тенге за кг, итого 90 000',                          true, '2026-03-10 09:12:00+06'::timestamptz),
      ($1, $2, 1, 1, 'Подтверждаю заказ',                                          true, '2026-03-10 09:15:00+06'::timestamptz),
      ($2, $1, 1, 1, 'Принято! Отправка завтра утром',                             true, '2026-03-10 09:18:00+06'::timestamptz),
      ($1, $2, 1, 1, 'Спасибо!',                                                  true, '2026-03-10 09:20:00+06'::timestamptz),
      ($2, $1, 1, 1, 'Товар отправлен, трек: KZ-2025-1234',                       false,'2026-03-11 08:30:00+06'::timestamptz)
  `, [ownerId, supplier1Id]);
  counts['messages'] = messagesCount ?? 8;

  // ─── 9. demand_forecasts (14 записей) ─────────
  // Находим dish_id для 'Классический бургер' и 'Бешбармак'
  const { rows: dishRows } = await pool.query(`
    SELECT id, name FROM dishes WHERE name IN ('Классический бургер', 'Бешбармак')
  `);

  const burgerDish = dishRows.find((d: any) => d.name === 'Классический бургер');
  const beshDish = dishRows.find((d: any) => d.name === 'Бешбармак');
  const burgerId = burgerDish?.id ?? 1;
  const beshId = beshDish?.id ?? 2;

  await pool.query(`
    DELETE FROM demand_forecasts WHERE kitchen_id = 1
  `);

  // 7 дней × 2 блюда = 14 записей
  // dayOfWeek: 0=Вс, 1=Пн, ... 6=Сб
  const forecastData: Array<[number, number, string, number, number]> = [
    // Классический бургер — популярнее в выходные
    [1, burgerId, '2026-04-06', 28, 85.3],  // Пн
    [1, burgerId, '2026-04-07', 32, 82.1],  // Вт
    [1, burgerId, '2026-04-08', 30, 78.9],  // Ср
    [1, burgerId, '2026-04-09', 35, 88.2],  // Чт
    [1, burgerId, '2026-04-10', 42, 91.5],  // Пт
    [1, burgerId, '2026-04-11', 45, 94.0],  // Сб
    [1, burgerId, '2026-04-12', 38, 87.6],  // Вс
    // Бешбармак — стабильный спрос, пик в выходные
    [1, beshId,   '2026-04-06', 15, 72.4],  // Пн
    [1, beshId,   '2026-04-07', 18, 75.8],  // Вт
    [1, beshId,   '2026-04-08', 16, 70.2],  // Ср
    [1, beshId,   '2026-04-09', 20, 79.1],  // Чт
    [1, beshId,   '2026-04-10', 25, 83.5],  // Пт
    [1, beshId,   '2026-04-11', 30, 90.7],  // Сб
    [1, beshId,   '2026-04-12', 22, 76.3],  // Вс
  ];

  for (const f of forecastData) {
    await pool.query(`
      INSERT INTO demand_forecasts
        (kitchen_id, dish_id, forecast_date, predicted_quantity, confidence)
      VALUES ($1, $2, $3::date, $4, $5)
    `, f);
  }
  counts['demand_forecasts'] = forecastData.length;

  // ─── 10. Обновление orders — адреса доставки ──
  const { rowCount: ordersUpdated } = await pool.query(`
    UPDATE orders
    SET delivery_address = 'ул. Кенесары 40, Астана',
        delivery_lat = 51.1694,
        delivery_lng = 71.4491
    WHERE delivery_address IS NULL
  `);
  counts['orders (updated delivery_address)'] = ordersUpdated ?? 0;

  // ─── Обновление kitchen_id в orders ───────────
  const { rowCount: ordersKitchen } = await pool.query(`
    UPDATE orders SET kitchen_id = 1 WHERE kitchen_id IS NULL
  `);
  counts['orders (updated kitchen_id)'] = ordersKitchen ?? 0;

  // ─── Обновление kitchen_id в других таблицах ──
  await pool.query(`UPDATE inventory SET kitchen_id = 1 WHERE kitchen_id IS NULL`);
  await pool.query(`UPDATE recipes SET kitchen_id = 1 WHERE kitchen_id IS NULL`);
  await pool.query(`UPDATE dishes SET kitchen_id = 1 WHERE kitchen_id IS NULL`);
  await pool.query(`UPDATE supplier_orders SET kitchen_id = 1 WHERE kitchen_id IS NULL`);
  await pool.query(`UPDATE incidents SET kitchen_id = 1 WHERE kitchen_id IS NULL`);

  // ─── Итоговый вывод ───────────────────────────
  console.log('\n✅ Seed новых модулей завершён!\n');
  console.log('┌─────────────────────────────────────┬───────┐');
  console.log('│ Таблица                             │ Строк │');
  console.log('├─────────────────────────────────────┼───────┤');
  for (const [table, count] of Object.entries(counts)) {
    const paddedTable = table.padEnd(35);
    const paddedCount = String(count).padStart(5);
    console.log(`│ ${paddedTable} │ ${paddedCount} │`);
  }
  console.log('└─────────────────────────────────────┴───────┘');
  console.log('');
  console.log('Тестовые аккаунты:');
  console.log('  Поставщик 1: supplier1@test.com / test123');
  console.log('  Поставщик 2: supplier2@test.com / test123');
  console.log('  Курьер 1:    courier1@test.com  / test123');
  console.log('  Курьер 2:    courier2@test.com  / test123');
  console.log('');
}

seed()
  .catch((err) => {
    console.error('❌ Ошибка при seed:', err);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });
