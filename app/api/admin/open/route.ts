import { NextResponse } from 'next/server';
import { isBarista } from '@/lib/auth';
import { getConfig, saveConfig } from '@/lib/db';

export async function PUT(req: Request) {
  if (!(await isBarista())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { open } = await req.json().catch(() => ({}));
  if (typeof open !== 'boolean') return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const cfg = await getConfig();
  await saveConfig({ ...cfg, open });
  return NextResponse.json({ ok: true, open });
}
