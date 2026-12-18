import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

export type AppLanguage = 'dual' | 'hi' | 'en';

const LANG_STORAGE_KEY = 'darshandhana_app_language_v2';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (hiText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'dual',
  setLang: () => {},
  toggleLang: () => {},
  t: (hiText, enText) => (hiText === enText ? hiText : `${hiText} · ${enText}`),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'dual';
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'dual' || saved === 'en' || saved === 'hi') return saved;
    } catch {
      // ignore storage access errors
    }
    return 'dual';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'en' ? 'en' : 'hi';
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'dual' ? 'hi' : prev === 'hi' ? 'en' : 'dual'));
  }, []);

  const t = useCallback(
    (hiText: string, enText: string) => {
      if (lang === 'hi') return hiText;
      if (lang === 'en') return enText;
      if (!hiText) return enText;
      if (!enText || hiText.trim() === enText.trim()) return hiText;
      return `${hiText} · ${enText}`;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useAppLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

/**
 * Bilingual translations for default DarshanSamvad Circles, Seed Messages, Polls & 24-Hr Moments
 * so every card updates cleanly when switching between Hindi and English.
 */
export const SAMVAD_CIRCLE_I18N: Record<
  string,
  {
    name: { hi: string; en: string };
    topic: { hi: string; en: string };
    description: { hi: string; en: string };
  }
> = {
  'circle-jharkhand-jobs': {
    name: {
      hi: 'झारखंड और बिहार रोज़गार मदद',
      en: 'Jharkhand & Bihar Jobs Help',
    },
    topic: { hi: 'करियर और नौकरी', en: 'Career & Jobs' },
    description: {
      hi: 'सरकारी व प्राइवेट नौकरी टिप्स, परीक्षा फॉर्म अपडेट और स्किल ट्रेनिंग — बिना फोन नंबर शेयर किए सुरक्षित संवाद।',
      en: 'Government & private job tips, exam form updates, and local skill training — safe chat without sharing your phone number.',
    },
  },
  'circle-gaon-kisan': {
    name: {
      hi: 'गाँव, किसान और मौसम मित्र',
      en: 'Village, Farmers & Weather Mitra',
    },
    topic: { hi: 'खेती और गाँव', en: 'Farming & Village' },
    description: {
      hi: 'खेती के नए तरीके, मौसम की जानकारी, बीज-खाद सलाह और गाँव के विकास की चर्चा।',
      en: 'Modern farming practices, weather alerts, seed & soil guidance, and village development talks.',
    },
  },
  'circle-desi-rasoi': {
    name: {
      hi: 'देसी रसोई और घर का स्वाद',
      en: 'Desi Kitchen & Homemade Taste',
    },
    topic: { hi: 'ओरिजिनल रेसिपी', en: 'Original Recipes' },
    description: {
      hi: 'अपनी खुद की बनाई रेसिपी, लिट्टी-चोखा, धुस्का, पीठा और घर के खाने की ओरिजिनल फोटो शेयर करें।',
      en: 'Share your own homemade recipes, Litti-Chokha, Dhuska, Pitha & original food photos.',
    },
  },
  'circle-student-study': {
    name: {
      hi: 'स्टूडेंट पढ़ाई और परीक्षा नोट्स',
      en: 'Student Study & Exam Notes',
    },
    topic: { hi: 'शिक्षा और पढ़ाई', en: 'Education' },
    description: {
      hi: 'बोर्ड परीक्षा, SSC, रेलवे, बैंकिंग के हाथ से लिखे ओरिजिनल नोट्स, रोज़ाना GK क्विज़ और डाउट हेल्प।',
      en: 'Handwritten original notes for Board exams, SSC, Railway, Banking, daily GK quizzes, and doubt solving.',
    },
  },
  'circle-local-vyapar': {
    name: {
      hi: 'लोकल व्यापार और कम्युनिटी नेटवर्क',
      en: 'Local Business & Community Hub',
    },
    topic: { hi: 'लोकल व्यापार', en: 'Local Business' },
    description: {
      hi: 'दुकानदारों और स्थानीय लोगों के लिए ओरिजिनल अपडेट, उपयोगी टिप्स और सुरक्षित कम्युनिटी नेटवर्क।',
      en: 'Original updates, helpful tips, and a safe community network for local shopkeepers and members.',
    },
  },
};

export const SAMVAD_MESSAGE_I18N: Record<
  string,
  {
    text: { hi: string; en: string };
    pollQuestion?: { hi: string; en: string };
    pollOptions?: Record<string, { hi: string; en: string }>;
  }
> = {
  'sm-welcome-1': {
    text: {
      hi: 'दर्शनसंवाद में आपका स्वागत है! यहाँ आप बिना अपना फोन नंबर दिखाए सुरक्षित चैट, वॉइस नोट, पोल और 24-घंटे के मोमेंट्स शेयर कर सकते हैं। सिर्फ अपना ओरिजिनल कंटेंट पोस्ट करें।',
      en: 'Welcome to DarshanSamvad! Chat safely without exposing your phone number, share voice notes, polls, and 24-Hr Moments. Always post your own original content.',
    },
  },
  'sm-poll-1': {
    text: {
      hi: 'आप किस विषय पर रोज़ाना ओरिजिनल टिप्स और अपडेट चाहते हैं?',
      en: 'Which topic do you want daily original tips and updates on?',
    },
    pollQuestion: {
      hi: 'आप किस विषय पर रोज़ाना ओरिजिनल टिप्स चाहते हैं?',
      en: 'Which topic do you want daily original tips on?',
    },
    pollOptions: {
      'opt-1': { hi: 'सरकारी नौकरी और परीक्षा की तारीखें', en: 'Government Jobs & Exam Dates' },
      'opt-2': { hi: 'लोकल व्यापार और दुकान की बढ़त', en: 'Local Business & Shop Growth' },
      'opt-3': { hi: 'गाँव, खेती और पढ़ाई के ओरिजिनल अपडेट', en: 'Original Village & Study Updates' },
    },
  },
  'sm-kisan-1': {
    text: {
      hi: 'सर्दी के मौसम में सब्ज़ियों को पाले से बचाने के लिए शाम को हल्की सिंचाई करें और खेतों के किनारे धुआँ करें। अपने खेत का ओरिजिनल अनुभव नीचे शेयर करें!',
      en: 'To protect winter vegetables from frost, do light evening irrigation and gentle smoke along field borders. Share your own original farming experience below!',
    },
  },
  'sm-rasoi-1': {
    text: {
      hi: 'झारखंड का खास धुस्का और चना घुघनी बनाने का आसान तरीका: चावल और चना दाल 2:1 अनुपात में 5 घंटे भिगोकर अदरक-मिर्च के साथ पीस लें। अपनी ओरिजिनल रेसिपी यहाँ सबके साथ शेयर करें!',
      en: 'Easy recipe for Jharkhand special Dhuska & Chana Ghugni: soak rice and chana dal in a 2:1 ratio for 5 hours and grind with ginger & chili. Share your own original recipe here!',
    },
  },
  'sm-study-1': {
    text: {
      hi: 'रोज़ 45 मिनट बिना मोबाइल डिस्ट्रैक्शन पढ़ाई + 10 मिनट रिवीज़न करने से याद रखने की क्षमता 2 गुना बढ़ती है। अपने हाथ से लिखे ओरिजिनल नोट्स की फोटो यहाँ शेयर करें!',
      en: 'Studying 45 minutes distraction-free plus 10 minutes of revision doubles memory retention. Share photos of your original handwritten study notes here!',
    },
  },
  'sm-vyapar-1': {
    text: {
      hi: 'कम्युनिटी टिप: दर्शनसंवाद में सिर्फ अपना ओरिजिनल मैसेज, फोटो, वॉइस नोट या 24-घंटे का मोमेंट शेयर करें। ऑटो कॉपीराइट शील्ड हर पोस्ट को सुरक्षित रखता है!',
      en: 'Community Tip: Share only your own original messages, photos, voice notes, or 24-Hr Moments in DarshanSamvad. Auto Copyright Shield keeps every post safe!',
    },
  },
};

export const SAMVAD_MOMENT_I18N: Record<string, { hi: string; en: string }> = {
  'mom-welcome-1': {
    hi: 'दर्शनसंवाद 24-घंटे मोमेंट्स में स्वागत है! अपना ओरिजिनल विचार या फोटो डालें और कम्युनिटी के साथ सुरक्षित तरीके से जुड़ें।',
    en: 'Welcome to DarshanSamvad 24-Hr Moments! Post your original thought or photo and connect safely with the community.',
  },
  'mom-tip-2': {
    hi: 'आज का सुविचार: "किसी की कॉपी करने से पहचान नहीं बनती, अपनी ओरिजिनल मेहनत और सच्चाई ही असली सफलता दिलाती है।"',
    en: 'Thought of the Day: "Copying others never builds an identity — your own original hard work and honesty bring true success."',
  },
  'mom-earn-3': {
    hi: 'प्राइवेट सीक्रेट रूम बनाएं सिर्फ 1 क्लिक में! 6-अंकों का कोड अपने परिवार या दोस्तों को भेजें — 100% बिना फोन नंबर लीक किए सुरक्षित बातचीत।',
    en: 'Create a Private Secret Room in 1 click! Share the 6-digit invite code with family or friends — 100% private chat without leaking phone numbers.',
  },
};
