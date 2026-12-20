import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Copy,
  Download,
  FileSignature,
  HeartPulse,
  KeyRound,
  Pause,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Share2,
  Timer,
  Type,
} from 'lucide-react';
import { useAppLanguage } from '../../context/LanguageContext';
import {
  downloadBlob,
  escapeHtml,
  printHtmlDocument,
  renderSummaryCardPng,
  shareTextOrWhatsApp,
} from './toolExportHelpers';

/* ========================= 1. EXACT AGE CALCULATOR ========================= */
export function AgeCalculatorTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [dob, setDob] = useState('2000-01-01');
  const [asOf, setAsOf] = useState(() => new Date().toISOString().slice(0, 10));

  const calc = useMemo(() => {
    const start = new Date(`${dob}T00:00:00`);
    const end = new Date(`${asOf}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return null;
    }
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    if (days < 0) {
      months -= 1;
      const prevMonthDays = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      days += prevMonthDays;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400000);
    const nextBday = new Date(end.getFullYear(), start.getMonth(), start.getDate());
    if (nextBday < end) nextBday.setFullYear(end.getFullYear() + 1);
    const daysToBday = Math.ceil((nextBday.getTime() - end.getTime()) / 86400000);
    const birthDayName = start.toLocaleDateString('en-IN', { weekday: 'long' });
    return { years, months, days, totalDays, daysToBday, birthDayName };
  }, [dob, asOf]);

  const handleDownload = async () => {
    if (!calc) return;
    const blob = await renderSummaryCardPng({
      badge: 'EXACT AGE CALCULATOR • FREE',
      title: `${calc.years} Years, ${calc.months} Months, ${calc.days} Days`,
      rows: [
        { label: 'Date of Birth', value: dob },
        { label: 'As On Date', value: asOf },
        { label: 'Born On Day', value: calc.birthDayName },
        { label: 'Total Days Lived', value: `${calc.totalDays.toLocaleString('en-IN')} Days`, highlight: true },
        { label: 'Next Birthday In', value: `${calc.daysToBday} Days`, highlight: true },
      ],
    });
    downloadBlob(blob, `age-${calc.years}y.png`);
    onToast(t('उम्र कार्ड डाउनलोड हो गया!', 'Age card downloaded free!'));
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <Calendar className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('सटीक उम्र कैलकुलेटर (Age Calculator)', 'Exact Age Calculator')}
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs font-extrabold space-y-1 block">
          <span>{t('जन्म तिथि (Date of Birth)', 'Date of Birth')}</span>
          <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num" />
        </label>
        <label className="text-xs font-extrabold space-y-1 block">
          <span>{t('आज / किस तारीख तक', 'Calculate As On')}</span>
          <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num" />
        </label>
      </div>

      {calc && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="font-mono-num text-2xl sm:text-3xl font-black text-[#047857]">{calc.years}</div>
              <div className="text-xs font-bold text-[#065F46]">{t('साल', 'Years')}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="font-mono-num text-2xl sm:text-3xl font-black text-[#047857]">{calc.months}</div>
              <div className="text-xs font-bold text-[#065F46]">{t('महीने', 'Months')}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="font-mono-num text-2xl sm:text-3xl font-black text-[#047857]">{calc.days}</div>
              <div className="text-xs font-bold text-[#065F46]">{t('दिन', 'Days')}</div>
            </div>
          </div>
          <div className="text-xs font-bold text-slate-700 flex flex-wrap justify-between gap-2 px-1">
            <span>{t(`जन्म दिन: ${calc.birthDayName}`, `Born on: ${calc.birthDayName}`)}</span>
            <span>{t(`कुल दिन: ${calc.totalDays.toLocaleString('en-IN')}`, `Total Days: ${calc.totalDays.toLocaleString('en-IN')}`)}</span>
            <span className="text-[#047857]">{t(`अगला जन्मदिन: ${calc.daysToBday} दिन बाद`, `Next Birthday: ${calc.daysToBday} days`)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void handleDownload()} className="min-h-[44px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
              <Download className="w-4 h-4" /> {t('उम्र कार्ड डाउनलोड', 'Download Card')}
            </button>
            <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'My Age', text: `Age: ${calc.years} years, ${calc.months} months, ${calc.days} days (Total ${calc.totalDays} days). Next birthday in ${calc.daysToBday} days!`, onToast })} className="min-h-[44px] rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
              <Share2 className="w-4 h-4" /> {t('शेयर करें', 'Share')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ========================= 2. APPLICATION / LEAVE LETTER ========================= */
export function LetterApplicationTool({ onToast }: { onToast: (msg: string) => void }) {
  const { lang, t } = useAppLanguage();
  const [template, setTemplate] = useState<'school' | 'office' | 'bank'>('school');
  const [name, setName] = useState('');
  const [toOrg, setToOrg] = useState('');
  const [days, setDays] = useState('2');
  const [reason, setReason] = useState('');

  const letterText = useMemo(() => {
    const today = new Date().toLocaleDateString('en-IN');
    const sender = name.trim() || 'Your Name / आपका नाम';
    const org = toOrg.trim() || (template === 'bank' ? 'Branch Manager / शाखा प्रबंधक' : 'Principal / Manager');
    const why = reason.trim() || (template === 'bank' ? 'KYC & Mobile Number Update' : 'Personal Work / आवश्यक कार्य');

    if (lang === 'hi') {
      if (template === 'bank') {
        return `सेवा में,\n${org}\n\nदिनांक: ${today}\nविषय: बैंक खाते में ${why} हेतु आवेदन पत्र।\n\nमहोदय,\nसविनय निवेदन है कि मैं ${sender}, आपके बैंक का खाताधारक हूँ। मुझे अपने खाते में ${why} कराना है। कृपया आवश्यक प्रक्रिया पूर्ण करने की कृपा करें।\n\nधन्यवाद!\nभवदीय,\n${sender}`;
      }
      return `सेवा में,\n${org}\n\nदिनांक: ${today}\nविषय: ${days} दिन की छुट्टी हेतु आवेदन पत्र।\n\nमहोदय,\nसविनय निवेदन है कि मैं ${sender}, ${why} के कारण ${days} दिन के लिए उपस्थित नहीं हो सकूँगा/सकूँगी। अतः कृपया मुझे ${days} दिन का अवकाश प्रदान करने की कृपा करें।\n\nधन्यवाद!\nआपका आज्ञाकारी / भवदीय,\n${sender}`;
    }

    if (template === 'bank') {
      return `To,\n${org}\n\nDate: ${today}\nSubject: Application regarding ${why}.\n\nRespected Sir/Madam,\nI, ${sender}, am a regular account holder at your branch. I kindly request you to update/process ${why} for my account at the earliest.\n\nThanking you,\nYours sincerely,\n${sender}`;
    }
    return `To,\n${org}\n\nDate: ${today}\nSubject: Application for ${days} day(s) leave.\n\nRespected Sir/Madam,\nI, ${sender}, respectfully request leave for ${days} day(s) due to ${why}. I will complete all pending tasks once I return.\n\nThanking you,\nYours sincerely,\n${sender}`;
  }, [template, name, toOrg, days, reason, lang]);

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSignature className="w-5 h-5 text-[#047857]" />
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('आवेदन / छुट्टी पत्र मेकर (Hindi & English)', 'Leave & Application Letter Maker')}
          </h3>
        </div>
        <div className="flex gap-1.5">
          {([
            { id: 'school', hi: 'स्कूल छुट्टी', en: 'School Leave' },
            { id: 'office', hi: 'ऑफिस छुट्टी', en: 'Office Leave' },
            { id: 'bank', hi: 'बैंक आवेदन', en: 'Bank KYC' },
          ] as const).map((tpl) => (
            <button key={tpl.id} type="button" onClick={() => setTemplate(tpl.id)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${template === tpl.id ? 'bg-[#065F46] text-white border-[#065F46]' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              {t(tpl.hi, tpl.en)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('आपका नाम', 'Your Name')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        <input value={toOrg} onChange={(e) => setToOrg(e.target.value)} placeholder={t('स्कूल/ऑफिस/बैंक का नाम', 'School / Office / Bank')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('कारण (जैसे: बुखार / जरूरी काम)', 'Reason')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs" />
        {template !== 'bank' && (
          <input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} placeholder={t('कितने दिन', 'Days')} className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono-num" />
        )}
      </div>

      <pre className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-sans whitespace-pre-wrap leading-relaxed text-slate-900">
        {letterText}
      </pre>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(letterText); onToast(t('आवेदन कॉपी हो गया!', 'Letter copied!')); } catch { /* ignore */ } }} className="min-h-[42px] rounded-xl bg-slate-100 text-slate-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Copy className="w-4 h-4" /> {t('कॉपी', 'Copy')}
        </button>
        <button type="button" onClick={() => printHtmlDocument('Application Letter', `<pre style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.8;white-space:pre-wrap;padding:24px;">${escapeHtml(letterText)}</pre>`)} className="min-h-[42px] rounded-xl bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Printer className="w-4 h-4" /> {t('PDF प्रिंट', 'Print PDF')}
        </button>
        <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'Application Letter', text: letterText, onToast })} className="min-h-[42px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Share2 className="w-4 h-4" /> {t('शेयर', 'Share')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 3. NUMBER TO WORDS (CHEQUE HELPER) ========================= */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function numberToIndianWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'Zero Rupees Only';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigits(rest));
  return `${parts.join(' ')} Rupees Only`;
}

