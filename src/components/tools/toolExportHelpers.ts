import QRCode from 'qrcode';

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'sevahub-file'
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function shareOrDownloadFile(params: {
  title: string;
  text: string;
  blob: Blob;
  filename: string;
  onToast: (msg: string) => void;
}): Promise<void> {
  const { title, text, blob, filename, onToast } = params;
  const file = new File([blob], filename, { type: blob.type || 'image/png' });

  try {
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
      await nav.share({
        title,
        text,
        files: [file],
      });
      onToast('Shared successfully! / सफलतापूर्वक शेयर हो गया!');
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
  }

  // Fallback: free download + copy share text so user can send on WhatsApp/any app
  downloadBlob(blob, filename);
  try {
    await navigator.clipboard.writeText(`${title}\n${text}`);
    onToast('File downloaded & text copied — share free on WhatsApp! / फ़ाइल डाउनलोड और टेक्स्ट कॉपी हो गया!');
  } catch {
    onToast('File downloaded free! / फ़ाइल फ्री में डाउनलोड हो गई!');
  }
}

export async function shareTextOrWhatsApp(params: {
  title: string;
  text: string;
  onToast: (msg: string) => void;
}): Promise<void> {
  const { title, text, onToast } = params;
  try {
    if (navigator.share) {
      await navigator.share({ title, text });
      onToast('Shared successfully! / शेयर हो गया!');
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
  }

  try {
    await navigator.clipboard.writeText(text);
    onToast('Copied! Paste & share on WhatsApp. / कॉपी हो गया — WhatsApp पर शेयर करें!');
  } catch {
    onToast('Ready to share! / शेयर के लिए तैयार!');
  }
}

/**
 * Safely prints rich HTML (Resume / GST Bill) via a hidden iframe
 * so it never triggers blocked popup windows inside sandboxed preview iframes.
 */
export function printHtmlDocument(title: string, bodyHtml: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    window.print();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #fff; }
  @media print {
    body { padding: 0; }
    @page { margin: 12mm; }
  }
</style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 2000);
    }
  }, 250);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amount?: string;
  note?: string;
}): string {
  const q = new URLSearchParams();
  q.set('pa', params.upiId.trim());
  q.set('pn', params.payeeName.trim() || 'Merchant');
  const amtNum = Number(params.amount);
  if (params.amount && Number.isFinite(amtNum) && amtNum > 0) {
    q.set('am', amtNum.toFixed(2));
  }
  q.set('cu', 'INR');
  if (params.note?.trim()) {
    q.set('tn', params.note.trim().slice(0, 80));
  }
  return `upi://pay?${q.toString()}`;
}

