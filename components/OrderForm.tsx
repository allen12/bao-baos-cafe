'use client';

import { useMemo, useState } from 'react';
import type { Dine, MenuItem, ModifierGroup } from '@/lib/types';

type Props = { open: boolean; items: MenuItem[]; groups: ModifierGroup[] };

export default function OrderForm({ open, items, groups }: Props) {
  const [name, setName] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [dine, setDine] = useState<Dine>('here');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState<{ name: string; item: string } | null>(null);

  const categories = useMemo(() => {
    const out: { name: string; items: MenuItem[] }[] = [];
    for (const it of items) {
      let c = out.find((x) => x.name === it.category);
      if (!c) out.push((c = { name: it.category, items: [] }));
      c.items.push(it);
    }
    return out;
  }, [items]);

  const item = items.find((i) => i.id === itemId) ?? null;
  const itemGroups = item
    ? item.groupIds.map((id) => groups.find((g) => g.id === id)).filter((g): g is ModifierGroup => !!g && g.options.length > 0)
    : [];

  const missingRequired = itemGroups.some((g) => g.required && (selected[g.id]?.length ?? 0) === 0);
  const canSubmit = open && !busy && name.trim() !== '' && !!item && !missingRequired;

  function pickItem(it: MenuItem) {
    setItemId(it.id);
    // Preselect the first option of required single-choice groups.
    const init: Record<string, string[]> = {};
    for (const gid of it.groupIds) {
      const g = groups.find((x) => x.id === gid);
      if (g && g.required && !g.multi && g.options.length) init[g.id] = [g.options[0].id];
    }
    setSelected(init);
  }

  function toggle(g: ModifierGroup, optId: string) {
    setSelected((s) => {
      const cur = s[g.id] ?? [];
      if (!g.multi) return { ...s, [g.id]: [optId] };
      return { ...s, [g.id]: cur.includes(optId) ? cur.filter((x) => x !== optId) : [...cur, optId] };
    });
  }

  async function submit() {
    if (!item) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, itemId: item.id, selected, dine }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setPlaced({ name: name.trim(), item: item.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPlaced(null);
    setItemId(null);
    setSelected({});
    setDine('here');
    setName('');
  }

  if (placed) {
    return (
      <main className="wrap">
        <div className="thanks">
          <h2>Thanks, {placed.name}!</h2>
          <p>Your {placed.item} is in the queue. We&apos;ll have it ready soon.</p>
          <button className="primary-btn" onClick={reset}>
            Order another drink
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap">
      {!open && <div className="banner closed">We&apos;re not taking orders right now. Please check back soon!</div>}

      <h2 className="step-title">
        <span className="step-num">1</span> Your Name
      </h2>
      <input
        className="text-input"
        placeholder="Enter your name"
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
      />

      <hr className="divider" />

      <h2 className="step-title">
        <span className="step-num">2</span> Pick Your Drink
      </h2>
      {categories.map((c) => (
        <div className="menu-card" key={c.name}>
          <div className="label">{c.name}</div>
          {c.items.map((it) => (
            <button
              key={it.id}
              className={`menu-row${it.id === itemId ? ' selected' : ''}`}
              onClick={() => pickItem(it)}
            >
              {it.imageVersion ? <img src={`/api/images/${it.id}?v=${it.imageVersion}`} alt="" /> : null}
              <span className="name">{it.name}</span>
              {it.id === itemId && <span className="check">✓</span>}
            </button>
          ))}
        </div>
      ))}
      {categories.length === 0 && <p className="muted">The menu is empty right now.</p>}

      {itemGroups.length > 0 && (
        <>
          <hr className="divider" />
          <h2 className="step-title">
            <span className="step-num">3</span> Customize
          </h2>
          {itemGroups.map((g) => (
            <div key={g.id}>
              <div className="group-label">
                {g.name}
                {g.multi ? ' (choose any)' : ''}
              </div>
              <div className={`pills${g.options.length > 3 ? ' chips' : ''}`}>
                {g.options.map((o) => (
                  <button
                    key={o.id}
                    className={`pill${selected[g.id]?.includes(o.id) ? ' selected' : ''}`}
                    onClick={() => toggle(g, o.id)}
                  >
                    {o.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      <hr className="divider" />

      <h2 className="step-title">
        <span className="step-num">{itemGroups.length > 0 ? 4 : 3}</span> For Here or To Go?
      </h2>
      <div className="pills">
        <button className={`pill${dine === 'here' ? ' selected' : ''}`} onClick={() => setDine('here')}>
          For Here
        </button>
        <button className={`pill${dine === 'togo' ? ' selected' : ''}`} onClick={() => setDine('togo')}>
          To Go
        </button>
      </div>

      <hr className="divider" />

      {error && <div className="banner error">{error}</div>}
      <button className="primary-btn" disabled={!canSubmit} onClick={submit}>
        {busy ? 'Placing…' : 'Place Order'}
      </button>
    </main>
  );
}
