import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

const app = express();
const PORT = 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// === PostgreSQL connection ===
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://rasim@localhost:5432/dinner_app';
const pool = new Pool({ connectionString: DATABASE_URL });

// Verify connection on startup and ensure storage_zones table exists
pool.query('SELECT 1')
  .then(async () => {
    console.log('✅ PostgreSQL connected successfully');
    // Auto-create storage_zones table if it doesn't exist
    await pool.query(`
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
      )
    `);
    console.log('✅ storage_zones table ready');

    // Auto-create recipe_ingredients table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS recipe_ingredients (
        id SERIAL PRIMARY KEY,
        recipe_id INT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        amount DOUBLE PRECISION NOT NULL,
        unit TEXT NOT NULL DEFAULT 'г',
        cost DOUBLE PRECISION DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now()
      )
    `);

    // Add missing columns to recipes table
    await pool.query(`
      ALTER TABLE recipes ADD COLUMN IF NOT EXISTS category TEXT;
      ALTER TABLE recipes ADD COLUMN IF NOT EXISTS cook_time INT DEFAULT 25;
      ALTER TABLE recipes ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';
      ALTER TABLE recipes ADD COLUMN IF NOT EXISTS weight TEXT DEFAULT '';
    `).catch(() => {});

    // Add missing columns to catalog_recipes table
    await pool.query(`
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS category TEXT;
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS cook_time INT DEFAULT 25;
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS weight TEXT DEFAULT '';
      ALTER TABLE catalog_recipes ADD COLUMN IF NOT EXISTS ingredients JSONB DEFAULT '[]';
    `).catch(() => {});

    // === ROLE MIGRATION: admin → chef ===
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'`).catch(() => {});
    await pool.query(`UPDATE users SET role = 'chef' WHERE role = 'admin'`).catch(() => {});
    await pool.query(`UPDATE invite_codes SET role = 'chef' WHERE role = 'admin'`).catch(() => {});
    console.log('✅ Roles migrated (admin → chef), permissions column ready');

    // Update catalog with full data if images are missing
    const { rows: catCheck } = await pool.query("SELECT image_url FROM catalog_recipes WHERE id = 1");
    if (catCheck.length === 0 || !catCheck[0].image_url) {
      await pool.query('DELETE FROM catalog_recipes');
      await pool.query(`
        INSERT INTO catalog_recipes (name, cuisine, category, cost, price, margin, cook_time, weight, image_url, ingredients) VALUES
        ('Классический бургер', 'Европейская кухня', 'Основное', 1050, 3200, 67.2, 15, '1 порция (320г)', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop', '[{"name":"Говяжья котлета","amount":150,"unit":"г","cost":540},{"name":"Булочка бриошь","amount":1,"unit":"шт","cost":190},{"name":"Сыр чеддер","amount":40,"unit":"г","cost":200},{"name":"Томат","amount":50,"unit":"г","cost":65},{"name":"Соус бургерный","amount":30,"unit":"мл","cost":45},{"name":"Маринованный огурец","amount":20,"unit":"г","cost":10}]'),
        ('Чизбургер', 'Европейская кухня', 'Основное', 1180, 3500, 66.3, 15, '1 порция (350г)', 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&h=300&fit=crop', '[{"name":"Говяжья котлета","amount":150,"unit":"г","cost":540},{"name":"Булочка","amount":1,"unit":"шт","cost":150},{"name":"Двойной чеддер","amount":60,"unit":"г","cost":300},{"name":"Бекон","amount":30,"unit":"г","cost":120},{"name":"Соус","amount":25,"unit":"мл","cost":40},{"name":"Латук","amount":20,"unit":"г","cost":30}]'),
        ('Паста Карбонара', 'Европейская кухня', 'Паста', 1050, 3000, 65.0, 20, '1 порция (280г)', 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400&h=300&fit=crop', '[{"name":"Спагетти","amount":120,"unit":"г","cost":80},{"name":"Гуанчиале","amount":60,"unit":"г","cost":350},{"name":"Пармезан","amount":40,"unit":"г","cost":280},{"name":"Желтки","amount":3,"unit":"шт","cost":90},{"name":"Сливки","amount":50,"unit":"мл","cost":120},{"name":"Чёрный перец","amount":3,"unit":"г","cost":15}]'),
        ('Цезарь с курицей', 'Европейская кухня', 'Салаты', 900, 2700, 66.7, 12, '1 порция (250г)', 'https://images.unsplash.com/photo-1546793665-c74683f339c1?w=400&h=300&fit=crop', '[{"name":"Куриное филе","amount":120,"unit":"г","cost":300},{"name":"Романо","amount":80,"unit":"г","cost":150},{"name":"Пармезан","amount":25,"unit":"г","cost":175},{"name":"Крутоны","amount":30,"unit":"г","cost":50},{"name":"Соус Цезарь","amount":40,"unit":"мл","cost":120},{"name":"Яйцо перепелиное","amount":2,"unit":"шт","cost":40}]'),
        ('Том Ям с креветками', 'Азиатская кухня', 'Супы', 1650, 4500, 63.3, 25, '1 порция (350мл)', 'https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?w=400&h=300&fit=crop', '[{"name":"Креветки тигровые","amount":120,"unit":"г","cost":680},{"name":"Кокосовое молоко","amount":100,"unit":"мл","cost":180},{"name":"Грибы шиитаке","amount":50,"unit":"г","cost":250},{"name":"Паста Том Ям","amount":30,"unit":"г","cost":200},{"name":"Лемонграсс","amount":10,"unit":"г","cost":80},{"name":"Лайм","amount":1,"unit":"шт","cost":60}]'),
        ('Стейк Рибай', 'Европейская кухня', 'Основное', 3600, 8900, 59.6, 18, '1 порция (350г)', 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=400&h=300&fit=crop', '[{"name":"Рибай стейк","amount":300,"unit":"г","cost":2800},{"name":"Масло сливочное","amount":30,"unit":"г","cost":120},{"name":"Чеснок","amount":10,"unit":"г","cost":15},{"name":"Розмарин","amount":5,"unit":"г","cost":40},{"name":"Соль морская","amount":5,"unit":"г","cost":10},{"name":"Перец","amount":3,"unit":"г","cost":15}]'),
        ('Пицца Маргарита', 'Европейская кухня', 'Пицца', 750, 2400, 68.8, 22, '1 шт (30см)', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&h=300&fit=crop', '[{"name":"Тесто","amount":250,"unit":"г","cost":100},{"name":"Моцарелла","amount":150,"unit":"г","cost":350},{"name":"Томатный соус","amount":80,"unit":"мл","cost":60},{"name":"Базилик","amount":10,"unit":"г","cost":80},{"name":"Оливковое масло","amount":15,"unit":"мл","cost":90},{"name":"Пармезан","amount":20,"unit":"г","cost":140}]'),
        ('Фиш энд Чипс', 'Европейская кухня', 'Основное', 1300, 3200, 59.4, 20, '1 порция (380г)', 'https://images.unsplash.com/photo-1579208030886-b1f5b6b0a7a3?w=400&h=300&fit=crop', '[{"name":"Филе трески","amount":200,"unit":"г","cost":600},{"name":"Картофель фри","amount":150,"unit":"г","cost":120},{"name":"Мука","amount":50,"unit":"г","cost":20},{"name":"Пиво (тесто)","amount":100,"unit":"мл","cost":80},{"name":"Соус тартар","amount":40,"unit":"мл","cost":120},{"name":"Лимон","amount":1,"unit":"шт","cost":60}]'),
        ('Тирамису', 'Европейская кухня', 'Десерты', 850, 2200, 61.4, 30, '1 порция (180г)', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&h=300&fit=crop', '[{"name":"Маскарпоне","amount":100,"unit":"г","cost":350},{"name":"Савоярди","amount":50,"unit":"г","cost":150},{"name":"Эспрессо","amount":60,"unit":"мл","cost":80},{"name":"Желтки","amount":2,"unit":"шт","cost":60},{"name":"Сахар","amount":30,"unit":"г","cost":10},{"name":"Какао","amount":10,"unit":"г","cost":50}]')
      `);
      console.log('✅ Catalog recipes updated with images & ingredients');
    }

    console.log('✅ recipe_ingredients table ready');
  })
  .catch((err) => {
    console.error('❌ PostgreSQL connection failed:', err.message);
    process.exit(1);
  });

