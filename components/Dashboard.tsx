'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Config, MenuItem, ModifierGroup, Order } from '@/lib/types';

const genId = () => Math.random().toString(36).slice(2, 10);
const timeOf = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Shrinks an uploaded image to a small JPEG data URL (max 240px on the long side). */
async function toSmallDataUrl(file: File, max = 240): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/** Moves the element with `id` one step within the subset of `list` matching `same`. */
function moveWithin<T extends { id: string }>(list: T[], id: string, dir: -1 | 1, same: (x: T) => boolean = () => true) {
  const idxs = list.map((x, i) => (same(x) ? i : -1)).filter((i) => i >= 0);
  const pos = idxs.findIndex((i) => list[i].id === id);
  const target = idxs[pos + dir];
  if (pos < 0 || target === undefined) return list;
  const next = [...list];
  [next[idxs[pos]], next[target]] = [next[target], next[idxs[pos]]];
  return next;
}

export default function Dashboard({ initial }: { initial: Config }) {
  const router = useRouter();
  const [tab, setTab] = useState<'orders' | 'menu' | 'mods'>('orders');
  const [open, setOpen] = useState(initial.open);
  const [items, setItems] = useState<MenuItem[]>(initial.items);
  const [groups, setGroups] = useState<ModifierGroup[]>(initial.groups);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadFor = useRef<string | null>(null);

  const pending = orders.filter((o) => o.status === 'pending');
  const done = orders.filter((o) => o.status === 'fulfilled').sort((a, b) => (b.fulfilledAt ?? 0) - (a.fulfilledAt ?? 0)).slice(0, 10);

  // Poll for orders.
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch('/api/orders', { cache: 'no-store' });
        if (res.status === 401) return router.refresh();
        const data = await res.json();
        if (alive) setOrders(data.orders);
      } catch {
        /* network blip; try again next tick */
      }
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [router]);

  useEffect(() => {
    document.title = pending.length ? `(${pending.length}) Barista · Bao Bao's Cafe` : "Barista · Bao Bao's Cafe";
  }, [pending.length]);

  // Warn before leaving with unsaved menu edits.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    try {
      await api('/api/admin/open', 'PUT', { open: next });
    } catch (e) {
      setOpen(!next);
      alert((e as Error).message);
    }
  }

  async function fulfill(id: string) {
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, status: 'fulfilled', fulfilledAt: Date.now() } : o)));
    try {
      await api(`/api/orders/${id}`, 'PATCH');
    } catch (e) {
      setOrders((os) => os.map((o) => (o.id === id ? { ...o, status: 'pending' } : o)));
      alert((e as Error).message);
    }
  }

  async function save() {
    setSaving(true);
    try {
      await api('/api/admin/menu', 'PUT', { items, groups });
      setDirty(false);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await api('/api/barista', 'DELETE');
    router.refresh();
  }

  // ----- menu editing helpers -----
  const editItems = (fn: (xs: MenuItem[]) => MenuItem[]) => {
    setItems(fn);
    setDirty(true);
  };
  const editGroups = (fn: (xs: ModifierGroup[]) => ModifierGroup[]) => {
    setGroups(fn);
    setDirty(true);
  };
  const patchItem = (id: string, p: Partial<MenuItem>) => editItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const patchGroup = (id: string, p: Partial<ModifierGroup>) => editGroups((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function onImagePicked(file: File | undefined) {
    const id = uploadFor.current;
    if (!file || !id) return;
    try {
      const dataUrl = await toSmallDataUrl(file);
      await api(`/api/admin/images/${id}`, 'PUT', { dataUrl });
      patchItem(id, { imageVersion: Date.now() });
    } catch (e) {
      alert(`Could not upload image: ${(e as Error).message}`);
    }
    if (fileInput.current) fileInput.current.value = '';
  }

  async function removeImage(id: string) {
    try {
      await api(`/api/admin/images/${id}`, 'DELETE');
      patchItem(id, { imageVersion: undefined });
    } catch (e) {
      alert((e as Error).message);
    }
  }

  const categories = items.reduce<string[]>((acc, i) => (acc.includes(i.category) ? acc : [...acc, i.category]), []);

  function addItem(category = categories[0] ?? 'Menu') {
    editItems((xs) => [...xs, { id: genId(), name: 'New drink', category, available: true, groupIds: [] }]);
  }

  return (
    <>
      <div className="bar">
        <div className="bar-inner">
          <div className="tabs">
            <button className={`tab${tab === 'orders' ? ' active' : ''}`} onClick={() => setTab('orders')}>
              Orders{pending.length ? ` (${pending.length})` : ''}
            </button>
            <button className={`tab${tab === 'menu' ? ' active' : ''}`} onClick={() => setTab('menu')}>
              Menu
            </button>
            <button className={`tab${tab === 'mods' ? ' active' : ''}`} onClick={() => setTab('mods')}>
              Modifiers
            </button>
          </div>
          <button className={`toggle-open ${open ? 'open' : 'closed'}`} onClick={toggleOpen}>
            {open ? '● Accepting orders — click to close' : '○ Closed — click to open'}
          </button>
          <button className="link-btn" onClick={logout}>
            Log out
          </button>
        </div>
      </div>

      <main className="dash">
        {tab === 'orders' && (
          <>
            {pending.length === 0 && <div className="empty">No pending orders. 🎉</div>}
            {pending.map((o) => (
              <div className="order" key={o.id}>
                <div className="info">
                  <div className="who">
                    {o.name}
                    <span className={`badge ${o.dine}`}>{o.dine === 'here' ? 'For here' : 'To go'}</span>
                  </div>
                  <div className="drink">{o.itemName}</div>
                  <div className="mods">
                    {o.mods.map((m) => (
                      <div key={m.group}>
                        {m.group}: {m.options.join(', ')}
                      </div>
                    ))}
                  </div>
                  <div className="time">{timeOf(o.createdAt)}</div>
                </div>
                <button className="fulfill-btn" onClick={() => fulfill(o.id)}>
                  ✓ Fulfill
                </button>
              </div>
            ))}
            {done.length > 0 && (
              <details style={{ marginTop: 24 }}>
                <summary className="muted" style={{ cursor: 'pointer', marginBottom: 12 }}>
                  Recently fulfilled ({done.length})
                </summary>
                {done.map((o) => (
                  <div className="order done" key={o.id}>
                    <div className="info">
                      <div className="who">{o.name}</div>
                      <div className="mods">
                        {o.itemName}
                        {o.mods.length ? ` · ${o.mods.map((m) => m.options.join(', ')).join(' · ')}` : ''}
                      </div>
                    </div>
                    <div className="time">{timeOf(o.fulfilledAt ?? o.createdAt)}</div>
                  </div>
                ))}
              </details>
            )}
          </>
        )}

        {tab === 'menu' && (
          <>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => onImagePicked(e.target.files?.[0])} />
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            {categories.map((cat) => (
              <section key={cat}>
                <h2 className="cat-title">{cat}</h2>
                {items
                  .filter((i) => i.category === cat)
                  .map((it) => (
                    <div className="panel" key={it.id}>
                      <div className="item-top">
                        <div
                          className="thumb"
                          title="Upload image"
                          onClick={() => {
                            uploadFor.current = it.id;
                            fileInput.current?.click();
                          }}
                        >
                          {it.imageVersion ? <img src={`/api/images/${it.id}?v=${it.imageVersion}`} alt="" /> : '+ image'}
                        </div>
                        <input className="field grow" value={it.name} onChange={(e) => patchItem(it.id, { name: e.target.value })} placeholder="Drink name" />
                        <input
                          className="field"
                          list="categories"
                          value={it.category}
                          onChange={(e) => patchItem(it.id, { category: e.target.value })}
                          placeholder="Category"
                          style={{ width: 160 }}
                        />
                        <label className="inline-check">
                          <input type="checkbox" checked={it.available} onChange={(e) => patchItem(it.id, { available: e.target.checked })} />
                          Available
                        </label>
                        <button className="icon-btn" title="Move up" onClick={() => editItems((xs) => moveWithin(xs, it.id, -1, (x) => x.category === it.category))}>
                          ↑
                        </button>
                        <button className="icon-btn" title="Move down" onClick={() => editItems((xs) => moveWithin(xs, it.id, 1, (x) => x.category === it.category))}>
                          ↓
                        </button>
                        {it.imageVersion && (
                          <button className="small-btn" onClick={() => removeImage(it.id)}>
                            Remove image
                          </button>
                        )}
                        <button
                          className="small-btn danger"
                          onClick={() => confirm(`Delete "${it.name}"?`) && editItems((xs) => xs.filter((x) => x.id !== it.id))}
                        >
                          Delete
                        </button>
                      </div>
                      {groups.length > 0 && (
                        <div className="checks">
                          <span className="muted">Modifiers:</span>
                          {groups.map((g) => (
                            <label key={g.id}>
                              <input
                                type="checkbox"
                                checked={it.groupIds.includes(g.id)}
                                onChange={(e) =>
                                  patchItem(it.id, {
                                    groupIds: e.target.checked ? [...it.groupIds, g.id] : it.groupIds.filter((x) => x !== g.id),
                                  })
                                }
                              />
                              {g.name}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                <button className="small-btn" onClick={() => addItem(cat)}>
                  + Add to {cat}
                </button>
              </section>
            ))}
            <div style={{ marginTop: 28 }}>
              <button className="small-btn" onClick={() => addItem(categories.length ? 'New category' : 'Menu')}>
                + Add item in a new category
              </button>
            </div>
          </>
        )}

        {tab === 'mods' && (
          <>
            <p className="muted">
              Modifier groups are the choices customers see under &ldquo;Customize&rdquo;. Attach them to drinks from the Menu tab.
            </p>
            {groups.map((g) => (
              <div className="panel" key={g.id}>
                <div className="item-top">
                  <input className="field grow" value={g.name} onChange={(e) => patchGroup(g.id, { name: e.target.value })} placeholder="Group name (e.g. Milk)" />
                  <label className="inline-check">
                    <input type="checkbox" checked={g.required} onChange={(e) => patchGroup(g.id, { required: e.target.checked })} />
                    Required
                  </label>
                  <label className="inline-check">
                    <input type="checkbox" checked={g.multi} onChange={(e) => patchGroup(g.id, { multi: e.target.checked })} />
                    Allow multiple
                  </label>
                  <button
                    className="small-btn danger"
                    onClick={() => {
                      if (!confirm(`Delete modifier group "${g.name}"?`)) return;
                      editGroups((xs) => xs.filter((x) => x.id !== g.id));
                      editItems((xs) => xs.map((i) => ({ ...i, groupIds: i.groupIds.filter((x) => x !== g.id) })));
                    }}
                  >
                    Delete group
                  </button>
                </div>
                {g.options.map((o) => (
                  <div className="opt-row" key={o.id}>
                    <input
                      className="field"
                      value={o.name}
                      placeholder="Option name"
                      onChange={(e) => patchGroup(g.id, { options: g.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)) })}
                    />
                    <button className="icon-btn" title="Move up" onClick={() => patchGroup(g.id, { options: moveWithin(g.options, o.id, -1) })}>
                      ↑
                    </button>
                    <button className="icon-btn" title="Move down" onClick={() => patchGroup(g.id, { options: moveWithin(g.options, o.id, 1) })}>
                      ↓
                    </button>
                    <button className="icon-btn" title="Remove" onClick={() => patchGroup(g.id, { options: g.options.filter((x) => x.id !== o.id) })}>
                      ✕
                    </button>
                  </div>
                ))}
                <div style={{ marginTop: 10 }}>
                  <button className="small-btn" onClick={() => patchGroup(g.id, { options: [...g.options, { id: genId(), name: '' }] })}>
                    + Add option
                  </button>
                  {g.required && !g.multi && <span className="muted"> The first option is selected by default.</span>}
                </div>
              </div>
            ))}
            <button
              className="small-btn"
              onClick={() => editGroups((xs) => [...xs, { id: genId(), name: 'New modifier', multi: false, required: false, options: [{ id: genId(), name: '' }] }])}
            >
              + New modifier group
            </button>
          </>
        )}
      </main>

      {dirty && tab !== 'orders' && (
        <div className="savebar">
          <div className="savebar-inner">
            <span className="muted">You have unsaved changes.</span>
            <button className="primary-btn" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
