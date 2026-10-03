import { NextResponse } from 'next/server';
import { isBarista } from '@/lib/auth';
import { deleteImages, setImage } from '@/lib/db';

const MAX_LEN = 150_000; // ~110KB of image data; the client shrinks images far below this.

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isBarista())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const { dataUrl } = await req.json().catch(() => ({}));
  if (typeof dataUrl !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 });
  }
  if (dataUrl.length > MAX_LEN) return NextResponse.json({ error: 'Image too large' }, { status: 413 });
  await setImage(id, dataUrl);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isBarista())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  await deleteImages([id]);
  return NextResponse.json({ ok: true });
}
