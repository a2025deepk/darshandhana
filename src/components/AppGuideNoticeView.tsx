import React from 'react';
import {
  BellRing,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Film,
  Flame,
  Home,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Music,
  Newspaper,
  PlusSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAppLanguage } from '../context/LanguageContext';
import darshanLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import vajraLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { TabId } from '../types';

interface AppGuideNoticeViewProps {
  activeUserName: string;
  activeUserEmail: string;
  activeUserRole: 'public' | 'owner';
  loginDateTimeLabel: string;
  onNavigateTab: (tab: TabId) => void;
}

export const AppGuideNoticeView: React.FC<AppGuideNoticeViewProps> = ({
  activeUserName,
  activeUserEmail,
  activeUserRole,
  loginDateTimeLabel,
  onNavigateTab,
}) => {
  const { lang, setLang, t } = useAppLanguage();

  const appsOverview = [
    {
      num: '1',
      tab: 'home' as TabId,
      logo: darshanLogo,
      gradient: 'from-[#881337] via-[#BE123C] to-[#9A3412]',
      titleHi: '1 · दर्शनधना (वीडियो और शॉर्ट्स)',
      titleEn: '1 · DarshanDhana (Videos & Shorts)',
      purposeHi:
        'YouTube जैसा 100% कॉपीराइट-मुक्त वीडियो व शॉर्ट्स प्लेटफॉर्म — फुल वीडियो अपलोड करें, लाइक, सब्सक्राइब, कमेंट करें और संगीत, समाचार, किड्स व वॉलपेपर देखें।',
      purposeEn:
        '100% Copyright-Free Global Video & Shorts Platform — upload original full videos & shorts, like, subscribe, comment, and explore Music, News, Kids & Wallpapers.',
      features: [
        t('ऑरिजिनल वीडियो व शॉर्ट्स अपलोड', 'Upload Original Video & Shorts'),
        t('लाइक · सब्सक्राइब · कमेंट', 'Like · Subscribe · Comment'),
        t('ऑनर Approve / Reject / Delete', 'Owner Approve / Reject / Delete'),
      ],
    },
    {
      num: '2',
      tab: 'samvad' as TabId,
      logo: darshanLogo,
      gradient: 'from-[#065F46] via-[#047857] to-[#0F766E]',
      titleHi: '2 · दर्शनसंवाद (सुरक्षित चैट व कम्युनिटी)',
      titleEn: '2 · DarshanSamvad (Safe Chats & Community)',
      purposeHi:
        'WhatsApp जैसा सुरक्षित कम्युनिटी चैट — बिना फोन नंबर लीक किए सुरक्षित चैट, फोटो, वीडियो, वॉइस नोट्स, 24-घंटे के मोमेंट्स, 60 रॉयल कार्ड्स, प्राइवेट रूम और नोट्स।',
      purposeEn:
        'Safe Community Chat without exposing phone numbers — send original messages, photos, videos, voice notes, 24-Hr Moments, 60 Royal Cards, Secret Rooms & Notes.',
      features: [
        t('लाइव चैट · वीडियो व फोटो मैसेज', 'Live Chat · Video & Photo Messages'),
        t('रिएक्शन (Like) · सर्कल सब्सक्राइब · कमेंट', 'Like Reactions · Circle Subscribe · Comments'),
        t('ऑनर Approve / Reject / Delete', 'Owner Approve / Reject / Delete'),
      ],
    },
    {
      num: '3',
      tab: 'vajrasetu' as TabId,
      logo: vajraLogo,
      gradient: 'from-[#312E81] via-[#4338CA] to-[#9F1239]',
      titleHi: '3 · वज्रसेतु (रॉयल ब्रॉडकास्ट चैनल)',
      titleEn: '3 · VajraSetu (Royal Broadcast Channels)',
      purposeHi:
        'Telegram से अलग और यूनिक भारत का अपना रॉयल ब्रॉडकास्ट ऐप — पब्लिक चैनल बनाएं, सब्सक्राइब करें, ब्रॉडकास्ट वीडियो/पोल पोस्ट करें, कमेंट व लाइक करें और Vault सुरक्षित रखें।',
      purposeEn:
        'India’s unique Royal Broadcast Channel Network — create public channels, subscribe, publish broadcast videos/polls, like & comment, and keep Vault/Cloud clean.',
      features: [
        t('चैनल ID व सब्सक्राइबर ग्रोथ', 'Channel IDs & Subscriber Growth'),
        t('लाइक · सब्सक्राइब · कमेंट ब्रॉडकास्ट', 'Like · Subscribe · Comment Broadcasts'),
        t('ऑनर Approve / Reject / Delete', 'Owner Approve / Reject / Delete'),
      ],
    },
  ];

  const allScreens: Array<{
    tab: TabId;
    appTag: string;
    titleHi: string;
    titleEn: string;
    descHi: string;
    descEn: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      tab: 'home',
      appTag: 'App 1',
      titleHi: 'होम वीडियो फीड',
      titleEn: 'Home Video Feed',
      descHi: 'सभी स्वीकृत वीडियो, लाइक, सब्सक्राइब, कमेंट व तुरंत मॉडरेशन।',
      descEn: 'Approved videos, like, subscribe, comment & inline moderation.',
      icon: <Home className="h-4 w-4" />,
      accent: 'text-rose-700 bg-rose-100',
    },
    {
      tab: 'shorts',
      appTag: 'App 1',
      titleHi: 'दर्शन शॉर्ट्स',
      titleEn: 'Darshan Shorts',
      descHi: 'तेज़ वर्टिकल 9:16 शॉर्ट्स और 1-टैप क्रिएटर सपोर्ट।',
      descEn: 'Vertical 9:16 full-screen Shorts with instant reactions.',
      icon: <Flame className="h-4 w-4" />,
      accent: 'text-orange-700 bg-orange-100',
    },
    {
      tab: 'create',
      appTag: 'App 1',
      titleHi: 'वीडियो / शॉर्ट अपलोड',
      titleEn: 'Upload Video / Short',
      descHi: 'दोहरी भाषा (हिन्दी + English) में कॉपीराइट-मुक्त वीडियो पब्लिश करें।',
      descEn: 'Publish 100% copyright-free original videos in Dual Language.',
      icon: <PlusSquare className="h-4 w-4" />,
      accent: 'text-amber-700 bg-amber-100',
    },
    {
      tab: 'songs',
      appTag: 'App 1',
      titleHi: 'रॉयल संगीत और भजन',
      titleEn: 'Royal Music & Bhakti',
      descHi: 'कॉपीराइट-मुक्त बांसुरी, लोकगीत, लोफी और भक्ति संगीत।',
      descEn: 'Royalty-free Flute, Folk, Lo-Fi and Devotional tracks.',
      icon: <Music className="h-4 w-4" />,
      accent: 'text-pink-700 bg-pink-100',
    },
    {
      tab: 'news',
      appTag: 'App 1',
      titleHi: 'लाइव न्यूज़ व वेदर',
      titleEn: 'Live News & Weather',
      descHi: 'झारखंड, भारत और दुनिया की ताज़ा खबरें व शहर का मौसम।',
      descEn: 'Jharkhand, India & Global headlines plus local weather.',
      icon: <Newspaper className="h-4 w-4" />,
      accent: 'text-sky-700 bg-sky-100',
    },
    {
      tab: 'kids',
      appTag: 'App 1',
      titleHi: 'किड्स सुरक्षित कॉर्नर',
      titleEn: 'Kids Safe Corner',
      descHi: 'बच्चों के लिए सुरक्षित कहानियाँ, ज्ञान और क्रिएटिव वीडियो।',
      descEn: 'Safe educational stories & creative learning for kids.',
      icon: <Sparkles className="h-4 w-4" />,
      accent: 'text-lime-700 bg-lime-100',
    },
    {
      tab: 'wallpapers',
      appTag: 'App 1',
      titleHi: 'रॉयल वॉलपेपर्स',
      titleEn: 'Royal Wallpapers',
      descHi: 'कॉपीराइट-मुक्त HD वॉलपेपर और कलाकृतियाँ डाउनलोड करें।',
      descEn: 'Download copyright-free HD royal artworks & wallpapers.',
      icon: <ImageIcon className="h-4 w-4" />,
      accent: 'text-purple-700 bg-purple-100',
    },
    {
      tab: 'shop',
      appTag: 'App 1',
      titleHi: 'लोकल दुकान और ऑफर',
      titleEn: 'Local Shop & Deals',
      descHi: 'सत्यापित स्थानीय दुकानों के ऑफर्स और कूपन।',
      descEn: 'Verified local business listings and community deals.',
      icon: <Store className="h-4 w-4" />,
      accent: 'text-amber-800 bg-amber-100',
    },
    {
      tab: 'samvad',
      appTag: 'App 2',
      titleHi: '2 · दर्शनसंवाद (चैट + मोमेंट्स + कार्ड्स)',
      titleEn: '2 · DarshanSamvad Hub',
      descHi: 'कॉन्टेक्ट सेव, सुरक्षित चैट, अपडेट्स, मोमेंट्स, 60 कार्ड्स व रूम।',
      descEn: 'Save contacts, Safe Chat, Updates, Moments, 60 Cards & Rooms.',
      icon: <MessageSquare className="h-4 w-4" />,
      accent: 'text-emerald-700 bg-emerald-100',
    },
    {
      tab: 'vajrasetu',
      appTag: 'App 3',
      titleHi: '3 · वज्रसेतु (चैनल + वॉल्ट + क्लाउड)',
      titleEn: '3 · VajraSetu Channels',
      descHi: 'पब्लिक ब्रॉडकास्ट चैनल, वीडियो पोस्ट, पोल, कमेंट व सब्सक्राइब।',
      descEn: 'Broadcast Channels, Videos, Polls, Comments & Subscriptions.',
      icon: <Radio className="h-4 w-4" />,
      accent: 'text-indigo-700 bg-indigo-100',
    },
    {
      tab: 'notifications',
      appTag: 'System',
      titleHi: 'नोटिफिकेशन शेड (All 3 Apps)',
      titleEn: 'Notification Shade',
      descHi: 'तीनों ऐप्स की हर गतिविधि (Like/Subscribe/Comment/Upload/Chat) का अलर्ट।',
      descEn: 'Live stacked alerts for every action across all 3 apps.',
      icon: <BellRing className="h-4 w-4" />,
      accent: 'text-rose-700 bg-rose-100',
    },
    {
      tab: 'profile',
      appTag: 'Account',
      titleHi: 'मेरा चैनल और प्रोफाइल',
      titleEn: 'My Channel & Profile',
      descHi: 'लॉगिन समय, मेरी चैनल ID, अपलोड किए वीडियो और सेव कॉपी।',
      descEn: 'Login timestamp, Channel ID, uploaded videos & account controls.',
      icon: <UserCheck className="h-4 w-4" />,
      accent: 'text-teal-700 bg-teal-100',
    },
    {
      tab: 'owner',
      appTag: 'Owner',
      titleHi: 'ऑनर पैनल (1 · 2 · 3 टेलीमेट्री)',
      titleEn: 'Owner Panel (1 · 2 · 3 Telemetry)',
      descHi: 'हर यूज़र का Email, लॉगिन डेट/टाइम, लाइव गतिविधि व मॉडरेशन बटन।',
      descEn: 'Live user Email, Login Date/Time, Permissions & Moderation controls.',
      icon: <Crown className="h-4 w-4" />,
      accent: 'text-amber-900 bg-amber-200',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 pb-28 pt-2 space-y-5">
      {/* Top Global Public Notice Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#4C0519] via-[#7A0B2B] to-[#065F46] p-5 sm:p-6 text-white shadow-xl border border-amber-300/40">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-300/20 px-3 py-1 text-[11px] font-black text-amber-200 border border-amber-300/40">
              <BookOpenCheck className="h-3.5 w-3.5" />
              <span>{t('पब्लिक नोटिस व गाइड · सब कुछ साफ़-साफ़', 'Public Notice & Guide · Transparent World Access')}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-black leading-tight">
              {t(
                'भारत का रॉयल 3-इन-1 ग्लोबल सुपर ऐप — हर ऐप, हर स्क्रीन और हर नियम की पूरी जानकारी',
                'India’s Royal 3-in-1 Global Super App — Complete Guide to Every App, Screen & Rule'
              )}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-rose-100 leading-relaxed">
              {t(
                'कोई भी फीचर या स्क्रीन छिपी नहीं है। नीचे तीनों ऐप्स की जानकारी, हर स्क्रीन का सीधा लिंक, आपका लॉगिन टाइम और Do’s / Don’ts नियम साफ़ दिए गए हैं।',
                'Nothing is hidden. Below you can see all 3 Apps clearly, jump to any screen in 1 tap, verify your exact Login Date/Time, and read Do’s & Don’ts.'
              )}
            </p>
          </div>

          {/* 3-Way Global Language Switcher */}
          <div className="rounded-2xl bg-black/30 p-2 border border-white/15 shrink-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-200 mb-1.5 text-center">
              {t('भाषा चुनें', 'Language Mode')}
            </p>
            <div className="inline-flex gap-1">
              {(['dual', 'hi', 'en'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLang(mode)}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-black transition ${
                    lang === mode
                      ? 'bg-amber-300 text-[#1A0208] shadow'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {mode === 'dual' ? 'Dual (हि+EN)' : mode === 'hi' ? 'हिंदी' : 'English'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Signed-in Member Passport (Date, Time & Active Permissions) */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-2xl bg-black/30 p-3.5 border border-white/15 text-xs">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-amber-200 uppercase">
                {t('लॉगिन अकाउंट', 'Signed-in Account')}
              </p>
              <p className="font-black truncate">
                {activeUserName} · {activeUserRole === 'owner' ? 'OWNER' : 'PUBLIC'}
              </p>
              <p className="text-[11px] text-white/75 truncate">{activeUserEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-amber-200 uppercase">
                {t('लॉगिन तारीख व समय', 'Login Date & Time')}
              </p>
              <p className="font-black text-white">{loginDateTimeLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-300 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-amber-200 uppercase">
                {t('अनुमति स्थिति', 'Active Permissions')}
              </p>
              <p className="text-[11px] font-bold text-emerald-200">
                {t(
                  'वीडियो अपलोड · चैट · चैनल · लाइक/सब्सक्राइब/कमेंट ✓',
                  'Upload · Chat · Channel · Like/Subscribe/Comment ✓'
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Public Notice for Each of the 3 Apps */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-[#9F1239]" />
          <h2 className="font-display text-lg font-black text-[#4C0519]">
            {t('तीनों ऐप्स का पब्लिक नोटिस (कौन सा ऐप किस काम का है)', 'Public Notice: Purpose of Each App (1 · 2 · 3)')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {appsOverview.map((app) => (
            <div
              key={app.num}
              className="rounded-3xl bg-white border border-rose-200 shadow-sm overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className={`bg-gradient-to-r ${app.gradient} p-4 text-white flex items-center gap-3`}>
                  <img
                    src={app.logo}
                    alt={app.titleEn}
                    className="h-11 w-11 rounded-2xl object-cover ring-2 ring-amber-300/70 shrink-0"
                  />
                  <h3 className="font-display text-sm font-black leading-snug">
                    {t(app.titleHi, app.titleEn)}
                  </h3>
                </div>
                <div className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#4C0519] leading-relaxed">
                    {t(app.purposeHi, app.purposeEn)}
                  </p>
                  <ul className="space-y-1.5">
                    {app.features.map((feat, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="px-4 pb-4">
                <button
                  type="button"
                  onClick={() => onNavigateTab(app.tab)}
                  className="w-full rounded-xl bg-[#4C0519] py-2.5 text-xs font-black text-white hover:bg-[#3A0413] transition"
                >
                  {t(`ऐप ${app.num} खोलें`, `Open App ${app.num}`)} →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Clear Do's & Don'ts Rules Charter */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-200 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <h3 className="font-display text-base font-black">
              {t('क्या करना है — अनुमत काम (Do’s)', 'What You CAN Do — Allowed Rules')}
            </h3>
          </div>
          <ul className="space-y-2 text-xs font-bold text-emerald-900">
            <li>• {t('अपना बनाया हुआ 100% ओरिजिनल वीडियो, शॉर्ट और थंबनेल अपलोड करें।', 'Upload your own 100% original videos, shorts & thumbnails.')}</li>
            <li>• {t('दोहरी भाषा (हिन्दी + English) में टाइटल, चैट और चैनल पोस्ट लिखें।', 'Write titles, chats & channel posts in Dual Language for global clarity.')}</li>
            <li>• {t('हर वीडियो, चैट और वज्रसेतु पोस्ट पर लाइक, सब्सक्राइब और कमेंट करें।', 'Engage freely with Like, Subscribe & Comments across all 3 apps.')}</li>
            <li>• {t('सुरक्षित चैट के लिए फोन नंबर छिपाकर @handle और सर्कल का उपयोग करें।', 'Use safe @handles and Circles without leaking personal phone numbers.')}</li>
          </ul>
        </div>

        <div className="rounded-3xl bg-rose-50 border-2 border-rose-200 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-rose-900">
            <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
            <h3 className="font-display text-base font-black">
              {t('क्या नहीं करना है — सख़्त प्रतिबंध (Don’ts)', 'What You CANNOT Do — Strictly Blocked')}
            </h3>
          </div>
          <ul className="space-y-2 text-xs font-bold text-rose-900">
            <li>• {t('किसी फिल्म, सीरियल, टीवी शो या दूसरे क्रिएटर का कॉपीराइट वीडियो/गाना न डालें।', 'No copyright movies, TV serials, third-party songs, or copied clips.')}</li>
            <li>• {t('अश्लील, नफरत, गाली-गलौज, धोखाधड़ी (Scam/OTP) या अवैध लिंक पोस्ट न करें।', 'No adult, hate speech, harassment, OTP/financial scams, or illegal links.')}</li>
            <li>• {t('कॉलिंग/स्पैम या बिना अनुमति किसी का निजी डेटा शेयर करना ब्लॉक है।', 'No spam or unauthorized sharing of private personal contact info.')}</li>
            <li>• {t('ऑनर पैनल किसी भी उल्लंघन करने वाले पोस्ट को तुरंत Reject / Delete कर सकता है।', 'Owner moderation can immediately Reject or Delete violating content.')}</li>
          </ul>
        </div>
      </section>

      {/* Section 3: Every Dedicated Screen Directory (Zero Hidden Menus) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#9F1239]" />
          <h2 className="font-display text-lg font-black text-[#4C0519]">
            {t('सभी स्क्रीन डायरेक्टरी (1 क्लिक में कोई भी स्क्रीन खोलें)', 'All Screens Directory — Nothing Hidden (1-Tap Jump)')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {allScreens.map((sc) => (
            <button
              key={sc.tab}
              type="button"
              onClick={() => onNavigateTab(sc.tab)}
              className="flex items-start gap-3 rounded-2xl bg-white p-3.5 text-left border border-rose-200 hover:border-[#E11D48] hover:shadow-md transition-all group"
            >
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${sc.accent}`}>
                {sc.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-rose-500">
                    {sc.appTag}
                  </span>
                  <Film className="h-3 w-3 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-xs font-black text-[#4C0519] truncate">
                  {t(sc.titleHi, sc.titleEn)}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#881337]/80 line-clamp-2">
                  {t(sc.descHi, sc.descEn)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
