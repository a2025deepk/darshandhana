import { NewsArticle, NewsCategory, NewsVideoItem, VideoNewsChannelId } from '../types';

export interface LiveNewsResponse {
  articles: NewsArticle[];
  provider: 'newsapi' | 'live-rss';
  updatedAt: string;
  category: NewsCategory;
  lang: 'hi' | 'en';
  keyConfigured: boolean;
}

export interface LiveNewsVideosResponse {
  videos: NewsVideoItem[];
  provider: 'youtube-api' | 'youtube-feed';
  updatedAt: string;
  channel: VideoNewsChannelId;
  keyConfigured: boolean;
}

export async function fetchLiveNews(params: {
  category: NewsCategory;
  lang: 'hi' | 'en';
  q?: string;
  force?: boolean;
}): Promise<LiveNewsResponse> {
  const qs = new URLSearchParams();
  qs.set('category', params.category);
  qs.set('lang', params.lang);
  if (params.q?.trim()) qs.set('q', params.q.trim().slice(0, 80));
  if (params.force) qs.set('force', '1');

  const res = await fetch(`/api/news/live?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`News request failed (${res.status})`);
  }

  const data = (await res.json()) as LiveNewsResponse;
  return {
    articles: Array.isArray(data.articles) ? data.articles : [],
    provider: data.provider === 'newsapi' ? 'newsapi' : 'live-rss',
    updatedAt: data.updatedAt || 'Just now',
    category: data.category || params.category,
    lang: data.lang === 'hi' ? 'hi' : 'en',
    keyConfigured: Boolean(data.keyConfigured),
  };
}

export async function fetchLiveNewsVideos(params: {
  channel: VideoNewsChannelId;
  lang: 'hi' | 'en';
  q?: string;
  force?: boolean;
}): Promise<LiveNewsVideosResponse> {
  const qs = new URLSearchParams();
  qs.set('channel', params.channel);
  qs.set('lang', params.lang);
  if (params.q?.trim()) qs.set('q', params.q.trim().slice(0, 80));
  if (params.force) qs.set('force', '1');

  const res = await fetch(`/api/news/videos?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`Video news request failed (${res.status})`);
  }

  const data = (await res.json()) as LiveNewsVideosResponse;
  return {
    videos: Array.isArray(data.videos) ? data.videos : [],
    provider: data.provider === 'youtube-api' ? 'youtube-api' : 'youtube-feed',
    updatedAt: data.updatedAt || 'Just now',
    channel: data.channel || params.channel,
    keyConfigured: Boolean(data.keyConfigured),
  };
}
