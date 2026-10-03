import type { MenuItem, ModifierGroup } from './types';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const id = (v: unknown) => str(v, 64).replace(/[^a-zA-Z0-9_-]/g, '');

/** Cleans untrusted menu data from the barista editor. Returns null if malformed. */
export function sanitizeMenu(body: any): { items: MenuItem[]; groups: ModifierGroup[] } | null {
  if (!body || !Array.isArray(body.items) || !Array.isArray(body.groups)) return null;
  if (body.items.length > 200 || body.groups.length > 50) return null;

  const groups: ModifierGroup[] = [];
  for (const g of body.groups) {
    const gid = id(g?.id);
    const name = str(g?.name, 60);
    if (!gid || !name || !Array.isArray(g.options)) return null;
    const options = [];
    for (const o of g.options.slice(0, 50)) {
      const oid = id(o?.id);
      const oname = str(o?.name, 60);
      if (!oid || !oname) continue; // drop blank options
      options.push({ id: oid, name: oname });
    }
    groups.push({ id: gid, name, multi: !!g.multi, required: !!g.required, options });
  }
  const groupIds = new Set(groups.map((g) => g.id));

  const items: MenuItem[] = [];
  for (const i of body.items) {
    const iid = id(i?.id);
    const name = str(i?.name, 80);
    if (!iid || !name) return null;
    items.push({
      id: iid,
      name,
      category: str(i.category, 60) || 'Menu',
      available: !!i.available,
      groupIds: Array.isArray(i.groupIds) ? i.groupIds.filter((x: unknown) => groupIds.has(x as string)) : [],
      ...(typeof i.imageVersion === 'number' ? { imageVersion: i.imageVersion } : {}),
    });
  }
  return { items, groups };
}
