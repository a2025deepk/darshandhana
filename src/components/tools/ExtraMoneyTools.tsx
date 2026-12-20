import { useMemo, useState } from 'react';
import { Banknote, Copy, Download, Percent, Share2, TrendingUp } from 'lucide-react';
import { useAppLanguage } from '../../context/LanguageContext';
import {
  downloadBlob,
  formatINR,
  renderSummaryCardPng,
  shareTextOrWhatsApp,
} from './toolExportHelpers';

/* ========================= 1. SIP / FD / RD CALCULATOR ========================= */
export function SipFdRdTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [mode, setMode] = useState<'sip' | 'fd' | 'rd'>('sip');
  const [amount, setAmount] = useState('5000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('10');

  const amt = Math.max(0, Number(amount) || 0);
  const r = Math.max(0, Number(rate) || 0);
  const y = Math.max(1, Number(years) || 1);

  const result = useMemo(() => {
    if (mode === 'sip') {
      const m = y * 12;
      const i = r / 12 / 100;
      const invested = amt * m;
      const total = i === 0 ? invested : amt * (((Math.pow(1 + i, m) - 1) / i) * (1 + i));
      return { invested, total, gain: Math.max(0, total - invested) };
    }
    if (mode === 'fd') {
      const invested = amt;
      // Quarterly compounding like Indian banks
      const total = invested * Math.pow(1 + r / 400, 4 * y);
      return { invested, total, gain: Math.max(0, total - invested) };
    }
    // RD quarterly compounding approximation
    const m = y * 12;
    const invested = amt * m;
    let total = 0;
    for (let k = 1; k <= m; k += 1) {
      total += amt * Math.pow(1 + r / 400, (4 * (m - k + 1)) / 12);
    }
    return { invested, total, gain: Math.max(0, total - invested) };
  }, [mode, amt, r, y]);

  const gainShare = result.total > 0 ? (result.gain / result.total) * 100 : 0;

  const handleDownload = async () => {
    const blob = await renderSummaryCardPng({
      badge: `${mode.toUpperCase()} CALCULATOR • 100% FREE`,
      title: mode === 'sip' ? 'SIP Wealth Projection' : mode === 'fd' ? 'Fixed Deposit Return' : 'Recurring Deposit Return',
      rows: [
        { label: mode === 'fd' ? 'Deposit Amount' : 'Monthly Investment', value: formatINR(amt) },
        { label: 'Interest / Return Rate', value: `${r}% p.a.` },
        { label: 'Time Period', value: `${y} Years` },
        { label: 'Total Invested', value: formatINR(result.invested) },
        { label: 'Total Returns (लाभ)', value: formatINR(result.gain) },
        { label: 'Maturity Value (कुल)', value: formatINR(result.total), highlight: true },
      ],
    });
    downloadBlob(blob, `${mode}-calculation.png`);
    onToast(t('बचत कार्ड डाउनलोड हो गया!', 'Savings card downloaded free!'));
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#047857]" />
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('SIP / FD / RD बचत कैलकुलेटर', 'SIP / FD / RD Savings Calculator')}
          </h3>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
          {(['sip', 'fd', 'rd'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setRate(m === 'sip' ? '12' : '7.1');
                setAmount(m === 'fd' ? '100000' : '5000');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-black uppercase cursor-pointer ${
                mode === m ? 'bg-[#065F46] text-white' : 'text-slate-700'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <label className="block text-xs font-extrabold text-slate-800 space-y-1">
            <span>{mode === 'fd' ? t('एकमुश्त जमा राशि (₹)', 'One-time Deposit (₹)') : t('मासिक जमा (₹)', 'Monthly Investment (₹)')}</span>
            <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-extrabold text-slate-800 space-y-1">
              <span>{t('ब्याज दर (%/साल)', 'Expected Rate (%)')}</span>
              <input type="number" min="0" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold" />
            </label>
            <label className="block text-xs font-extrabold text-slate-800 space-y-1">
              <span>{t('समय (साल)', 'Duration (Years)')}</span>
              <input type="number" min="1" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-sm font-bold" />
            </label>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5 text-xs">
          <div className="text-center pb-2 border-b border-emerald-200">
            <div className="font-bold text-[#065F46]">{t('कुल मैच्योरिटी राशि', 'Maturity Value')}</div>
            <div className="font-mono-num text-3xl font-black text-[#047857] mt-1">{formatINR(result.total)}</div>
          </div>
          <div className="flex justify-between"><span>{t('आपने जमा किया', 'Total Invested')}</span><strong className="font-mono-num">{formatINR(result.invested)}</strong></div>
          <div className="flex justify-between"><span>{t('अनुमानित लाभ / ब्याज', 'Estimated Returns')}</span><strong className="font-mono-num text-emerald-700">{formatINR(result.gain)}</strong></div>
          <div className="h-3 rounded-full overflow-hidden bg-emerald-200 flex">
            <div className="bg-[#065F46] h-full" style={{ width: `${100 - gainShare}%` }} />
            <div className="bg-amber-500 h-full" style={{ width: `${gainShare}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void handleDownload()} className="min-h-[44px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
          <Download className="w-4 h-4" /> {t('कार्ड डाउनलोड (Free)', 'Download Card')}
        </button>
        <button type="button" onClick={() => void shareTextOrWhatsApp({ title: `${mode.toUpperCase()} Result`, text: `${mode.toUpperCase()}: Invested ${formatINR(result.invested)} -> Returns ${formatINR(result.gain)} -> Total ${formatINR(result.total)} (${r}% for ${y} yrs)`, onToast })} className="min-h-[44px] rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
          <Share2 className="w-4 h-4" /> {t('शेयर करें', 'Share Free')}
        </button>
      </div>
    </div>
  );
}

/* ========================= 2. DISCOUNT & PERCENTAGE ========================= */
export function DiscountPercentageTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [price, setPrice] = useState('1499');
  const [discountPct, setDiscountPct] = useState('25');
  const [partVal, setPartVal] = useState('420');
  const [wholeVal, setWholeVal] = useState('500');

  const p = Math.max(0, Number(price) || 0);
  const d = Math.max(0, Math.min(100, Number(discountPct) || 0));
  const saved = (p * d) / 100;
  const finalPrice = p - saved;
  const marksPct = Number(wholeVal) > 0 ? (Number(partVal) / Number(wholeVal)) * 100 : 0;

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <Percent className="w-5 h-5 text-[#047857]" />
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('डिस्काउंट और प्रतिशत / परीक्षा मार्क्स कैलकुलेटर', 'Discount & Percentage Calculator')}
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
          <div className="text-xs font-black text-[#065F46]">{t('शॉपिंग डिस्काउंट (Discount % Off)', 'Shopping Discount')}</div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="MRP ₹" className="h-10 px-3 rounded-xl border border-emerald-300 bg-white text-xs font-mono-num font-bold" />
            <input type="number" min="0" max="100" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} placeholder="Discount %" className="h-10 px-3 rounded-xl border border-emerald-300 bg-white text-xs font-mono-num font-bold" />
          </div>
          <div className="flex justify-between text-xs"><span>{t('बचत (You Save)', 'You Save')}</span><strong className="font-mono-num text-emerald-700">{formatINR(saved)}</strong></div>
          <div className="flex justify-between text-base font-black text-[#065F46]"><span>{t('अंतिम दाम (Pay)', 'Final Price')}</span><span className="font-mono-num">{formatINR(finalPrice)}</span></div>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
          <div className="text-xs font-black text-amber-900">{t('प्रतिशत / रिजल्ट मार्क्स (%)', 'Marks / Percentage (%)')}</div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" value={partVal} onChange={(e) => setPartVal(e.target.value)} placeholder={t('प्राप्तांक', 'Obtained')} className="h-10 px-3 rounded-xl border border-amber-300 bg-white text-xs font-mono-num font-bold" />
            <input type="number" min="1" value={wholeVal} onChange={(e) => setWholeVal(e.target.value)} placeholder={t('कुल अंक', 'Total')} className="h-10 px-3 rounded-xl border border-amber-300 bg-white text-xs font-mono-num font-bold" />
          </div>
          <div className="text-center pt-1">
            <div className="font-mono-num text-3xl font-black text-amber-800">{marksPct.toFixed(2)}%</div>
            <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'Percentage Result', text: `${partVal} / ${wholeVal} = ${marksPct.toFixed(2)}%`, onToast })} className="mt-2 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
              <Share2 className="w-3 h-3" /> {t('शेयर', 'Share')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================= 3. SIMPLE & COMPOUND INTEREST ========================= */
export function SimpleCompoundInterestTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [principal, setPrincipal] = useState('50000');
  const [rate, setRate] = useState('2');
  const [rateUnit, setRateUnit] = useState<'monthly' | 'yearly'>('monthly');
  const [months, setMonths] = useState('12');

  const p = Math.max(0, Number(principal) || 0);
  const r = Math.max(0, Number(rate) || 0);
  const m = Math.max(0, Number(months) || 0);

  const annualRate = rateUnit === 'monthly' ? r * 12 : r;
  const years = m / 12;
  const simpleInterest = (p * annualRate * years) / 100;
  const compoundTotal = p * Math.pow(1 + annualRate / 100, years);
  const compoundInterest = Math.max(0, compoundTotal - p);

  const handleDownload = async () => {
    const blob = await renderSummaryCardPng({
      badge: 'INTEREST CALCULATOR (ब्याज हिसाब)',
      title: 'Simple & Compound Interest',
      rows: [
        { label: 'Principal (मूलधन)', value: formatINR(p) },
        { label: 'Rate (दर)', value: rateUnit === 'monthly' ? `${r}% / month (सैकड़ा)` : `${r}% / year` },
        { label: 'Duration (समय)', value: `${m} Months` },
        { label: 'Simple Interest (सादा ब्याज)', value: formatINR(simpleInterest) },
        { label: 'Simple Total (कुल)', value: formatINR(p + simpleInterest), highlight: true },
        { label: 'Compound Interest (चक्रवृद्धि)', value: formatINR(compoundInterest) },
        { label: 'Compound Total (कुल)', value: formatINR(compoundTotal), highlight: true },
      ],
    });
    downloadBlob(blob, 'interest-calculation.png');
    onToast(t('ब्याज हिसाब कार्ड डाउनलोड हो गया!', 'Interest card downloaded free!'));
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div>
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('सादा व चक्रवृद्धि ब्याज (रुपया सैकड़ा / सालाना)', 'Simple & Compound Interest Calculator')}
        </h3>
        <p className="text-xs text-slate-600">{t('गांव/बाज़ार का मासिक सैकड़ा ब्याज (% महीना) और बैंक का सालाना ब्याज दोनों 1 सेकंड में गिनें।', 'Calculate Indian monthly (%) or annual bank interest instantly.')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="text-xs font-bold space-y-1"><span>{t('मूलधन ₹', 'Principal ₹')}</span><input type="number" min="0" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono-num" /></label>
        <label className="text-xs font-bold space-y-1"><span>{t('दर (%)', 'Rate (%)')}</span><input type="number" min="0" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono-num" /></label>
        <label className="text-xs font-bold space-y-1">
          <span>{t('दर प्रकार', 'Rate Type')}</span>
          <select value={rateUnit} onChange={(e) => setRateUnit(e.target.value as 'monthly' | 'yearly')} className="w-full h-10 px-2 rounded-xl border border-slate-300 bg-white font-bold">
            <option value="monthly">{t('% प्रति माह (सैकड़ा)', '% Per Month')}</option>
            <option value="yearly">{t('% प्रति वर्ष (सालाना)', '% Per Year')}</option>
          </select>
        </label>
        <label className="text-xs font-bold space-y-1"><span>{t('समय (महीने)', 'Time (Months)')}</span><input type="number" min="0" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono-num" /></label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1">
          <div className="font-black text-[#065F46]">{t('सादा ब्याज (Simple Interest)', 'Simple Interest')}</div>
          <div className="flex justify-between"><span>{t('ब्याज:', 'Interest:')}</span><strong className="font-mono-num">{formatINR(simpleInterest)}</strong></div>
          <div className="flex justify-between text-base font-black text-[#047857]"><span>{t('कुल:', 'Total:')}</span><span className="font-mono-num">{formatINR(p + simpleInterest)}</span></div>
        </div>
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1">
          <div className="font-black text-slate-800">{t('चक्रवृद्धि ब्याज (Compound)', 'Compound Interest')}</div>
          <div className="flex justify-between"><span>{t('ब्याज:', 'Interest:')}</span><strong className="font-mono-num">{formatINR(compoundInterest)}</strong></div>
          <div className="flex justify-between text-base font-black text-slate-900"><span>{t('कुल:', 'Total:')}</span><span className="font-mono-num">{formatINR(compoundTotal)}</span></div>
        </div>
      </div>

      <button type="button" onClick={() => void handleDownload()} className="w-full min-h-[44px] rounded-xl bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
        <Download className="w-4 h-4" /> {t('ब्याज कार्ड डाउनलोड करें (Free)', 'Download Interest Card')}
      </button>
    </div>
  );
}

/* ========================= 4. CASH & NOTE COUNTER ========================= */
const DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export function CashNoteCounterTool({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [counts, setCounts] = useState<Record<number, string>>({});

  const totals = useMemo(() => {
    let notes = 0;
    let sum = 0;
    for (const d of DENOMINATIONS) {
      const c = Math.max(0, Math.floor(Number(counts[d]) || 0));
      notes += c;
      sum += d * c;
    }
    return { notes, sum };
  }, [counts]);

  const summaryLines = DENOMINATIONS.filter((d) => Number(counts[d]) > 0)
    .map((d) => `₹${d} × ${counts[d]} = ${formatINR(d * Number(counts[d]))}`)
    .join('\n');

  const handleCopy = async () => {
    const txt = `Cash Counter Slip\n${summaryLines}\nTotal Notes/Coins: ${totals.notes}\nGrand Total: ${formatINR(totals.sum)}`;
    try {
      await navigator.clipboard.writeText(txt);
      onToast(t('कैश पर्ची कॉपी हो गई!', 'Cash slip copied!'));
    } catch {
      onToast(formatINR(totals.sum));
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Banknote className="w-5 h-5 text-[#047857]" />
          <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
            {t('नोट / गल्ला कैश काउंटर', 'Cash & Note Counter')}
          </h3>
        </div>
        <button type="button" onClick={() => setCounts({})} className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer">
          {t('रीसेट', 'Reset')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {DENOMINATIONS.map((d) => {
          const c = Math.max(0, Math.floor(Number(counts[d]) || 0));
          return (
            <div key={d} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="w-12 text-xs font-black font-mono-num text-[#065F46]">₹{d}</span>
              <span className="text-slate-400 text-xs">×</span>
              <input
                type="number"
                min="0"
                value={counts[d] ?? ''}
                onChange={(e) => setCounts((prev) => ({ ...prev, [d]: e.target.value }))}
                placeholder="0"
                className="w-20 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num text-center"
              />
              <span className="flex-1 text-right font-mono-num text-xs font-bold text-slate-900 truncate">
                {formatINR(d * c)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold text-[#065F46]">
            {t(`कुल नोट / सिक्के: ${totals.notes}`, `Total Notes / Coins: ${totals.notes}`)}
          </div>
          <div className="font-mono-num text-3xl font-black text-[#047857]">
            {formatINR(totals.sum)}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void handleCopy()} className="min-h-[42px] px-4 rounded-xl bg-white border border-emerald-300 text-[#065F46] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <Copy className="w-4 h-4" /> {t('कॉपी', 'Copy')}
          </button>
          <button type="button" onClick={() => void shareTextOrWhatsApp({ title: 'Cash Count Slip', text: `Cash Total: ${formatINR(totals.sum)} (${totals.notes} notes/coins)\n${summaryLines}`, onToast })} className="min-h-[42px] px-4 rounded-xl bg-[#0F172A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <Share2 className="w-4 h-4" /> {t('शेयर', 'Share')}
          </button>
        </div>
      </div>
    </div>
  );
}
