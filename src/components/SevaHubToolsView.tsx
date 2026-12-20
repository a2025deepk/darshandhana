import { useMemo, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calculator,
  Calendar,
  CalendarClock,
  CheckCircle2,
  FileImage,
  FileSignature,
  FileText,
  Flame,
  Grid,
  HeartPulse,
  Image as ImageIcon,
  KeyRound,
  Percent,
  QrCode,
  Receipt,
  ReceiptText,
  Ruler,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  TrendingUp,
  Trophy,
  Type,
  Wrench,
} from 'lucide-react';
import { useAppLanguage } from '../context/LanguageContext';
import {
  AgeCalculatorTool,
  BmiHealthTool,
  DateDifferenceTool,
  LetterApplicationTool,
  NumberToWordsTool,
  PasswordGeneratorTool,
  StopwatchTimerTool,
  UnitLandConverterTool,
  WordTextTools,
} from './tools/ExtraDailyAndStudyTools';
import {
  CustomQrCodeTool,
  ImageToPdfTool,
  PassportPhotoSheetTool,
  PaymentReceiptTool,
  PhotoFilterCropTool,
} from './tools/ExtraImageAndQrTools';
import {
  CashNoteCounterTool,
  DiscountPercentageTool,
  SimpleCompoundInterestTool,
  SipFdRdTool,
} from './tools/ExtraMoneyTools';
import { AlarmClockView } from './tools/AlarmClockView';
import { AlarmPresetSelection, BhajanBhaktiView } from './tools/BhajanBhaktiView';
import { FreeMultiToolHub } from './tools/FreeMultiToolHub';
import { GstInvoiceBuilder } from './tools/GstInvoiceBuilder';
import { QuizMockTestView } from './tools/QuizMockTestView';

type ToolSectionId = 'all' | 'bhakti' | 'photo' | 'shop' | 'money' | 'study' | 'daily';

type ToolId =
  | 'bhajan'
  | 'alarm'
  | 'resizer'
  | 'passport'
  | 'imgpdf'
  | 'filtercrop'
  | 'gstbill'
  | 'upiqr'
  | 'customqr'
  | 'receipt'
  | 'emigst'
  | 'sipfdrd'
  | 'discount'
  | 'interest'
  | 'cashcounter'
  | 'resume'
  | 'quiz'
  | 'age'
  | 'letter'
  | 'numwords'
  | 'converter'
  | 'wordcount'
  | 'password'
  | 'datediff'
  | 'bmi'
  | 'stopwatch';

interface ToolMeta {
  id: ToolId;
  section: Exclude<ToolSectionId, 'all'>;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  tagHi: string;
  tagEn: string;
  icon: typeof Wrench;
}

const SECTIONS: Array<{
  id: ToolSectionId;
  hi: string;
  en: string;
}> = [
  { id: 'all', hi: 'सभी 26 टूल्स', en: 'All 26 Tools' },
  { id: 'bhakti', hi: 'भक्ति व अलार्म', en: 'Bhakti & Alarm' },
  { id: 'photo', hi: 'फोटो व PDF', en: 'Photo & PDF' },
  { id: 'shop', hi: 'दुकान, बिल व QR', en: 'Shop, Bill & QR' },
  { id: 'money', hi: 'पैसा व हिसाब', en: 'Money & Math' },
  { id: 'study', hi: 'नौकरी व पढ़ाई', en: 'Job & Study' },
  { id: 'daily', hi: 'दैनिक उपयोगी', en: 'Daily Utility' },
];

