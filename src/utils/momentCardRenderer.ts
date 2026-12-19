/**
 * Renders a stylish full-screen JPEG card image for any Moment (text-only or celebration wish)
 * so uploaded Moments in DarshanDhana always display a vibrant, crisp screen — never blank!
 */
export function renderMomentCardDataUrl(opts: {
  title: string;
  caption: string;
  authorName?: string;
  gradientColors?: [string, string];
  badge?: string;
}): string {
  if (typeof document === 'undefined') {
    return '/assets/darshandhana-logo-512.png?v=2';
  }
  try {
    const w = 720;
    const h = 540;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '/assets/darshandhana-logo-512.png?v=2';

    const [c1, c2] = opts.gradientColors ?? ['#E11D48', '#7C3AED'];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative radial highlights
    const glow1 = ctx.createRadialGradient(w * 0.18, h * 0.2, 10, w * 0.18, h * 0.2, 220);
    glow1.addColorStop(0, 'rgba(255,255,255,0.28)');
    glow1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, w, h);

    const glow2 = ctx.createRadialGradient(w * 0.85, h * 0.82, 10, w * 0.85, h * 0.82, 240);
    glow2.addColorStop(0, 'rgba(253,224,71,0.32)');
    glow2.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, w, h);

    // Elegant inner frame
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Top badge
    const badgeText = (opts.badge || 'DARSHANDHANA MOMENT').toUpperCase();
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const bw = Math.min(w - 120, ctx.measureText(badgeText).width + 44);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect((w - bw) / 2, 56, bw, 38);
    ctx.fillStyle = '#FDE047';
    ctx.fillText(badgeText, w / 2, 81);

    // Main wrapped text
    const mainText = (opts.caption || opts.title || 'Best Wishes').trim().slice(0, 180);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.font = mainText.length > 90 ? '800 32px system-ui, -apple-system, sans-serif' : '800 40px system-ui, -apple-system, sans-serif';
    const lineHeight = mainText.length > 90 ? 44 : 54;
    const maxWidth = w - 120;
    const words = mainText.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
        if (lines.length >= 5) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < 6) lines.push(current);

    const blockHeight = lines.length * lineHeight;
    let y = Math.max(150, (h - blockHeight) / 2 + 24);
    for (const line of lines) {
      ctx.fillText(line, w / 2, y);
      y += lineHeight;
    }

    // Footer author & brand
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    const footer = opts.authorName ? `— ${opts.authorName} · DarshanDhana` : 'DarshanDhana Official';
    ctx.fillText(footer, w / 2, h - 54);

    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return '/assets/darshandhana-logo-512.png?v=2';
  }
}

export function extractGradientPair(css?: string): [string, string] {
  if (!css) return ['#E11D48', '#7C3AED'];
  const matches = css.match(/#[0-9a-fA-F]{6}/g);
  if (matches && matches.length >= 2) {
    return [matches[0], matches[1]];
  }
  return ['#E11D48', '#7C3AED'];
}
