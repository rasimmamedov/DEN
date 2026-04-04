-- ================================================
-- DEN — Supabase Migration: supplier_products + seed data
-- Run this in Supabase SQL Editor
-- ================================================

-- 1) Create table
CREATE TABLE IF NOT EXISTS supplier_products (
  id SERIAL PRIMARY KEY,
  supplier_id INT REFERENCES suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  unit TEXT NOT NULL DEFAULT 'кг',
  image_url TEXT,
  in_stock BOOLEAN DEFAULT true,
  min_order DECIMAL(10,2) DEFAULT 1,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_products_supplier ON supplier_products(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_products_category ON supplier_products(category);

-- 2) Clean existing data (idempotent)
DELETE FROM supplier_products;

-- 3) Seed: insert products by supplier name (safe for any ID sequence)

-- КазМясо
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Говядина вырезка',    'Мясо', 2500.00, 'кг', 'https://images.unsplash.com/photo-1588347818036-558601350947?w=400&h=300&fit=crop',  true, 1.0,   'Мраморная говядина высшего сорта. Идеально для стейков и жарки на гриле.'),
  ('Курица филе',         'Мясо', 1800.00, 'кг', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&h=300&fit=crop',  true, 1.0,   'Охлаждённое куриное филе без кожи. Диетический продукт для здорового меню.'),
  ('Баранина',            'Мясо', 3500.00, 'кг', 'https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?w=400&h=300&fit=crop',  true, 2.0,   'Свежая баранина на кости. Отлично подходит для плова и шурпы.'),
  ('Фарш говяжий',        'Мясо', 2000.00, 'кг', 'https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?w=400&h=300&fit=crop', true, 1.0,   'Домашний говяжий фарш. Без добавок и консервантов, только натуральное мясо.'),
  ('Печень говяжья',      'Мясо', 1500.00, 'кг', 'https://images.unsplash.com/photo-1588347818036-558601350947?w=400&h=300&fit=crop',  true, 1.0,   'Свежая говяжья печень первой категории. Богата железом.'),
  ('Свинина корейка',     'Мясо', 2200.00, 'кг', 'https://images.unsplash.com/photo-1588347818036-558601350947?w=400&h=300&fit=crop',  true, 2.0,   'Свиная корейка на кости, охлаждённая. Нежное мясо для запекания.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'КазМясо';

-- Рыба KZ
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Сёмга филе',          'Рыба',         4500.00, 'кг', 'https://images.unsplash.com/photo-1574781330855-d0db8cc6a79c?w=400&h=300&fit=crop',  true,  1.0,   'Охлаждённая атлантическая сёмга. Премиальное качество для суши и стейков.'),
  ('Форель целая',        'Рыба',         3800.00, 'кг', 'https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=400&h=300&fit=crop',  true,  1.0,   'Свежая радужная форель. Выращена в чистых горных водах.'),
  ('Дорадо',              'Рыба',         3200.00, 'кг', 'https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=400&h=300&fit=crop',  true,  1.0,   'Средиземноморская дорадо свежего улова. Нежное белое мясо.'),
  ('Судак филе',          'Рыба',         2800.00, 'кг', 'https://images.unsplash.com/photo-1574781330855-d0db8cc6a79c?w=400&h=300&fit=crop',  true,  1.0,   'Филе судака без костей, охлаждённое. Идеально для жарки.'),
  ('Креветки тигровые',   'Морепродукты', 5500.00, 'кг', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=400&h=300&fit=crop',  true,  0.5,   'Крупные тигровые креветки, свежемороженые. Размер 16/20.'),
  ('Кальмар тушка',       'Морепродукты', 2400.00, 'кг', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=400&h=300&fit=crop',  true,  1.0,   'Очищенный кальмар, тушка целиком. Для гриля и салатов.'),
  ('Мидии',               'Морепродукты', 3000.00, 'кг', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=400&h=300&fit=crop',  false, 1.0,   'Мидии в ракушках, свежемороженые.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'Рыба KZ';

-- Молочный Двор
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Молоко 3.2%',         'Молочные', 650.00,  'л',  'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',  true, 1.0,   'Натуральное коровье молоко 3.2%. Свежее, без порошка.'),
  ('Сметана 20%',         'Молочные', 800.00,  'кг', 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=400&h=300&fit=crop',  true, 0.5,   'Густая домашняя сметана 20%. Из натурального молока.'),
  ('Сливки 33%',          'Молочные', 1200.00, 'л',  'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',  true, 0.5,   'Натуральные сливки 33% для взбивания.'),
  ('Масло сливочное 82%', 'Молочные', 3500.00, 'кг', 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=400&h=300&fit=crop',  true, 0.5,   'Сливочное масло 82.5%. Без растительных жиров.'),
  ('Творог 9%',           'Молочные', 1400.00, 'кг', 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=400&h=300&fit=crop',  true, 1.0,   'Фермерский творог 9% жирности.'),
  ('Сыр Российский',      'Молочные', 4200.00, 'кг', 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=400&h=300&fit=crop',  true, 0.5,   'Полутвёрдый сыр, выдержка 3 месяца.'),
  ('Кефир 2.5%',          'Молочные', 550.00,  'л',  'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',  true, 1.0,   'Натуральный кефир 2.5%. Живые бактерии.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'Молочный Двор';

-- Фермерский Сад
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Помидоры',            'Овощи',  800.00,  'кг',    'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop',  true,  1.0,   'Сочные узбекские помидоры, грунтовые.'),
  ('Огурцы',              'Овощи',  600.00,  'кг',    'https://images.unsplash.com/photo-1449300079323-02e209d9d3a6?w=400&h=300&fit=crop',  true,  1.0,   'Свежие длинноплодные огурцы. Хрустящие, без горечи.'),
  ('Перец болгарский',    'Овощи',  1200.00, 'кг',    'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&h=300&fit=crop',  true,  1.0,   'Красный болгарский перец, крупный. Сладкий, мясистый.'),
  ('Картофель',           'Овощи',  350.00,  'кг',    'https://images.unsplash.com/photo-1508313880080-c4bef0730395?w=400&h=300&fit=crop',  true,  5.0,   'Отборный картофель нового урожая.'),
  ('Лук репчатый',        'Овощи',  300.00,  'кг',    'https://images.unsplash.com/photo-1518977956812-cd3dbadaaf31?w=400&h=300&fit=crop',  true,  3.0,   'Репчатый лук первого сорта. Крупный, золотистый.'),
  ('Яблоки Апорт',       'Фрукты', 900.00,  'кг',    'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&h=300&fit=crop',   true,  2.0,   'Казахстанские яблоки сорта Апорт. Сочные, ароматные.'),
  ('Лимоны',              'Фрукты', 1500.00, 'кг',    'https://images.unsplash.com/photo-1590502593747-42a996133562?w=400&h=300&fit=crop',  true,  1.0,   'Свежие импортные лимоны для напитков и кулинарии.'),
  ('Зелень ассорти',      'Овощи',  400.00,  'пучок', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&h=300&fit=crop',  true,  5.0,   'Свежая зелень: укроп, петрушка, кинза.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'Фермерский Сад';

-- Мясной Базар
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Говядина антрекот',   'Мясо', 2800.00, 'кг', 'https://images.unsplash.com/photo-1588347818036-558601350947?w=400&h=300&fit=crop',  true,  1.0,   'Антрекот из мраморной говядины. Премиальный отруб.'),
  ('Курица целая',        'Мясо', 1400.00, 'шт', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&h=300&fit=crop',  true,  1.0,   'Целая курица бройлер ~1.5 кг. Свежая, охлаждённая.'),
  ('Индейка филе',        'Мясо', 2600.00, 'кг', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&h=300&fit=crop',  true,  1.0,   'Охлаждённое филе индейки. Нежное диетическое мясо.'),
  ('Колбаса домашняя',    'Мясо', 3200.00, 'кг', 'https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?w=400&h=300&fit=crop',  true,  0.5,   'Домашняя колбаса из говядины и баранины.'),
  ('Рёбрышки говяжьи',   'Мясо', 2400.00, 'кг', 'https://images.unsplash.com/photo-1588347818036-558601350947?w=400&h=300&fit=crop',  true,  2.0,   'Говяжьи рёбрышки для гриля и тушения.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'Мясной Базар';

-- Хлебная Лавка
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Хлеб белый',          'Хлеб',    250.00,  'шт', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop',  true, 5.0,   'Классический белый хлеб, формовой.'),
  ('Хлеб ржаной',         'Хлеб',    300.00,  'шт', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop',  true, 5.0,   'Ржаной хлеб на натуральной закваске.'),
  ('Лаваш тонкий',        'Хлеб',    150.00,  'шт', 'https://images.unsplash.com/photo-1517686469429-8bdb88b9f907?w=400&h=300&fit=crop',  true, 10.0,  'Тонкий армянский лаваш. Свежая выпечка каждый день.'),
  ('Лепёшки тандырные',   'Хлеб',    200.00,  'шт', 'https://images.unsplash.com/photo-1517686469429-8bdb88b9f907?w=400&h=300&fit=crop',  true, 5.0,   'Традиционные тандырные лепёшки из дровяной печи.'),
  ('Самса с мясом',       'Выпечка', 350.00,  'шт', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop',  true, 10.0,  'Слоёная самса с бараниной и луком.'),
  ('Баурсаки',            'Выпечка', 1200.00, 'кг', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop',  true, 1.0,   'Традиционные казахские баурсаки.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'Хлебная Лавка';

-- БакалеяПлюс
INSERT INTO supplier_products (supplier_id, name, category, price, unit, image_url, in_stock, min_order, description)
SELECT s.id, v.name, v.category, v.price, v.unit, v.image_url, v.in_stock, v.min_order, v.description
FROM suppliers s
CROSS JOIN (VALUES
  ('Рис басмати',         'Бакалея', 1800.00, 'кг', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop',  true, 5.0,   'Длиннозёрный рис Басмати. Рассыпчатый, идеален для плова.'),
  ('Масло подсолнечное',  'Бакалея', 900.00,  'л',  'https://images.unsplash.com/photo-1526379879527-8559ecfcaec0?w=400&h=300&fit=crop',  true, 5.0,   'Рафинированное подсолнечное масло. Без запаха.'),
  ('Масло оливковое',     'Бакалея', 3500.00, 'л',  'https://images.unsplash.com/photo-1526379879527-8559ecfcaec0?w=400&h=300&fit=crop',  true, 1.0,   'Оливковое масло Extra Virgin первого отжима.'),
  ('Мука пшеничная в/с',  'Бакалея', 450.00,  'кг', 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&h=300&fit=crop',  true, 10.0,  'Пшеничная мука высшего сорта.'),
  ('Сахар белый',         'Бакалея', 500.00,  'кг', 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&h=300&fit=crop',  true, 5.0,   'Белый сахар-песок, ГОСТ.'),
  ('Зира',                'Специи',  4500.00, 'кг', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&h=300&fit=crop',  true, 0.1,   'Зира (кумин) целая. Незаменима для плова и лагмана.'),
  ('Паприка молотая',     'Специи',  3200.00, 'кг', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&h=300&fit=crop',  true, 0.1,   'Копчёная молотая паприка. Яркий цвет и дымный аромат.'),
  ('Чёрный перец горошек','Специи',  5000.00, 'кг', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&h=300&fit=crop',  true, 0.1,   'Чёрный перец горошком. Базовая специя для любой кухни.')
) AS v(name, category, price, unit, image_url, in_stock, min_order, description)
WHERE s.name = 'БакалеяПлюс';
