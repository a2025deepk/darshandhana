import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Printer,
  QrCode,
  Share2,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useAppLanguage } from '../../context/LanguageContext';
import {
  buildUpiUri,
  downloadBlob,
  escapeHtml,
  formatBytes,
  formatINR,
  printHtmlDocument,
  renderResumeCanvasPng,
  renderSummaryCardPng,
  renderUpiQrCardPng,
  ResumePayload,
  sanitizeFilename,
  shareOrDownloadFile,
  shareTextOrWhatsApp,
} from './toolExportHelpers';

type MultiToolTab = 'resizer' | 'qr' | 'calc' | 'resume';

interface FreeMultiToolHubProps {
  initialTool?: MultiToolTab;
  onToast: (msg: string) => void;
}

export function FreeMultiToolHub({
  initialTool = 'resizer',
  onToast,
}: FreeMultiToolHubProps) {
  const { t } = useAppLanguage();
  const [activeTool, setActiveTool] = useState<MultiToolTab>(initialTool);

  useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);

  const toolButtons: Array<{
    id: MultiToolTab;
    hi: string;
    en: string;
    icon: typeof ImageIcon;
  }> = [
    { id: 'resizer', hi: 'फोटो रिसाइज़र', en: 'Photo Resizer', icon: ImageIcon },
    { id: 'qr', hi: 'UPI QR कोड', en: 'UPI QR Code', icon: QrCode },
    { id: 'calc', hi: 'EMI / GST गणित', en: 'EMI & GST Calc', icon: Calculator },
    { id: 'resume', hi: 'रिज्यूमे मेकर', en: 'Resume Builder', icon: FileText },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-tool switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {toolButtons.map((btn) => {
          const Icon = btn.icon;
          const active = activeTool === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setActiveTool(btn.id)}
              className={`min-h-[48px] px-3 py-2 rounded-2xl border text-left flex items-center gap-2.5 transition cursor-pointer ${
                active
                  ? 'bg-[#065F46] text-white border-[#065F46] shadow-md'
                  : 'bg-white text-[#0F172A] border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/20 text-emerald-100' : 'bg-emerald-50 text-[#065F46]'
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-xs font-extrabold leading-tight truncate">
                {t(btn.hi, btn.en)}
              </span>
            </button>
          );
        })}
      </div>

      {activeTool === 'resizer' && <PhotoResizerTool onToast={onToast} />}
      {activeTool === 'qr' && <UpiQrTool onToast={onToast} />}
      {activeTool === 'calc' && <EmiGstCalculatorTool onToast={onToast} />}
      {activeTool === 'resume' && <ResumeBuilderTool onToast={onToast} />}
    </div>
  );
}

/* =========================== 1. PHOTO RESIZER =========================== */
function PhotoResizerTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [quality, setQuality] = useState<number>(75);
  const [maxWidth, setMaxWidth] = useState<number>(800);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string>('');
  const [resultDims, setResultDims] = useState<{ w: number; h: number } | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [sourceUrl, resultUrl]);

  const processImage = (
    imgUrl: string,
    nextWidth: number,
    nextQuality: number,
    nextFormat: 'image/jpeg' | 'image/png' | 'image/webp'
  ) => {
    if (!imgUrl) return;
    setProcessing(true);
    const img = new Image();
    img.onload = () => {
      setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
      const scale = Math.min(1, nextWidth / img.naturalWidth);
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setProcessing(false);
        return;
      }
      if (nextFormat === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (!blob) return;
          setResultBlob(blob);
          setResultDims({ w: targetW, h: targetH });
          setResultUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        },
        nextFormat,
        nextQuality / 100
      );
    };
    img.onerror = () => {
      setProcessing(false);
      onToast(t('फोटो पढ़ने में दिक्कत आई', 'Could not read image'));
    };
    img.src = imgUrl;
  };

  useEffect(() => {
    if (sourceUrl) {
      processImage(sourceUrl, maxWidth, quality, format);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceUrl, maxWidth, quality, format]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast(t('कृपया केवल फोटो चुनें (JPG/PNG/WebP)', 'Please pick an image file'));
      return;
    }
    setSourceFile(file);
    setSourceUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const applyPreset = (w: number, q: number, label: string) => {
    setMaxWidth(w);
    setQuality(q);
    setFormat('image/jpeg');
    onToast(label);
  };

  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  const outName = `${sanitizeFilename(sourceFile?.name.replace(/\.[^.]+$/, '') || 'photo')}-resized.${ext}`;

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('फोटो का साइज छोटा करें (Photo Resizer & Compressor)', 'Photo Resizer & Compressor')}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {t(
              '100% आपके फ़ोन/ब्राउज़र में काम करता है — कोई फोटो सर्वर पर अपलोड नहीं होती। बिल्कुल फ्री डाउनलोड व शेयर।',
              'Runs 100% in your browser — zero server upload. Free download & share.'
            )}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-[10px] font-black">
          {t('0 KB सर्वर • 100% फ्री', '0 KB Server • Free')}
        </span>
      </div>

      {/* Upload Drop Zone */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 p-6 flex flex-col items-center justify-center gap-2 text-center transition cursor-pointer"
      >
        <Upload className="w-7 h-7 text-[#047857]" />
        <span className="text-sm font-extrabold text-[#065F46]">
          {sourceFile
            ? t(`दूसरी फोटो चुनें (${sourceFile.name})`, `Change Photo (${sourceFile.name})`)
            : t('अपने फ़ोन / कंप्यूटर से फोटो चुनें', 'Pick a Photo from Phone / Computer')}
        </span>
        <span className="text-[11px] text-slate-600">
          {t('JPG, PNG या WebP • लोकल प्रोसेसिंग (अपलोड नहीं)', 'JPG, PNG or WebP • Local Processing Only')}
        </span>
      </button>

      {/* Quick Exam/Form Presets */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => applyPreset(320, 58, t('SSC/फॉर्म पासपोर्ट प्रीसेट लगा', 'SSC/Form Passport preset applied'))}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-100 text-[11px] font-bold text-slate-800 cursor-pointer"
        >
          {t('SSC फोटो (~20-40 KB)', 'Exam Photo (~20-40 KB)')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset(520, 68, t('हस्ताक्षर / फॉर्म प्रीसेट लगा', 'Signature/Form preset applied'))}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-100 text-[11px] font-bold text-slate-800 cursor-pointer"
        >
          {t('फॉर्म / डॉक्यूमेंट (~50-100 KB)', 'Form Doc (~50-100 KB)')}
        </button>
        <button
          type="button"
          onClick={() => applyPreset(1080, 82, t('WhatsApp HD प्रीसेट लगा', 'WhatsApp HD preset applied'))}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-100 text-[11px] font-bold text-slate-800 cursor-pointer"
        >
          {t('WhatsApp / वेब HD', 'WhatsApp / Web HD')}
        </button>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-slate-700 flex justify-between">
            <span>{t('चौड़ाई (Max Width)', 'Max Width')}</span>
            <span className="font-mono-num text-[#065F46]">{maxWidth} px</span>
          </span>
          <input
            type="range"
            min={200}
            max={2400}
            step={20}
            value={maxWidth}
            onChange={(e) => setMaxWidth(Number(e.target.value))}
            className="w-full accent-[#047857]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-slate-700 flex justify-between">
            <span>{t('क्वालिटी (Quality)', 'Quality')}</span>
            <span className="font-mono-num text-[#065F46]">{quality}%</span>
          </span>
          <input
            type="range"
            min={15}
            max={100}
            step={1}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-[#047857]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-slate-700">
            {t('फ़ॉर्मेट (Format)', 'Output Format')}
          </span>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp')}
            className="w-full h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 bg-white"
          >
            <option value="image/jpeg">JPG (Smallest Size)</option>
            <option value="image/webp">WebP (Modern & Crisp)</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </label>
      </div>

      {/* Preview & Export */}
      {sourceFile && (
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
                <span>{t('असली फोटो (Original)', 'Original')}</span>
                <span className="font-mono-num">
                  {formatBytes(sourceFile.size)} {origDims ? `• ${origDims.w}×${origDims.h}` : ''}
                </span>
              </div>
              {sourceUrl && (
                <img
                  src={sourceUrl}
                  alt="Original preview"
                  className="w-full h-44 object-contain rounded-xl bg-white"
                />
              )}
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#065F46]">
                <span>{t('नई फोटो (Resized)', 'Resized')}</span>
                <span className="font-mono-num">
                  {processing
                    ? t('बन रही है...', 'Working...')
                    : resultBlob
                      ? `${formatBytes(resultBlob.size)}${resultDims ? ` • ${resultDims.w}×${resultDims.h}` : ''}`
                      : '—'}
                </span>
              </div>
              {resultUrl && (
                <img
                  src={resultUrl}
                  alt="Resized preview"
                  className="w-full h-44 object-contain rounded-xl bg-white"
                />
              )}
              {resultBlob && sourceFile.size > 0 && (
                <div className="text-[11px] font-bold text-[#047857]">
                  {resultBlob.size < sourceFile.size
                    ? t(
                        `बचत: ${Math.round(((sourceFile.size - resultBlob.size) / sourceFile.size) * 100)}% छोटा साइज!`,
                        `Saved: ${Math.round(((sourceFile.size - resultBlob.size) / sourceFile.size) * 100)}% smaller!`
                      )
                    : t('क्वालिटी/चौड़ाई और कम करें', 'Lower width or quality to shrink further')}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!resultBlob}
              onClick={() => {
                if (!resultBlob) return;
                downloadBlob(resultBlob, outName);
                onToast(t('फोटो फ्री में डाउनलोड हो गई!', 'Photo downloaded free!'));
              }}
              className="min-h-[46px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('फ्री डाउनलोड करें (Free Download)', 'Free Download')}</span>
            </button>
            <button
              type="button"
              disabled={!resultBlob}
              onClick={() => {
                if (!resultBlob) return;
                void shareOrDownloadFile({
                  title: 'Resized Photo',
                  text: t(
                    `साइज: ${formatBytes(resultBlob.size)} (${resultDims?.w}×${resultDims?.h}) — फ्री SevaHub टूल्स से बनाया गया`,
                    `Size: ${formatBytes(resultBlob.size)} (${resultDims?.w}×${resultDims?.h}) — Free SevaHub Tool`
                  ),
                  blob: resultBlob,
                  filename: outName,
                  onToast,
                });
              }}
              className="min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{t('शेयर करें (WhatsApp / Share)', 'Share Free')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================== 2. UPI QR GENERATOR =========================== */
function UpiQrTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [upiId, setUpiId] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const isValidUpi = upiId.trim().includes('@') && upiId.trim().length >= 5;

  useEffect(() => {
    let active = true;
    if (!isValidUpi) {
      setPreviewUrl('');
      return;
    }
    const uri = buildUpiUri({ upiId, payeeName, amount, note });
    QRCode.toDataURL(uri, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#064E3B', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch(() => {
        if (active) setPreviewUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiId, payeeName, amount, note, isValidUpi]);

  const handleDownload = async () => {
    if (!isValidUpi) {
      onToast(t('सही UPI ID डालें (उदा: name@upi)', 'Enter valid UPI ID (e.g. name@upi)'));
      return;
    }
    setBusy(true);
    try {
      const blob = await renderUpiQrCardPng({ upiId, payeeName, amount, note });
      downloadBlob(blob, `${sanitizeFilename(payeeName || upiId)}-upi-qr.png`);
      onToast(t('UPI QR कार्ड फ्री डाउनलोड हो गया!', 'UPI QR Card downloaded free!'));
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!isValidUpi) {
      onToast(t('सही UPI ID डालें (उदा: name@upi)', 'Enter valid UPI ID (e.g. name@upi)'));
      return;
    }
    setBusy(true);
    try {
      const blob = await renderUpiQrCardPng({ upiId, payeeName, amount, note });
      await shareOrDownloadFile({
        title: `UPI QR - ${payeeName || upiId}`,
        text: `Pay ${payeeName || upiId} via UPI: ${upiId}${amount ? ` (${formatINR(Number(amount))})` : ''}`,
        blob,
        filename: `${sanitizeFilename(payeeName || upiId)}-upi-qr.png`,
        onToast,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-5">
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('UPI पेमेंट QR कोड बनाएं', 'UPI QR Code Generator')}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {t(
              'GPay, PhonePe, Paytm, BHIM — सभी ऐप में स्कैन होगा। कोई कमीशन या चार्ज नहीं।',
              'Scannable on GPay, PhonePe, Paytm & BHIM. 100% Free & Offline.'
            )}
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-extrabold text-slate-800">
            {t('UPI ID (अनिवार्य) *', 'UPI ID (Required) *')}
          </span>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="example@okaxis / mobile@ybl"
            className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#047857]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-extrabold text-slate-800">
            {t('दुकान / आपका नाम', 'Shop / Payee Name')}
          </span>
          <input
            type="text"
            value={payeeName}
            onChange={(e) => setPayeeName(e.target.value)}
            placeholder={t('जैसे: शर्मा जनरल स्टोर', 'e.g. Sharma General Store')}
            className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#047857]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-extrabold text-slate-800">
              {t('राशि ₹ (वैकल्पिक)', 'Amount ₹ (Optional)')}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="500"
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#047857]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-extrabold text-slate-800">
              {t('नोट (वैकल्पिक)', 'Note (Optional)')}
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('बिल / ऑर्डर #', 'Bill / Order #')}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#047857]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={!isValidUpi || busy}
            onClick={() => void handleDownload()}
            className="min-h-[46px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('QR डाउनलोड (Free)', 'Download QR')}</span>
          </button>
          <button
            type="button"
            disabled={!isValidUpi || busy}
            onClick={() => void handleShare()}
            className="min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('शेयर करें', 'Share QR')}</span>
          </button>
        </div>
      </div>

      {/* Live QR Card Preview */}
      <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-200 p-5 flex flex-col items-center justify-center text-center space-y-3">
        <div className="text-[11px] font-black uppercase tracking-wider text-[#065F46]">
          {t('स्कैन और पे (लाइव प्रीव्यू)', 'Scan & Pay (Live Preview)')}
        </div>
        <div className="w-56 h-56 rounded-2xl bg-white border border-emerald-200 p-3 flex items-center justify-center shadow-sm">
          {previewUrl ? (
            <img src={previewUrl} alt="UPI QR Code" className="w-full h-full object-contain" />
          ) : (
            <div className="text-center space-y-2 px-3">
              <QrCode className="w-12 h-12 text-emerald-300 mx-auto" />
              <p className="text-xs font-bold text-slate-500">
                {t('बाईं ओर अपनी UPI ID लिखें — QR तुरंत दिखेगा', 'Type your UPI ID to generate instant QR')}
              </p>
            </div>
          )}
        </div>
        <div className="space-y-0.5">
          <div className="font-display text-base font-black text-[#0F172A]">
            {payeeName || t('आपका नाम / दुकान', 'Merchant Name')}
          </div>
          {amount && Number(amount) > 0 && (
            <div className="font-mono-num text-xl font-black text-[#047857]">
              {formatINR(Number(amount))}
            </div>
          )}
          <div className="font-mono-num text-xs font-bold text-slate-600">
            {upiId.trim() || 'name@upi'}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================== 3. EMI & GST CALCULATOR =========================== */
function EmiGstCalculatorTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [mode, setMode] = useState<'emi' | 'gst'>('emi');

  // EMI State
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('9.5');
  const [tenureVal, setTenureVal] = useState('5');
  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');

  // GST State
  const [gstAmount, setGstAmount] = useState('1000');
  const [gstRate, setGstRate] = useState(18);
  const [gstType, setGstType] = useState<'add' | 'remove'>('add');
  const [copied, setCopied] = useState(false);

  // EMI Calculations
  const p = Math.max(0, Number(principal) || 0);
  const annualR = Math.max(0, Number(rate) || 0);
  const n = Math.max(1, Math.round((Number(tenureVal) || 1) * (tenureUnit === 'years' ? 12 : 1)));
  const monthlyR = annualR / 12 / 100;
  const emi =
    monthlyR === 0
      ? p / n
      : (p * monthlyR * Math.pow(1 + monthlyR, n)) / (Math.pow(1 + monthlyR, n) - 1);
  const totalPayment = emi * n;
  const totalInterest = Math.max(0, totalPayment - p);
  const interestShare = totalPayment > 0 ? (totalInterest / totalPayment) * 100 : 0;

  // GST Calculations
  const rawAmt = Math.max(0, Number(gstAmount) || 0);
  const baseAmt = gstType === 'add' ? rawAmt : rawAmt / (1 + gstRate / 100);
  const gstValue = gstType === 'add' ? (rawAmt * gstRate) / 100 : rawAmt - baseAmt;
  const finalAmt = gstType === 'add' ? rawAmt + gstValue : rawAmt;
  const halfGst = gstValue / 2;

  const summaryText =
    mode === 'emi'
      ? `Loan EMI Calculation\nLoan Amount: ${formatINR(p)}\nInterest Rate: ${annualR}% p.a.\nTenure: ${n} months\nMonthly EMI: ${formatINR(emi)}\nTotal Interest: ${formatINR(totalInterest)}\nTotal Payable: ${formatINR(totalPayment)}`
      : `GST Calculation (${gstType === 'add' ? 'Exclusive +GST' : 'Inclusive -GST'})\nBase Amount: ${formatINR(baseAmt)}\nCGST (${gstRate / 2}%): ${formatINR(halfGst)}\nSGST (${gstRate / 2}%): ${formatINR(halfGst)}\nTotal GST (${gstRate}%): ${formatINR(gstValue)}\nNet Total: ${formatINR(finalAmt)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      onToast(t('हिसाब कॉपी हो गया!', 'Calculation copied!'));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast(summaryText);
    }
  };

  const handleDownloadCard = async () => {
    const blob = await renderSummaryCardPng(
      mode === 'emi'
        ? {
            badge: 'LOAN EMI CALCULATOR • FREE',
            title: 'Monthly EMI Summary',
            rows: [
              { label: 'Loan Amount (मूल राशि)', value: formatINR(p) },
              { label: 'Interest Rate (ब्याज दर)', value: `${annualR}% / year` },
              { label: 'Tenure (समय)', value: `${n} Months` },
              { label: 'Monthly EMI (मासिक किस्त)', value: formatINR(emi), highlight: true },
              { label: 'Total Interest (कुल ब्याज)', value: formatINR(totalInterest) },
              { label: 'Total Payable (कुल राशि)', value: formatINR(totalPayment), highlight: true },
            ],
          }
        : {
            badge: `GST CALCULATOR (${gstRate}%) • FREE`,
            title: gstType === 'add' ? 'Add GST Summary' : 'Remove GST Summary',
            rows: [
              { label: 'Base Price (मूल कीमत)', value: formatINR(baseAmt) },
              { label: `CGST (${gstRate / 2}%)`, value: formatINR(halfGst) },
              { label: `SGST (${gstRate / 2}%)`, value: formatINR(halfGst) },
              { label: `Total GST (${gstRate}%)`, value: formatINR(gstValue) },
              { label: 'Final Amount (कुल राशि)', value: formatINR(finalAmt), highlight: true },
            ],
          }
    );
    downloadBlob(blob, mode === 'emi' ? 'loan-emi-summary.png' : 'gst-calculation.png');
    onToast(t('समरी कार्ड डाउनलोड हो गया!', 'Summary card downloaded free!'));
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('लोन EMI और GST कैलकुलेटर', 'Loan EMI & GST Calculator')}
          </h3>
          <p className="text-xs text-slate-600">
            {t('सटीक हिसाब देखें, कार्ड डाउनलोड करें और WhatsApp पर फ्री शेयर करें।', 'Exact breakdown — download PNG card & share free.')}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
          <button
            type="button"
            onClick={() => setMode('emi')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
              mode === 'emi' ? 'bg-[#065F46] text-white shadow-xs' : 'text-slate-700'
            }`}
          >
            {t('लोन EMI', 'Loan EMI')}
          </button>
          <button
            type="button"
            onClick={() => setMode('gst')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
              mode === 'gst' ? 'bg-[#065F46] text-white shadow-xs' : 'text-slate-700'
            }`}
          >
            {t('GST कैलकुलेटर', 'GST Calc')}
          </button>
        </div>
      </div>

      {mode === 'emi' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-extrabold text-slate-800">
                {t('लोन राशि (₹)', 'Loan Amount (₹)')}
              </span>
              <input
                type="number"
                min="0"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-extrabold text-slate-800">
                {t('ब्याज दर (सालाना %)', 'Annual Interest Rate (%)')}
              </span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-slate-800">
                  {t('समय (Tenure)', 'Tenure')}
                </span>
                <input
                  type="number"
                  min="1"
                  value={tenureVal}
                  onChange={(e) => setTenureVal(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-slate-800">
                  {t('यूनिट', 'Unit')}
                </span>
                <select
                  value={tenureUnit}
                  onChange={(e) => setTenureUnit(e.target.value as 'years' | 'months')}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-bold bg-white"
                >
                  <option value="years">{t('साल (Years)', 'Years')}</option>
                  <option value="months">{t('महीने (Months)', 'Months')}</option>
                </select>
              </label>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
            <div className="text-center pb-2 border-b border-emerald-200">
              <div className="text-xs font-bold text-[#065F46]">
                {t('मासिक किस्त (Monthly EMI)', 'Monthly EMI')}
              </div>
              <div className="font-mono-num text-3xl font-black text-[#047857] mt-1">
                {formatINR(emi)}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">{t('मूल राशि (Principal)', 'Principal')}</span>
                <span className="font-mono-num font-black text-slate-900">{formatINR(p)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">{t('कुल ब्याज (Total Interest)', 'Total Interest')}</span>
                <span className="font-mono-num font-black text-rose-700">{formatINR(totalInterest)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-200">
                <span className="text-[#065F46] font-extrabold">{t('कुल देय राशि (Total Payable)', 'Total Payable')}</span>
                <span className="font-mono-num font-black text-[#065F46]">{formatINR(totalPayment)}</span>
              </div>
            </div>

            <div className="h-3 rounded-full overflow-hidden bg-emerald-200 flex">
              <div
                className="bg-[#047857] h-full"
                style={{ width: `${Math.max(0, 100 - interestShare)}%` }}
              />
              <div
                className="bg-amber-500 h-full"
                style={{ width: `${Math.max(0, interestShare)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-bold">
              <span className="text-[#065F46]">{t('मूल', 'Principal')}: {Math.round(100 - interestShare)}%</span>
              <span className="text-amber-700">{t('ब्याज', 'Interest')}: {Math.round(interestShare)}%</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-extrabold text-slate-800">
                {t('राशि (₹)', 'Amount (₹)')}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={gstAmount}
                onChange={(e) => setGstAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-extrabold text-slate-800">
                {t('GST दर चुनें (%)', 'Select GST Rate (%)')}
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {[3, 5, 12, 18, 28].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setGstRate(r)}
                    className={`min-h-[40px] rounded-xl text-xs font-black border cursor-pointer ${
                      gstRate === r
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-emerald-50'
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setGstType('add')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                  gstType === 'add'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {t('+ GST जोड़ें (Add)', '+ Add GST')}
              </button>
              <button
                type="button"
                onClick={() => setGstType('remove')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                  gstType === 'remove'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {t('- GST हटाएं (Remove)', '- Remove GST')}
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5 text-xs">
            <div className="text-center pb-2 border-b border-emerald-200">
              <div className="font-bold text-[#065F46]">
                {t('कुल राशि (GST सहित)', 'Final Amount (GST Incl.)')}
              </div>
              <div className="font-mono-num text-3xl font-black text-[#047857] mt-1">
                {formatINR(finalAmt)}
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">{t('मूल कीमत (Base Price)', 'Base Price')}</span>
              <span className="font-mono-num font-black text-slate-900">{formatINR(baseAmt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">CGST ({gstRate / 2}%)</span>
              <span className="font-mono-num font-bold text-slate-900">{formatINR(halfGst)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">SGST ({gstRate / 2}%)</span>
              <span className="font-mono-num font-bold text-slate-900">{formatINR(halfGst)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-emerald-200">
              <span className="font-extrabold text-[#065F46]">
                {t(`कुल GST (${gstRate}%)`, `Total GST (${gstRate}%)`)}
              </span>
              <span className="font-mono-num font-black text-[#065F46]">{formatINR(gstValue)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? t('कॉपी हुआ', 'Copied') : t('टेक्स्ट कॉपी', 'Copy Summary')}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadCard()}
          className="min-h-[44px] px-3 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{t('कार्ड डाउनलोड (Free)', 'Download Card')}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void shareTextOrWhatsApp({
              title: mode === 'emi' ? 'Loan EMI Summary' : 'GST Calculation',
              text: summaryText,
              onToast,
            })
          }
          className="min-h-[44px] px-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          <span>{t('शेयर करें', 'Share Free')}</span>
        </button>
      </div>
    </div>
  );
}

/* =========================== 4. RESUME BUILDER =========================== */
function ResumeBuilderTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [form, setForm] = useState<ResumePayload>({
    fullName: '',
    title: '',
    phone: '',
    email: '',
    city: '',
    summary: '',
    experience: '',
    education: '',
    skills: '',
    languages: 'Hindi, English',
  });
  const [busy, setBusy] = useState(false);

  const update = (k: keyof ResumePayload, v: string) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const handleDownloadPng = async () => {
    if (!form.fullName.trim()) {
      onToast(t('कृपया अपना पूरा नाम लिखें', 'Please enter your full name'));
      return;
    }
    setBusy(true);
    try {
      const blob = await renderResumeCanvasPng(form);
      downloadBlob(blob, `${sanitizeFilename(form.fullName)}-resume.png`);
      onToast(t('रिज्यूमे फ्री में डाउनलोड हो गया!', 'Resume downloaded free!'));
    } finally {
      setBusy(false);
    }
  };

  const handlePrintPdf = () => {
    if (!form.fullName.trim()) {
      onToast(t('कृपया अपना पूरा नाम लिखें', 'Please enter your full name'));
      return;
    }
    const section = (title: string, text: string) =>
      text.trim()
        ? `<section style="margin-top:18px;">
            <h2 style="font-size:13px;letter-spacing:1px;text-transform:uppercase;color:#065F46;border-bottom:2px solid #10B981;padding-bottom:4px;margin:0 0 8px;">${escapeHtml(title)}</h2>
            <p style="font-size:13px;line-height:1.6;margin:0;white-space:pre-line;color:#1e293b;">${escapeHtml(text.trim())}</p>
          </section>`
        : '';

    const html = `
      <div style="max-width:760px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#065F46;color:#fff;padding:24px 28px;border-bottom:5px solid #f59e0b;">
          <h1 style="margin:0;font-size:28px;">${escapeHtml(form.fullName)}</h1>
          ${form.title ? `<div style="margin-top:4px;font-size:15px;color:#a7f3d0;font-weight:600;">${escapeHtml(form.title)}</div>` : ''}
          <div style="margin-top:10px;font-size:12px;color:#ecfdf5;">${escapeHtml([form.phone, form.email, form.city].filter(Boolean).join('  •  '))}</div>
        </div>
        <div style="padding:10px 28px 28px;">
          ${section('Career Summary / परिचय', form.summary)}
          ${section('Work Experience / कार्य अनुभव', form.experience)}
          ${section('Education / शिक्षा', form.education)}
          ${section('Skills / कौशल', form.skills)}
          ${section('Languages / भाषाएँ', form.languages)}
        </div>
      </div>`;
    printHtmlDocument(`${form.fullName} - Resume`, html);
  };

  const handleShare = async () => {
    if (!form.fullName.trim()) {
      onToast(t('कृपया अपना पूरा नाम लिखें', 'Please enter your full name'));
      return;
    }
    setBusy(true);
    try {
      const blob = await renderResumeCanvasPng(form);
      await shareOrDownloadFile({
        title: `${form.fullName} - Resume`,
        text: `${form.fullName}${form.title ? ` (${form.title})` : ''} — ${form.phone}`,
        blob,
        filename: `${sanitizeFilename(form.fullName)}-resume.png`,
        onToast,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('प्रिंटेड रिज्यूमे / बायोडाटा मेकर', 'Free Resume & Biodata Builder')}
          </h3>
          <p className="text-xs text-slate-600">
            {t('बिना लॉगिन, बिना वॉटरमार्क चार्ज के तुरंत PDF / PNG डाउनलोड व शेयर करें।', 'Create & download clean printable Resume PDF/PNG — 100% free.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => update('fullName', e.target.value)}
            placeholder={t('पूरा नाम *', 'Full Name *')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
          <input
            type="text"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder={t('पद / काम (जैसे: Sales Executive)', 'Job Title / Role')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
            placeholder={t('मोबाइल नंबर', 'Mobile Number')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
          <input
            type="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            placeholder={t('ईमेल पता', 'Email Address')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
        </div>

        <input
          type="text"
          value={form.city}
          onChange={(e) => update('city', e.target.value)}
          placeholder={t('शहर / राज्य (जैसे: रांची, झारखंड)', 'City, State')}
          className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
        />

        <textarea
          rows={2}
          value={form.summary}
          onChange={(e) => update('summary', e.target.value)}
          placeholder={t('करियर सारांश / अपने बारे में', 'Career Summary / Objective')}
          className="w-full p-3 rounded-xl border border-slate-300 text-xs font-medium"
        />
        <textarea
          rows={2}
          value={form.experience}
          onChange={(e) => update('experience', e.target.value)}
          placeholder={t('कार्य अनुभव (कंपनी, साल, काम)', 'Work Experience (Company, Role, Years)')}
          className="w-full p-3 rounded-xl border border-slate-300 text-xs font-medium"
        />
        <textarea
          rows={2}
          value={form.education}
          onChange={(e) => update('education', e.target.value)}
          placeholder={t('शिक्षा (जैसे: B.A. / 12वीं — स्कूल / साल)', 'Education (Degree, School, Year)')}
          className="w-full p-3 rounded-xl border border-slate-300 text-xs font-medium"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={form.skills}
            onChange={(e) => update('skills', e.target.value)}
            placeholder={t('कौशल (MS Office, Tally, Typing)', 'Skills')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
          <input
            type="text"
            value={form.languages}
            onChange={(e) => update('languages', e.target.value)}
            placeholder={t('भाषाएँ (Hindi, English)', 'Languages')}
            className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadPng()}
            className="min-h-[44px] px-2 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('PNG फ्री', 'PNG Free')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="min-h-[44px] px-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('PDF प्रिंट', 'Print PDF')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleShare()}
            className="min-h-[44px] px-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('शेयर', 'Share')}</span>
          </button>
        </div>
      </div>

      {/* Live Printable Preview */}
      <div className="rounded-2xl border border-slate-300 overflow-hidden bg-white shadow-sm flex flex-col">
        <div className="bg-[#065F46] text-white p-4 border-b-4 border-amber-500">
          <div className="font-display text-lg font-black truncate">
            {form.fullName || t('आपका पूरा नाम', 'Your Full Name')}
          </div>
          <div className="text-xs font-semibold text-emerald-200 truncate">
            {form.title || t('पद / व्यवसाय', 'Job Title / Profession')}
          </div>
          <div className="text-[11px] text-emerald-50 mt-1 truncate">
            {[form.phone || '+91 XXXXX XXXXX', form.email || 'email@example.com', form.city || 'City, India'].join(' • ')}
          </div>
        </div>
        <div className="p-4 space-y-3 text-xs text-slate-700 flex-1">
          {[
            { label: t('परिचय / SUMMARY', 'SUMMARY'), val: form.summary },
            { label: t('कार्य अनुभव / EXPERIENCE', 'EXPERIENCE'), val: form.experience },
            { label: t('शिक्षा / EDUCATION', 'EDUCATION'), val: form.education },
            { label: t('कौशल / SKILLS', 'SKILLS'), val: form.skills },
            { label: t('भाषाएँ / LANGUAGES', 'LANGUAGES'), val: form.languages },
          ].map((sec) =>
            sec.val.trim() ? (
              <div key={sec.label}>
                <div className="text-[10px] font-black tracking-wider text-[#065F46] border-b border-emerald-200 pb-0.5 mb-1">
                  {sec.label}
                </div>
                <p className="whitespace-pre-line leading-relaxed">{sec.val}</p>
              </div>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
}
