'use client';
import { startTransition, useActionState } from 'react';
import { saveProduct, type FormState } from '../../../actions';
import { fromCents, type Product } from '@/lib/format';
import RecipeEditor from './RecipeEditor';

type Mat = { id: string; name: string; color: string; unit: string };
export default function ProductForm({ product, categories, materials, recipe, canMake }: {
  product: Product | null; categories: string[]; materials: Mat[]; recipe: { material_id: string; qty: number }[]; canMake: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct, {});
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <input type="hidden" name="id" value={product?.id ?? 'new'} />
      <div className="row">
        <div>
          <label>Name</label>
          <input name="name" required defaultValue={product?.name} maxLength={150} />
        </div>
        <div>
          <label>Subtitle (e.g. “The Red Lamp”)</label>
          <input name="subtitle" defaultValue={product?.subtitle} maxLength={80} />
        </div>
      </div>
      <label>Description (a blank line starts a new paragraph; the last paragraph is shown as the name’s story)</label>
      <textarea name="description" defaultValue={product?.description} style={{ minHeight: 140 }} />
      <div className="fieldset-title" style={{ marginTop: 18 }}>Albanian version (optional; the shop falls back to English)</div>
      <label>Subtitle (shqip)</label>
      <input name="subtitle_sq" defaultValue={product?.subtitle_sq ?? ''} maxLength={80} />
      <label>Description (shqip)</label>
      <textarea name="description_sq" defaultValue={product?.description_sq ?? ''} style={{ minHeight: 120 }} />
      <div className="row">
        <div>
          <label>Category</label>
          <input name="category" list="cats" defaultValue={product?.category} maxLength={60} />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <div>
          <label>Display order (1 = first)</label>
          <input name="sort_order" inputMode="numeric" defaultValue={product?.sort_order ?? 0} />
        </div>
      </div>
      <div className="row">
        <div>
          <label>Price</label>
          <input name="price" required inputMode="decimal" defaultValue={fromCents(product?.price_cents)} />
        </div>
        <div>
          <label>Sale price (optional)</label>
          <input name="sale_price" inputMode="decimal" defaultValue={fromCents(product?.sale_price_cents)} />
        </div>
        <div>
          <label>Pieces left (empty = made to order)</label>
          <input name="stock" inputMode="numeric" defaultValue={product?.stock ?? ''} placeholder="∞" />
        </div>
      </div>

      <label>Materials one piece needs</label>
      {canMake && <div className="notice" style={{ margin: '4px 0 12px' }}>{canMake}</div>}
      <RecipeEditor materials={materials} initial={recipe} />
      <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>
        With materials listed, the shop works out how many can be made from your stock, and shows “Sold out” when you can’t make even one. “Pieces left” above is a separate limit for ready-made pieces.
      </div>

      <label>Main photo {product?.image_url && '(upload a new one to replace)'}</label>
      {product?.image_url && <img src={product.image_url} alt="" style={{ width: 120, borderRadius: 4, marginBottom: 8 }} />}
      <input type="file" name="image" accept="image/*" />

      <label>More photos (you can pick several)</label>
      {product && product.gallery?.length > 0 && (
        <div className="gallery-edit">
          {product.gallery.map((u) => (
            <label key={u}>
              <img src={u} alt="" />
              <input type="checkbox" name="remove_gallery" value={u} style={{ width: 'auto', marginRight: 6 }} />
              remove
            </label>
          ))}
        </div>
      )}
      <input type="file" name="photos" accept="image/*" multiple />

      <label>Video link (optional, https://… or /video/…)</label>
      <input name="video_url" defaultValue={product?.video_url ?? ''} />

      <div className="checks">
        <label><input type="checkbox" name="in_stock" defaultChecked={product?.in_stock ?? true} /> Available (untick = sold out, can’t be ordered)</label>
        <label><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Visible in store</label>
      </div>
      {state.error && <div className="err">{state.error}</div>}
      <button className="btn primary" disabled={pending} style={{ marginTop: 22 }}>
        {pending ? 'Saving…' : 'Save product'}
      </button>
    </form>
  );
}
