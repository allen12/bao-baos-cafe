import { NextResponse } from 'next/server';
import { isBarista } from '@/lib/auth';
import { deleteImages, getConfig, saveConfig } from '@/lib/db';
import { sanitizeMenu } from '@/lib/validate';

// Replace the menu items and modifier groups.
export async function PUT(req: Request) {
  if (!(await isBarista())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const menu = sanitizeMenu(await req.json().catch(() => null));
  if (!menu) return NextResponse.json({ error: 'Invalid menu. Every item and modifier group needs a name.' }, { status: 400 });

  const cfg = await getConfig();
  await saveConfig({ ...cfg, ...menu });

  // Clean up images belonging to deleted items.
  const keep = new Set(menu.items.map((i) => i.id));
  await deleteImages(cfg.items.filter((i) => !keep.has(i.id)).map((i) => i.id));

  return NextResponse.json({ ok: true });
}
