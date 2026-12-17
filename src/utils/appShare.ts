export function getAppShareUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.location.origin.replace(/\/+$/, '');
}

export async function shareWithAppLink(opts: {
  title: string;
  text?: string;
  itemUrl?: string;
  onToast?: (msg: string) => void;
}): Promise<void> {
  const appUrl = getAppShareUrl();
  const lines = [
    opts.text?.trim() || opts.title.trim(),
    opts.itemUrl && opts.itemUrl !== appUrl ? opts.itemUrl : '',
    appUrl ? `📲 DarshanDhana × DarshanSamvad App:\n${appUrl}` : '',
  ].filter(Boolean);

  const shareMessage = lines.join('\n\n');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: opts.title,
        text: shareMessage,
        ...(appUrl ? { url: appUrl } : opts.itemUrl ? { url: opts.itemUrl } : {}),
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
    opts.onToast?.('App link ke saath share message copy ho gaya!');
  } catch {
    opts.onToast?.('Share ready');
  }
}
