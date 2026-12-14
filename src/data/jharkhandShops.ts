import { ShopAdItem } from '../types';

export const ADS_CONTACT_PHONE = '7856931217';
export const SHOP_MONTHLY_FEE_INR = 300;
export const ALLOWED_SHOP_STATE = 'Jharkhand' as const;

export const JHARKHAND_DISTRICTS: Array<{ name: string; code: string }> = [
  { name: 'Ranchi', code: 'RNC' },
  { name: 'Jamshedpur (East Singhbhum)', code: 'JSR' },
  { name: 'Dhanbad', code: 'DHN' },
  { name: 'Bokaro', code: 'BKR' },
  { name: 'Hazaribagh', code: 'HZB' },
  { name: 'Deoghar', code: 'DGH' },
  { name: 'Giridih', code: 'GRD' },
  { name: 'Dumka', code: 'DMK' },
  { name: 'Ramgarh', code: 'RMG' },
  { name: 'Chaibasa (West Singhbhum)', code: 'CHB' },
  { name: 'Palamu (Daltonganj)', code: 'PLM' },
  { name: 'Garhwa', code: 'GRW' },
  { name: 'Chatra', code: 'CTR' },
  { name: 'Koderma', code: 'KDR' },
  { name: 'Lohardaga', code: 'LHD' },
  { name: 'Gumla', code: 'GML' },
  { name: 'Simdega', code: 'SMD' },
  { name: 'Khunti', code: 'KHT' },
  { name: 'Saraikela-Kharsawan', code: 'SRK' },
  { name: 'Jamtara', code: 'JMT' },
  { name: 'Godda', code: 'GDD' },
  { name: 'Pakur', code: 'PKR' },
  { name: 'Sahibganj', code: 'SBG' },
  { name: 'Latehar', code: 'LTH' },
];

export const SHOP_AD_CATEGORIES = [
  'Electronics & Mobile',
  'Clothing & Saree',
  'Sweets, Bakery & Hotel',
  'Kirana & General Store',
  'Medical & Pharmacy',
  'Hardware & Furniture',
  'Jewellery & Gold',
  'Salon & Beauty Parlour',
  'Coaching & Stationery',
  'Automobile & Repair',
  'Agriculture & Seeds',
  'Other Local Shop',
] as const;

export type PosterThemeId = 'crimson' | 'gold' | 'emerald' | 'midnight';

export const POSTER_THEMES: Array<{
  id: PosterThemeId;
  label: string;
  bg1: string;
  bg2: string;
  accent: string;
  text: string;
}> = [
  {
    id: 'crimson',
    label: 'Royal Red',
    bg1: '#4C0519',
    bg2: '#881337',
    accent: '#FBBF24',
    text: '#FFF5F7',
  },
  {
    id: 'gold',
    label: 'Festive Gold',
    bg1: '#451A03',
    bg2: '#78350F',
    accent: '#FDE047',
    text: '#FEFCE8',
  },
  {
    id: 'emerald',
    label: 'Jharkhand Green',
    bg1: '#064E3B',
    bg2: '#065F46',
    accent: '#A7F3D0',
    text: '#ECFDF5',
  },
  {
    id: 'midnight',
    label: 'Showroom Dark',
    bg1: '#0F172A',
    bg2: '#1E293B',
    accent: '#38BDF8',
    text: '#F8FAFC',
  },
];

/**
 * Generates a permanent deterministic Unique Owner ID from a Google Auth UID (e.g. JH-OWN-84A2)
 */
export function computeOwnerUniqueId(uid: string): string {
  const clean = (uid || 'GUEST').replace(/[^a-zA-Z0-9]/g, '');
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `JH-OWN-${code}`;
}

/**
 * Generates a unique Jharkhand Shop Ad ID (e.g. JH-RNC-4821)
 */
export function generateUniqueShopId(district: string): string {
  const match = JHARKHAND_DISTRICTS.find(
    (d) => d.name.toLowerCase() === district.toLowerCase()
  );
  const code = match?.code ?? 'JHK';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `JH-${code}-${num}`;
}

export function isValidJharkhandDistrict(district: string): boolean {
  return JHARKHAND_DISTRICTS.some(
    (d) => d.name.toLowerCase() === district.trim().toLowerCase()
  );
}