export function NumberToWordsTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [val, setVal] = useState('125450');
  const words = numberToIndianWords(Number(val) || 0);

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
      <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
        {t('अंक से शब्द — बैंक चेक हेल्प (Number to Words)', 'Number to Words (Indian Cheque Helper)')}
      </h3>
      <input type="number" min="0" max="999999999" value={val} onChange={(e) => setVal(e.target.value)} placeholder="125450" className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-base font-bold" />
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 font-display text-sm sm:text-base font-extrabold text-[#065F46]">
        {words}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(words); onToast(t('शब्द कॉपी हो गए!', 'Copied!')); } catch { /* ignore */ } }} className="min-h-[42px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Copy className="w-4 h-4" /> {t('कॉपी करें', 'Copy Words')}
        </button>
        <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'Amount in Words', text: `₹${val} = ${words}`, onToast })} className="min-h-[42px] rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Share2 className="w-4 h-4" /> {t('शेयर', 'Share')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 4. UNIT & LAND (BIGHA/KATHA/DECIMAL) CONVERTER ========================= */
const UNIT_GROUPS: Record<string, Array<{ id: string; label: string; toBase: number }>> = {
  area: [
    { id: 'sqft', label: 'Sq Ft (वर्ग फीट)', toBase: 1 },
    { id: 'sqm', label: 'Sq Meter', toBase: 10.7639 },
    { id: 'decimal', label: 'Decimal (डिसमिल)', toBase: 435.6 },
    { id: 'katha', label: 'Katha (कट्ठा - Std)', toBase: 1361.25 },
    { id: 'bigha', label: 'Bigha (बीघा - Std)', toBase: 27225 },
    { id: 'acre', label: 'Acre (एकड़)', toBase: 43560 },
    { id: 'hectare', label: 'Hectare (हेक्टेयर)', toBase: 107639 },
  ],
  length: [
    { id: 'm', label: 'Meter (मीटर)', toBase: 1 },
    { id: 'km', label: 'Kilometer (किमी)', toBase: 1000 },
    { id: 'cm', label: 'Centimeter (सेमी)', toBase: 0.01 },
    { id: 'ft', label: 'Feet (फीट)', toBase: 0.3048 },
    { id: 'in', label: 'Inch (इंच)', toBase: 0.0254 },
    { id: 'mi', label: 'Mile (मील)', toBase: 1609.34 },
  ],
  weight: [
    { id: 'kg', label: 'Kilogram (किलो)', toBase: 1 },
    { id: 'g', label: 'Gram (ग्राम)', toBase: 0.001 },
    { id: 'qtl', label: 'Quintal (क्विंटल)', toBase: 100 },
    { id: 'ton', label: 'Tonne (टन)', toBase: 1000 },
    { id: 'lb', label: 'Pound (पाउंड)', toBase: 0.453592 },
    { id: 'tola', label: 'Tola (तोला)', toBase: 0.0116638 },
  ],
};

