export const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME || 'QELQ FORM';

/** Flat shipping fee for delivery, in cents. Pickup is free. */
export const SHIPPING_CENTS = Math.round(Number(process.env.NEXT_PUBLIC_SHIPPING_EUR ?? '10') * 100);

export const WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP || '').replace(/\D/g, '');