// === HEALTH CHECK ===
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', mode: 'postgresql' });
  } catch (err: any) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// === AUTH HELPERS ===
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const hashBuffer = Buffer.from(hash, 'hex');
  const derivedKey = scryptSync(password, salt, 64);
  return timingSafeEqual(hashBuffer, derivedKey);
}

function generateToken(): string {
  return randomBytes(32).toString('hex');
}

function generateInviteCode(): string {
  return randomBytes(4).toString('hex').toUpperCase(); // 8-char code like "A1B2C3D4"
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

// Auth middleware — extracts user from session token
async function getAuthUser(req: express.Request) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies['session_token'];
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.kitchen_id, u.onboarding_completed,
            u.permissions, k.name as kitchen_name
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     LEFT JOIN kitchen k ON u.kitchen_id = k.id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token]
  );
  return rows[0] || null;
}

// === AUTH: REGISTER (creates kitchen + owner) ===
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, kitchen_name } = req.body;
    if (!name || !email || !password || !kitchen_name) {
      return res.status(400).json({ error: 'Все поля обязательны' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
    }

    // Check if email already exists
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    }

    const password_hash = hashPassword(password);

    // Create kitchen first
    const { rows: kitchenRows } = await pool.query(
      'INSERT INTO kitchen (name) VALUES ($1) RETURNING id',
      [kitchen_name]
    );
    const kitchenId = kitchenRows[0].id;

    // Create owner user linked to kitchen
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash, role, kitchen_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, kitchen_id, onboarding_completed',
      [name, email.toLowerCase(), password_hash, 'owner', kitchenId]
    );
    const user = { ...rows[0], kitchen_name };

    // Create session
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    res.setHeader('Set-Cookie', `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`);
    res.status(201).json({ user });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === AUTH: JOIN (join kitchen by invite code) ===
