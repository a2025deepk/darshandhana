import {
  Award,
  CheckCircle2,
  Copy,
  Edit3,
  ImagePlus,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Store,
  Trash2,
  Trophy,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import {
  ADS_CONTACT_PHONE,
  ALLOWED_SHOP_STATE,
  compressUploadedShopImage,
  computeOwnerUniqueId,
  createShopPosterDataUrl,
  generateUniqueShopId,
  JHARKHAND_DISTRICTS,
  POSTER_THEMES,
  PosterThemeId,
  SHOP_AD_CATEGORIES,
  SHOP_MONTHLY_FEE_INR,
} from '../data/jharkhandShops';
import { ClaimedOffer, GiveawayRecord, LocalAd, ShopAdItem, VideoItem } from '../types';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';

export interface ShopAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface ShopViewProps {
  ads: LocalAd[];
  shopAds: ShopAdItem[];
  city: string;
  coins: number;
  videos: VideoItem[];
  claimedOffers: ClaimedOffer[];
  giveawayHistory: GiveawayRecord[];
  authUser: ShopAuthUser | null;
  isOwnerAuthenticated: boolean;
  onSignIn: () => void | Promise<void>;
  onSignOut: () => void | Promise<void>;
  onSaveShopAd: (ad: ShopAdItem, isEdit: boolean) => void | Promise<void>;
  onDeleteShopAd: (adId: string) => void | Promise<void>;
  onToggleShopPlanStatus?: (ad: ShopAdItem) => void | Promise<void>;
  onClaimOffer: (ad: LocalAd) => void;
  onOpenWeather: () => void;
  onOpenChannel: (handle: string) => void;
  onToast?: (msg: string) => void;
}

export function ShopView({
  shopAds,
  videos,
  giveawayHistory,
  authUser,
  isOwnerAuthenticated,
  onSignIn,
  onSignOut,
  onSaveShopAd,
  onDeleteShopAd,
  onToggleShopPlanStatus,
  onOpenChannel,
  onToast,
}: ShopViewProps) {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'all' | 'mine'>('all');

  // In-app "Contact Shop" Inquiry Modal (NEVER exposes any phone number to public!)
  const [contactModalAd, setContactModalAd] = useState<ShopAdItem | null>(null);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquirySent, setInquirySent] = useState(false);

  // Create / Manual Update Shop Ad Studio
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingAd, setEditingAd] = useState<ShopAdItem | null>(null);

  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [category, setCategory] = useState<string>(SHOP_AD_CATEGORIES[0]);
  const [district, setDistrict] = useState<string>(JHARKHAND_DISTRICTS[0].name);
  const [address, setAddress] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDetails, setOfferDetails] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [posterTheme, setPosterTheme] = useState<PosterThemeId>('crimson');
  const [draftUniqueShopId, setDraftUniqueShopId] = useState<string>(() =>
    generateUniqueShopId(JHARKHAND_DISTRICTS[0].name)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ownerUniqueId = useMemo(
    () => (authUser?.uid ? computeOwnerUniqueId(authUser.uid) : ''),
    [authUser?.uid]
  );

  // Strictly Jharkhand state ads only
  const jharkhandAds = useMemo(
    () =>
      shopAds
        .filter((ad) => ad.state === 'Jharkhand')
        .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)),
    [shopAds]
  );

  const myShopAds = useMemo(() => {
    if (!authUser?.uid) return [];
    return jharkhandAds.filter((ad) => ad.ownerUid === authUser.uid);
  }, [jharkhandAds, authUser?.uid]);

  const filteredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jharkhandAds.filter((ad) => {
      if (viewMode === 'mine' && authUser?.uid && ad.ownerUid !== authUser.uid) {
        return false;
      }
      if (selectedDistrict !== 'All' && ad.district !== selectedDistrict) {
        return false;
      }
      if (selectedCategory !== 'All' && ad.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        ad.shopName.toLowerCase().includes(q) ||
        ad.uniqueShopId.toLowerCase().includes(q) ||
        ad.district.toLowerCase().includes(q) ||
        ad.category.toLowerCase().includes(q) ||
        (ad.priceText || '').toLowerCase().includes(q)
      );
    });
  }, [jharkhandAds, viewMode, authUser?.uid, selectedDistrict, selectedCategory, searchQuery]);

  const openCreateForm = async () => {
    if (!authUser) {
      onToast?.('Shop Ad create karne ke liye pehle Google Sign-In karein.');
      await onSignIn();
      return;
    }
    const defaultDistrict =
      selectedDistrict !== 'All' ? selectedDistrict : JHARKHAND_DISTRICTS[0].name;
    setEditingAd(null);
    setShopName('');
    setOwnerName(authUser.displayName || '');
    setPriceText('');
    setCategory(SHOP_AD_CATEGORIES[0]);
    setDistrict(defaultDistrict);
    setAddress('');
    setOfferTitle('');
    setOfferDetails('');
    setShopPhone('');
    setImageUrl('');
    setPosterTheme('crimson');
    setDraftUniqueShopId(generateUniqueShopId(defaultDistrict));
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (ad: ShopAdItem) => {
    if (!authUser) {
      onToast?.('Ad update karne ke liye Google Sign-In karein.');
      void onSignIn();
      return;
    }
    setEditingAd(ad);
    setShopName(ad.shopName);
    setOwnerName(ad.ownerName);
    setPriceText(ad.priceText || '');
    setCategory(ad.category);
    setDistrict(ad.district);
    setAddress(ad.address);
    setOfferTitle(ad.offerTitle);
    setOfferDetails(ad.offerDetails);
    setShopPhone(ad.shopPhone);
    setImageUrl(ad.imageUrl);
    setDraftUniqueShopId(ad.uniqueShopId);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleDistrictChangeInForm = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    if (!editingAd) {
      setDraftUniqueShopId(generateUniqueShopId(nextDistrict));
    }
  };

  const handleUploadShopImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Sirf JPG, PNG ya WebP image file chunein.');
      return;
    }
    setFormError(null);
    setIsUploadingImg(true);
    try {
      const audit = await inspectFileForCopyright(file);
      if (!audit.allowed) {
        recordBlockedCopyrightAttempt({
          source: 'shop_ad',
          channelHandle: shopName.trim() || 'shop_owner',
          fileName: file.name,
          snippet: file.name,
          reason: audit.reason,
        });
        setFormError(`${COPYRIGHT_REJECT_BANNER} — ${audit.reason}`);
        onToast?.(COPYRIGHT_REJECT_BANNER);
        return;
      }
      const compressed = await compressUploadedShopImage(file);
      setImageUrl(compressed);
      onToast?.('Original Shop image upload aur optimize ho gayi!');
    } catch {
      setFormError('Image read nahi ho payi. Koi dusri photo try karein.');
    } finally {
      setIsUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGenerateShopPoster = () => {
    if (!shopName.trim()) {
      setFormError('Poster image banane se pehle Shop Name likhein.');
      return;
    }
    setFormError(null);
    const dataUrl = createShopPosterDataUrl({
      shopName: shopName.trim(),
      category,
      district,
      offerTitle: offerTitle.trim() || 'Special Local Offer — Visit Our Shop Today',
      priceText: priceText.trim() || 'Best Local Price',
      address: address.trim() || `${district}, Jharkhand`,
      uniqueShopId: draftUniqueShopId,
      themeId: posterTheme,
    });
    if (dataUrl) {
      setImageUrl(dataUrl);
      onToast?.('Shop Ad Poster image taiyar ho gayi!');
    }
  };

  const handleCopyUniqueId = (idText: string) => {
    navigator.clipboard?.writeText(idText).catch(() => {});
    onToast?.(`Unique ID ${idText} copy ho gaya.`);
  };

  const handleSubmitShopAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      setFormError('Google Sign-In zaroori hai.');
      return;
    }
    if (shopName.trim().length < 2) {
      setFormError('Shop Name kam se kam 2 letters ka hona chahiye.');
      return;
    }
    if (priceText.trim().length < 1) {
      setFormError('Product ya starting Price likhein (e.g. ₹499).');
      return;
    }
    if (address.trim().length < 4) {
      setFormError('Jharkhand shop ka address / market naam likhein.');
      return;
    }

    const textAudit = auditUploadForCopyright({
      textParts: [shopName, offerTitle, offerDetails],
    });
    if (!textAudit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'shop_ad',
        channelHandle: shopName.trim() || 'shop_owner',
        snippet: `${shopName} ${offerTitle}`.slice(0, 100),
        reason: textAudit.reason,
      });
      setFormError(`${COPYRIGHT_REJECT_BANNER} — ${textAudit.reason}`);
      onToast?.(COPYRIGHT_REJECT_BANNER);
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      // Auto-create poster image if owner didn't upload a photo yet (NEVER prints any phone number!)
      const finalImage =
        imageUrl ||
        createShopPosterDataUrl({
          shopName: shopName.trim(),
          category,
          district,
          offerTitle: offerTitle.trim() || `${shopName.trim()} · ${district}, Jharkhand`,
          priceText: priceText.trim(),
          address: address.trim(),
          uniqueShopId: draftUniqueShopId,
          themeId: posterTheme,
        });

      const nowLabel = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      const payload: ShopAdItem = {
        id: editingAd?.id ?? `shop-${Date.now()}`,
        uniqueShopId: editingAd?.uniqueShopId ?? draftUniqueShopId,
        shopName: shopName.trim(),
        ownerName: (ownerName.trim() || authUser.displayName || 'Shop Owner').slice(0, 80),
        ownerEmail: authUser.email || editingAd?.ownerEmail || '',
        ownerUid: editingAd?.ownerUid || authUser.uid,
        ownerUniqueId: editingAd?.ownerUniqueId || ownerUniqueId,
        category,
        state: ALLOWED_SHOP_STATE,
        district,
        address: address.trim(),
        offerTitle: offerTitle.trim() || `${shopName.trim()} — ${priceText.trim()}`,
        offerDetails: offerDetails.trim() || '',
        priceText: priceText.trim().slice(0, 60),
        shopPhone: shopPhone.replace(/[^\d+\s-]/g, '').trim().slice(0, 15),
        imageUrl: finalImage,
        monthlyFeeInr: SHOP_MONTHLY_FEE_INR,
        planStatus: editingAd?.planStatus ?? 'pending_payment',
        createdAt: editingAd?.createdAt ?? nowLabel,
        updatedAt: editingAd ? `Updated ${nowLabel}` : `Posted ${nowLabel}`,
        updatedAtMs: Date.now(),
      };

      await onSaveShopAd(payload, Boolean(editingAd));
      setIsFormOpen(false);
      setEditingAd(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenContactShop = (ad: ShopAdItem) => {
    setContactModalAd(ad);
    setInquiryName(authUser?.displayName || '');
    setInquiryMessage(`Namaste, mujhe ${ad.shopName} (${ad.uniqueShopId}) ke baare mein jankari chahiye.`);
    setInquirySent(false);
  };

  const handleSubmitInquiry = (e: FormEvent) => {
    e.preventDefault();
    if (!contactModalAd) return;
    setInquirySent(true);
    onToast?.(`Contact Shop request ${contactModalAd.shopName} (${contactModalAd.uniqueShopId}) ko bhej di gayi!`);
  };

  // Monthly Creator Giveaway leaderboard (preserved cleanly below Shop Ads)
  const top3 = useMemo(() => {
    const totals = new Map<
      string,
      { handle: string; channelName: string; views: number; avatarBg: string; initials: string }
    >();
    for (const v of videos) {
      if (v.moderationStatus === 'rejected') continue;
      const prev = totals.get(v.handle);
      if (prev) prev.views += v.views;
      else {
        totals.set(v.handle, {
          handle: v.handle,
          channelName: v.channelName,
          views: v.views,
          avatarBg: v.avatarBg,
          initials: v.avatarInitials,
        });
      }
    }
    return Array.from(totals.values())
      .sort((a, b) => b.views - a.views)
      .slice(0, 3);
  }, [videos]);

  const prizes = ['1st Place · Gold Crown', '2nd Place · Silver Crown', '3rd Place · Bronze Crown'];

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-4 space-y-6 pb-12">
      {/* Storefront Hero: Jharkhand Local Shop Ads (Public — Strictly ZERO Phone Numbers Displayed!) */}
      <section className="rounded-2xl bg-[#141720] border border-white/10 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <span>Jharkhand State Only</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">₹{SHOP_MONTHLY_FEE_INR} / Month Plan</span>
              <span aria-hidden="true">·</span>
              <span>Manual Self-Update</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
              Jharkhand Local Shop Ads
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Apni Jharkhand dukaan ka Photo, Shop Name aur Price yahan aur Home All section mein dikhayein.
              Google Sign-In ke saath aapko apna Unique Shop ID milta hai jisse aap kabhi bhi manually ad update kar sakte hain.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void openCreateForm()}
              className="h-11 px-5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {authUser ? <Plus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{authUser ? 'Create Shop Ad' : 'Google Sign-In to Create Shop'}</span>
            </button>
          </div>
        </div>

        {/* Admin-ONLY Private Bar (Strictly visible ONLY when Admin dgope645@gmail.com is authenticated!) */}
        {isOwnerAuthenticated && (
          <div className="rounded-xl bg-[#0F172A] border border-emerald-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Admin Private View Only (Public ko koi number nahi dikhta):</span>
              <span className="font-mono tabular-nums text-white font-extrabold">
                Ads Contact: {ADS_CONTACT_PHONE}
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              Neeche har shop card par Shop Owner ka private number sirf aapko dikh raha hai.
            </span>
          </div>
        )}

        {/* Signed-In Google Shop Owner Account Bar */}
        {authUser && (
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Shop Owner'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-rose-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {(authUser.displayName || 'S').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {authUser.displayName || 'Shop Owner'}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <button
                    type="button"
                    onClick={() => handleCopyUniqueId(ownerUniqueId)}
                    className="font-mono tabular-nums font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Unique Owner ID: {ownerUniqueId}</span>
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'mine' ? 'all' : 'mine'))}
                className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'mine'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 hover:bg-white/15 text-white'
                }`}
              >
                My Shop Ads ({myShopAds.length})
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Shop Ad Create / Manual Update Form — Strictly ZERO public display of any phone number! */}
      {isFormOpen && authUser && (
        <section
          aria-label="Create or Update Jharkhand Shop Ad"
          className="rounded-2xl bg-[#181C27] border border-amber-400/35 p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                <span>State: {ALLOWED_SHOP_STATE} Only</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Shop ID: {draftUniqueShopId}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Plan: ₹{SHOP_MONTHLY_FEE_INR} / Month</span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-white mt-1">
                {editingAd ? 'Update Your Shop Ad' : 'Create New Jharkhand Shop Ad'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setEditingAd(null);
              }}
              aria-label="Close form"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Privacy Guarantee Notice — Public ko sirf Shop Name, Photo, Price dikhega (No Numbers!) */}
          <div className="rounded-xl bg-[#111827] border border-white/10 p-3.5 flex items-start gap-2.5 text-xs text-slate-300">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">Privacy Protected:</strong> Public ko sirf aapka{' '}
              <strong className="text-amber-300">Shop Name, Photo aur Price</strong> dikhega aur{' '}
              <strong className="text-white">Contact Shop</strong> button dikhega. Aapka ya Admin ka phone number public ko kabhi show nahi hota — number sirf Admin verification ke liye private rehta hai.
            </p>
          </div>

          <form onSubmit={handleSubmitShopAd} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Shop Name *</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Maa Tara Electronics, Ranchi"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Price / Starting Price *</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  placeholder="e.g. ₹499 ya ₹999 se shuru"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">State (Fixed)</span>
                <input
                  type="text"
                  readOnly
                  value="Jharkhand (Only Jharkhand State Allowed)"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E15] border border-white/10 text-sm font-semibold text-amber-300 cursor-not-allowed"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Jharkhand District *</span>
                <select
                  value={district}
                  onChange={(e) => handleDistrictChangeInForm(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {JHARKHAND_DISTRICTS.map((d) => (
                    <option key={d.code} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Shop Category *</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {SHOP_AD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">
                  Private Shop Phone (Sirf Admin ko dikhega · Public Hidden)
                </span>
                <input
                  type="tel"
                  maxLength={15}
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  placeholder="Optional · Public ko nahi dikhega"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Shop Owner Name *</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Owner full name"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">
                  Shop Location / Market (Jharkhand) *
                </span>
                <input
                  type="text"
                  required
                  maxLength={220}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Main Road, Lalpur Chowk, Ranchi"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Offer Note (Optional)</span>
              <input
                type="text"
                maxLength={140}
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                placeholder="e.g. Festive Sale — Fresh Stock Available"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            {/* Shop Create Image Section: Upload Photo OR Auto-Create Shop Ad Poster Image */}
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ImagePlus className="w-4 h-4 text-amber-300" />
                    <span>Shop Photo (Upload ya Poster Image Banayein)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Phone gallery se apni shop ki photo chunein, ya 1-click mein Shop Image create karein.
                  </p>
                  <p className="text-xs font-extrabold text-amber-300 mt-1">
                    {ORIGINAL_UPLOAD_WARNING}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadShopImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImg}
                    className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingImg ? 'Uploading...' : 'Upload Shop Photo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateShopPoster}
                    className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Create Poster Image</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">Poster Style:</span>
                {POSTER_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPosterTheme(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      posterTheme === t.id
                        ? 'bg-white text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {imageUrl ? (
                <div className="relative aspect-video max-w-xl rounded-xl overflow-hidden bg-black border border-white/15">
                  <img
                    src={imageUrl}
                    alt={shopName || 'Shop Ad Preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute top-2.5 right-2.5 h-8 px-2.5 rounded-lg bg-black/75 hover:bg-black text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <div className="max-w-xl rounded-xl border border-dashed border-white/20 bg-[#0F131C] p-6 text-center space-y-1">
                  <p className="text-xs font-semibold text-slate-300">
                    &ldquo;Upload Shop Photo&rdquo; ya &ldquo;Create Poster Image&rdquo; par click karein.
                  </p>
                </div>
              )}
            </div>

            {formError && <p className="text-xs font-bold text-rose-300">{formError}</p>}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingAd(null);
                }}
                className="h-11 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-11 px-6 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isSaving
                  ? 'Saving...'
                  : editingAd
                    ? 'Save Manual Update'
                    : `Publish Shop Ad (₹${SHOP_MONTHLY_FEE_INR}/mo)`}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search shop name, Jharkhand district, or Unique ID (JH-...)"
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#141720] border border-white/12 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by Jharkhand District"
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-[#141720] border border-white/12 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
          >
            <option value="All">All Jharkhand (24 Districts)</option>
            {JHARKHAND_DISTRICTS.map((d) => (
              <option key={d.code} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Shop Category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-[#141720] border border-white/12 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
          >
            <option value="All">All Categories</option>
            {SHOP_AD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Jharkhand Shop Ads Grid — Public sees ONLY Shop Name, Photo, Price, Unique ID & Contact Shop Button! */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-white">
            {viewMode === 'mine'
              ? `My Jharkhand Shop Ads (${filteredAds.length})`
              : `Jharkhand Shops (${filteredAds.length})`}
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {filteredAds.length} shops · Jharkhand State
          </span>
        </div>

        {filteredAds.length === 0 ? (
          <div className="rounded-2xl bg-[#141720] border border-white/10 p-8 text-center space-y-3">
            <Store className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-base font-bold text-white">
              Is filter mein abhi koi Jharkhand Shop Ad nahi mila
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              District ya Category badlein, ya apni Jharkhand dukaan ka ad create karein.
            </p>
            <button
              type="button"
              onClick={() => void openCreateForm()}
              className="h-10 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Create Your Shop Ad
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAds.map((ad) => {
              const canManage =
                Boolean(authUser?.uid && ad.ownerUid === authUser.uid) || isOwnerAuthenticated;

              return (
                <article
                  key={ad.id}
                  className="rounded-2xl bg-[#141720] border border-white/10 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {/* 16:9 Shop Photo */}
                  <div className="relative aspect-video w-full bg-[#1C2130] overflow-hidden">
                    {ad.imageUrl ? (
                      <img
                        src={ad.imageUrl}
                        alt={`${ad.shopName} - ${ad.district}, Jharkhand`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#2B1224] to-[#141720] flex flex-col items-center justify-center p-4 text-center">
                        <Store className="w-8 h-8 text-amber-300 mb-2" />
                        <span className="font-display text-sm font-bold text-white">
                          {ad.shopName}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-xs text-white">
                      <span className="font-medium text-slate-200 truncate">
                        {ad.district}, Jharkhand
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-300 shrink-0">
                        {ad.uniqueShopId}
                      </span>
                    </div>
                  </div>

                  {/* Clean Public Card Body: Strictly Shop Name + Price + Contact Shop Button (ZERO Phone Numbers!) */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-400">
                        <span>{ad.category}</span>
                      </div>

                      <h3 className="font-display text-base font-extrabold text-white leading-snug">
                        {ad.shopName}
                      </h3>

                      <div className="font-mono tabular-nums text-lg font-extrabold text-emerald-300">
                        {ad.priceText || 'Best Local Price'}
                      </div>

                      <div className="flex items-start gap-1.5 text-xs text-slate-400">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{ad.address}</span>
                      </div>
                    </div>

                    {/* Admin-ONLY Private Phone Info (Strictly hidden from all public/non-admin users!) */}
                    {isOwnerAuthenticated && (
                      <div className="rounded-xl bg-[#0F172A] border border-emerald-500/30 p-2.5 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Admin Only (Hidden from Public)</span>
                        </div>
                        <div className="text-slate-200 flex items-center gap-1.5 font-mono tabular-nums">
                          <Phone className="w-3 h-3 text-amber-300" />
                          <span>Shop No: {ad.shopPhone || 'Not added'}</span>
                        </div>
                        <div className="text-slate-400 truncate">
                          Owner: {ad.ownerName} · {ad.ownerEmail || ad.ownerUniqueId}
                        </div>
                      </div>
                    )}

                    <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                      {/* Public Action: ONLY Contact Shop button (NO phone number shown!) */}
                      <button
                        type="button"
                        onClick={() => handleOpenContactShop(ad)}
                        className="h-10 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Contact Shop</span>
                      </button>

                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditForm(ad)}
                            className="h-10 px-3 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Update</span>
                          </button>

                          {isOwnerAuthenticated && onToggleShopPlanStatus && (
                            <button
                              type="button"
                              onClick={() => void onToggleShopPlanStatus(ad)}
                              className="h-10 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {ad.planStatus === 'active' ? 'Pending' : 'Activate'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void onDeleteShopAd(ad.id)}
                            aria-label={`Delete ${ad.shopName}`}
                            className="h-10 px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Monthly Creator Giveaway Leaderboard (Preserved cleanly below Shop Ads) */}
      {top3.length > 0 && (
        <section className="rounded-2xl bg-[#141720] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Trophy className="w-4 h-4" />
                <span>Monthly Creator Giveaway · Top 3 Views Leaderboard</span>
              </div>
              <h2 className="font-display text-lg font-extrabold text-white mt-1">
                1st, 2nd & 3rd Place Monthly Winners
              </h2>
            </div>
            {giveawayHistory.length > 0 && (
              <span className="text-xs text-slate-400">
                Latest: {giveawayHistory[0].monthLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {top3.map((creator, idx) => (
              <button
                key={creator.handle}
                type="button"
                onClick={() => onOpenChannel(creator.handle)}
                className="rounded-xl p-4 bg-[#1A1F2D] hover:bg-[#212738] border border-white/10 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="font-mono tabular-nums text-xs font-bold text-amber-300">
                    Rank #{idx + 1}
                  </span>
                  <Award
                    className={`w-4 h-4 ${
                      idx === 0
                        ? 'text-amber-400'
                        : idx === 1
                          ? 'text-slate-300'
                          : 'text-orange-400'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0"
                    style={{ backgroundColor: creator.avatarBg }}
                  >
                    {creator.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-white truncate">
                      {creator.channelName}
                    </div>
                    <div className="font-mono tabular-nums text-xs text-slate-300">
                      {formatCompactCount(creator.views)} views
                    </div>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/10 text-xs font-semibold text-rose-300">
                  {prizes[idx]}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* In-App "Contact Shop" Request Modal — Strictly ZERO Phone Numbers Revealed to Public! */}
      {contactModalAd && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Contact ${contactModalAd.shopName}`}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#161B26] border border-white/15 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono tabular-nums text-amber-300 font-bold">
                  {contactModalAd.uniqueShopId} · {contactModalAd.district}, Jharkhand
                </div>
                <h3 className="font-display text-lg font-extrabold text-white mt-0.5">
                  {contactModalAd.shopName}
                </h3>
                <div className="font-mono tabular-nums text-sm font-bold text-emerald-300 mt-0.5">
                  {contactModalAd.priceText || 'Best Local Price'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContactModalAd(null)}
                aria-label="Close contact dialog"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inquirySent ? (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-4 space-y-2 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <div className="text-sm font-bold text-white">
                  Aapki Contact Shop Request Send Ho Gayi!
                </div>
                <p className="text-xs text-slate-300">
                  Shop ID {contactModalAd.uniqueShopId} par aapka message pahunch gaya hai.
                </p>
                <button
                  type="button"
                  onClick={() => setContactModalAd(null)}
                  className="mt-2 h-10 px-5 rounded-xl bg-white text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-200">Your Name *</span>
                  <input
                    type="text"
                    required
                    value={inquiryName}
                    onChange={(e) => setInquiryName(e.target.value)}
                    placeholder="Apna naam likhein"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0E121B] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-200">Message for Shop *</span>
                  <textarea
                    required
                    rows={3}
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder="Kya kharidna ya puchhna hai likhein..."
                    className="w-full p-3 rounded-xl bg-[#0E121B] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </label>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setContactModalAd(null)}
                    className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Contact Request</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact Public Showcase rendered inside Home -> 'All' so Jharkhand Shop Ads
 * (Shop Name, Photo, Price, Unique Shop ID, Contact Shop button) appear in BOTH Shop and Home All
 * — strictly WITHOUT displaying any phone number to public!
 */
export function AllJharkhandShopsShowcase({
  shopAds,
  onOpenShopSection,
}: {
  shopAds: ShopAdItem[];
  onOpenShopSection: () => void;
}) {
  const jharkhandAds = shopAds
    .filter((ad) => ad.state === 'Jharkhand')
    .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))
    .slice(0, 6);

  if (jharkhandAds.length === 0) return null;

  return (
    <section
      aria-label="Jharkhand Shop Ads"
      className="px-3 py-3.5 bg-[#0E1320] border-b border-white/10 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
            <span>Jharkhand Local Shops</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">₹{SHOP_MONTHLY_FEE_INR}/mo Ad Space</span>
          </div>
          <h2 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
            Jharkhand Shop Ads
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenShopSection}
          className="h-9 px-3.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>All Shops ({jharkhandAds.length}) →</span>
        </button>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
        {jharkhandAds.map((ad) => (
          <article
            key={ad.id}
            onClick={onOpenShopSection}
            className="w-60 sm:w-64 shrink-0 rounded-xl overflow-hidden bg-[#151B2B] border border-white/10 text-left group cursor-pointer flex flex-col"
          >
            <div className="relative aspect-video bg-[#1E2436] overflow-hidden">
              {ad.imageUrl ? (
                <img
                  src={ad.imageUrl}
                  alt={ad.shopName}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#1F1426]">
                  <Store className="w-7 h-7 text-amber-300" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] text-white">
                <span className="text-slate-200 truncate">{ad.district}</span>
                <span className="font-mono tabular-nums font-bold text-amber-300 shrink-0">
                  {ad.uniqueShopId}
                </span>
              </div>
            </div>

            <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="font-display text-sm font-extrabold text-white line-clamp-1">
                  {ad.shopName}
                </div>
                <div className="font-mono tabular-nums text-sm font-extrabold text-emerald-300">
                  {ad.priceText || 'Best Local Price'}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenShopSection();
                }}
                className="w-full h-8 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Contact Shop</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
