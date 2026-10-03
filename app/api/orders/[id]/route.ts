import { NextResponse } from 'next/server';
import { isBarista } from '@/lib/auth';
import { deleteOrders, getOrder, listOrders, saveOrder } from '@/lib/db';

const DAY = 24 * 60 * 60 * 1000;

// Barista: mark an order fulfilled.
export async function PATCH(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isBarista())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await saveOrder({ ...order, status: 'fulfilled', fulfilledAt: Date.now() });

  // Housekeeping: drop fulfilled orders older than a day.
  const stale = (await listOrders())
    .filter((o) => o.status === 'fulfilled' && Date.now() - (o.fulfilledAt ?? o.createdAt) > DAY)
    .map((o) => o.id);
  await deleteOrders(stale);

  return NextResponse.json({ ok: true });
}