export function UnitLandConverterTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [group, setGroup] = useState<'area' | 'length' | 'weight' | 'temp'>('area');
  const [val, setVal] = useState('1');
  const [fromUnit, setFromUnit] = useState('decimal');
  const [tempC, setTempC] = useState('30');

  const units = group === 'temp' ? [] : UNIT_GROUPS[group];
  const activeFrom = units.find((u) => u.id === fromUnit) ?? units[0];
  const baseVal = activeFrom ? (Number(val) || 0) * activeFrom.toBase : 0;

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ruler className="w-5 h-5 text-[#047857]" />
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('यूनिट और ज़मीन माप कन्वर्टर (बीघा/कट्ठा/डिसमिल)', 'Unit & Land Area Converter')}
          </h3>
        </div>
        <div className="flex flex-wrap gap-1">
          {([
            { id: 'area', hi: 'ज़मीन', en: 'Land' },
            { id: 'length', hi: 'लंबाई', en: 'Length' },
            { id: 'weight', hi: 'वज़न', en: 'Weight' },
            { id: 'temp', hi: 'तापमान', en: 'Temp' },
          ] as const).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGroup(g.id);
                if (g.id !== 'temp') setFromUnit(UNIT_GROUPS[g.id][0].id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                group === g.id ? 'bg-[#065F46] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {t(g.hi, g.en)}
            </button>
          ))}
        </div>
      </div>

      {group === 'temp' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <label className="rounded-2xl bg-slate-50 border border-slate-200 p-3 block space-y-1">
            <span className="text-xs font-bold text-slate-600">Celsius (°C)</span>
            <input type="number" value={tempC} onChange={(e) => setTempC(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-slate-300 text-center font-mono-num font-black" />
          </label>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
            <div className="text-xs font-bold text-[#065F46]">Fahrenheit (°F)</div>
            <div className="font-mono-num text-2xl font-black text-[#047857] mt-1">{(((Number(tempC) || 0) * 9) / 5 + 32).toFixed(2)}</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
            <div className="text-xs font-bold text-[#065F46]">Kelvin (K)</div>
            <div className="font-mono-num text-2xl font-black text-[#047857] mt-1">{((Number(tempC) || 0) + 273.15).toFixed(2)}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="number" value={val} onChange={(e) => setVal(e.target.value)} className="h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold" />
            <select value={activeFrom?.id} onChange={(e) => setFromUnit(e.target.value)} className="h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold">
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {units.map((u) => {
              const out = baseVal / u.toBase;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(`${out.toFixed(4)} ${u.label}`); } catch { /* ignore */ }
                    onToast(t(`कॉपी हुआ: ${out.toFixed(3)} ${u.label}`, `Copied ${out.toFixed(3)}`));
                  }}
                  className="text-left rounded-2xl bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200 p-3 cursor-pointer"
                >
                  <div className="text-[10px] font-bold text-[#065F46]">{u.label}</div>
                  <div className="font-mono-num text-sm font-black text-[#0F172A] mt-0.5">
                    {out >= 100 ? out.toFixed(2) : out.toFixed(4)}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================= 5. WORD COUNTER & TEXT TOOLS ========================= */
export function WordTextTools({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [text, setText] = useState('');

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const lines = text ? text.split(/\n/).length : 0;
  const readMin = Math.max(1, Math.ceil(words / 200));

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <Type className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('शब्द काउंट व टेक्स्ट टूल्स', 'Word Counter & Text Case Tool')}
        </h3>
      </div>
      <textarea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('यहाँ कोई भी टेक्स्ट लिखें या पेस्ट करें...', 'Type or paste text here...')}
        className="w-full p-3 rounded-2xl border border-slate-300 text-xs sm:text-sm"
      />
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="rounded-xl bg-emerald-50 p-2"><div className="font-mono-num font-black text-[#047857]">{words}</div><div className="text-[10px] font-bold">{t('शब्द', 'Words')}</div></div>
        <div className="rounded-xl bg-emerald-50 p-2"><div className="font-mono-num font-black text-[#047857]">{chars}</div><div className="text-[10px] font-bold">{t('अक्षर', 'Chars')}</div></div>
        <div className="rounded-xl bg-emerald-50 p-2"><div className="font-mono-num font-black text-[#047857]">{lines}</div><div className="text-[10px] font-bold">{t('लाइन', 'Lines')}</div></div>
        <div className="rounded-xl bg-emerald-50 p-2"><div className="font-mono-num font-black text-[#047857]">{words ? readMin : 0}m</div><div className="text-[10px] font-bold">{t('पढ़ने का समय', 'Read Time')}</div></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setText((s) => s.toUpperCase())} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">UPPERCASE</button>
        <button type="button" onClick={() => setText((s) => s.toLowerCase())} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">lowercase</button>
        <button type="button" onClick={() => setText((s) => s.replace(/\s+/g, ' ').trim())} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">{t('एक्स्ट्रा स्पेस हटाएं', 'Clean Spaces')}</button>
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); onToast(t('कॉपी हो गया!', 'Copied!')); } catch { /* ignore */ } }} className="px-3 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-bold cursor-pointer">{t('कॉपी', 'Copy')}</button>
        <button type="button" onClick={() => { if (!text) return; downloadBlob(new Blob([text], { type: 'text/plain' }), 'notes.txt'); onToast(t('.txt डाउनलोड हो गया!', '.txt downloaded free!')); }} className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold cursor-pointer">{t('.TXT डाउनलोड', 'Download .TXT')}</button>
      </div>
    </div>
  );
}