export async function renderUpiQrCardPng(params: {
  upiId: string;
  payeeName: string;
  amount?: string;
  note?: string;
}): Promise<Blob> {
  const upiUri = buildUpiUri(params);
  const qrDataUrl = await QRCode.toDataURL(upiUri, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#064E3B', light: '#FFFFFF' },
  });

  const qrImg = await loadImage(qrDataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d')!;

  // Background
  ctx.fillStyle = '#ECFDF5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Card
  roundRect(ctx, 40, 40, 680, 900, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#047857';
  ctx.stroke();

  // Header band
  roundRectTop(ctx, 40, 40, 680, 150, 36);
  ctx.fillStyle = '#065F46';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('SCAN & PAY  •  UPI QR CODE (100% FREE)', 380, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText((params.payeeName || 'UPI Merchant').slice(0, 32), 380, 148);

  // QR Box
  roundRect(ctx, 140, 230, 480, 480, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#D1FAE5';
  ctx.stroke();
  ctx.drawImage(qrImg, 156, 246, 448, 448);

  // Amount Badge
  let y = 760;
  const amtNum = Number(params.amount);
  if (params.amount && Number.isFinite(amtNum) && amtNum > 0) {
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText(formatINR(amtNum), 380, y);
    y += 48;
  }

  // UPI ID
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(params.upiId.trim(), 380, y);
  y += 40;

  if (params.note?.trim()) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(params.note.trim().slice(0, 44), 380, y);
    y += 40;
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('GPay • PhonePe • Paytm • BHIM • Any UPI App', 380, 882);

  ctx.fillStyle = '#047857';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Made free with SevaHub Tools', 380, 916);

  return canvasToBlob(canvas);
}

export interface InvoiceLineItem {
  id: string;
  name: string;
  qty: number;
  rate: number;
  gstPercent: number;
}

export interface InvoicePayload {
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopGstin: string;
  upiId: string;
  includeQr: boolean;
  invoiceNo: string;
  date: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  items: InvoiceLineItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  totalGst: number;
  grandTotal: number;
}

export async function renderInvoiceCanvasPng(inv: InvoicePayload): Promise<Blob> {
  const width = 920;
  const rowHeight = 52;
  const baseHeader = 320;
  const rowsHeight = Math.max(inv.items.length, 1) * rowHeight + 60;
  const footerHeight = inv.includeQr && inv.upiId.trim() ? 310 : 210;
  const height = baseHeader + rowsHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top Header Strip
  ctx.fillStyle = '#065F46';
  ctx.fillRect(0, 0, width, 150);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText((inv.shopName || 'Shop GST Invoice').slice(0, 32), 40, 64);

  ctx.fillStyle = '#D1FAE5';
  ctx.font = '500 18px system-ui, sans-serif';
  if (inv.shopAddress) ctx.fillText(inv.shopAddress.slice(0, 58), 40, 96);
  const contactLine = [
    inv.shopPhone ? `Mob: ${inv.shopPhone}` : '',
    inv.shopGstin ? `GSTIN: ${inv.shopGstin}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  if (contactLine) ctx.fillText(contactLine, 40, 124);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('TAX INVOICE / GST बिल', width - 40, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(inv.invoiceNo || 'INV-1001', width - 40, 92);
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText(`Date: ${inv.date}`, width - 40, 122);

  // Bill To Box
  roundRect(ctx, 40, 178, width - 80, 108, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('BILL TO / ग्राहक विवरण', 64, 208);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(inv.customerName || 'Cash Customer / नकद ग्राहक', 64, 240);
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText(inv.customerPhone ? `Phone: ${inv.customerPhone}` : 'Thank you for your business!', 64, 268);

  // Table Header
  let y = 320;
  ctx.fillStyle = '#0F172A';
  roundRect(ctx, 40, y, width - 80, 44, 10);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('#  Item / सामान', 56, y + 28);
  ctx.textAlign = 'right';
  ctx.fillText('Qty', 500, y + 28);
  ctx.fillText('Rate', 610, y + 28);
  ctx.fillText('GST%', 700, y + 28);
  ctx.fillText('Amount', width - 56, y + 28);
  y += 50;

  // Rows
  inv.items.forEach((item, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(40, y - 6, width - 80, rowHeight);
    }
    const base = item.qty * item.rate;
    const gstAmt = (base * item.gstPercent) / 100;
    const lineTotal = base + gstAmt;

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${idx + 1}. ${(item.name || 'Item').slice(0, 32)}`, 56, y + 26);

    ctx.textAlign = 'right';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText(String(item.qty), 500, y + 26);
    ctx.fillText(item.rate.toFixed(2), 610, y + 26);
    ctx.fillText(`${item.gstPercent}%`, 700, y + 26);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(formatINR(lineTotal), width - 56, y + 26);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, y + 44);
    ctx.lineTo(width - 40, y + 44);
    ctx.stroke();

    y += rowHeight;
  });

  // Totals & Optional QR
  const footerTop = y + 26;
  if (inv.includeQr && inv.upiId.trim()) {
    try {
      const qrDataUrl = await QRCode.toDataURL(
        buildUpiUri({
          upiId: inv.upiId,
          payeeName: inv.shopName || 'Merchant',
          amount: inv.grandTotal.toFixed(2),
          note: `Bill ${inv.invoiceNo}`,
        }),
        { width: 200, margin: 1, color: { dark: '#064E3B', light: '#FFFFFF' } }
      );
      const qrImg = await loadImage(qrDataUrl);
      roundRect(ctx, 40, footerTop, 178, 212, 16);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.drawImage(qrImg, 54, footerTop + 14, 150, 150);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#065F46';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('Scan to Pay (UPI)', 129, footerTop + 186);
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.fillText(inv.upiId.trim().slice(0, 24), 129, footerTop + 202);
    } catch {
      // skip QR if malformed
    }
  }

  // Summary box on right
  const sx = 500;
  const sw = width - 40 - sx;
  roundRect(ctx, sx, footerTop, sw, 168, 16);
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();
  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 2;
  ctx.stroke();

  const drawRow = (label: string, value: string, ry: number, bold = false, color = '#0F172A') => {
    ctx.fillStyle = bold ? color : '#334155';
    ctx.font = `${bold ? 'bold 22px' : '500 18px'} system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(label, sx + 22, ry);
    ctx.textAlign = 'right';
    ctx.fillText(value, sx + sw - 22, ry);
  };

  drawRow('Subtotal:', formatINR(inv.subtotal), footerTop + 36);
  drawRow('CGST:', formatINR(inv.cgst), footerTop + 68);
  drawRow('SGST:', formatINR(inv.sgst), footerTop + 100);

  ctx.strokeStyle = '#16A34A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx + 20, footerTop + 116);
  ctx.lineTo(sx + sw - 20, footerTop + 116);
  ctx.stroke();

  drawRow('Total (GST Incl):', formatINR(inv.grandTotal), footerTop + 148, true, '#065F46');

  if (inv.notes?.trim()) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 16px system-ui, sans-serif';
    ctx.fillText(`Note: ${inv.notes.trim().slice(0, 62)}`, 40, height - 56);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#047857';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('Generated Free via SevaHub Tools • No Charges • Thank You!', width / 2, height - 22);

  return canvasToBlob(canvas);
}

export interface ResumePayload {
  fullName: string;
  title: string;
  phone: string;
  email: string;
  city: string;
  summary: string;
  education: string;
  experience: string;
  skills: string;
  languages: string;
}

export async function renderResumeCanvasPng(data: ResumePayload): Promise<Blob> {
  const width = 900;
  const height = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  ctx.fillStyle = '#065F46';
  ctx.fillRect(0, 0, width, 190);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 190, width, 8);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText((data.fullName || 'Your Name').slice(0, 28), 52, 82);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText((data.title || 'Job Title / Profession').slice(0, 42), 52, 122);

  ctx.fillStyle = '#ECFDF5';
  ctx.font = '500 18px system-ui, sans-serif';
  const contact = [data.phone, data.email, data.city].filter(Boolean).join('   •   ');
  ctx.fillText(contact || 'Phone  •  Email  •  City', 52, 162);

  let y = 248;
  const drawSection = (heading: string, content: string) => {
    if (!content.trim()) return;
    if (y > height - 100) return;

    ctx.fillStyle = '#065F46';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(heading.toUpperCase(), 52, y);

    ctx.fillStyle = '#10B981';
    ctx.fillRect(52, y + 10, width - 104, 2.5);
    y += 40;

    ctx.fillStyle = '#1E293B';
    ctx.font = '400 19px system-ui, sans-serif';
    const rawLines = content.split('\n');
    for (const raw of rawLines) {
      const wrapped = wrapCanvasText(ctx, raw.trim(), width - 104);
      for (const line of wrapped) {
        if (y > height - 60) return;
        ctx.fillText(line, 52, y);
        y += 29;
      }
      y += 6;
    }
    y += 24;
  };

  drawSection('Career Summary / परिचय', data.summary);
  drawSection('Work Experience / कार्य अनुभव', data.experience);
  drawSection('Education / शिक्षा', data.education);
  drawSection('Skills / कौशल', data.skills);
  drawSection('Languages / भाषाएँ', data.languages);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Created Free with SevaHub Resume Builder • Zero Cost', width / 2, height - 24);

  return canvasToBlob(canvas);
}

export async function renderSummaryCardPng(params: {
  badge: string;
  title: string;
  rows: Array<{ label: string; value: string; highlight?: boolean }>;
  footer?: string;
}): Promise<Blob> {
  const width = 820;
  const height = 240 + params.rows.length * 64 + 80;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F0FDF4';
  ctx.fillRect(0, 0, width, height);

  roundRect(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#047857';
  ctx.lineWidth = 3;
  ctx.stroke();

  roundRectTop(ctx, 32, 32, width - 64, 130, 28);
  ctx.fillStyle = '#065F46';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(params.badge.toUpperCase(), 68, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(params.title.slice(0, 34), 68, 128);

  let y = 210;
  params.rows.forEach((row, i) => {
    if (row.highlight) {
      roundRect(ctx, 56, y - 34, width - 112, 54, 14);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
    } else if (i > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(68, y - 36);
      ctx.lineTo(width - 68, y - 36);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = row.highlight ? '#065F46' : '#334155';
    ctx.font = `${row.highlight ? 'bold 22px' : '600 20px'} system-ui, sans-serif`;
    ctx.fillText(row.label, 72, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.highlight ? '#047857' : '#0F172A';
    ctx.font = `bold ${row.highlight ? '26px' : '22px'} system-ui, sans-serif`;
    ctx.fillText(row.value, width - 72, y);
    y += 64;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#047857';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(params.footer || 'Free Download & Share • SevaHub Tools', width / 2, height - 54);

  return canvasToBlob(canvas);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function roundRectTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality = 0.94): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export image'));
      },
      type,
      quality
    );
  });
}
