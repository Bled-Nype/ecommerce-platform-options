'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';

export type CartLine = { id: string; name: string; price_cents: number; image_url: string | null; qty: number; max: number };

type Ctx = {
  lines: CartLine[];
  count: number;
  total: number;
  ready: boolean;
  add: (l: Omit<CartLine, 'qty'>, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const CartContext = createContext<Ctx | null>(null);
const KEY = 'qelq-cart-v1';

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setLines(parsed.map((l) => ({ max: 99, ...l })));
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }, [lines, ready]);

  const add = useCallback((l: Omit<CartLine, 'qty'>, qty = 1) => {
    setLines((cur) => {
      const found = cur.find((x) => x.id === l.id);
      if (found) return cur.map((x) => (x.id === l.id ? { ...x, ...l, qty: Math.min(l.max, x.qty + qty) } : x));
      return [...cur, { ...l, qty: Math.min(l.max, qty) }];
    });
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setLines((cur) => (qty <= 0 ? cur.filter((x) => x.id !== id) : cur.map((x) => (x.id === id ? { ...x, qty: Math.min(x.max, qty) } : x))));
  }, []);
  const remove = useCallback((id: string) => setLines((cur) => cur.filter((x) => x.id !== id)), []);
  const clear = useCallback(() => setLines([]), []);

  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price_cents, 0);

  return (
    <CartContext.Provider value={{ lines, count, total, ready, add, setQty, remove, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error('useCart must be used inside CartProvider');
  return c;
}