/* ========================= 6. PASSWORD GENERATOR ========================= */
export function PasswordGeneratorTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [length, setLength] = useState(14);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [password, setPassword] = useState('');

  const generate = () => {
    const letters = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
    const nums = includeNumbers ? '23456789' : '';
    const syms = includeSymbols ? '!@#$%&*_+-=' : '';
    const pool = letters + nums + syms;
    const arr = new Uint32Array(length);
    window.crypto.getRandomValues(arr);
    const out = Array.from(arr, (x) => pool[x % pool.length]).join('');
    setPassword(out);
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, includeSymbols, includeNumbers]);

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <KeyRound className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('सुरक्षित पासवर्ड मेकर (Offline Strong Password)', 'Strong Password Generator')}
        </h3>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-900 text-emerald-300 font-mono-num text-sm sm:text-base font-bold break-all flex items-center justify-between gap-3">
        <span>{password}</span>
        <button type="button" onClick={generate} aria-label="Regenerate" className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
        <label className="flex items-center gap-2 flex-1 min-w-[160px]">
          <span>{t(`लंबाई: ${length}`, `Length: ${length}`)}</span>
          <input type="range" min={8} max={28} value={length} onChange={(e) => setLength(Number(e.target.value))} className="flex-1 accent-[#047857]" />
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={includeNumbers} onChange={(e) => setIncludeNumbers(e.target.checked)} /> 123</label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={includeSymbols} onChange={(e) => setIncludeSymbols(e.target.checked)} /> @#$</label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(password); onToast(t('पासवर्ड कॉपी हो गया!', 'Password copied!')); } catch { /* ignore */ } }} className="min-h-[42px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <Copy className="w-4 h-4" /> {t('कॉपी करें', 'Copy Password')}
        </button>
        <button type="button" onClick={generate} className="min-h-[42px] rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> {t('नया बनाएं', 'Generate New')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 7. DATE DIFFERENCE ========================= */