app.post('/api/auth/join', async (req, res) => {
  try {
    const { name, email, password, invite_code } = req.body;
    if (!name || !email || !password || !invite_code) {
      return res.status(400).json({ error: 'Все поля обязательны' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
    }

    // Check email
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    }

    // Validate invite code
    const { rows: codeRows } = await pool.query(
      `SELECT ic.*, k.name as kitchen_name FROM invite_codes ic
       JOIN kitchen k ON ic.kitchen_id = k.id
       WHERE ic.code = $1 AND ic.used_by IS NULL AND ic.expires_at > now()`,
      [invite_code.toUpperCase()]
    );
    if (codeRows.length === 0) {
      return res.status(400).json({ error: 'Инвайт-код недействителен или истёк' });
    }
    const invite = codeRows[0];

    const password_hash = hashPassword(password);

    // Create user with role from invite
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed) VALUES ($1, $2, $3, $4, $5, true) RETURNING id, name, email, role, kitchen_id, onboarding_completed',
      [name, email.toLowerCase(), password_hash, invite.role, invite.kitchen_id]
    );
    const user = { ...rows[0], kitchen_name: invite.kitchen_name };

    // Mark invite as used
    await pool.query(
      'UPDATE invite_codes SET used_by = $1, used_at = now() WHERE id = $2',
      [user.id, invite.id]
    );

    // Create session
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    res.setHeader('Set-Cookie', `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`);
    res.status(201).json({ user });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === AUTH: LOGIN ===
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email и пароль обязательны' });
    }

    const { rows } = await pool.query(
      `SELECT u.*, k.name as kitchen_name FROM users u
       LEFT JOIN kitchen k ON u.kitchen_id = k.id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const user = rows[0];
    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    // Create session
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    res.setHeader('Set-Cookie', `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`);
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        kitchen_id: user.kitchen_id,
        kitchen_name: user.kitchen_name,
        onboarding_completed: user.onboarding_completed,
        permissions: user.permissions || {},
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === AUTH: ME (current user) ===
app.get('/api/auth/me', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    res.json({ user });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === AUTH: LOGOUT ===
app.post('/api/auth/logout', async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies['session_token'];
    if (token) {
      await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
    }
    res.setHeader('Set-Cookie', 'session_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === AUTH: UPDATE ONBOARDING STATUS ===
app.patch('/api/auth/onboarding-complete', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    await pool.query('UPDATE users SET onboarding_completed = true WHERE id = $1', [user.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INVITE CODES: CREATE ===
app.post('/api/invite-codes', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    if (user.role !== 'owner') {
      return res.status(403).json({ error: 'Только владелец может создавать инвайт-коды' });
    }
    if (!user.kitchen_id) {
      return res.status(400).json({ error: 'Нет привязанной кухни' });
    }

    const { role, expires_hours } = req.body;
    const validRole = ['cook', 'chef'].includes(role) ? role : 'cook';
    const hours = Math.max(1, Math.min(720, expires_hours || 24)); // 1h to 30 days

    const code = generateInviteCode();
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);

    const { rows } = await pool.query(
      'INSERT INTO invite_codes (code, kitchen_id, role, created_by, expires_at) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [code, user.kitchen_id, validRole, user.id, expiresAt]
    );
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INVITE CODES: LIST (for current kitchen) ===
app.get('/api/invite-codes', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    if (user.role !== 'owner') {
      return res.status(403).json({ error: 'Нет доступа' });
    }
    const { rows } = await pool.query(
      `SELECT ic.*, u_created.name as created_by_name, u_used.name as used_by_name
       FROM invite_codes ic
       LEFT JOIN users u_created ON ic.created_by = u_created.id
       LEFT JOIN users u_used ON ic.used_by = u_used.id
       WHERE ic.kitchen_id = $1
       ORDER BY ic.created_at DESC`,
      [user.kitchen_id]
    );
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INVITE CODES: DELETE ===
app.delete('/api/invite-codes/:id', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    if (user.role !== 'owner') {
      return res.status(403).json({ error: 'Нет доступа' });
    }
    await pool.query('DELETE FROM invite_codes WHERE id = $1 AND kitchen_id = $2', [req.params.id, user.kitchen_id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INVITE CODES: VALIDATE (public, for join page) ===
app.get('/api/invite-codes/validate/:code', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ic.role, ic.expires_at, k.name as kitchen_name
       FROM invite_codes ic
       JOIN kitchen k ON ic.kitchen_id = k.id
       WHERE ic.code = $1 AND ic.used_by IS NULL AND ic.expires_at > now()`,
      [req.params.code.toUpperCase()]
    );
    if (rows.length === 0) {
      return res.status(404).json({ valid: false, error: 'Код недействителен или истёк' });
    }
    res.json({ valid: true, role: rows[0].role, kitchen_name: rows[0].kitchen_name, expires_at: rows[0].expires_at });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === KITCHEN TEAM: List users in current kitchen ===
app.get('/api/kitchen/team', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user || !user.kitchen_id) {
      return res.status(401).json({ error: 'Не авторизован' });
    }
    const { rows } = await pool.query(
      'SELECT id, name, email, role, permissions, created_at FROM users WHERE kitchen_id = $1 ORDER BY created_at',
      [user.kitchen_id]
    );
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === KITCHEN TEAM: Update user permissions (owner only) ===
app.patch('/api/kitchen/team/:id/permissions', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user || user.role !== 'owner') {
      return res.status(403).json({ error: 'Только владелец может менять права' });
    }
    const targetId = parseInt(req.params.id);
    // Verify target is in same kitchen
    const { rows: targetRows } = await pool.query(
      'SELECT id, role, kitchen_id FROM users WHERE id = $1 AND kitchen_id = $2',
      [targetId, user.kitchen_id]
    );
    if (targetRows.length === 0) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    const { permissions } = req.body;
    await pool.query('UPDATE users SET permissions = $1 WHERE id = $2', [JSON.stringify(permissions), targetId]);
    res.json({ success: true, permissions });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === KITCHEN TEAM: Update user role (owner only) ===
app.patch('/api/kitchen/team/:id/role', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user || user.role !== 'owner') {
      return res.status(403).json({ error: 'Только владелец может менять роли' });
    }
    const targetId = parseInt(req.params.id);
    if (targetId === user.id) {
      return res.status(400).json({ error: 'Нельзя изменить свою роль' });
    }
    const { role } = req.body;
    if (!['cook', 'chef'].includes(role)) {
      return res.status(400).json({ error: 'Недопустимая роль' });
    }
    const { rows } = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 AND kitchen_id = $3 RETURNING id, name, email, role',
      [role, targetId, user.kitchen_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === KITCHEN TEAM: Remove member (owner only) ===
app.delete('/api/kitchen/team/:id', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user || user.role !== 'owner') {
      return res.status(403).json({ error: 'Только владелец может удалять сотрудников' });
    }
    const targetId = parseInt(req.params.id);
    if (targetId === user.id) {
      return res.status(400).json({ error: 'Нельзя удалить себя' });
    }
    await pool.query('DELETE FROM users WHERE id = $1 AND kitchen_id = $2 AND role != $3', [targetId, user.kitchen_id, 'owner']);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === KITCHEN ===
app.get('/api/kitchen', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM kitchen ORDER BY id DESC LIMIT 1');
    res.json(rows[0] || {});
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/kitchen', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    const { address, lat, lng, activity_type, cuisine_types, planogram_loaded } = req.body;

    // If authenticated, update user's kitchen
    if (user && user.kitchen_id) {
      await pool.query(
        'UPDATE kitchen SET address=$1, lat=$2, lng=$3, activity_type=$4, cuisine_types=$5, planogram_loaded=$6 WHERE id=$7',
        [address, lat, lng, activity_type, JSON.stringify(cuisine_types), !!planogram_loaded, user.kitchen_id]
      );
    } else {
      const { rows } = await pool.query('SELECT id FROM kitchen ORDER BY id DESC LIMIT 1');
      if (rows.length > 0) {
        await pool.query(
          'UPDATE kitchen SET address=$1, lat=$2, lng=$3, activity_type=$4, cuisine_types=$5, planogram_loaded=$6 WHERE id=$7',
          [address, lat, lng, activity_type, JSON.stringify(cuisine_types), !!planogram_loaded, rows[0].id]
        );
      } else {
        await pool.query(
          'INSERT INTO kitchen (address, lat, lng, activity_type, cuisine_types, planogram_loaded) VALUES ($1, $2, $3, $4, $5, $6)',
          [address, lat, lng, activity_type, JSON.stringify(cuisine_types), !!planogram_loaded]
        );
      }
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/kitchen — alias for onboarding page compatibility
app.post('/api/kitchen', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    const { address, activityType, cuisines, location } = req.body;

    const kitchenId = user?.kitchen_id;
    if (!kitchenId) {
      return res.status(400).json({ error: 'Кухня не найдена' });
    }

    await pool.query(
      'UPDATE kitchen SET address=$1, lat=$2, lng=$3, activity_type=$4, cuisine_types=$5 WHERE id=$6',
      [address, location?.latitude, location?.longitude, activityType, JSON.stringify(cuisines || []), kitchenId]
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === STORAGE ZONES ===
const DEFAULT_ZONES = [
  { name: 'Зона приёмки', color: '#FEE2E2', border_color: '#EF4444', sort_order: 0 },
  { name: 'Сухое хранение', color: '#FEF3C7', border_color: '#F59E0B', sort_order: 1 },
  { name: 'Холодильник', color: '#DBEAFE', border_color: '#3B82F6', sort_order: 2 },
  { name: 'Рабочая зона', color: '#D1FAE5', border_color: '#10B981', sort_order: 3 },
  { name: 'Морозильник', color: '#EDE9FE', border_color: '#8B5CF6', sort_order: 4 },
];

// Generate default zones for a kitchen
app.post('/api/storage-zones/generate', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Не авторизован' });

    const kitchenId = user.kitchen_id;
    if (!kitchenId) return res.status(400).json({ error: 'Кухня не найдена' });

    // Check if zones already exist
    const { rows: existing } = await pool.query(
      'SELECT id FROM storage_zones WHERE kitchen_id = $1', [kitchenId]
    );
    if (existing.length > 0) {
      // Return existing zones
      const { rows: zones } = await pool.query(
        'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order', [kitchenId]
      );
      return res.json({ zones, generated: false });
    }

    // Generate default zones
    for (const zone of DEFAULT_ZONES) {
      await pool.query(
        'INSERT INTO storage_zones (kitchen_id, name, color, border_color, sort_order) VALUES ($1, $2, $3, $4, $5)',
        [kitchenId, zone.name, zone.color, zone.border_color, zone.sort_order]
      );
    }

    // Mark planogram as loaded
    await pool.query('UPDATE kitchen SET planogram_loaded = true WHERE id = $1', [kitchenId]);

    const { rows: zones } = await pool.query(
      'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order', [kitchenId]
    );
    res.json({ zones, generated: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get zones for current kitchen
app.get('/api/storage-zones', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Не авторизован' });

    const kitchenId = user.kitchen_id;
    if (!kitchenId) return res.json([]);

    const { rows } = await pool.query(
      'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order', [kitchenId]
    );
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update zone (name, camera, scale info)
app.patch('/api/storage-zones/:id', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Не авторизован' });

    const { name, camera_id, camera_url, scale_id, scale_unit, is_active } = req.body;
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (name !== undefined) { sets.push(`name = $${idx++}`); vals.push(name); }
    if (camera_id !== undefined) { sets.push(`camera_id = $${idx++}`); vals.push(camera_id); }
    if (camera_url !== undefined) { sets.push(`camera_url = $${idx++}`); vals.push(camera_url); }
    if (scale_id !== undefined) { sets.push(`scale_id = $${idx++}`); vals.push(scale_id); }
    if (scale_unit !== undefined) { sets.push(`scale_unit = $${idx++}`); vals.push(scale_unit); }
    if (is_active !== undefined) { sets.push(`is_active = $${idx++}`); vals.push(is_active); }

    if (sets.length === 0) return res.status(400).json({ error: 'Нет данных для обновления' });

    vals.push(req.params.id);
    vals.push(user.kitchen_id);
    await pool.query(
      `UPDATE storage_zones SET ${sets.join(', ')} WHERE id = $${idx++} AND kitchen_id = $${idx}`,
      vals
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint for scale/camera data push (for future IoT integration)
app.post('/api/storage-zones/:id/sync', async (req, res) => {
  try {
    const { weight, item_count } = req.body;
    await pool.query(
      'UPDATE storage_zones SET last_weight = $1, last_item_count = $2, last_sync_at = now() WHERE id = $3',
      [weight, item_count, req.params.id]
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === RECIPES ===
app.get('/api/recipes', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM recipes ORDER BY id DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/recipes', async (req, res) => {
  try {
    const { name, category, cuisine, cost, price, cook_time, margin, image_url } = req.body;
    const cat = category || cuisine || '';
    const m = margin || (price && cost ? (((price - cost) / price) * 100).toFixed(1) : 0);
    const { rows } = await pool.query(
      'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
      [name, cat, cost, price, cook_time || 25, m, image_url || '']
    );
    res.json({ id: rows[0].id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/recipes/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM recipe_ingredients WHERE recipe_id = $1', [req.params.id]);
    await pool.query('DELETE FROM recipes WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Bulk load recipes from catalog
app.post('/api/recipes/load-from-catalog', async (req, res) => {
  try {
    const { rows: catalog } = await pool.query('SELECT * FROM catalog_recipes ORDER BY id');
    let loaded = 0;

    for (const item of catalog) {
      // Check if recipe already exists by name
      const { rows: existing } = await pool.query('SELECT id FROM recipes WHERE name = $1', [item.name]);
      if (existing.length > 0) continue;

      const margin = item.margin || (item.price && item.cost ? (((item.price - item.cost) / item.price) * 100).toFixed(1) : 0);
      const { rows: inserted } = await pool.query(
        'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url, weight) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
        [item.name, item.category || item.cuisine || '', item.cost, item.price, item.cook_time || 25, margin, item.image_url || '', item.weight || '']
      );

      // Add ingredients if available
      const ingredients = typeof item.ingredients === 'string' ? JSON.parse(item.ingredients) : (item.ingredients || []);
      for (const ing of ingredients) {
        await pool.query(
          'INSERT INTO recipe_ingredients (recipe_id, name, amount, unit, cost) VALUES ($1, $2, $3, $4, $5)',
          [inserted[0].id, ing.name, ing.amount, ing.unit, ing.cost || 0]
        );
      }
      loaded++;
    }

    res.json({ loaded, total: catalog.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get recipe with ingredients
app.get('/api/recipes/:id', async (req, res) => {
  try {
    const { rows: recipe } = await pool.query('SELECT * FROM recipes WHERE id = $1', [req.params.id]);
    if (recipe.length === 0) return res.status(404).json({ error: 'Рецепт не найден' });

    const { rows: ingredients } = await pool.query(
      'SELECT * FROM recipe_ingredients WHERE recipe_id = $1 ORDER BY id', [req.params.id]
    );

    res.json({ ...recipe[0], ingredients });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update recipe price
app.patch('/api/recipes/:id', async (req, res) => {
  try {
    const { price, cost } = req.body;
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (price !== undefined) { sets.push(`price = $${idx++}`); vals.push(price); }
    if (cost !== undefined) { sets.push(`cost = $${idx++}`); vals.push(cost); }

    if (sets.length > 0) {
      vals.push(req.params.id);
      await pool.query(`UPDATE recipes SET ${sets.join(', ')} WHERE id = $${idx}`, vals);

      // Recalc margin
      const { rows } = await pool.query('SELECT cost, price FROM recipes WHERE id = $1', [req.params.id]);
      if (rows.length > 0 && rows[0].price > 0) {
        const margin = (((rows[0].price - rows[0].cost) / rows[0].price) * 100).toFixed(1);
        await pool.query('UPDATE recipes SET margin = $1 WHERE id = $2', [margin, req.params.id]);
      }
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update ingredient amount
app.patch('/api/recipe-ingredients/:id', async (req, res) => {
  try {
    const { amount } = req.body;
    await pool.query('UPDATE recipe_ingredients SET amount = $1 WHERE id = $2', [amount, req.params.id]);

    // Recalc recipe cost
    const { rows: ing } = await pool.query('SELECT recipe_id FROM recipe_ingredients WHERE id = $1', [req.params.id]);
    if (ing.length > 0) {
      const { rows: allIngs } = await pool.query('SELECT cost FROM recipe_ingredients WHERE recipe_id = $1', [ing[0].recipe_id]);
      const totalCost = allIngs.reduce((sum: number, i: any) => sum + (i.cost || 0), 0);
      await pool.query('UPDATE recipes SET cost = $1 WHERE id = $2', [totalCost, ing[0].recipe_id]);

      const { rows: r } = await pool.query('SELECT cost, price FROM recipes WHERE id = $1', [ing[0].recipe_id]);
      if (r.length > 0 && r[0].price > 0) {
        const margin = (((r[0].price - r[0].cost) / r[0].price) * 100).toFixed(1);
        await pool.query('UPDATE recipes SET margin = $1 WHERE id = $2', [margin, ing[0].recipe_id]);
      }
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INVENTORY ===
app.get('/api/inventory', async (req, res) => {
  try {
    const { status } = req.query;
    let result;
    if (status && status !== 'все' && status !== 'Все') {
      result = await pool.query('SELECT * FROM inventory WHERE status = $1 ORDER BY id', [status]);
    } else {
      result = await pool.query('SELECT * FROM inventory ORDER BY id');
    }
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/inventory', async (req, res) => {
  try {
    const { name, zone, amount, unit, days_left, min_stock, status, supplier } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO inventory (name, zone, amount, unit, days_left, min_stock, status, supplier) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
      [name, zone, amount, unit, days_left, min_stock || 0, status, supplier || null]
    );
    res.json({ id: rows[0].id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/inventory/:id', async (req, res) => {
  try {
    const { name, zone, amount, unit, days_left, min_stock, status } = req.body;
    await pool.query(
      'UPDATE inventory SET name=$1, zone=$2, amount=$3, unit=$4, days_left=$5, min_stock=$6, status=$7 WHERE id=$8',
      [name, zone, amount, unit, days_left, min_stock || 0, status, req.params.id]
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/inventory/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM inventory WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === SUPPLIER ORDERS ===
app.get('/api/supplier-orders', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM supplier_orders ORDER BY id');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/supplier-orders', async (req, res) => {
  try {
    const { supplier, items } = req.body;
    if (!supplier || !items) {
      return res.status(400).json({ error: 'supplier and items are required' });
    }
    const { rows } = await pool.query(
      'INSERT INTO supplier_orders (supplier, items, delivery_status, timing_status) VALUES ($1, $2, $3, $4) RETURNING *',
      [supplier, items, 'Ожидаем подтверждения', 'ожидаем']
    );
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === ORDERS ===
app.get('/api/orders', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM orders ORDER BY id DESC');
    // items is already JSONB in PostgreSQL, no need to parse
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { order_number, table_info, items, total, status } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO orders (order_number, table_info, items, total, status) VALUES ($1, $2, $3, $4, $5) RETURNING id, order_number',
      [order_number, table_info || 'Доставка', JSON.stringify(items), total, status || 'Новый']
    );
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/orders/:id', async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE orders SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/next-number', async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT order_number FROM orders ORDER BY id DESC LIMIT 1");
    if (rows.length > 0) {
      const last = rows[0].order_number;
      const match = last.match(/\d+/);
      const num = match ? parseInt(match[0]) + 1 : 1;
      res.json({ next: `D-${String(num).padStart(3, '0')}` });
    } else {
      res.json({ next: 'D-001' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === INCIDENTS ===
app.get('/api/incidents', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM incidents ORDER BY id');
    // timeline is already JSONB in PostgreSQL, no need to parse
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/incidents/:id', async (req, res) => {
  try {
    const { status, resolution } = req.body;
    await pool.query('UPDATE incidents SET status = $1, resolution = $2 WHERE id = $3', [status, resolution, req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === ANALYTICS ===
app.get('/api/analytics', async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT data FROM analytics_data WHERE period = 'weekly' ORDER BY id DESC LIMIT 1");
    if (rows.length > 0) {
      res.json(rows[0].data);
    } else {
      // Fallback static data
      res.json({
        revenue: 156000,
        avgCheck: 3319,
        totalOrders: 47,
        foodCost: 31.2,
        revenueTrend: 12,
        checkTrend: 8,
        ordersTrend: 3,
        foodCostTrend: -2,
        weeklyRevenue: [
          { day: 'Пн', value: 125000 },
          { day: 'Вт', value: 138000 },
          { day: 'Ср', value: 142000 },
          { day: 'Чт', value: 155000 },
          { day: 'Пт', value: 168000 },
          { day: 'Сб', value: 192000 },
          { day: 'Вс', value: 145000 },
        ],
        topDishes: [
          { name: 'Бешбармак', sales: 187, revenue: '654,500₸', trend: 'up' },
          { name: 'Плов по-узбекски', sales: 156, revenue: '390,000₸', trend: 'up' },
          { name: 'Лагман', sales: 134, revenue: '294,800₸', trend: 'up' },
          { name: 'Манты', sales: 112, revenue: '313,600₸', trend: 'flat' },
          { name: 'Самса', sales: 98, revenue: '147,000₸', trend: 'flat' },
        ],
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === CATALOG RECIPES ===
app.get('/api/catalog-recipes', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM catalog_recipes ORDER BY id');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === DISHES ===
app.get('/api/dishes', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM dishes ORDER BY id');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === SUPPLIERS ===
app.get('/api/suppliers', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM suppliers ORDER BY id');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// === CONFIG ===
app.get('/api/config/:key', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT value FROM config WHERE key = $1', [req.params.key]);
    if (rows.length > 0) {
      res.json(rows[0].value);
    } else {
      res.status(404).json({ error: 'Config not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 API server running on http://localhost:${PORT} (PostgreSQL mode)`);
});