const TOOLS_CATALOG: ToolMeta[] = [
  // Section 0: Bhakti & Alarm Clock (No Download / No Share)
  {
    id: 'bhajan',
    section: 'bhakti',
    nameHi: 'भजन, आरती, चालीसा व जाप माला',
    nameEn: 'Bhajan, Aarti, Chalisa & Mala',
    descHi: 'बिना कॉपीराइट भक्ति ध्वनि (घंटी, शंख, बांसुरी, ॐ, तानपुरा) व 108 माला',
    descEn: 'Copyright-free devotional tones, 108 Jaap Mala & public-domain verses',
    tagHi: 'भक्ति',
    tagEn: 'Bhakti',
    icon: Flame,
  },
  {
    id: 'alarm',
    section: 'bhakti',
    nameHi: 'भक्ति अलार्म घड़ी (Alarm Clock)',
    nameEn: 'Bhakti Alarm Clock',
    descHi: 'लाइव घड़ी — शंख, घंटी, बांसुरी, आरती धुन व मंत्र के साथ अलार्म लगाएं',
    descEn: 'Live analog & digital clock using all Bhakti sounds as alarm ringtones',
    tagHi: 'अलार्म',
    tagEn: 'Alarm',
    icon: AlarmClock,
  },

  // Section 1: Photo & PDF Tools
  {
    id: 'resizer',
    section: 'photo',
    nameHi: 'फोटो रिसाइज़र व कंप्रेसर',
    nameEn: 'Photo Resizer & Compressor',
    descHi: 'SSC/फॉर्म के लिए 20KB, 50KB, HD साइज बनाएं',
    descEn: 'Shrink photos to 20KB, 50KB or HD offline',
    tagHi: 'फ्री डाउनलोड',
    tagEn: 'Free JPG/PNG',
    icon: ImageIcon,
  },
  {
    id: 'passport',
    section: 'photo',
    nameHi: 'पासपोर्ट साइज़ फोटो शीट',
    nameEn: 'Passport Photo Sheet Maker',
    descHi: '1 फोटो से 6, 8 या 12 कॉपी की प्रिंट शीट',
    descEn: 'Make 6, 8 or 12 copy printable sheet',
    tagHi: 'प्रिंट रेडी',
    tagEn: 'Print Ready',
    icon: Grid,
  },
  {
    id: 'imgpdf',
    section: 'photo',
    nameHi: 'फोटो से PDF मेकर',
    nameEn: 'Images to PDF Converter',
    descHi: '1 से 15 फोटो जोड़कर 1 PDF सेव करें',
    descEn: 'Combine up to 15 photos into 1 PDF',
    tagHi: 'Save PDF',
    tagEn: 'Save PDF',
    icon: FileImage,
  },
  {
    id: 'filtercrop',
    section: 'photo',
    nameHi: 'फोटो रोटेट, क्रॉप व फ़िल्टर',
    nameEn: 'Photo Rotate, Crop & Filter',
    descHi: '1:1 स्क्वायर क्रॉप, घुमाएं, B&W व ब्राइटनेस',
    descEn: 'Square crop, rotate, flip, B&W & brightness',
    tagHi: 'एडिटर',
    tagEn: 'Editor',
    icon: SlidersHorizontal,
  },

  // Section 2: Shop, Bill & QR Tools
  {
    id: 'gstbill',
    section: 'shop',
    nameHi: 'दुकान बिल / GST इनवॉइस',
    nameEn: 'Shop Bill / GST Invoice',
    descHi: 'पक्का GST बिल, UPI QR, PDF प्रिंट व WhatsApp शेयर',
    descEn: 'GST bill with CGST/SGST, UPI QR & PDF print',
    tagHi: 'पक्का बिल',
    tagEn: 'GST Bill',
    icon: Receipt,
  },
  {
    id: 'upiqr',
    section: 'shop',
    nameHi: 'UPI पेमेंट QR कोड',
    nameEn: 'UPI Payment QR Generator',
    descHi: 'GPay, PhonePe, Paytm, BHIM के लिए QR कार्ड',
    descEn: 'Offline scannable UPI QR payment card',
    tagHi: 'स्कैन & पे',
    tagEn: 'Scan & Pay',
    icon: QrCode,
  },
  {
    id: 'customqr',
    section: 'shop',
    nameHi: 'कस्टम QR कोड (Link/WiFi)',
    nameEn: 'Custom QR (URL/WiFi/Text)',
    descHi: 'वेबसाइट, WiFi पासवर्ड, WhatsApp या टेक्स्ट QR',
    descEn: 'QR code for website, WiFi, WhatsApp or text',
    tagHi: 'फ्री QR',
    tagEn: 'Free QR',
    icon: QrCode,
  },
  {
    id: 'receipt',
    section: 'shop',
    nameHi: 'किराया व पेमेंट रसीद मेकर',
    nameEn: 'Rent & Payment Receipt',
    descHi: 'रेंट स्लिप व पेमेंट रसीद PNG / PDF प्रिंट',
    descEn: 'Generate printable rent & payment slips',
    tagHi: 'रसीद',
    tagEn: 'Receipt',
    icon: ReceiptText,
  },

  // Section 3: Money, Loan & Math Calculators
  {
    id: 'emigst',
    section: 'money',
    nameHi: 'लोन EMI और GST कैलकुलेटर',
    nameEn: 'Loan EMI & GST Calculator',
    descHi: 'मासिक किस्त, कुल ब्याज और GST तोड़कर देखें',
    descEn: 'Exact monthly EMI, interest & GST split',
    tagHi: 'हिसाब कार्ड',
    tagEn: 'PNG Card',
    icon: Calculator,
  },
  {
    id: 'sipfdrd',
    section: 'money',
    nameHi: 'SIP / FD / RD बचत कैलकुलेटर',
    nameEn: 'SIP / FD / RD Calculator',
    descHi: 'बैंक FD, RD और म्यूचुअल फंड SIP लाभ जानें',
    descEn: 'Calculate SIP, FD & RD maturity returns',
    tagHi: 'बचत',
    tagEn: 'Savings',
    icon: TrendingUp,
  },
  {
    id: 'discount',
    section: 'money',
    nameHi: 'डिस्काउंट व प्रतिशत (%)',
    nameEn: 'Discount & Percentage Calc',
    descHi: 'शॉपिंग छूट व परीक्षा रिजल्ट प्रतिशत निकालें',
    descEn: 'Shopping % off & exam marks percentage',
    tagHi: 'छूट / %',
    tagEn: 'Discount',
    icon: Percent,
  },
  {
    id: 'interest',
    section: 'money',
    nameHi: 'सादा व चक्रवृद्धि ब्याज (सैकड़ा)',
    nameEn: 'Simple & Compound Interest',
    descHi: 'रुपया सैकड़ा (% माह) और बैंक सालाना ब्याज',
    descEn: 'Monthly Indian rate or yearly bank interest',
    tagHi: 'ब्याज',
    tagEn: 'Interest',
    icon: Calculator,
  },
  {
    id: 'cashcounter',
    section: 'money',
    nameHi: 'नोट / गल्ला कैश काउंटर',
    nameEn: 'Cash & Note Counter',
    descHi: '₹500 से ₹1 तक सभी नोट व सिक्के तुरंत गिनें',
    descEn: 'Count ₹500 to ₹1 notes & coins instantly',
    tagHi: 'कैश पर्ची',
    tagEn: 'Cash Slip',
    icon: Banknote,
  },

  // Section 4: Job, Study & Documents
  {
    id: 'resume',
    section: 'study',
    nameHi: 'प्रिंटेड रिज्यूमे / बायोडाटा',
    nameEn: 'Resume & Biodata Builder',
    descHi: 'साफ़-सुथरा रिज्यूमे PNG / PDF तुरंत डाउनलोड',
    descEn: 'Clean printable Resume PNG & PDF maker',
    tagHi: 'जॉब',
    tagEn: 'Job Ready',
    icon: FileText,
  },
  {
    id: 'quiz',
    section: 'study',
    nameHi: 'SSC · रेलवे · GK क्विज़ टेस्ट',
    nameEn: 'SSC / Railway / GK Quiz',
    descHi: '30s टाइमर, व्याख्या व स्कोरकार्ड शेयर',
    descEn: 'Timed bilingual test with scorecard share',
    tagHi: 'मॉक टेस्ट',
    tagEn: 'Mock Test',
    icon: Trophy,
  },
  {
    id: 'age',
    section: 'study',
    nameHi: 'सटीक उम्र कैलकुलेटर',
    nameEn: 'Exact Age Calculator',
    descHi: 'साल, महीने, दिन व अगला जन्मदिन गिनती',
    descEn: 'Years, months, days & next birthday countdown',
    tagHi: 'उम्र कार्ड',
    tagEn: 'Age Card',
    icon: Calendar,
  },
  {
    id: 'letter',
    section: 'study',
    nameHi: 'छुट्टी व बैंक आवेदन पत्र',
    nameEn: 'Leave & Bank Letter Maker',
    descHi: 'स्कूल, ऑफिस व बैंक KYC हिंदी/अंग्रेज़ी पत्र',
    descEn: 'Ready Hindi & English application templates',
    tagHi: 'प्रिंट PDF',
    tagEn: 'Print PDF',
    icon: FileSignature,
  },
  {
    id: 'numwords',
    section: 'study',
    nameHi: 'अंक से शब्द (चेक हेल्प)',
    nameEn: 'Number to Words (Cheque)',
    descHi: 'रकम को लाख/करोड़ शब्दों में तुरंत बदलें',
    descEn: 'Convert rupee numbers to Indian Lakh/Crore words',
    tagHi: 'बैंक चेक',
    tagEn: 'Cheque',
    icon: FileText,
  },

  // Section 5: Daily Utility & Health
  {
    id: 'converter',
    section: 'daily',
    nameHi: 'यूनिट व ज़मीन माप (बीघा/कट्ठा)',
    nameEn: 'Unit & Land Area Converter',
    descHi: 'डिसमिल, कट्ठा, बीघा, एकड़, लंबाई, वज़न व तापमान',
    descEn: 'Decimal, Katha, Bigha, Acre, length, weight & temp',
    tagHi: 'ज़मीन माप',
    tagEn: 'Land Calc',
    icon: Ruler,
  },
  {
    id: 'wordcount',
    section: 'daily',
    nameHi: 'शब्द काउंट व टेक्स्ट केस',
    nameEn: 'Word Counter & Text Tools',
    descHi: 'शब्द/अक्षर गिनें, UPPER/lower और .TXT सेव',
    descEn: 'Count words/chars, change case & download .txt',
    tagHi: 'टेक्स्ट',
    tagEn: 'Text Tool',
    icon: Type,
  },
  {
    id: 'password',
    section: 'daily',
    nameHi: 'स्ट्रांग पासवर्ड जेनरेटर',
    nameEn: 'Strong Password Generator',
    descHi: 'सुरक्षित ऑफलाइन पासवर्ड 1 क्लिक में बनाएं',
    descEn: 'Generate secure random passwords offline',
    tagHi: 'सुरक्षा',
    tagEn: 'Security',
    icon: KeyRound,
  },
  {
    id: 'datediff',
    section: 'daily',
    nameHi: 'तारीख अंतर (दिन गिनती)',
    nameEn: 'Date Difference Counter',
    descHi: 'दो तारीखों के बीच दिन, हफ्ते और महीने गिनें',
    descEn: 'Count days, weeks & months between two dates',
    tagHi: 'कैलेंडर',
    tagEn: 'Calendar',
    icon: CalendarClock,
  },
  {
    id: 'bmi',
    section: 'daily',
    nameHi: 'BMI स्वास्थ्य व सही वज़न',
    nameEn: 'BMI Health Calculator',
    descHi: 'लंबाई व वज़न से BMI रिपोर्ट कार्ड डाउनलोड',
    descEn: 'BMI score, ideal weight & free PNG card',
    tagHi: 'स्वास्थ्य',
    tagEn: 'Health',
    icon: HeartPulse,
  },
  {
    id: 'stopwatch',
    section: 'daily',
    nameHi: 'स्टॉपवॉच व लैप टाइमर',
    nameEn: 'Stopwatch & Lap Timer',
    descHi: 'पढ़ाई, दौड़ या काम के लिए सटीक स्टॉपवॉच',
    descEn: 'Precision stopwatch with lap recording',
    tagHi: 'टाइमर',
    tagEn: 'Timer',
    icon: Timer,
  },
];

