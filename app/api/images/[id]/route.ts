import { getImage } from '@/lib/db';

// Public: serves a menu item's image. URLs carry ?v=<imageVersion>, so they can be cached hard.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dataUrl = await getImage(id);
  const m = dataUrl?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(m[2], 'base64'), {
    headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