export const DEFAULT_JHARKHAND_SHOP_ADS: ShopAdItem[] = [
  {
    id: 'shop-jh-rnc-1001',
    uniqueShopId: 'JH-RNC-1001',
    shopName: 'Shree Shubham Electronics & Mobile',
    ownerName: 'Rakesh Sahu',
    ownerEmail: 'shubham.ranchi@example.com',
    ownerUid: 'sample_jh_owner_1',
    ownerUniqueId: 'JH-OWN-RNC101',
    category: 'Electronics & Mobile',
    state: 'Jharkhand',
    district: 'Ranchi',
    address: 'Main Road, Firayalal Chowk, Ranchi, Jharkhand',
    offerTitle: '5G Smartphones, Smart TV & Accessories par 15% tak Discount',
    offerDetails:
      'Sabhi top brand mobiles, LED TV, charger aur covers par special Ranchi showroom offer.',
    priceText: '₹9,999 se shuru',
    shopPhone: '',
    imageUrl: '/src/assets/images/jharkhand_electronics_shop_1797255946069.jpg',
    monthlyFeeInr: SHOP_MONTHLY_FEE_INR,
    planStatus: 'active',
    createdAt: 'Jharkhand Verified',
    updatedAt: 'Active Plan',
    updatedAtMs: 1734000003000,
  },
  {
    id: 'shop-jh-jsr-1002',
    uniqueShopId: 'JH-JSR-1002',
    shopName: 'Kashi Vastra & Saree Emporium',
    ownerName: 'Sunita Devi',
    ownerEmail: 'kashi.saree.jsr@example.com',
    ownerUid: 'sample_jh_owner_2',
    ownerUniqueId: 'JH-OWN-JSR202',
    category: 'Clothing & Saree',
    state: 'Jharkhand',
    district: 'Jamshedpur (East Singhbhum)',
    address: 'Sakchi Market, Near Golchakkar, Jamshedpur, Jharkhand',
    offerTitle: 'Banarasi Silk, Tussar & Wedding Sarees — Flat 20% Festive Sale',
    offerDetails:
      'Jharkhand ki asli Tussar silk, Banarasi, cotton saree aur bridal lehenga showroom rate par uplabdh.',
    priceText: '₹1,199 se shuru',
    shopPhone: '',
    imageUrl: '/src/assets/images/jharkhand_saree_clothing_store_1797255949042.jpg',
    monthlyFeeInr: SHOP_MONTHLY_FEE_INR,
    planStatus: 'active',
    createdAt: 'Jharkhand Verified',
    updatedAt: 'Active Plan',
    updatedAtMs: 1734000002000,
  },
  {
    id: 'shop-jh-dhn-1003',
    uniqueShopId: 'JH-DHN-1003',
    shopName: 'Shree Ram Mithai & Snacks Corner',
    ownerName: 'Manoj Agarwal',
    ownerEmail: 'rammithai.dhanbad@example.com',
    ownerUid: 'sample_jh_owner_3',
    ownerUniqueId: 'JH-OWN-DHN303',
    category: 'Sweets, Bakery & Hotel',
    state: 'Jharkhand',
    district: 'Dhanbad',
    address: 'Bank More, Station Road, Dhanbad, Jharkhand',
    offerTitle: 'Shuddh Desi Ghee Laddoo, Kaju Katli & Garam Samosa Special',
    offerDetails:
      'Shaadi-byah aur tyoharon ke bulk order par 10% extra chhoot. Roz taaza mithai Bank More mein.',
    priceText: '₹380 / kg',
    shopPhone: '',
    imageUrl: '/src/assets/images/jharkhand_sweets_bakery_shop_1797255949771.jpg',
    monthlyFeeInr: SHOP_MONTHLY_FEE_INR,
    planStatus: 'active',
    createdAt: 'Jharkhand Verified',
    updatedAt: 'Active Plan',
    updatedAtMs: 1734000001000,
  },
];

/**
 * Resizes and compresses a user-selected shop image to a clean 16:9 / max-960px JPEG Data URL
 * so it uploads fast without needing Firebase Storage.
 */
export async function compressUploadedShopImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Image read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 960;
        const maxHeight = 600;
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(320, Math.round(width * ratio));
        height = Math.max(180, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

/**
 * Generates a crisp 1200x675 Shop Ad Banner Image right in the browser ("shope create image")
 */
export function createShopPosterDataUrl(params: {
  shopName: string;
  category: string;
  district: string;
  offerTitle: string;
  priceText: string;
  address: string;
  uniqueShopId: string;
  themeId: PosterThemeId;
}): string {
  const theme = POSTER_THEMES.find((t) => t.id === params.themeId) ?? POSTER_THEMES[0];
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Rich directional gradient background
  const grad = ctx.createLinearGradient(0, 0, 1200, 675);
  grad.addColorStop(0, theme.bg1);
  grad.addColorStop(1, theme.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 675);

  // Subtle geometric corner accents
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(1080, 110, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, 620, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean inner framing border
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 1128, 603);

  // Top metadata line (Category · District, Jharkhand | Unique ID)
  ctx.fillStyle = theme.accent;
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${params.category.toUpperCase()}  ·  ${params.district}, JHARKHAND`,
    76,
    98
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`ID: ${params.uniqueShopId}`, 1124, 98);
  ctx.textAlign = 'left';

  // Horizontal hairline
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(76, 122, 1048, 2);

  // Shop Name Headline
  ctx.fillStyle = theme.text;
  ctx.font = '800 62px system-ui, -apple-system, sans-serif';
  const afterNameY = drawWrappedText(
    ctx,
    params.shopName || 'Aapki Dukaan (Jharkhand)',
    76,
    210,
    1040,
    72,
    2
  );

  // Offer Box
  const offerY = Math.max(305, afterNameY + 18);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(76, offerY, 1048, 150);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(76, offerY, 1048, 150);

  ctx.fillStyle = theme.accent;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('SPECIAL SHOP OFFER', 106, offerY + 42);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  drawWrappedText(
    ctx,
    params.offerTitle || 'Best Quality & Special Discount — Visit Today!',
    106,
    offerY + 92,
    990,
    42,
    2
  );

  // Footer info: Address + Price (NEVER any phone number on public image!)
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  drawWrappedText(
    ctx,
    `Location: ${params.address || `${params.district}, Jharkhand`}`,
    76,
    535,
    1040,
    34,
    1
  );

  ctx.fillStyle = theme.accent;
  ctx.font = '800 34px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(
    params.priceText ? `Price: ${params.priceText}` : `${params.district}, Jharkhand`,
    76,
    595
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('DarshanDhana Jharkhand Shop Ads', 1124, 595);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/jpeg', 0.88);
}
