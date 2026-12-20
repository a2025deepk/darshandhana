import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useAppLanguage } from '../../context/LanguageContext';
import {
  buildUpiUri,
  downloadBlob,
  escapeHtml,
  formatINR,
  InvoiceLineItem,
  printHtmlDocument,
  renderInvoiceCanvasPng,
  sanitizeFilename,
  shareOrDownloadFile,
} from './toolExportHelpers';

interface GstInvoiceBuilderProps {
  onToast: (msg: string) => void;
}

const DEFAULT_ITEMS: InvoiceLineItem[] = [
  { id: 'item-1', name: 'Basmati Rice / बासमती चावल (5 kg)', qty: 1, rate: 550, gstPercent: 5 },
  { id: 'item-2', name: 'Cooking Oil / सरसों तेल (1 L)', qty: 3, rate: 145, gstPercent: 5 },
  { id: 'item-3', name: 'Soap Pack / साबुन पैक', qty: 2, rate: 110, gstPercent: 18 },
];

export function GstInvoiceBuilder({ onToast }: GstInvoiceBuilderProps) {
  const { t } = useAppLanguage();
  const [shopName, setShopName] = useState('Sharma General Store');
  const [shopAddress, setShopAddress] = useState('Main Road, Ranchi, Jharkhand');
  const [shopPhone, setShopPhone] = useState('');
  const [shopGstin, setShopGstin] = useState('');
  const [upiId, setUpiId] = useState('');
  const [includeQr, setIncludeQr] = useState(true);
  const [invoiceNo, setInvoiceNo] = useState('INV-1001');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('Thank you! Visit again.');
  const [items, setItems] = useState<InvoiceLineItem[]>(DEFAULT_ITEMS);
  const [qrPreview, setQrPreview] = useState('');
  const [busy, setBusy] = useState(false);

  const totals = useMemo(() => {
    let subtotal = 0;
    let totalGst = 0;
    for (const item of items) {
      const base = Math.max(0, item.qty) * Math.max(0, item.rate);
      const gst = (base * Math.max(0, item.gstPercent)) / 100;
      subtotal += base;
      totalGst += gst;
    }
    const cgst = totalGst / 2;
    const sgst = totalGst / 2;
    return {
      subtotal,
      cgst,
      sgst,
      totalGst,
      grandTotal: subtotal + totalGst,
    };
  }, [items]);

  useEffect(() => {
    let active = true;
    if (!includeQr || !upiId.trim().includes('@')) {
      setQrPreview('');
      return;
    }
    QRCode.toDataURL(
      buildUpiUri({
        upiId,
        payeeName: shopName || 'Merchant',
        amount: totals.grandTotal.toFixed(2),
        note: `Bill ${invoiceNo}`,
      }),
      { width: 160, margin: 1, color: { dark: '#064E3B', light: '#FFFFFF' } }
    )
      .then((url) => {
        if (active) setQrPreview(url);
      })
      .catch(() => {
        if (active) setQrPreview('');
      });
    return () => {
      active = false;
    };
  }, [includeQr, upiId, shopName, totals.grandTotal, invoiceNo]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}`, name: '', qty: 1, rate: 0, gstPercent: 18 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const payload = {
    shopName,
    shopAddress,
    shopPhone,
    shopGstin,
    upiId,
    includeQr,
    invoiceNo,
    date,
    customerName,
    customerPhone,
    notes,
    items,
    ...totals,
  };

  const handleDownloadPng = async () => {
    setBusy(true);
    try {
      const blob = await renderInvoiceCanvasPng(payload);
      downloadBlob(blob, `${sanitizeFilename(invoiceNo)}-${sanitizeFilename(customerName || 'bill')}.png`);
      onToast(t('GST बिल फ्री में डाउनलोड हो गया!', 'GST Invoice downloaded free!'));
    } finally {
      setBusy(false);
    }
  };

  const handlePrintPdf = () => {
    const rowsHtml = items
      .map((it, idx) => {
        const base = it.qty * it.rate;
        const amt = base + (base * it.gstPercent) / 100;
        return `<tr>
          <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${idx + 1}. ${escapeHtml(it.name || 'Item')}</td>
          <td style="padding:8px;text-align:right;border-bottom:1px solid #e2e8f0;">${it.qty}</td>
          <td style="padding:8px;text-align:right;border-bottom:1px solid #e2e8f0;">${it.rate.toFixed(2)}</td>
          <td style="padding:8px;text-align:right;border-bottom:1px solid #e2e8f0;">${it.gstPercent}%</td>
          <td style="padding:8px;text-align:right;font-weight:700;border-bottom:1px solid #e2e8f0;">${formatINR(amt)}</td>
        </tr>`;
      })
      .join('');

    const html = `
      <div style="max-width:780px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">
        <div style="background:#065F46;color:#fff;padding:20px 24px;display:flex;justify-content:space-between;gap:12px;">
          <div>
            <h1 style="margin:0;font-size:22px;">${escapeHtml(shopName || 'Shop Bill')}</h1>
            <div style="font-size:12px;color:#d1fae5;margin-top:4px;">${escapeHtml(shopAddress)}</div>
            <div style="font-size:12px;color:#d1fae5;margin-top:2px;">${escapeHtml([shopPhone ? `Mob: ${shopPhone}` : '', shopGstin ? `GSTIN: ${shopGstin}` : ''].filter(Boolean).join(' | '))}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;font-weight:700;color:#a7f3d0;">TAX INVOICE / GST बिल</div>
            <div style="font-size:18px;font-weight:800;margin-top:2px;">${escapeHtml(invoiceNo)}</div>
            <div style="font-size:12px;color:#ecfdf5;">${escapeHtml(date)}</div>
          </div>
        </div>
        <div style="padding:16px 24px;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
          <div style="font-size:11px;color:#64748b;font-weight:700;">BILL TO / ग्राहक</div>
          <div style="font-size:15px;font-weight:700;color:#0f172a;">${escapeHtml(customerName || 'Cash Customer')}</div>
          ${customerPhone ? `<div style="font-size:12px;color:#475569;">${escapeHtml(customerPhone)}</div>` : ''}
        </div>
        <div style="padding:16px 24px;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:#0f172a;color:#fff;">
                <th style="padding:8px;text-align:left;">Item / सामान</th>
                <th style="padding:8px;text-align:right;">Qty</th>
                <th style="padding:8px;text-align:right;">Rate</th>
                <th style="padding:8px;text-align:right;">GST</th>
                <th style="padding:8px;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:20px;gap:16px;">
            <div>
              ${qrPreview ? `<img src="${qrPreview}" alt="UPI QR" style="width:110px;height:110px;border:1px solid #a7f3d0;border-radius:8px;padding:4px;" /><div style="font-size:11px;color:#065F46;font-weight:700;">Scan to Pay: ${escapeHtml(upiId)}</div>` : ''}
              ${notes ? `<p style="font-size:12px;color:#475569;margin-top:8px;">${escapeHtml(notes)}</p>` : ''}
            </div>
            <div style="min-width:240px;background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px 16px;font-size:13px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Subtotal</span><strong>${formatINR(totals.subtotal)}</strong></div>
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>CGST</span><span>${formatINR(totals.cgst)}</span></div>
              <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>SGST</span><span>${formatINR(totals.sgst)}</span></div>
              <div style="display:flex;justify-content:space-between;border-top:1px solid #16a34a;padding-top:6px;font-size:16px;color:#065F46;font-weight:800;"><span>Total (GST सहित)</span><span>${formatINR(totals.grandTotal)}</span></div>
            </div>
          </div>
        </div>
      </div>`;
    printHtmlDocument(`Invoice ${invoiceNo}`, html);
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const blob = await renderInvoiceCanvasPng(payload);
      await shareOrDownloadFile({
        title: `GST Invoice ${invoiceNo} - ${shopName}`,
        text: `Bill ${invoiceNo} | ${customerName || 'Customer'} | Total: ${formatINR(totals.grandTotal)} (GST Included)${upiId ? ` | UPI: ${upiId}` : ''}`,
        blob,
        filename: `${sanitizeFilename(invoiceNo)}-bill.png`,
        onToast,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
              {t('02. दुकान बिल / GST इनवॉइस', '02. Shop Bill / GST Invoice')}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {t(
                'पक्का बिल बनाएं, UPI QR लगाएं, PDF/PNG डाउनलोड करें और WhatsApp पर तुरंत भेजें — बिल्कुल फ्री, कोई चार्ज नहीं।',
                'Create GST bills, attach UPI QR, download PNG/PDF & share free on WhatsApp — zero charges.'
              )}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-[10px] font-black">
            {t('100% फ्री • कोई बिलिंग फीस नहीं', '100% Free • Zero Fee')}
          </span>
        </div>

        {/* Shop & Invoice Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder={t('दुकान का नाम', 'Shop Name')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold"
          />
          <input
            type="text"
            value={shopAddress}
            onChange={(e) => setShopAddress(e.target.value)}
            placeholder={t('दुकान का पता', 'Shop Address')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={shopPhone}
            onChange={(e) => setShopPhone(e.target.value)}
            placeholder={t('दुकान मोबाइल नंबर', 'Shop Phone')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={shopGstin}
            onChange={(e) => setShopGstin(e.target.value)}
            placeholder={t('GSTIN (वैकल्पिक)', 'GSTIN (Optional)')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs uppercase"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            placeholder={t('बिल नंबर', 'Invoice No.')}
            className="h-10 px-3 rounded-xl border border-emerald-300 bg-emerald-50/40 text-xs font-mono-num font-bold"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono-num"
          />
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={t('ग्राहक का नाम', 'Customer Name')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold"
          />
          <input
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder={t('ग्राहक मोबाइल (वैकल्पिक)', 'Customer Phone')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
          />
        </div>

        {/* UPI QR Option */}
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
          <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#065F46] cursor-pointer">
            <input
              type="checkbox"
              checked={includeQr}
              onChange={(e) => setIncludeQr(e.target.checked)}
              className="w-4 h-4 accent-[#047857]"
            />
            <span>{t('बिल पर UPI QR लगाएं', 'Attach UPI QR on Bill')}</span>
          </label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder={t('UPI ID डालें (जैसे: shop@ybl)', 'Enter UPI ID (e.g. shop@ybl)')}
            className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-emerald-300 bg-white text-xs font-mono-num"
          />
        </div>

        {/* Line Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
              {t('सामान सूची (Items)', 'Bill Line Items')}
            </span>
            <button
              type="button"
              onClick={addItem}
              className="px-3 py-1.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('आइटम जोड़ें', 'Add Item')}</span>
            </button>
          </div>

          <div className="space-y-2">
            {items.map((item, idx) => {
              const lineTotal = item.qty * item.rate * (1 + item.gstPercent / 100);
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-2xl bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                    placeholder={t(`सामान ${idx + 1}`, `Item ${idx + 1}`)}
                    className="col-span-12 sm:col-span-5 h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.qty}
                    onChange={(e) => updateItem(item.id, { qty: Number(e.target.value) })}
                    placeholder="Qty"
                    aria-label="Quantity"
                    className="col-span-3 sm:col-span-1 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num text-center"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) => updateItem(item.id, { rate: Number(e.target.value) })}
                    placeholder="Rate"
                    aria-label="Rate"
                    className="col-span-4 sm:col-span-2 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num text-right"
                  />
                  <select
                    value={item.gstPercent}
                    onChange={(e) => updateItem(item.id, { gstPercent: Number(e.target.value) })}
                    aria-label="GST Percent"
                    className="col-span-3 sm:col-span-2 h-9 px-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  >
                    {[0, 3, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>
                        {r}% GST
                      </option>
                    ))}
                  </select>
                  <div className="col-span-2 sm:col-span-2 flex items-center justify-end gap-1.5">
                    <span className="hidden md:inline font-mono-num text-xs font-black text-[#065F46]">
                      {formatINR(lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="w-8 h-8 rounded-lg hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Totals Preview & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 items-end">
          <div className="space-y-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('बिल नोट (जैसे: धन्यवाद!)', 'Invoice Note')}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
            />
            {qrPreview && (
              <div className="inline-flex items-center gap-3 p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                <img src={qrPreview} alt="Bill UPI QR" className="w-16 h-16 rounded-lg bg-white p-1" />
                <div className="text-[11px] font-bold text-[#065F46]">
                  <div>{t('बिल QR तैयार ✓', 'Bill QR Ready ✓')}</div>
                  <div className="font-mono-num text-slate-600">{upiId}</div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-700 font-semibold">
              <span>{t('उप-योग (Subtotal)', 'Subtotal')}</span>
              <span className="font-mono-num font-bold">{formatINR(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>CGST</span>
              <span className="font-mono-num">{formatINR(totals.cgst)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>SGST</span>
              <span className="font-mono-num">{formatINR(totals.sgst)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-emerald-300 text-sm sm:text-base font-black text-[#065F46]">
              <span>{t('कुल राशि (GST सहित)', 'Total (GST Incl.)')}</span>
              <span className="font-mono-num">{formatINR(totals.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Free Export Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadPng()}
            className="min-h-[46px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('बिल डाउनलोड (PNG Free)', 'Download Bill PNG')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="min-h-[46px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t('PDF प्रिंट / सेव', 'Print / Save PDF')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleShare()}
            className="min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('WhatsApp / शेयर करें', 'Share on WhatsApp')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
