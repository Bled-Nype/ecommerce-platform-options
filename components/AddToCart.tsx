'use client';
import { useState } from 'react';
import { useCart } from './CartProvider';
import { useLang } from './I18n';

export default function AddToCart(props: {
  id: string;
  name: string;
  price_cents: number;
  image_url: string | null;
  available: boolean;
  stock: number | null;
  small?: boolean;
}) {
  const { add } = useCart();
  const { t } = useLang();
  const [added, setAdded] = useState(false);
  const cls = `btn ${props.small ? 'sm' : ''}`;
  if (!props.available)
    return (
      <button className={cls} disabled>
        {t('Sold out')}
      </button>
    );
  return (
    <button
      className={`${cls} primary`}
      onClick={() => {
        add({ id: props.id, name: props.name, price_cents: props.price_cents, image_url: props.image_url, max: props.stock ?? 99 });
        setAdded(true);
        setTimeout(() => setAdded(false), 1400);
      }}
    >
      {added ? t('Added ✓') : t('Add to cart')}
    </button>
  );
}
