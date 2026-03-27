/**
 * PostgreSQL data access layer.
 * All API routes import from here — no in-memory fallback.
 */
import { queryRows, queryOne, query } from '@/lib/db';

// ─── Kitchen ─────────────────────────────────────────────
export async function getKitchen() {
  return queryOne('SELECT * FROM kitchen ORDER BY id LIMIT 1');
}

export async function updateKitchen(data: any) {
  const { address, lat, lng, activity_type, cuisine_types, planogram_loaded } = data;
  await query(
    `UPDATE kitchen SET address=$1, lat=$2, lng=$3, activity_type=$4, cuisine_types=$5, planogram_loaded=$6 WHERE id=(SELECT id FROM kitchen ORDER BY id LIMIT 1)`,
    [address, lat, lng, activity_type, JSON.stringify(cuisine_types), planogram_loaded ?? false]
  );
  return { success: true };
}

// ─── Inventory ───────────────────────────────────────────
export async function getInventory(status?: string) {
  if (status && status !== 'все' && status !== 'Все') {
    return queryRows('SELECT * FROM inventory WHERE status = $1 ORDER BY id', [status]);
  }
  return queryRows('SELECT * FROM inventory ORDER BY id');
}

export async function createInventoryItem(data: any) {
  const { name, zone, amount, unit, days_left, min_stock, status, supplier } = data;
  const result = await queryOne<{ id: number }>(
    'INSERT INTO inventory (name, zone, amount, unit, days_left, min_stock, status, supplier) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
    [name, zone, amount, unit, days_left, min_stock || 0, status, supplier]
  );
  return { id: result?.id };
}

// ─── Supplier Orders ─────────────────────────────────────
export async function getSupplierOrders() {
  return queryRows('SELECT * FROM supplier_orders ORDER BY id');
}

export async function createSupplierOrder(data: any) {
  const { supplier, items } = data;
  const result = await queryOne<any>(
    `INSERT INTO supplier_orders (supplier, items, delivery_status, timing_status, route)
     VALUES ($1, $2, 'Ожидаем подтверждения', 'ожидаем', '')
     RETURNING *`,
    [supplier, items]
  );
  return result;
}

// ─── Orders ──────────────────────────────────────────────
export async function getOrders() {
  return queryRows('SELECT * FROM orders ORDER BY created_at DESC');
}

export async function createOrder(data: any) {
  const { order_number, table_info, items, total, status } = data;
  const result = await queryOne<{ id: number; order_number: string }>(
    `INSERT INTO orders (order_number, table_info, items, total, status)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, order_number`,
    [order_number, table_info || 'Доставка', JSON.stringify(items), total, status || 'Новый']
  );
  return result;
}

export async function updateOrder(id: string | number, data: any) {
  const { status } = data;
  await query('UPDATE orders SET status = $1 WHERE id = $2', [status, id]);
  return { success: true };
}

export async function getNextOrderNumber() {
  const result = await queryOne<{ max_num: string }>(
    "SELECT order_number as max_num FROM orders ORDER BY id DESC LIMIT 1"
  );
  if (result?.max_num) {
    const match = result.max_num.match(/\d+/);
    const num = match ? parseInt(match[0]) + 1 : 1;
    return { next: `D-${String(num).padStart(3, '0')}` };
  }
  return { next: 'D-001' };
}

// ─── Recipes ─────────────────────────────────────────────
export async function getRecipes() {
  return queryRows('SELECT * FROM recipes ORDER BY id DESC');
}

export async function createRecipe(data: any) {
  const { name, category, cuisine, cost, price, cook_time, margin, image_url, weight } = data;
  const cat = category || cuisine || '';
  const m = margin || (price && cost ? (((price - cost) / price) * 100).toFixed(1) : 0);
  // Try with weight column first, fallback without it
  try {
    const result = await queryOne<{ id: number }>(
      'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url, weight) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [name, cat, cost, price, cook_time || 25, m, image_url || '', weight || '']
    );
    return { id: result?.id };
  } catch {
    const result = await queryOne<{ id: number }>(
      'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [name, cat, cost, price, cook_time || 25, m, image_url || '']
    );
    return { id: result?.id };
  }
}

export async function deleteRecipe(id: string | number) {
  await query('DELETE FROM recipes WHERE id = $1', [id]);
  return { success: true };
}

// ─── Incidents ───────────────────────────────────────────
export async function getIncidents() {
  return queryRows('SELECT * FROM incidents ORDER BY id');
}

export async function updateIncident(id: string | number, data: any) {
  const { status, resolution } = data;
  await query('UPDATE incidents SET status = $1, resolution = $2 WHERE id = $3', [status, resolution, id]);
  return { success: true };
}

// ─── Analytics ───────────────────────────────────────────
export async function getAnalytics() {
  const row = await queryOne<{ data: any }>("SELECT data FROM analytics_data WHERE period = 'weekly' ORDER BY id DESC LIMIT 1");
  return row?.data || {};
}

// ─── Config: Suppliers ───────────────────────────────────
export async function getSuppliers() {
  return queryRows('SELECT * FROM suppliers ORDER BY id');
}

// ─── Config: Dishes ──────────────────────────────────────
export async function getDishes() {
  return queryRows('SELECT * FROM dishes ORDER BY id');
}

// ─── Config: Catalog Recipes ─────────────────────────────
export async function getCatalogRecipes() {
  return queryRows('SELECT * FROM catalog_recipes ORDER BY id');
}

// ─── Config: Onboarding ──────────────────────────────────
export async function getOnboardingConfig() {
  const cuisineRow = await queryOne<{ value: any }>("SELECT value FROM config WHERE key = 'cuisine_options'");
  const activityRow = await queryOne<{ value: any }>("SELECT value FROM config WHERE key = 'activity_types'");
  return {
    cuisineOptions: cuisineRow?.value || [],
    activityTypes: activityRow?.value || [],
  };
}