export function DateDifferenceTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });

  const diffDays = Math.abs(
    Math.round((new Date(`${toDate}T00:00:00`).getTime() - new Date(`${fromDate}T00:00:00`).getTime()) / 86400000)
  );

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <CalendarClock className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('दो तारीखों के बीच दिन गिनें (Date Counter)', 'Date Difference Calculator')}
        </h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-11 px-3 rounded-xl border border-slate-300 font-mono-num" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-11 px-3 rounded-xl border border-slate-300 font-mono-num" />
      </div>
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-1">
        <div className="font-mono-num text-3xl font-black text-[#047857]">{diffDays} {t('दिन', 'Days')}</div>
        <div className="text-xs font-bold text-slate-600">
          {Math.floor(diffDays / 7)} {t('हफ्ते', 'Weeks')} • {(diffDays / 30.44).toFixed(1)} {t('महीने', 'Months')} • {diffDays * 24} {t('घंटे', 'Hours')}
        </div>
        <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'Date Difference', text: `${fromDate} to ${toDate}: ${diffDays} days (${Math.floor(diffDays / 7)} weeks)`, onToast })} className="mt-2 px-4 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
          <Share2 className="w-3.5 h-3.5" /> {t('शेयर', 'Share')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 8. BMI HEALTH CALCULATOR ========================= */
export function BmiHealthTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [weightKg, setWeightKg] = useState('65');
  const [heightCm, setHeightCm] = useState('170');

  const hM = Math.max(0.5, (Number(heightCm) || 170) / 100);
  const w = Math.max(1, Number(weightKg) || 65);
  const bmi = w / (hM * hM);
  const cat =
    bmi < 18.5
      ? { hi: 'कम वज़न (Underweight)', en: 'Underweight', col: 'text-sky-700' }
      : bmi < 25
        ? { hi: 'सामान्य / स्वस्थ (Normal)', en: 'Healthy Normal', col: 'text-emerald-700' }
        : bmi < 30
          ? { hi: 'ज़्यादा वज़न (Overweight)', en: 'Overweight', col: 'text-amber-700' }
          : { hi: 'मोटापा (Obese)', en: 'Obese', col: 'text-rose-700' };
  const minIdeal = (18.5 * hM * hM).toFixed(1);
  const maxIdeal = (24.9 * hM * hM).toFixed(1);

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <HeartPulse className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('BMI स्वास्थ्य व सही वज़न कैलकुलेटर', 'BMI & Ideal Weight Calculator')}
        </h3>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs font-extrabold space-y-1"><span>{t('वज़न (kg)', 'Weight (kg)')}</span><input type="number" min="1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num" /></label>
        <label className="text-xs font-extrabold space-y-1"><span>{t('लंबाई (cm)', 'Height (cm)')}</span><input type="number" min="50" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num" /></label>
      </div>
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-1">
        <div className="font-mono-num text-4xl font-black text-[#047857]">{bmi.toFixed(1)}</div>
        <div className={`text-sm font-black ${cat.col}`}>{t(cat.hi, cat.en)}</div>
        <div className="text-xs font-bold text-slate-600">{t(`सही वज़न सीमा: ${minIdeal} - ${maxIdeal} kg`, `Healthy Range: ${minIdeal} - ${maxIdeal} kg`)}</div>
        <button type="button" onClick={() => void renderSummaryCardPng({ badge: 'BMI HEALTH REPORT', title: `BMI: ${bmi.toFixed(1)} (${cat.en})`, rows: [{ label: 'Weight', value: `${w} kg` }, { label: 'Height', value: `${heightCm} cm` }, { label: 'BMI Score', value: bmi.toFixed(1), highlight: true }, { label: 'Healthy Weight', value: `${minIdeal} - ${maxIdeal} kg` }] }).then((b) => { downloadBlob(b, 'bmi-report.png'); onToast(t('BMI कार्ड डाउनलोड हुआ!', 'BMI card downloaded free!')); })} className="mt-2 px-4 py-2 rounded-xl bg-[#047857] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> {t('कार्ड डाउनलोड', 'Download Card')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 9. STOPWATCH & TIMER ========================= */
