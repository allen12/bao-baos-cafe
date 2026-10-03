import OrderForm from '@/components/OrderForm';
import { getConfig } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const cfg = await getConfig();
  const items = cfg.items.filter((i) => i.available);
  const used = new Set(items.flatMap((i) => i.groupIds));

  return (
    <>
      <header className="site-header">
        <img src="/logo.svg" alt="" />
        <h1>Bao Bao&apos;s Cafe</h1>
      </header>
      <OrderForm open={cfg.open} items={items} groups={cfg.groups.filter((g) => used.has(g.id))} />
    </>
  );
}
