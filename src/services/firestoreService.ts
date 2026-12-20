import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
} from '../firebase';
import { ASSET_IMAGES, extractYouTubeId } from '../data/initialData';
import {
  hasCopyrightRisk,
  hasYouTubeWatermark,
  isAllowedStockOrUserVideo,
  isLegacyCopyrightedVideoId,
} from '../utils/copyrightGuard';
import {
  AppSettings,
  ClaimedOffer,
  CommentItem,
  CreatorChannel,
  FestivalPresetId,
  GiveawayRecord,
  ModerationStatus,
  ShopAdItem,
  VideoItem,
  WeatherState,
} from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/festivalThemes';

export interface CloudUserState {
  coins: number;
  weather: WeatherState;
  likedVideoIds: string[];
  savedVideoIds: string[];
  subscribedHandles: string[];
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeHandle(raw: string): string {
  const body = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .slice(0, 38);
  return `@${body || 'creator'}`;
}

function clampString(val: string | undefined, max: number, fallback = ''): string {
  return (val ?? fallback).trim().slice(0, max);
}

function toMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribePublicVideos(
  isAdmin: boolean,
  onData: (videos: VideoItem[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'videos';
  const q = query(collection(db, path), limit(60));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          const rawLink = String(
            data.videoUrl ?? data.url ?? data.link ?? data.videoLink ?? ''
          ).trim();
          const resolvedYoutubeId =
            (data.youtubeId ? String(data.youtubeId).trim() : '') ||
            (rawLink ? extractYouTubeId(rawLink) ?? '' : '') ||
            undefined;
          const resolvedThumb =
            String(data.thumbnail ?? data.thumbnailUrl ?? data.image ?? '').trim() ||
            (resolvedYoutubeId
              ? `https://img.youtube.com/vi/${resolvedYoutubeId}/hqdefault.jpg`
              : ASSET_IMAGES.villageDance);

          const item: VideoItem & { _createdMs: number } = {
            id: d.id,
            format: data.format === 'short' ? 'short' : 'full',
            title: String(data.title ?? data.name ?? 'Untitled Video'),
            handle: String(data.handle ?? '@darshandhana'),
            channelName: String(data.channelName ?? 'DarshanDhana'),
            subscribers: Number(data.subscribers ?? 0),
            caption: String(data.caption ?? data.description ?? data.title ?? ''),
            hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : ['#DarshanDhana'],
            category: String(data.category ?? 'Village Life'),
            durationSec: Number(data.durationSec ?? 60),
            durationLabel: String(data.durationLabel ?? '1:00'),
            views: Math.max(0, Number(data.views ?? 0)),
            likes: Math.max(0, Number(data.likes ?? 0)),
            comments: [],
            thumbnail: resolvedThumb,
            avatarBg: String(data.avatarBg ?? '#E11D48'),
            avatarInitials: String(data.avatarInitials ?? 'DD'),
            videoUrl: rawLink || undefined,
            youtubeId: resolvedYoutubeId,
            publishedAt: String(data.publishedAt ?? 'Firestore'),
            sceneTone: data.sceneTone ?? 'sunset',
            coinReward: Number(data.coinReward ?? 15),
            moderationStatus: (data.moderationStatus ?? 'approved') as ModerationStatus,
            moderationReason: data.moderationReason
              ? String(data.moderationReason)
              : undefined,
            pinnedTop: Boolean(data.pinnedTop),
            creatorAge: data.creatorAge ? Number(data.creatorAge) : undefined,
            city: data.city ? String(data.city) : undefined,
            state: data.state ? String(data.state) : undefined,
            country: data.country ? String(data.country) : undefined,
            ownerUid: data.ownerUid ? String(data.ownerUid) : 'firestore_creator',
            _createdMs: toMillis(data.createdAt),
          };
          return item;
        })
        .filter((v) => {
          if (!isAdmin && v.moderationStatus === 'rejected') return false;
          if (isLegacyCopyrightedVideoId(v.id)) return false;
          if (hasYouTubeWatermark(v)) return false;
          if (!isAllowedStockOrUserVideo(v)) return false;
          if (
            hasCopyrightRisk([
              v.title,
              v.channelName,
              v.handle,
              v.caption,
              v.category,
              v.hashtags.join(' '),
              v.videoUrl,
            ])
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b._createdMs - a._createdMs)
        .map(({ _createdMs: _unused, ...video }) => video);
      onData(items);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export function subscribePublicChannels(
  isAdmin: boolean,
  currentUid: string | null,
  onData: (channels: CreatorChannel[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'channels';
  const q = isAdmin
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(40))
    : query(
        collection(db, path),
        where('suspended', '==', false),
        limit(40)
      );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          const ownerUid = data.ownerUid ? String(data.ownerUid) : undefined;
          return {
            id: d.id,
            name: String(data.name ?? 'Channel'),
            handle: String(data.handle ?? '@channel'),
            category: String(data.category ?? 'Village Life'),
            bio: String(data.bio ?? ''),
            avatarBg: String(data.avatarBg ?? '#E11D48'),
            avatarInitials: String(data.avatarInitials ?? 'CH'),
            subscribers: Number(data.subscribers ?? 0),
            warnings: Number(data.warnings ?? 0),
            suspended: Boolean(data.suspended),
            ownerUid,
            isUserOwned: Boolean(currentUid && ownerUid === currentUid),
            _createdMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b._createdMs - a._createdMs)
        .map(({ _createdMs: _unused, ...ch }) => ch);
      onData(items);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: CloudUserState | null) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        coins: Number(data.coins ?? 1250),
        weather: data.weather as WeatherState,
        likedVideoIds: Array.isArray(data.likedVideoIds)
          ? data.likedVideoIds.map(String)
          : [],
        savedVideoIds: Array.isArray(data.savedVideoIds)
          ? data.savedVideoIds.map(String)
          : [],
        subscribedHandles: Array.isArray(data.subscribedHandles)
          ? data.subscribedHandles.map(String)
          : [],
      });
    },
    (error) => {
      logFirestoreError(error, OperationType.GET, path);
      onError?.(error);
    }
  );
}

