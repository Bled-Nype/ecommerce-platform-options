import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '../actions';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="header">
        <div className="wrap" style={{ gap: 12 }}>
          <nav className="nav">
            <Link href="/admin" className="logo" style={{ marginRight: 10 }}>QELQ Admin</Link>
            <Link href="/admin/orders">Orders</Link>
            <Link href="/admin/products">Products</Link>
            <Link href="/admin/inventory">Stock</Link>
            <Link href="/admin/sales/new">+ Sale</Link>
            <Link href="/" target="_blank">View store ↗</Link>
          </nav>
          <form action={logout}><button className="btn sm">Log out</button></form>
        </div>
      </header>
      <main className="wrap">{children}</main>
    </>
  );
}