interface SevaHubToolsViewProps {
  onToast: (msg: string) => void;
}

export function SevaHubToolsView({ onToast }: SevaHubToolsViewProps) {
  const { lang, setLang, t } = useAppLanguage();
  const [selectedSection, setSelectedSection] = useState<ToolSectionId>('all');
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [alarmPreset, setAlarmPreset] = useState<AlarmPresetSelection | undefined>(undefined);

  const activeMeta = TOOLS_CATALOG.find((x) => x.id === activeTool) ?? null;

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS_CATALOG.filter((tool) => {
      if (selectedSection !== 'all' && tool.section !== selectedSection) return false;
      if (!q) return true;
      return (
        tool.nameHi.toLowerCase().includes(q) ||
        tool.nameEn.toLowerCase().includes(q) ||
        tool.descHi.toLowerCase().includes(q) ||
        tool.descEn.toLowerCase().includes(q) ||
        tool.tagEn.toLowerCase().includes(q) ||
        tool.tagHi.toLowerCase().includes(q)
      );
    });
  }, [selectedSection, search]);

  const groupedSections = useMemo(() => {
    const activeSections = SECTIONS.filter((s) => s.id !== 'all');
    return activeSections
      .map((sec) => ({
        ...sec,
        tools: filteredTools.filter((tool) => tool.section === sec.id),
      }))
      .filter((g) => g.tools.length > 0);
  }, [filteredTools]);

  const openTool = (id: ToolId) => {
    setActiveTool(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-6 pb-28 pt-2 space-y-5">
      {/* Header: Brand + No-Login Free Promise + 3-Way Language Switch */}
      <div className="rounded-3xl bg-white border border-emerald-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#065F46] text-white flex items-center justify-center shadow-sm shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-black text-[#0F172A] leading-tight">
                {t('सेवाहब — 26 फ्री पब्लिक टूल्स', 'SevaHub — 26 Free Public Tools')}
              </h1>
              <p className="text-[11px] sm:text-xs font-bold text-[#047857]">
                {t(
                  'बिना लॉगिन • बिना साइनअप • 0 KB स्टोरेज • 100% कॉपीराइट-फ्री • भजन व अलार्म घड़ी सहित',
                  'No Login • No Signup • 0 KB Storage • Copyright-Free • Includes Bhajan & Alarm Clock'
                )}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center rounded-xl bg-emerald-50 border border-emerald-200 p-1 gap-0.5 shrink-0">
            {(
              [
                { id: 'dual', label: 'Dual (हिं+EN)' },
                { id: 'hi', label: 'हिंदी' },
                { id: 'en', label: 'English' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLang(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                  lang === opt.id
                    ? 'bg-[#065F46] text-white shadow-xs'
                    : 'text-[#065F46] hover:bg-emerald-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Tool Breadcrumb OR Search + Section Filters */}
        {activeTool && activeMeta ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveTool(null)}
              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#065F46] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('सभी 26 टूल्स पर वापस जाएं', 'Back to All 26 Tools')}</span>
            </button>
            <div className="text-xs font-black text-slate-700">
              {t(activeMeta.nameHi, activeMeta.nameEn)}
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'कोई भी टूल खोजें... (जैसे: Bhajan, Alarm, GST, QR, Passport, Bigha, Age, EMI, Resume)',
                  'Search any tool... (e.g. Bhajan, Alarm, GST, QR, Passport, Bigha, Age, EMI, Resume)'
                )}
                className="w-full h-11 pl-10 pr-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#047857]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {SECTIONS.map((sec) => {
                const active = selectedSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSection(sec.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                      active
                        ? 'bg-[#047857] text-white border-[#047857] shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {t(sec.hi, sec.en)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* =========================== ACTIVE TOOL RENDERER =========================== */}
      {activeTool === 'bhajan' && (
        <BhajanBhaktiView
          onUseAsAlarmSound={(preset) => {
            setAlarmPreset(preset);
            openTool('alarm');
            onToast(
              preset.audioTitle
                ? t(`"${preset.audioTitle}" अलार्म में चुना गया!`, `"${preset.audioTitle}" set in Alarm Clock!`)
                : t('भक्ति ध्वनि अलार्म घड़ी में चुन ली गई है!', 'Selected Bhakti sound loaded into Alarm Clock!')
            );
          }}
        />
      )}
      {activeTool === 'alarm' && (
        <AlarmClockView preset={alarmPreset} onToast={onToast} />
      )}
      {activeTool === 'resizer' && <FreeMultiToolHub initialTool="resizer" onToast={onToast} />}
      {activeTool === 'upiqr' && <FreeMultiToolHub initialTool="qr" onToast={onToast} />}
      {activeTool === 'emigst' && <FreeMultiToolHub initialTool="calc" onToast={onToast} />}
      {activeTool === 'resume' && <FreeMultiToolHub initialTool="resume" onToast={onToast} />}
      {activeTool === 'gstbill' && <GstInvoiceBuilder onToast={onToast} />}
      {activeTool === 'quiz' && <QuizMockTestView onToast={onToast} />}
      {activeTool === 'passport' && <PassportPhotoSheetTool onToast={onToast} />}
      {activeTool === 'imgpdf' && <ImageToPdfTool onToast={onToast} />}
      {activeTool === 'filtercrop' && <PhotoFilterCropTool onToast={onToast} />}
      {activeTool === 'customqr' && <CustomQrCodeTool onToast={onToast} />}
      {activeTool === 'receipt' && <PaymentReceiptTool onToast={onToast} />}
      {activeTool === 'sipfdrd' && <SipFdRdTool onToast={onToast} />}
      {activeTool === 'discount' && <DiscountPercentageTool onToast={onToast} />}
      {activeTool === 'interest' && <SimpleCompoundInterestTool onToast={onToast} />}
      {activeTool === 'cashcounter' && <CashNoteCounterTool onToast={onToast} />}
      {activeTool === 'age' && <AgeCalculatorTool onToast={onToast} />}
      {activeTool === 'letter' && <LetterApplicationTool onToast={onToast} />}
      {activeTool === 'numwords' && <NumberToWordsTool onToast={onToast} />}
      {activeTool === 'converter' && <UnitLandConverterTool onToast={onToast} />}
      {activeTool === 'wordcount' && <WordTextTools onToast={onToast} />}
      {activeTool === 'password' && <PasswordGeneratorTool onToast={onToast} />}
      {activeTool === 'datediff' && <DateDifferenceTool onToast={onToast} />}
      {activeTool === 'bmi' && <BmiHealthTool onToast={onToast} />}
      {activeTool === 'stopwatch' && <StopwatchTimerTool />}

      {/* =========================== SECTIONED ALL TOOLS DIRECTORY =========================== */}
      {!activeTool && (
        <div className="space-y-6">
          {groupedSections.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-2">
              <p className="font-display font-bold text-slate-800">
                {t('इस नाम से कोई टूल नहीं मिला', 'No tool matched your search')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedSection('all');
                }}
                className="px-4 py-2 rounded-xl bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
              >
                {t('सभी 26 टूल्स दिखाएं', 'Show All 26 Tools')}
              </button>
            </div>
          ) : (
            groupedSections.map((group) => (
              <section key={group.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
                    {t(group.hi, group.en)}
                  </h2>
                  <span className="text-[11px] font-extrabold text-[#047857] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                    {group.tools.length} {t('टूल्स', 'Tools')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.tools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => openTool(tool.id)}
                        className="text-left rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md p-4 transition flex flex-col justify-between gap-3 cursor-pointer group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="w-10 h-10 rounded-xl bg-emerald-50 group-hover:bg-[#047857] text-[#047857] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                            <Icon className="w-5 h-5" />
                          </span>
                          <span className="text-[10px] font-black text-[#065F46] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg shrink-0">
                            {t(tool.tagHi, tool.tagEn)}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-display text-sm sm:text-base font-black text-[#0F172A] leading-snug">
                            {t(tool.nameHi, tool.nameEn)}
                          </h3>
                          <p className="text-xs text-slate-600 leading-snug">
                            {t(tool.descHi, tool.descEn)}
                          </p>
                        </div>
                        <div className="text-[11px] font-extrabold text-[#047857] inline-flex items-center gap-1">
                          <span>{t('खोलें (No Login)', 'Open Free')}</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}

          {/* Bottom Free & Safe Promise */}
          <section className="rounded-3xl bg-emerald-50 border border-emerald-200 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                hi: 'बिना लॉगिन व बिना साइनअप',
                en: 'No Login & No Signup',
                dHi: 'कोई अकाउंट नहीं बनाना — तुरंत खोलें और काम करें।',
                dEn: 'Zero account required — open and use instantly.',
              },
              {
                hi: '0 KB सर्वर स्टोरेज • कॉपीराइट-फ्री',
                en: '0 KB Storage • Copyright-Free',
                dHi: 'सब कुछ सिर्फ आपके ब्राउज़र में चलता है — डेटा कहीं सेव नहीं होता।',
                dEn: 'Everything stays in your browser; nothing is uploaded.',
              },
              {
                hi: '100% फ्री डाउनलोड व शेयर',
                en: '100% Free Download & Share',
                dHi: 'PNG, JPG, PDF, TXT सब फ्री डाउनलोड और WhatsApp पर शेयर करें।',
                dEn: 'Download PNG, JPG, PDF or TXT and share free.',
              },
            ].map((item) => (
              <div key={item.en} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-black text-[#065F46]">{t(item.hi, item.en)}</div>
                  <p className="text-[11px] text-emerald-950/80 mt-0.5 leading-snug">
                    {t(item.dHi, item.dEn)}
                  </p>
                </div>
              </div>
            ))}
          </section>

          <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#047857]" />
            <span>
              {t(
                '26 उपयोगी पब्लिक टूल्स • हिंदी + English • बिना किसी चार्ज या रजिस्ट्रेशन के',
                '26 useful public tools • Hindi + English • Free forever with no registration'
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
