import { ShopAdItem } from '../types';

export async function fetchServerShopAds(): Promise<ShopAdItem[]> {
  try {
    const res = await fetch('/api/shop-ads', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { ads?: ShopAdItem[] };
    return Array.isArray(data.ads) ? data.ads : [];
  } catch {
    return [];
  }
}

export async function saveShopAdToServer(ad: ShopAdItem): Promise<ShopAdItem | null> {
  try {
    const res = await fetch('/api/shop-ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ad),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ad?: ShopAdItem };
    return data.ad ?? null;
  } catch {
    return null;
  }
}

export async function deleteShopAdFromServer(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/shop-ads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}