export function subscribeUserChannelContacts(
  uid: string,
  onData: (contacts: Record<string, { email: string; phone: string }>) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/channelContacts`;
  const q = query(
    collection(db, 'users', uid, 'channelContacts'),
    where('ownerUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, { email: string; phone: string }> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        map[d.id] = {
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
        };
      });
      onData(map);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export function subscribeUserClaimedOffers(
  uid: string,
  onData: (offers: ClaimedOffer[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/claimedOffers`;
  const q = query(
    collection(db, 'users', uid, 'claimedOffers'),
    where('ownerUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            adId: String(data.adId ?? ''),
            brand: String(data.brand ?? ''),
            city: String(data.city ?? ''),
            couponCode: String(data.couponCode ?? ''),
            claimedAt: String(data.claimedAt ?? 'Saved'),
            _createdMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b._createdMs - a._createdMs)
        .map(({ _createdMs: _unused, ...offer }) => offer);
      onData(list);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export function subscribeGiveaways(
  onData: (records: GiveawayRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'giveaways';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(12));
  return onSnapshot(
    q,
    (snap) => {
      const list: GiveawayRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          monthLabel: String(data.monthLabel ?? ''),
          declaredAt: String(data.declaredAt ?? ''),
          winners: Array.isArray(data.winners) ? data.winners : [],
        };
      });
      onData(list);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export function subscribeVideoComments(
  videoId: string,
  onData: (comments: CommentItem[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `videos/${videoId}/comments`;
  const q = query(
    collection(db, 'videos', videoId, 'comments'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CommentItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          author: String(data.author ?? 'Viewer'),
          handle: String(data.handle ?? '@viewer'),
          text: String(data.text ?? ''),
          timeAgo: String(data.timeAgo ?? 'Just now'),
          likes: Number(data.likes ?? 1),
        };
      });
      onData(list);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export async function saveUserProfileToCloud(
  uid: string,
  profile: {
    displayName?: string | null;
    photoURL?: string | null;
    coins: number;
    weather: WeatherState;
    likedVideoIds: string[];
    savedVideoIds: string[];
    subscribedHandles: string[];
  }
) {
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        displayName: clampString(profile.displayName ?? undefined, 80, 'Creator'),
        photoURL: clampString(profile.photoURL ?? undefined, 500, ''),
        coins: Math.max(0, Math.min(10_000_000, Math.round(profile.coins))),
        weather: {
          city: clampString(profile.weather.city, 60, 'Kaua Kol'),
          tempC: Math.max(-40, Math.min(65, Number(profile.weather.tempC) || 28)),
          condition: profile.weather.condition,
          humidity: Math.max(0, Math.min(100, Number(profile.weather.humidity) || 60)),
          windKmh: Math.max(0, Math.min(250, Number(profile.weather.windKmh) || 10)),
          updatedAt: clampString(profile.weather.updatedAt, 40, 'Manual'),
        },
        likedVideoIds: profile.likedVideoIds.slice(0, 500),
        savedVideoIds: profile.savedVideoIds.slice(0, 500),
        subscribedHandles: profile.subscribedHandles.slice(0, 200),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createChannelInCloud(uid: string, channel: CreatorChannel) {
  const channelId = sanitizeId(channel.id);
  const channelPath = `channels/${channelId}`;
  try {
    const batch = writeBatch(db);
    // 1. Public Channel Doc (Zero PII!)
    batch.set(doc(db, 'channels', channelId), {
      name: clampString(channel.name, 80, 'Creator Channel'),
      handle: sanitizeHandle(channel.handle),
      category: clampString(channel.category, 40, 'Village Life'),
      bio: clampString(channel.bio, 240, ''),
      avatarBg: clampString(channel.avatarBg, 16, '#E11D48'),
      avatarInitials: clampString(channel.avatarInitials, 4, 'CH'),
      subscribers: 0,
      warnings: 0,
      suspended: false,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Private Contact Doc (PII isolated under /users/{uid}/channelContacts/{channelId})
    if (channel.email && channel.phone) {
      batch.set(doc(db, 'users', uid, 'channelContacts', channelId), {
        channelId,
        ownerUid: uid,
        email: clampString(channel.email.toLowerCase(), 120),
        phone: clampString(channel.phone.replace(/[\s-]/g, ''), 15),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, channelPath);
  }
}

export async function publishVideoToCloud(uid: string, video: VideoItem) {
  const videoId = sanitizeId(video.id);
  const path = `videos/${videoId}`;
  const safeUid = sanitizeId(uid || 'guest_creator');
  try {
    const rawVideoUrl =
      video.videoUrl && !video.videoUrl.startsWith('blob:') && video.videoUrl.length <= 2000
        ? video.videoUrl.trim()
        : video.youtubeId
          ? `https://www.youtube.com/watch?v=${video.youtubeId}`
          : undefined;

    const extractedYt =
      video.youtubeId || (rawVideoUrl ? extractYouTubeId(rawVideoUrl) ?? undefined : undefined);

    const safeThumb =
      video.thumbnail && !video.thumbnail.startsWith('data:') && video.thumbnail.length <= 2000
        ? video.thumbnail.trim()
        : extractedYt
          ? `https://img.youtube.com/vi/${extractedYt}/hqdefault.jpg`
          : ASSET_IMAGES.villageDance;

    const payload: Record<string, unknown> = {
      format: video.format,
      title: clampString(video.title, 140, 'Untitled Video'),
      handle: sanitizeHandle(video.handle),
      channelName: clampString(video.channelName, 80, 'Creator'),
      subscribers: Math.max(0, Number(video.subscribers) || 0),
      caption: clampString(video.caption, 500, video.title || 'DarshanDhana Video'),
      hashtags: video.hashtags.slice(0, 10).map((t) => clampString(t, 40)),
      category: clampString(video.category, 40, 'Village Life'),
      durationSec: Math.max(1, Math.min(43200, Math.round(video.durationSec))),
      durationLabel: clampString(video.durationLabel, 16, '1:00'),
      views: 0,
      likes: 0,
      thumbnail: safeThumb,
      avatarBg: clampString(video.avatarBg, 16, '#E11D48'),
      avatarInitials: clampString(video.avatarInitials, 4, 'DD'),
      publishedAt: clampString(video.publishedAt, 40, 'Just now'),
      sceneTone: video.sceneTone,
      coinReward: Math.max(0, Math.min(100, Number(video.coinReward) || 15)),
      moderationStatus: 'approved',
      pinnedTop: false,
      creatorAge: Math.max(13, Math.min(100, Number(video.creatorAge) || 21)),
      city: clampString(video.city, 60, 'Kaua Kol'),
      state: clampString(video.state, 60, 'Bihar'),
      country: clampString(video.country, 60, 'India'),
      ownerUid: safeUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (rawVideoUrl) {
      payload.videoUrl = rawVideoUrl;
    }

    if (extractedYt) {
      payload.youtubeId = clampString(extractedYt, 20);
    }

    await setDoc(doc(db, 'videos', videoId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addCommentToCloud(
  uid: string,
  videoId: string,
  comment: CommentItem
) {
  const safeVideoId = sanitizeId(videoId);
  const safeCommentId = sanitizeId(comment.id);
  const path = `videos/${safeVideoId}/comments/${safeCommentId}`;
  try {
    await setDoc(doc(db, 'videos', safeVideoId, 'comments', safeCommentId), {
      author: clampString(comment.author, 60, 'Viewer'),
      handle: clampString(comment.handle, 40, '@viewer'),
      text: clampString(comment.text, 400),
      timeAgo: 'Just now',
      likes: 0,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoLikeInCloud(videoId: string, delta: 1 | -1) {
  const safeId = sanitizeId(videoId);
  const path = `videos/${safeId}`;
  try {
    await updateDoc(doc(db, 'videos', safeId), {
      likes: increment(delta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveClaimedOfferToCloud(uid: string, offer: ClaimedOffer) {
  const safeId = sanitizeId(offer.id);
  const path = `users/${uid}/claimedOffers/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'claimedOffers', safeId), {
      adId: sanitizeId(offer.adId).slice(0, 64),
      ownerUid: uid,
      brand: clampString(offer.brand, 80),
      city: clampString(offer.city, 60),
      couponCode: clampString(offer.couponCode, 32),
      claimedAt: clampString(offer.claimedAt, 40, 'Just now'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moderateVideoInCloud(
  videoId: string,
  status: ModerationStatus,
  reason?: string
) {
  const safeId = sanitizeId(videoId);
  const path = `videos/${safeId}`;
  try {
    await updateDoc(doc(db, 'videos', safeId), {
      moderationStatus: status,
      moderationReason:
        status === 'approved'
          ? deleteField()
          : clampString(reason, 160, 'Policy action'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePinVideoInCloud(videoId: string, nextPinned: boolean) {
  const safeId = sanitizeId(videoId);
  const path = `videos/${safeId}`;
  try {
    await updateDoc(doc(db, 'videos', safeId), {
      pinnedTop: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoInCloud(videoId: string) {
  const safeId = sanitizeId(videoId);
  const path = `videos/${safeId}`;
  try {
    await deleteDoc(doc(db, 'videos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateChannelModerationInCloud(
  channelId: string,
  updates: { warnings?: number; suspended?: boolean }
) {
  const safeId = sanitizeId(channelId);
  const path = `channels/${safeId}`;
  try {
    await updateDoc(doc(db, 'channels', safeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveGiveawayInCloud(uid: string, record: GiveawayRecord) {
  const id = sanitizeId(record.id ?? `giveaway-${Date.now()}`);
  const path = `giveaways/${id}`;
  try {
    await setDoc(doc(db, 'giveaways', id), {
      monthLabel: clampString(record.monthLabel, 40),
      declaredAt: clampString(record.declaredAt, 40),
      winners: record.winners.slice(0, 3),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAppSettings(
  onData: (settings: AppSettings) => void,
  onError?: (err: unknown) => void
) {
  const path = 'appConfig/settings';
  return onSnapshot(
    doc(db, 'appConfig', 'settings'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onData({
        appEnabled:
          typeof data.appEnabled === 'boolean'
            ? data.appEnabled
            : DEFAULT_APP_SETTINGS.appEnabled,
        maintenanceMessage: clampString(
          String(data.maintenanceMessage ?? DEFAULT_APP_SETTINGS.maintenanceMessage),
          260,
          DEFAULT_APP_SETTINGS.maintenanceMessage
        ),
        themePreset: (data.themePreset ?? DEFAULT_APP_SETTINGS.themePreset) as FestivalPresetId,
        bgColor: clampString(String(data.bgColor ?? DEFAULT_APP_SETTINGS.bgColor), 20, DEFAULT_APP_SETTINGS.bgColor),
        bgColorEnd: clampString(
          String(data.bgColorEnd ?? DEFAULT_APP_SETTINGS.bgColorEnd),
          20,
          DEFAULT_APP_SETTINGS.bgColorEnd
        ),
        accentColor: clampString(
          String(data.accentColor ?? DEFAULT_APP_SETTINGS.accentColor),
          20,
          DEFAULT_APP_SETTINGS.accentColor
        ),
        surfaceColor: clampString(
          String(data.surfaceColor ?? DEFAULT_APP_SETTINGS.surfaceColor),
          20,
          DEFAULT_APP_SETTINGS.surfaceColor
        ),
        textColor: clampString(
          String(data.textColor ?? DEFAULT_APP_SETTINGS.textColor),
          20,
          DEFAULT_APP_SETTINGS.textColor
        ),
        festivalBannerEnabled: Boolean(data.festivalBannerEnabled),
        festivalTitle: clampString(String(data.festivalTitle ?? ''), 100),
        festivalSubtitle: clampString(String(data.festivalSubtitle ?? ''), 220),
      });
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function saveAppSettingsToCloud(uid: string, settings: AppSettings) {
  const path = 'appConfig/settings';
  try {
    await setDoc(
      doc(db, 'appConfig', 'settings'),
      {
        appEnabled: Boolean(settings.appEnabled),
        maintenanceMessage: clampString(settings.maintenanceMessage, 260),
        themePreset: settings.themePreset,
        bgColor: clampString(settings.bgColor, 20, DEFAULT_APP_SETTINGS.bgColor),
        bgColorEnd: clampString(settings.bgColorEnd, 20, DEFAULT_APP_SETTINGS.bgColorEnd),
        accentColor: clampString(settings.accentColor, 20, DEFAULT_APP_SETTINGS.accentColor),
        surfaceColor: clampString(settings.surfaceColor, 20, DEFAULT_APP_SETTINGS.surfaceColor),
        textColor: clampString(settings.textColor, 20, DEFAULT_APP_SETTINGS.textColor),
        festivalBannerEnabled: Boolean(settings.festivalBannerEnabled),
        festivalTitle: clampString(settings.festivalTitle, 100),
        festivalSubtitle: clampString(settings.festivalSubtitle, 220),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    logFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeShopAds(
  onData: (ads: ShopAdItem[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'shopAds';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ShopAdItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          const stateVal = String(data.state ?? 'Jharkhand').trim();
          return {
            id: d.id,
            uniqueShopId: String(data.uniqueShopId ?? `JH-SHOP-${d.id.slice(-4).toUpperCase()}`),
            shopName: String(data.shopName ?? 'Jharkhand Shop'),
            ownerName: String(data.ownerName ?? 'Shop Owner'),
            ownerEmail: String(data.ownerEmail ?? ''),
            ownerUid: String(data.ownerUid ?? ''),
            ownerUniqueId: String(data.ownerUniqueId ?? ''),
            category: String(data.category ?? 'Other Local Shop'),
            state: 'Jharkhand' as const,
            district: String(data.district ?? 'Ranchi'),
            address: String(data.address ?? ''),
            offerTitle: String(data.offerTitle ?? ''),
            offerDetails: String(data.offerDetails ?? ''),
            priceText: String(data.priceText ?? 'Best Local Price'),
            shopPhone: String(data.shopPhone ?? ''),
            imageUrl: String(data.imageUrl ?? ''),
            monthlyFeeInr: Number(data.monthlyFeeInr ?? 300),
            planStatus:
              data.planStatus === 'active'
                ? ('active' as const)
                : ('pending_payment' as const),
            createdAt: String(data.createdAtLabel ?? 'Jharkhand'),
            updatedAt: String(data.updatedAtLabel ?? 'Updated'),
            updatedAtMs: Number(data.updatedAtMs ?? toMillis(data.updatedAt) ?? Date.now()),
            _rawState: stateVal,
          };
        })
        .filter((item) => item._rawState.toLowerCase() === 'jharkhand')
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
        .map(({ _rawState: _unused, ...ad }) => ad);
      onData(list);
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export async function saveShopAdToCloud(uid: string, ad: ShopAdItem): Promise<boolean> {
  const safeId = sanitizeId(ad.id);
  const path = `shopAds/${safeId}`;
  try {
    // Keep image size safely under Firestore 1MB doc limit
    const safeImage =
      ad.imageUrl && ad.imageUrl.length <= 450_000 ? ad.imageUrl : '';
    await setDoc(
      doc(db, 'shopAds', safeId),
      {
        uniqueShopId: clampString(ad.uniqueShopId, 32, 'JH-SHOP-0001'),
        shopName: clampString(ad.shopName, 100, 'Jharkhand Shop'),
        ownerName: clampString(ad.ownerName, 80, 'Shop Owner'),
        ownerEmail: clampString(ad.ownerEmail, 120, ''),
        ownerUid: sanitizeId(uid || ad.ownerUid),
        ownerUniqueId: clampString(ad.ownerUniqueId, 32, ''),
        category: clampString(ad.category, 60, 'Other Local Shop'),
        state: 'Jharkhand',
        district: clampString(ad.district, 60, 'Ranchi'),
        address: clampString(ad.address, 220, ''),
        offerTitle: clampString(ad.offerTitle, 140, ''),
        offerDetails: clampString(ad.offerDetails, 500, ''),
        priceText: clampString(ad.priceText, 60, 'Best Local Price'),
        shopPhone: clampString(ad.shopPhone, 20, ''),
        imageUrl: safeImage,
        monthlyFeeInr: 300,
        planStatus: ad.planStatus === 'active' ? 'active' : 'pending_payment',
        createdAtLabel: clampString(ad.createdAt, 40, 'Today'),
        updatedAtLabel: clampString(ad.updatedAt, 40, 'Just now'),
        updatedAtMs: Number(ad.updatedAtMs || Date.now()),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    logFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteShopAdFromCloud(adId: string): Promise<boolean> {
  const safeId = sanitizeId(adId);
  const path = `shopAds/${safeId}`;
  try {
    await deleteDoc(doc(db, 'shopAds', safeId));
    return true;
  } catch (error) {
    logFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