export function StopwatchTimerTool() {
  const { t } = useAppLanguage();
  const [ms, setMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (running) {
      const start = Date.now() - ms;
      timerRef.current = window.setInterval(() => setMs(Date.now() - start), 50);
    } else if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const fmt = (v: number) => {
    const mins = Math.floor(v / 60000);
    const secs = Math.floor((v % 60000) / 1000);
    const cs = Math.floor((v % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <Timer className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('स्टॉपवॉच (पढ़ाई व दौड़ टाइमर)', 'Stopwatch & Lap Timer')}
        </h3>
      </div>
      <div className="rounded-2xl bg-slate-900 text-emerald-300 font-mono-num text-4xl sm:text-5xl font-black py-6 text-center">
        {fmt(ms)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => setRunning((r) => !r)} className={`min-h-[44px] rounded-xl text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${running ? 'bg-amber-600' : 'bg-[#047857]'}`}>
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />} {running ? t('रोकें', 'Pause') : t('शुरू', 'Start')}
        </button>
        <button type="button" disabled={ms === 0} onClick={() => setLaps((l) => [ms, ...l.slice(0, 9)])} className="min-h-[44px] rounded-xl bg-slate-800 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer">
          {t('लैप (Lap)', 'Lap')}
        </button>
        <button type="button" onClick={() => { setRunning(false); setMs(0); setLaps([]); }} className="min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
          <RotateCcw className="w-4 h-4" /> {t('रीसेट', 'Reset')}
        </button>
      </div>
      {laps.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-xs font-mono-num">
          {laps.map((l, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-[#065F46]">
              #{laps.length - i}: {fmt(l)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
