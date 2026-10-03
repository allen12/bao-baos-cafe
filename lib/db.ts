import { Redis } from '@upstash/redis';
import { promises as fs } from 'fs';
import path from 'path';
import { seedConfig } from './seed';
import type { Config, Order } from './types';

// Storage: Upstash Redis when configured (Vercel), otherwise a local JSON file (dev only).

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

type FileData = { config?: Config; orders: Record<string, Order>; images: Record<string, string> };

const FILE = path.join(process.cwd(), '.data', 'db.json');
let chain: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<FileData> {
  try {
    const d = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return { orders: {}, images: {}, ...d };
  } catch {
    return { orders: {}, images: {} };
  }
}

/** Serialized read-modify-write on the local file. */
function mutate<T>(fn: (d: FileData) => T): Promise<T> {
  const run = chain.then(async () => {
    const d = await readFile();
    const result = fn(d);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(d));
    return result;
  });
  chain = run.catch(() => {});
  return run;
}

function requireStore() {
  if (!redis && process.env.VERCEL) {
    throw new Error(
      'No database configured. Add the Upstash Redis integration to this Vercel project and redeploy.',
    );
  }
}

export async function getConfig(): Promise<Config> {
  requireStore();
  const c = redis ? await redis.get<Config>('config') : (await readFile()).config;
  return c ?? seedConfig();
}

export async function saveConfig(config: Config): Promise<void> {
  requireStore();
  if (redis) await redis.set('config', config);
  else await mutate((d) => void (d.config = config));
}

export async function listOrders(): Promise<Order[]> {
  requireStore();
  const all = redis
    ? ((await redis.hgetall<Record<string, Order>>('orders')) ?? {})
    : (await readFile()).orders;
  return Object.values(all).sort((a, b) => a.createdAt - b.createdAt);
}

export async function getOrder(id: string): Promise<Order | null> {
  requireStore();
  if (redis) return (await redis.hget<Order>('orders', id)) ?? null;
  return (await readFile()).orders[id] ?? null;
}

export async function saveOrder(order: Order): Promise<void> {
  requireStore();
  if (redis) await redis.hset('orders', { [order.id]: order });
  else await mutate((d) => void (d.orders[order.id] = order));
}

export async function deleteOrders(ids: string[]): Promise<void> {
  if (!ids.length) return;
  requireStore();
  if (redis) await redis.hdel('orders', ...ids);
  else await mutate((d) => ids.forEach((id) => delete d.orders[id]));
}

export async function getImage(id: string): Promise<string | null> {
  requireStore();
  if (redis) return (await redis.hget<string>('images', id)) ?? null;
  return (await readFile()).images[id] ?? null;
}

export async function setImage(id: string, dataUrl: string): Promise<void> {
  requireStore();
  if (redis) await redis.hset('images', { [id]: dataUrl });
  else await mutate((d) => void (d.images[id] = dataUrl));
}

export async function deleteImages(ids: string[]): Promise<void> {
  if (!ids.length) return;
  requireStore();
  if (redis) await redis.hdel('images', ...ids);
  else await mutate((d) => ids.forEach((id) => delete d.images[id]));
}
