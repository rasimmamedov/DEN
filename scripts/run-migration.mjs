import { readFileSync } from 'fs';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';
const pool = new pg.Pool({
  connectionString,
  ssl: connectionString.includes('supabase') ? { rejectUnauthorized: false } : undefined,
});

const sql = readFileSync('migrations/001_new_modules.sql', 'utf-8');

try {
  console.log('Applying migration 001_new_modules.sql ...');
  await pool.query(sql);
  console.log('Migration applied successfully!\n');

  // Show created/existing tables
  const { rows } = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);
  console.log(`Total tables in DB: ${rows.length}`);
  rows.forEach(r => console.log(`  - ${r.table_name}`));

  // Verify new tables specifically
  const newTables = ['deliveries', 'token_transactions', 'token_balances', 'supplier_profiles', 'supplier_ratings', 'messages', 'demand_forecasts'];
  console.log('\nNew tables from migration:');
  for (const t of newTables) {
    const exists = rows.some(r => r.table_name === t);
    console.log(`  ${exists ? '✅' : '❌'} ${t}`);
  }
} catch (err) {
  console.error('Migration FAILED:', err.message);
  process.exit(1);
} finally {
  await pool.end();
}
