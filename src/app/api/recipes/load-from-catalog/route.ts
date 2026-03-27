import { NextResponse } from 'next/server';
import { queryRows, queryOne, query } from '@/lib/db';

// Full catalog with images and ingredients
const CATALOG_SEED = [
  {
    name: 'Классический бургер', cuisine: 'Европейская кухня', category: 'Основное',
    cost: 1050, price: 3200, margin: 67.2, cook_time: 15, weight: '1 порция (320г)',
    image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Говяжья котлета', amount: 150, unit: 'г', cost: 540 },
      { name: 'Булочка бриошь', amount: 1, unit: 'шт', cost: 190 },
      { name: 'Сыр чеддер', amount: 40, unit: 'г', cost: 200 },
      { name: 'Томат', amount: 50, unit: 'г', cost: 65 },
      { name: 'Соус бургерный', amount: 30, unit: 'мл', cost: 45 },
      { name: 'Маринованный огурец', amount: 20, unit: 'г', cost: 10 },
    ],
  },
  {
    name: 'Чизбургер', cuisine: 'Европейская кухня', category: 'Основное',
    cost: 1180, price: 3500, margin: 66.3, cook_time: 15, weight: '1 порция (350г)',
    image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Говяжья котлета', amount: 150, unit: 'г', cost: 540 },
      { name: 'Булочка', amount: 1, unit: 'шт', cost: 150 },
      { name: 'Двойной чеддер', amount: 60, unit: 'г', cost: 300 },
      { name: 'Бекон', amount: 30, unit: 'г', cost: 120 },
      { name: 'Соус', amount: 25, unit: 'мл', cost: 40 },
      { name: 'Латук', amount: 20, unit: 'г', cost: 30 },
    ],
  },
  {
    name: 'Паста Карбонара', cuisine: 'Европейская кухня', category: 'Паста',
    cost: 1050, price: 3000, margin: 65.0, cook_time: 20, weight: '1 порция (280г)',
    image_url: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Спагетти', amount: 120, unit: 'г', cost: 80 },
      { name: 'Гуанчиале', amount: 60, unit: 'г', cost: 350 },
      { name: 'Пармезан', amount: 40, unit: 'г', cost: 280 },
      { name: 'Желтки', amount: 3, unit: 'шт', cost: 90 },
      { name: 'Сливки', amount: 50, unit: 'мл', cost: 120 },
      { name: 'Чёрный перец', amount: 3, unit: 'г', cost: 15 },
    ],
  },
  {
    name: 'Стейк Рибай', cuisine: 'Европейская кухня', category: 'Основное',
    cost: 3600, price: 8900, margin: 59.6, cook_time: 18, weight: '1 порция (350г)',
    image_url: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Рибай стейк', amount: 300, unit: 'г', cost: 2800 },
      { name: 'Масло сливочное', amount: 30, unit: 'г', cost: 120 },
      { name: 'Чеснок', amount: 10, unit: 'г', cost: 15 },
      { name: 'Розмарин', amount: 5, unit: 'г', cost: 40 },
      { name: 'Соль морская', amount: 5, unit: 'г', cost: 10 },
      { name: 'Перец', amount: 3, unit: 'г', cost: 15 },
    ],
  },
  {
    name: 'Бешбармак', cuisine: 'Казахская кухня', category: 'Основное',
    cost: 1200, price: 3500, margin: 65.7, cook_time: 40, weight: '1 порция (450г)',
    image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Баранина', amount: 200, unit: 'г', cost: 600 },
      { name: 'Тесто домашнее', amount: 150, unit: 'г', cost: 100 },
      { name: 'Лук репчатый', amount: 100, unit: 'г', cost: 30 },
      { name: 'Бульон', amount: 200, unit: 'мл', cost: 50 },
      { name: 'Зелень', amount: 20, unit: 'г', cost: 40 },
      { name: 'Специи', amount: 10, unit: 'г', cost: 30 },
    ],
  },
  {
    name: 'Плов по-узбекски', cuisine: 'Азиатская кухня', category: 'Основное',
    cost: 800, price: 2500, margin: 68.0, cook_time: 50, weight: '1 порция (400г)',
    image_url: 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Рис девзира', amount: 150, unit: 'г', cost: 120 },
      { name: 'Баранина', amount: 120, unit: 'г', cost: 360 },
      { name: 'Морковь', amount: 100, unit: 'г', cost: 40 },
      { name: 'Лук', amount: 50, unit: 'г', cost: 15 },
      { name: 'Масло растительное', amount: 40, unit: 'мл', cost: 30 },
      { name: 'Зира, барбарис', amount: 10, unit: 'г', cost: 50 },
    ],
  },
  {
    name: 'Лагман', cuisine: 'Азиатская кухня', category: 'Супы',
    cost: 700, price: 2200, margin: 68.2, cook_time: 35, weight: '1 порция (400г)',
    image_url: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Лапша', amount: 150, unit: 'г', cost: 80 },
      { name: 'Говядина', amount: 100, unit: 'г', cost: 300 },
      { name: 'Перец болгарский', amount: 50, unit: 'г', cost: 60 },
      { name: 'Томаты', amount: 80, unit: 'г', cost: 50 },
      { name: 'Лук, чеснок', amount: 40, unit: 'г', cost: 20 },
      { name: 'Специи, зелень', amount: 15, unit: 'г', cost: 40 },
    ],
  },
  {
    name: 'Манты', cuisine: 'Казахская кухня', category: 'Основное',
    cost: 900, price: 2800, margin: 67.9, cook_time: 45, weight: '5 шт (350г)',
    image_url: 'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?w=400&h=300&fit=crop',
    ingredients: [
      { name: 'Тесто', amount: 200, unit: 'г', cost: 80 },
      { name: 'Баранина', amount: 150, unit: 'г', cost: 450 },
      { name: 'Лук', amount: 80, unit: 'г', cost: 25 },
      { name: 'Тыква', amount: 50, unit: 'г', cost: 30 },
      { name: 'Курдючный жир', amount: 20, unit: 'г', cost: 40 },
      { name: 'Специи', amount: 10, unit: 'г', cost: 25 },
    ],
  },
];

export async function POST() {
  try {
    // Ensure weight column exists on recipes table
    await query(`ALTER TABLE recipes ADD COLUMN IF NOT EXISTS weight TEXT DEFAULT ''`).catch(() => {});
    // Ensure recipe_ingredients table exists
    await query(`CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id SERIAL PRIMARY KEY,
      recipe_id INT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      unit TEXT NOT NULL DEFAULT 'г',
      cost DOUBLE PRECISION DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT now()
    )`).catch(() => {});

    // Use built-in catalog seed (reliable, with images & ingredients)
    let loaded = 0;

    for (const item of CATALOG_SEED) {
      // Check if recipe already exists by name
      const existing = await queryOne<{ id: number }>('SELECT id FROM recipes WHERE name = $1', [item.name]);
      if (existing) continue;

      const inserted = await queryOne<{ id: number }>(
        'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url, weight) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
        [item.name, item.category, item.cost, item.price, item.cook_time, item.margin, item.image_url, item.weight]
      );

      for (const ing of item.ingredients) {
        await query(
          'INSERT INTO recipe_ingredients (recipe_id, name, amount, unit, cost) VALUES ($1, $2, $3, $4, $5)',
          [inserted?.id, ing.name, ing.amount, ing.unit, ing.cost]
        );
      }
      loaded++;
    }

    return NextResponse.json({ loaded, total: CATALOG_SEED.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
