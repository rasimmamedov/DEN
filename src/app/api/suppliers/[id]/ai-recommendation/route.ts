import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

// GET /api/suppliers/[id]/ai-recommendation — AI-рекомендации по поставщику
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await params;
    const supplierId = parseInt(id);
    if (isNaN(supplierId)) {
      return NextResponse.json({ error: 'Некорректный ID' }, { status: 400 });
    }

    const supplier = await queryOne<any>(
      `SELECT s.id, s.name, s.city, s.delivery_days, s.categories
       FROM suppliers s
       WHERE s.id = $1`,
      [supplierId]
    );

    if (!supplier) {
      return NextResponse.json({ error: 'Поставщик не найден' }, { status: 404 });
    }

    const ratingStats = await queryOne<any>(
      `SELECT
         COALESCE(AVG(sr.score), 0)::float as avg_rating,
         COUNT(*)::int as reviews_count
       FROM supplier_ratings sr
       WHERE sr.supplier_id = $1`,
      [supplierId]
    );

    const orderStats = await queryOne<any>(
      `SELECT COUNT(*)::int as total_orders
       FROM supplier_orders
       WHERE supplier = $1`,
      [supplier.name]
    );

    const avgRating = ratingStats?.avg_rating ?? 0;
    const reviewsCount = ratingStats?.reviews_count ?? 0;
    const totalOrders = orderStats?.total_orders ?? 0;
    const deliveryDays = supplier.delivery_days ?? 999;
    const categories: string[] = Array.isArray(supplier.categories)
      ? supplier.categories
      : [];

    // Формируем badges
    const badges: { icon: string; label: string; color: string }[] = [];

    if (avgRating >= 4.5) {
      badges.push({ icon: 'star', label: 'Отличные отзывы', color: 'amber' });
    } else if (avgRating >= 4.0) {
      badges.push({ icon: 'star', label: 'Хорошие отзывы', color: 'yellow' });
    }

    if (deliveryDays <= 1) {
      badges.push({ icon: 'zap', label: 'Быстрая доставка', color: 'green' });
    } else if (deliveryDays <= 3) {
      badges.push({ icon: 'truck', label: 'Средняя скорость доставки', color: 'blue' });
    }

    if (totalOrders >= 50) {
      badges.push({ icon: 'shield', label: 'Проверенный поставщик', color: 'indigo' });
    } else if (totalOrders >= 20) {
      badges.push({ icon: 'check', label: 'Надёжный поставщик', color: 'teal' });
    }

    if (reviewsCount >= 10) {
      badges.push({ icon: 'message', label: 'Много отзывов', color: 'purple' });
    }

    if (categories.length >= 4) {
      badges.push({ icon: 'package', label: 'Широкий ассортимент', color: 'cyan' });
    }

    // Рассчёт score (1-100)
    let score = 0;
    // Рейтинг: до 40 баллов
    score += Math.min(avgRating / 5, 1) * 40;
    // Заказы: до 25 баллов (логарифмическая шкала, макс при 100+)
    score += Math.min(totalOrders / 100, 1) * 25;
    // Скорость доставки: до 20 баллов
    if (deliveryDays <= 1) score += 20;
    else if (deliveryDays <= 3) score += 14;
    else if (deliveryDays <= 7) score += 8;
    // Ассортимент: до 15 баллов
    score += Math.min(categories.length / 6, 1) * 15;

    score = Math.round(Math.max(1, Math.min(100, score)));

    // Формируем текстовое summary
    const parts: string[] = [];

    if (avgRating >= 4.5) {
      parts.push(`${supplier.name} имеет отличный рейтинг ${avgRating.toFixed(1)}/5`);
    } else if (avgRating >= 3.5) {
      parts.push(`${supplier.name} имеет хороший рейтинг ${avgRating.toFixed(1)}/5`);
    } else if (avgRating > 0) {
      parts.push(`Рейтинг ${supplier.name} — ${avgRating.toFixed(1)}/5, стоит обратить внимание`);
    } else {
      parts.push(`У ${supplier.name} пока нет отзывов`);
    }

    if (deliveryDays <= 1) {
      parts.push('доставка в день заказа');
    } else if (deliveryDays <= 3) {
      parts.push(`доставка за ${deliveryDays} дн.`);
    }

    if (totalOrders >= 50) {
      parts.push(`проверен на ${totalOrders} заказах`);
    } else if (totalOrders >= 20) {
      parts.push(`${totalOrders} выполненных заказов`);
    }

    const raw =
      parts.length > 1
        ? `${parts[0]}, ${parts.slice(1).join(', ')}`
        : parts[0];
    const summary = raw.endsWith('.') ? raw : `${raw}.`;

    return NextResponse.json({
      data: { badges, summary, score },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
