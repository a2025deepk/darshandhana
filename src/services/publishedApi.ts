import { auth } from '../firebase';
import { VideoItem } from '../types';

export async function fetchServerPublishedVideos(): Promise<VideoItem[]> {
  try {
    const res = await fetch('/api/published-videos', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { videos?: VideoItem[] };
    return Array.isArray(data.videos) ? data.videos : [];
  } catch {
    return [];
  }
}

export async function saveVideoPermanentlyToServer(
  video: VideoItem,
  mediaBlob?: Blob | null,
  userEmail?: string | null
): Promise<VideoItem | null> {
  try {
    let permanentVideoUrl =
      video.videoUrl && !video.videoUrl.startsWith('blob:') ? video.videoUrl : undefined;

    let authHeader: string | undefined;
    try {
      const fbToken = await auth?.currentUser?.getIdToken?.();
      if (fbToken) authHeader = `Bearer ${fbToken}`;
    } catch {
      // optional
    }

    // 1. Upload the raw video/audio blob first if present so metadata gets the real /uploads/... URL
    if (mediaBlob && mediaBlob.size > 0) {
      const fileName =
        mediaBlob instanceof File && mediaBlob.name ? mediaBlob.name : `${video.id}.mp4`;
      const uploadRes = await fetch(`/api/published-videos/${encodeURIComponent(video.id)}/media`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': mediaBlob.type || 'video/mp4',
          'X-File-Name': encodeURIComponent(fileName),
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: mediaBlob,
      });
      if (uploadRes.ok) {
        const uploaded = (await uploadRes.json()) as { videoUrl?: string };
        if (uploaded.videoUrl) {
          permanentVideoUrl = uploaded.videoUrl;
        }
      }
    }

    // 2. Save full video metadata + custom thumbnail permanently on server
    const metaRes = await fetch('/api/published-videos', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify({
        ...video,
        videoUrl: permanentVideoUrl,
        ...(userEmail ? { userEmail } : {}),
      }),
    });
    if (!metaRes.ok) return null;
    const saved = (await metaRes.json()) as { video?: VideoItem };
    return saved.video ?? null;
  } catch {
    return null;
  }
}

export async function deleteVideoFromServer(videoId: string): Promise<void> {
  try {
    await fetch(`/api/published-videos/${encodeURIComponent(videoId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore network errors
  }
}
