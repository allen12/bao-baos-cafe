import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { isBarista } from '@/lib/auth';
import { getConfig, listOrders, saveOrder } from '@/lib/db';
import type { Order, OrderMod } from '@/lib/types';

export const dynamic = 'force-dynamic';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Barista: list orders.
export async function GET() {
  if (!(await isBarista())) return fail('Unauthorized', 401);
  return NextResponse.json({ orders: await listOrders() });
}

// Customer: place an order.
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail('Invalid request');
  }

  try {
    const cfg = await getConfig();
    if (!cfg.open) return fail("Sorry, we're not taking orders right now.", 403);

    const item = cfg.items.find((i) => i.id === body.itemId && i.available);
    if (!item) return fail('That drink is not available.');

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 40) : '';
    if (!name) return fail('Please enter your name.');
    if (body.dine !== 'here' && body.dine !== 'togo') return fail('Choose For Here or To Go.');

    const selected: Record<string, unknown> = body.selected && typeof body.selected === 'object' ? body.selected : {};
    const mods: OrderMod[] = [];
    for (const gid of item.groupIds) {
      const g = cfg.groups.find((x) => x.id === gid);
      if (!g || g.options.length === 0) continue;
      const picked = Array.isArray(selected[gid]) ? (selected[gid] as unknown[]) : [];
      let opts = g.options.filter((o) => picked.includes(o.id));
      if (!g.multi) opts = opts.slice(0, 1);
      if (g.required && opts.length === 0) return fail(`Please choose an option for "${g.name}".`);
      if (opts.length) mods.push({ group: g.name, options: opts.map((o) => o.name) });
    }

    const order: Order = {
      id: randomUUID(),
      name,
      itemName: item.name,
      mods,
      dine: body.dine,
      status: 'pending',
      createdAt: Date.now(),
    };
    await saveOrder(order);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return fail('Something went wrong. Please try again.', 500);
  }
}
