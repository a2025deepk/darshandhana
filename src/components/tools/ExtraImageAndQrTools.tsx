import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileImage,
  FlipHorizontal,
  Grid,
  Printer,
  QrCode,
  ReceiptText,
  RotateCw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useAppLanguage } from '../../context/LanguageContext';
import {
  downloadBlob,
  escapeHtml,
  formatINR,
  printHtmlDocument,
  renderSummaryCardPng,
  sanitizeFilename,
  shareOrDownloadFile,
} from './toolExportHelpers';

/* ========================= 1. PASSPORT PHOTO SHEET ========================= */
export function PassportPhotoSheetTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [srcUrl, setSrcUrl] = useState('');
  const [copies, setCopies] = useState<6 | 8 | 12>(8);
  const [addBorder, setAddBorder] = useState(true);
  const [sheetReady, setSheetReady] = useState(false);

  useEffect(() => {
    return () => {
      if (srcUrl) URL.revokeObjectURL(srcUrl);
    };
  }, [srcUrl]);

  useEffect(() => {
    if (!srcUrl || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      // 4x6 / A4 style print sheet
      const cols = copies === 6 ? 3 : 4;
      const rows = Math.ceil(copies / cols);
      const pw = 350;
      const ph = 450;
      const gap = 36;
      const pad = 60;
      canvas.width = pad * 2 + cols * pw + (cols - 1) * gap;
      canvas.height = pad * 2 + rows * ph + (rows - 1) * gap + 70;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Center crop source photo to 35:45 aspect ratio
      const targetRatio = pw / ph;
      const srcRatio = img.naturalWidth / img.naturalHeight;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (srcRatio > targetRatio) {
        sw = img.naturalHeight * targetRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / targetRatio;
        sy = (img.naturalHeight - sh) / 2;
      }

      for (let i = 0; i < copies; i += 1) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = pad + c * (pw + gap);
        const y = pad + r * (ph + gap);
        ctx.drawImage(img, sx, sy, sw, sh, x, y, pw, ph);
        if (addBorder) {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, pw, ph);
        }
      }

      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Passport Photo Sheet (${copies} Copies • 3.5×4.5 cm) — Free SevaHub Tools`,
        canvas.width / 2,
        canvas.height - 26
      );
      setSheetReady(true);
    };
    img.src = srcUrl;
  }, [srcUrl, copies, addBorder]);

  const handleExport = (action: 'download' | 'share') => {
    const canvas = canvasRef.current;
    if (!canvas || !sheetReady) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = `passport-sheet-${copies}-copies.jpg`;
        if (action === 'download') {
          downloadBlob(blob, filename);
          onToast(t('पासपोर्ट शीट फ्री डाउनलोड हो गई!', 'Passport sheet downloaded free!'));
        } else {
          void shareOrDownloadFile({
            title: 'Passport Photo Sheet',
            text: `${copies} copies passport size print sheet (3.5×4.5 cm)`,
            blob,
            filename,
            onToast,
          });
        }
      },
      'image/jpeg',
      0.94
    );
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('पासपोर्ट साइज़ फोटो शीट मेकर', 'Passport Size Photo Sheet Maker')}
          </h3>
          <p className="text-xs text-slate-600">
            {t('1 फोटो से 6, 8 या 12 कॉपी की प्रिंट शीट बनाएं — साइबर कैफे / घर से सीधे प्रिंट करें।', 'Make 6, 8, or 12 copy printable passport sheet in 1 click — 0 upload.')}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-[10px] font-black">
          {t('प्रिंट रेडी • फ्री', 'Print Ready • Free')}
        </span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setSheetReady(false);
          setSrcUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(f);
          });
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 p-5 flex flex-col items-center gap-1.5 cursor-pointer"
      >
        <Grid className="w-6 h-6 text-[#047857]" />
        <span className="text-xs sm:text-sm font-extrabold text-[#065F46]">
          {srcUrl ? t('दूसरी फोटो चुनें', 'Change Photo') : t('पासपोर्ट फोटो चुनें (No Upload)', 'Pick Portrait Photo (No Upload)')}
        </span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {([6, 8, 12] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => setCopies(cnt)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                copies === cnt ? 'bg-[#047857] text-white border-[#047857]' : 'bg-white text-slate-800 border-slate-300'
              }`}
            >
              {cnt} {t('कॉपी', 'Copies')}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={addBorder}
            onChange={(e) => setAddBorder(e.target.checked)}
            className="w-4 h-4 accent-[#047857]"
          />
          <span>{t('कटिंग बॉर्डर लाइन', 'Cut Border Line')}</span>
        </label>
      </div>

      {srcUrl && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-100 p-3 overflow-auto border border-slate-200">
            <canvas ref={canvasRef} className="max-w-full h-auto mx-auto rounded-lg shadow-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!sheetReady}
              onClick={() => handleExport('download')}
              className="min-h-[44px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('शीट डाउनलोड (Free JPG)', 'Download Sheet JPG')}</span>
            </button>
            <button
              type="button"
              disabled={!sheetReady}
              onClick={() => handleExport('share')}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{t('शेयर करें', 'Share Sheet')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================= 2. IMAGES TO PDF ========================= */
export function ImageToPdfTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<Array<{ id: string; name: string; dataUrl: string }>>([]);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const loaded: Array<{ id: string; name: string; dataUrl: string }> = [];
    for (const f of files.slice(0, 15)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(f);
      });
      if (dataUrl) loaded.push({ id: `${Date.now()}-${Math.random()}`, name: f.name, dataUrl });
    }
    setImages((prev) => [...prev, ...loaded]);
    onToast(t(`${loaded.length} फोटो जोड़ी गईं`, `${loaded.length} photos added`));
  };

  const handlePrintPdf = () => {
    if (images.length === 0) {
      onToast(t('पहले फोटो चुनें', 'Add photos first'));
      return;
    }
    const pages = images
      .map(
        (im, i) => `
      <div style="page-break-after:${i < images.length - 1 ? 'always' : 'auto'};display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:92vh;padding:12px;">
        <img src="${im.dataUrl}" alt="${escapeHtml(im.name)}" style="max-width:100%;max-height:88vh;object-fit:contain;" />
        <div style="font-size:10px;color:#64748b;margin-top:6px;">Page ${i + 1} / ${images.length} — ${escapeHtml(im.name)}</div>
      </div>`
      )
      .join('');
    printHtmlDocument('Images to PDF', pages);
    onToast(t('Save as PDF चुनकर फ्री सेव करें!', 'Choose "Save as PDF" to save free!'));
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div>
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('फोटो से PDF बनाएं (Image to PDF)', 'Images to PDF Converter')}
        </h3>
        <p className="text-xs text-slate-600">
          {t('1 या 15 तक फोटो चुनकर तुरंत एक PDF फाइल बनाएं व सेव/प्रिंट करें। कोई अपलोड नहीं।', 'Combine up to 15 photos into 1 clean PDF right in your browser.')}
        </p>
      </div>

      <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => void handleFiles(e)} className="hidden" />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 p-5 flex flex-col items-center gap-1.5 cursor-pointer"
      >
        <FileImage className="w-6 h-6 text-[#047857]" />
        <span className="text-xs sm:text-sm font-extrabold text-[#065F46]">
          {t('1 या अधिक फोटो चुनें (Max 15)', 'Select 1 or More Photos (Max 15)')}
        </span>
      </button>

      {images.length > 0 && (
        <>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {images.map((img, i) => (
              <div key={img.id} className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <img src={img.dataUrl} alt={img.name} className="w-full h-24 object-cover" />
                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                  #{i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setImages((p) => p.filter((x) => x.id !== img.id))}
                  aria-label="Remove photo"
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[44px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{t('PDF बनाएं / सेव करें', 'Save as PDF (Free)')}</span>
            </button>
            <button
              type="button"
              onClick={() => setImages([])}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer"
            >
              {t('सब हटाएं', 'Clear All')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ========================= 3. PHOTO FILTER, ROTATE & CROP ========================= */
export function PhotoFilterCropTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [srcUrl, setSrcUrl] = useState('');
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [squareCrop, setSquareCrop] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);

  useEffect(() => {
    return () => {
      if (srcUrl) URL.revokeObjectURL(srcUrl);
    };
  }, [srcUrl]);

  useEffect(() => {
    if (!srcUrl || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const baseW = squareCrop ? Math.min(img.naturalWidth, img.naturalHeight) : img.naturalWidth;
      const baseH = squareCrop ? Math.min(img.naturalWidth, img.naturalHeight) : img.naturalHeight;
      const sx = squareCrop ? (img.naturalWidth - baseW) / 2 : 0;
      const sy = squareCrop ? (img.naturalHeight - baseH) / 2 : 0;

      const scale = Math.min(1, 1080 / Math.max(baseW, baseH));
      const dw = Math.round(baseW * scale);
      const dh = Math.round(baseH * scale);
      const swap = rotation % 180 !== 0;
      canvas.width = swap ? dh : dw;
      canvas.height = swap ? dw : dh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)${grayscale ? ' grayscale(100%)' : ''}`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, 1);
      ctx.drawImage(img, sx, sy, baseW, baseH, -dw / 2, -dh / 2, dw, dh);
    };
    img.src = srcUrl;
  }, [srcUrl, rotation, flipH, squareCrop, brightness, contrast, grayscale]);

  const exportImg = (mode: 'download' | 'share') => {
    const canvas = canvasRef.current;
    if (!canvas || !srcUrl) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = 'edited-photo.jpg';
        if (mode === 'download') {
          downloadBlob(blob, filename);
          onToast(t('एडिट की गई फोटो डाउनलोड हो गई!', 'Edited photo downloaded free!'));
        } else {
          void shareOrDownloadFile({ title: 'Edited Photo', text: 'Edited free with SevaHub Tools', blob, filename, onToast });
        }
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div>
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('फोटो रोटेट, क्रॉप व फ़िल्टर', 'Photo Rotate, Square Crop & Filters')}
        </h3>
        <p className="text-xs text-slate-600">
          {t('DP के लिए स्क्वायर क्रॉप करें, घुमाएं, B&W / ब्राइटनेस सेट करें और फ्री डाउनलोड करें।', 'Square crop, rotate, flip, adjust brightness/contrast or B&W offline.')}
        </p>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setSrcUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(f);
          });
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 p-4 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold text-[#065F46] cursor-pointer"
      >
        <Upload className="w-5 h-5" />
        <span>{srcUrl ? t('दूसरी फोटो चुनें', 'Change Photo') : t('फोटो चुनें (Select Photo)', 'Select Photo')}</span>
      </button>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-emerald-100 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
          <RotateCw className="w-3.5 h-3.5" /> {t('90° घुमाएं', 'Rotate 90°')}
        </button>
        <button type="button" onClick={() => setFlipH((f) => !f)} className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${flipH ? 'bg-[#047857] text-white' : 'bg-slate-100'}`}>
          <FlipHorizontal className="w-3.5 h-3.5" /> {t('फ्लिप', 'Flip')}
        </button>
        <button type="button" onClick={() => setSquareCrop((c) => !c)} className={`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${squareCrop ? 'bg-[#047857] text-white' : 'bg-slate-100'}`}>
          {t('1:1 स्क्वायर क्रॉप', '1:1 Square Crop')}
        </button>
        <button type="button" onClick={() => setGrayscale((g) => !g)} className={`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${grayscale ? 'bg-[#0F172A] text-white' : 'bg-slate-100'}`}>
          {t('ब्लैक & व्हाइट', 'B&W')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs font-bold text-slate-700 space-y-1 block">
          <span className="flex justify-between"><span>{t('चमक (Brightness)', 'Brightness')}</span><span>{brightness}%</span></span>
          <input type="range" min={50} max={180} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[#047857]" />
        </label>
        <label className="text-xs font-bold text-slate-700 space-y-1 block">
          <span className="flex justify-between"><span>{t('कंट्रास्ट (Contrast)', 'Contrast')}</span><span>{contrast}%</span></span>
          <input type="range" min={50} max={180} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-[#047857]" />
        </label>
      </div>

      {srcUrl && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-100 p-3 border border-slate-200 flex justify-center">
            <canvas ref={canvasRef} className="max-w-full max-h-72 h-auto rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => exportImg('download')} className="min-h-[44px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
              <Download className="w-4 h-4" /> {t('फ्री डाउनलोड', 'Download Free')}
            </button>
            <button type="button" onClick={() => exportImg('share')} className="min-h-[44px] rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
              <Share2 className="w-4 h-4" /> {t('शेयर करें', 'Share Free')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================= 4. CUSTOM QR MAKER ========================= */
export function CustomQrCodeTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [kind, setKind] = useState<'text' | 'url' | 'wifi' | 'whatsapp'>('text');
  const [value, setValue] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  const payload =
    kind === 'wifi'
      ? value.trim()
        ? `WIFI:T:WPA;S:${value.trim()};P:${wifiPass};;`
        : ''
      : kind === 'whatsapp'
        ? value.replace(/\D/g, '').length >= 10
          ? `https://wa.me/${value.replace(/\D/g, '')}`
          : ''
        : value.trim();

  useEffect(() => {
    let active = true;
    if (!payload) {
      setQrUrl('');
      return;
    }
    QRCode.toDataURL(payload, { width: 420, margin: 2, color: { dark: '#0F172A', light: '#FFFFFF' } })
      .then((u) => {
        if (active) setQrUrl(u);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [payload]);

  const handleExport = async (mode: 'download' | 'share') => {
    if (!qrUrl) return;
    const blob = await (await fetch(qrUrl)).blob();
    const filename = `custom-qr-${kind}.png`;
    if (mode === 'download') {
      downloadBlob(blob, filename);
      onToast(t('QR कोड फ्री डाउनलोड हो गया!', 'QR code downloaded free!'));
    } else {
      await shareOrDownloadFile({ title: 'Custom QR Code', text: payload, blob, filename, onToast });
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-5">
      <div className="space-y-3">
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('कस्टम QR कोड मेकर (Link / WiFi / Text / WhatsApp)', 'Custom QR Maker (URL / WiFi / Text / WhatsApp)')}
        </h3>
        <div className="grid grid-cols-4 gap-1.5">
          {([
            { id: 'text', label: 'Text' },
            { id: 'url', label: 'Link' },
            { id: 'wifi', label: 'WiFi' },
            { id: 'whatsapp', label: 'WhatsApp' },
          ] as const).map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => {
                setKind(k.id);
                setValue('');
              }}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                kind === k.id ? 'bg-[#047857] text-white border-[#047857]' : 'bg-slate-50 text-slate-800 border-slate-200'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={
            kind === 'wifi'
              ? t('WiFi नाम (SSID)', 'WiFi Network Name')
              : kind === 'whatsapp'
                ? t('91 के साथ मोबाइल नंबर', 'Phone with country code e.g. 9198...')
                : kind === 'url'
                  ? 'https://example.com'
                  : t('कोई भी टेक्स्ट या संदेश लिखें', 'Type any text or message')
          }
          className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
        />

        {kind === 'wifi' && (
          <input
            type="text"
            value={wifiPass}
            onChange={(e) => setWifiPass(e.target.value)}
            placeholder={t('WiFi पासवर्ड', 'WiFi Password')}
            className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
          />
        )}

        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={!qrUrl} onClick={() => void handleExport('download')} className="min-h-[44px] rounded-xl bg-[#047857] disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
            <Download className="w-4 h-4" /> {t('QR डाउनलोड', 'Download QR')}
          </button>
          <button type="button" disabled={!qrUrl} onClick={() => void handleExport('share')} className="min-h-[44px] rounded-xl bg-[#0F172A] disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
            <Share2 className="w-4 h-4" /> {t('शेयर करें', 'Share QR')}
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 flex items-center justify-center">
        {qrUrl ? (
          <img src={qrUrl} alt="Generated QR" className="w-48 h-48 rounded-xl bg-white p-2 shadow-sm border border-slate-200" />
        ) : (
          <div className="text-center text-slate-400 space-y-2">
            <QrCode className="w-12 h-12 mx-auto" />
            <p className="text-xs font-bold">{t('विवरण लिखें — QR तुरंत बन जाएगा', 'Enter text to generate QR')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ========================= 5. PAYMENT / RENT RECEIPT ========================= */
export function PaymentReceiptTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [receiptType, setReceiptType] = useState<'rent' | 'payment'>('rent');
  const [receiptNo, setReceiptNo] = useState('RCP-101');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receivedFrom, setReceivedFrom] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [amount, setAmount] = useState('8000');
  const [purpose, setPurpose] = useState('Monthly House Rent');
  const [mode, setMode] = useState('UPI / Bank Transfer');

  const amtNum = Math.max(0, Number(amount) || 0);

  const handleDownload = async () => {
    const blob = await renderSummaryCardPng({
      badge: receiptType === 'rent' ? 'RENT RECEIPT / किराया रसीद' : 'PAYMENT RECEIPT / पेमेंट रसीद',
      title: `Receipt #${receiptNo}`,
      rows: [
        { label: 'Date (दिनांक)', value: date },
        { label: 'Received From (से प्राप्त)', value: receivedFrom || 'Tenant / Payer' },
        { label: 'Received By (प्राप्तकर्ता)', value: receivedBy || 'Owner / Receiver' },
        { label: 'Purpose (कारण)', value: purpose || 'Payment' },
        { label: 'Mode (माध्यम)', value: mode },
        { label: 'Amount Paid (राशि)', value: formatINR(amtNum), highlight: true },
      ],
      footer: 'Official Digital Receipt • Free SevaHub Tools',
    });
    downloadBlob(blob, `${sanitizeFilename(receiptNo)}-receipt.png`);
    onToast(t('रसीद फ्री डाउनलोड हो गई!', 'Receipt downloaded free!'));
  };

  const handlePrint = () => {
    printHtmlDocument(
      `Receipt ${receiptNo}`,
      `<div style="max-width:680px;margin:0 auto;border:2px solid #065F46;border-radius:12px;padding:28px;">
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #10b981;padding-bottom:12px;">
          <div>
            <h1 style="margin:0;color:#065F46;font-size:22px;">${receiptType === 'rent' ? 'RENT RECEIPT / किराया रसीद' : 'PAYMENT RECEIPT / भुगतान रसीद'}</h1>
            <div style="font-size:12px;color:#475569;">No: ${escapeHtml(receiptNo)}</div>
          </div>
          <div style="font-size:13px;font-weight:700;">Date: ${escapeHtml(date)}</div>
        </div>
        <p style="font-size:15px;line-height:1.9;margin:22px 0;">
          Received with thanks from <strong>${escapeHtml(receivedFrom || '____________')}</strong> a sum of
          <strong>${formatINR(amtNum)}</strong> towards <strong>${escapeHtml(purpose || 'Payment')}</strong>
          via <strong>${escapeHtml(mode)}</strong>.
        </p>
        <div style="display:flex;justify-content:space-between;margin-top:46px;font-size:13px;">
          <div><strong>Amount:</strong> ${formatINR(amtNum)}</div>
          <div style="text-align:center;">
            <div style="border-top:1px solid #0f172a;padding-top:4px;min-width:160px;">Signature / ${escapeHtml(receivedBy || 'Receiver')}</div>
          </div>
        </div>
      </div>`
    );
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ReceiptText className="w-5 h-5 text-[#047857]" />
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('पेमेंट व किराया रसीद मेकर', 'Payment & Rent Receipt Maker')}
          </h3>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
          <button type="button" onClick={() => setReceiptType('rent')} className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${receiptType === 'rent' ? 'bg-[#065F46] text-white' : 'text-slate-700'}`}>
            {t('किराया रसीद', 'Rent Slip')}
          </button>
          <button type="button" onClick={() => setReceiptType('payment')} className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${receiptType === 'payment' ? 'bg-[#065F46] text-white' : 'text-slate-700'}`}>
            {t('पेमेंट रसीद', 'Payment Slip')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} placeholder={t('रसीद नंबर', 'Receipt No.')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono-num font-bold" />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t('राशि ₹', 'Amount ₹')} className="h-10 px-3 rounded-xl border border-emerald-300 text-xs font-mono-num font-bold" />
        <input value={receivedFrom} onChange={(e) => setReceivedFrom(e.target.value)} placeholder={t('जिससे पैसा मिला (Payer Name)', 'Received From')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        <input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} placeholder={t('जिसने पैसा लिया (Owner Name)', 'Received By')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold bg-white">
          <option>UPI / Bank Transfer</option>
          <option>Cash / नकद</option>
          <option>Cheque / चेक</option>
        </select>
      </div>
      <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('कारण / विवरण (जैसे: जून माह किराया)', 'Purpose / Note')} className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button type="button" onClick={() => void handleDownload()} className="min-h-[44px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
          <Download className="w-4 h-4" /> {t('रसीद PNG डाउनलोड (Free)', 'Download Receipt PNG')}
        </button>
        <button type="button" onClick={handlePrint} className="min-h-[44px] rounded-xl bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
          <Printer className="w-4 h-4" /> {t('PDF प्रिंट / सेव', 'Print / Save PDF')}
        </button>
      </div>
    </div>
  );
}
