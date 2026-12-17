export const OFFICIAL_APP_URL = 'https://darshandhana.vercel.app/';
export const OFFICIAL_APP_BASE_URL = 'https://darshandhana.vercel.app';

export function getAppShareUrl(): string {
  return OFFICIAL_APP_URL;
}

export async function shareWithAppLink(opts: {
  title: string;
  text?: string;
  itemUrl?: string;
  onToast?: (msg: string) => void;
}): Promise<void> {
  const appUrl = getAppShareUrl();
  const cleanItemUrl = (opts.itemUrl || '').trim();
  const isSameRoot =
    cleanItemUrl === appUrl || cleanItemUrl === OFFICIAL_APP_BASE_URL;
  const lines = [
    opts.text?.trim() || opts.title.trim(),
    cleanItemUrl && !isSameRoot ? cleanItemUrl : '',
    `📲 DarshanDhana × DarshanSamvad App:\n${appUrl}`,
  ].filter(Boolean);

  const shareMessage = lines.join('\n\n');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: opts.title,
        text: shareMessage,
        url: appUrl,
      });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }
  }

  try {
    await navigator.clipboard?.writeText(shareMessage);
    opts.onToast?.(`App link (${appUrl}) ke saath share message copy ho gaya!`);
  } catch {
    opts.onToast?.('Share ready');
  }
}
