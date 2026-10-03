import Dashboard from '@/components/Dashboard';
import Login from '@/components/Login';
import { isBarista } from '@/lib/auth';
import { getConfig } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: "Barista · Bao Bao's Cafe", robots: { index: false } };

export default async function BaristaPage() {
  if (!(await isBarista())) return <Login />;
  return <Dashboard initial={await getConfig()} />;
}
