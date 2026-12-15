import royalAnniversaryArt from '../assets/images/royal_anniversary_backdrop_1797337499583.jpg';
import royalBirthdayArt from '../assets/images/royal_birthday_backdrop_1797337499061.jpg';
import royalGreetingArt from '../assets/images/royal_greeting_backdrop_1797337498135.jpg';
import royalShaadiArt from '../assets/images/royal_shaadi_backdrop_1797337498255.jpg';

export type RoyalCardCategory =
  | 'greeting'
  | 'shaadi'
  | 'anniversary'
  | 'birthday'
  | 'newyear2027';

export type RoyalFrameStyle =
  | 'mughal_arch'
  | 'rajput_crest'
  | 'lotus_mandala'
  | 'velvet_filigree'
  | 'palace_pillars'
  | 'imperial_double'
  | 'peacock_crown'
  | 'baroque_floral'
  | 'shahi_darbar'
  | 'starlight_crest';

export type RoyalMotifType =
  | 'diya'
  | 'ganesha_kalash'
  | 'crown'
  | 'lotus'
  | 'rings'
  | 'roses'
  | 'peacock'
  | 'palace'
  | 'cake'
  | 'star_crest';

export type RoyalImagePlacement = 'frame' | 'backdrop';
export type RoyalImageShape = 'arch' | 'circle' | 'rect';

export interface RoyalCardTextFields {
  invocation: string;
  title: string;
  subtitle: string;
  message: string;
  eventDetails: string;
  sender: string;
}

export interface RoyalThemeDefinition {
  id: string;
  nameHi: string;
  nameEn: string;
  bgGradientCss: string;
  canvasBgStart: string;
  canvasBgMid: string;
  canvasBgEnd: string;
  goldPrimary: string;
  goldSecondary: string;
  textPrimary: string;
  textMuted: string;
  isLightPaper?: boolean;
  artImage?: string;
  /** Normalized crop rect (x, y, w, h) inside artImage so card fills edge-to-edge */
  artCrop?: [number, number, number, number];
  /** Scrim opacity over artImage for crystal-clear typography contrast */
  artScrimRgba?: string;
}

export interface RoyalCardTemplate {
  id: string;
  category: RoyalCardCategory;
  designNumber: number;
  designLabelHi: string;
  designLabelEn: string;
  themeId: string;
  frameStyle: RoyalFrameStyle;
  motif: RoyalMotifType;
  defaultCopy: {
    hi: RoyalCardTextFields;
    en: RoyalCardTextFields;
  };
  isUserCreated?: boolean;
}

export interface RoyalCardUserCustomization {
  cardId: string;
  textHi?: Partial<RoyalCardTextFields>;
  textEn?: Partial<RoyalCardTextFields>;
  /** Unified manual text override so edits immediately show in both languages */
  manualText?: RoyalCardTextFields;
  customImageUrl?: string;
  customImageName?: string;
  imagePlacement?: RoyalImagePlacement;
  imageShape?: RoyalImageShape;
  themeId?: string;
  frameStyle?: RoyalFrameStyle;
  updatedAtMs: number;
}

export const ROYAL_CARD_CATEGORIES: {
  id: 'all' | RoyalCardCategory;
  labelHi: string;
  labelEn: string;
  shortHi: string;
  shortEn: string;
  count: number;
}[] = [
  {
    id: 'all',
    labelHi: 'सभी रॉयल कार्ड्स',
    labelEn: 'All Royal Cards',
    shortHi: 'सभी',
    shortEn: 'All',
    count: 50,
  },
  {
    id: 'newyear2027',
    labelHi: 'नववर्ष 2027 कार्ड्स',
    labelEn: 'New Year 2027 Cards',
    shortHi: 'नववर्ष 2027',
    shortEn: 'New Year 2027',
    count: 10,
  },
  {
    id: 'greeting',
    labelHi: 'ग्रीटिंग कार्ड्स',
    labelEn: 'Greeting Cards',
    shortHi: 'ग्रीटिंग',
    shortEn: 'Greeting',
    count: 10,
  },
  {
    id: 'shaadi',
    labelHi: 'शाही शादी कार्ड्स',
    labelEn: 'Shaadi Cards',
    shortHi: 'शादी कार्ड',
    shortEn: 'Shaadi',
    count: 10,
  },
  {
    id: 'anniversary',
    labelHi: 'सालगिरह कार्ड्स',
    labelEn: 'Anniversary Cards',
    shortHi: 'सालगिरह',
    shortEn: 'Anniversary',
    count: 10,
  },
  {
    id: 'birthday',
    labelHi: 'जन्मदिन कार्ड्स',
    labelEn: 'Birthday Cards',
    shortHi: 'जन्मदिन',
    shortEn: 'Birthday',
    count: 10,
  },
];

export const ROYAL_THEMES: RoyalThemeDefinition[] = [
  {
    id: 'crimson-diya-art',
    nameHi: 'शाही मखमली लाल व दीप',
    nameEn: 'Imperial Crimson Velvet',
    bgGradientCss: 'linear-gradient(155deg, #4A0415 0%, #2B020B 52%, #190106 100%)',
    canvasBgStart: '#4A0415',
    canvasBgMid: '#2B020B',
    canvasBgEnd: '#190106',
    goldPrimary: '#F5D37A',
    goldSecondary: '#D4A13E',
    textPrimary: '#FFF8EA',
    textMuted: '#F6DFB0',
    artImage: royalGreetingArt,
    artCrop: [0.075, 0.1, 0.85, 0.805],
    artScrimRgba: 'rgba(28, 3, 9, 0.42)',
  },
  {
    id: 'rajput-maroon-art',
    nameHi: 'राजपूताना मैरून महल',
    nameEn: 'Rajputana Maroon Palace',
    bgGradientCss: 'linear-gradient(155deg, #54081B 0%, #310410 55%, #1A0208 100%)',
    canvasBgStart: '#54081B',
    canvasBgMid: '#310410',
    canvasBgEnd: '#1A0208',
    goldPrimary: '#F7D987',
    goldSecondary: '#C89232',
    textPrimary: '#FFF9EC',
    textMuted: '#F5DFB5',
    artImage: royalShaadiArt,
    artCrop: [0.105, 0.105, 0.785, 0.79],
    artScrimRgba: 'rgba(30, 3, 10, 0.44)',
  },
  {
    id: 'emerald-taj-art',
    nameHi: 'शाही पन्ना ताज मखमल',
    nameEn: 'Emerald Taj Heritage',
    bgGradientCss: 'linear-gradient(155deg, #063829 0%, #032219 52%, #02140F 100%)',
    canvasBgStart: '#063829',
    canvasBgMid: '#032219',
    canvasBgEnd: '#02140F',
    goldPrimary: '#F4D88B',
    goldSecondary: '#C79B42',
    textPrimary: '#FDFBF2',
    textMuted: '#DCE8D5',
    artImage: royalAnniversaryArt,
    artCrop: [0.02, 0.02, 0.96, 0.96],
    artScrimRgba: 'rgba(2, 24, 17, 0.45)',
  },
  {
    id: 'sapphire-crown-art',
    nameHi: 'नीलम राजमुकुट रात्रि',
    nameEn: 'Sapphire Crown Night',
    bgGradientCss: 'linear-gradient(155deg, #0D1B44 0%, #07102B 52%, #04091A 100%)',
    canvasBgStart: '#0D1B44',
    canvasBgMid: '#07102B',
    canvasBgEnd: '#04091A',
    goldPrimary: '#F7D67E',
    goldSecondary: '#CE9B37',
    textPrimary: '#FFFDF7',
    textMuted: '#DCE3F8',
    artImage: royalBirthdayArt,
    artCrop: [0.072, 0.052, 0.856, 0.896],
    artScrimRgba: 'rgba(5, 11, 30, 0.42)',
  },
  {
    id: 'ivory-parchment-gold',
    nameHi: 'हाथीदांत शाही पत्रिका',
    nameEn: 'Ivory Royal Parchment',
    bgGradientCss: 'linear-gradient(160deg, #FFFDF5 0%, #F8EED8 55%, #EFE0BE 100%)',
    canvasBgStart: '#FFFDF5',
    canvasBgMid: '#F8EED8',
    canvasBgEnd: '#EFE0BE',
    goldPrimary: '#9B6B1E',
    goldSecondary: '#C6933A',
    textPrimary: '#4A0817',
    textMuted: '#6D2835',
    isLightPaper: true,
  },
  {
    id: 'peacock-teal-gold',
    nameHi: 'मोरपंखी दरबार स्वर्ण',
    nameEn: 'Peacock Darbar Gold',
    bgGradientCss: 'linear-gradient(155deg, #09454E 0%, #052D35 54%, #031B20 100%)',
    canvasBgStart: '#09454E',
    canvasBgMid: '#052D35',
    canvasBgEnd: '#031B20',
    goldPrimary: '#F6D984',
    goldSecondary: '#D4A143',
    textPrimary: '#FFFDF6',
    textMuted: '#CBE9EC',
  },
  {
    id: 'royal-plum-rosegold',
    nameHi: 'शाही जामुनी रोज़-गोल्ड',
    nameEn: 'Imperial Plum & Rose Gold',
    bgGradientCss: 'linear-gradient(155deg, #43103C 0%, #290925 55%, #160414 100%)',
    canvasBgStart: '#43103C',
    canvasBgMid: '#290925',
    canvasBgEnd: '#160414',
    goldPrimary: '#F4C6BA',
    goldSecondary: '#D99384',
    textPrimary: '#FFF7F5',
    textMuted: '#F3D2CC',
  },
  {
    id: 'saffron-darbar',
    nameHi: 'केसरिया राजमहल स्वर्ण',
    nameEn: 'Saffron Heritage Palace',
    bgGradientCss: 'linear-gradient(155deg, #8B2B08 0%, #5B1904 54%, #360D02 100%)',
    canvasBgStart: '#8B2B08',
    canvasBgMid: '#5B1904',
    canvasBgEnd: '#360D02',
    goldPrimary: '#FCE08B',
    goldSecondary: '#E3A93A',
    textPrimary: '#FFF9EC',
    textMuted: '#FBDDB0',
  },
  {
    id: 'obsidian-gold-luxury',
    nameHi: 'काला मखमल व शुद्ध स्वर्ण',
    nameEn: 'Obsidian & Pure Gold',
    bgGradientCss: 'linear-gradient(155deg, #1C1917 0%, #0F0D0C 55%, #070606 100%)',
    canvasBgStart: '#1C1917',
    canvasBgMid: '#0F0D0C',
    canvasBgEnd: '#070606',
    goldPrimary: '#F5D378',
    goldSecondary: '#C59333',
    textPrimary: '#FFFDF7',
    textMuted: '#E4D8BE',
  },
  {
    id: 'jaipur-rose-velvet',
    nameHi: 'जयपुर गुलाबी राजवाड़ा',
    nameEn: 'Jaipur Rose Rajwada',
    bgGradientCss: 'linear-gradient(155deg, #7C103A 0%, #520926 54%, #310416 100%)',
    canvasBgStart: '#7C103A',
    canvasBgMid: '#520926',
    canvasBgEnd: '#310416',
    goldPrimary: '#F8DA92',
    goldSecondary: '#DDA648',
    textPrimary: '#FFF8FA',
    textMuted: '#FAD4DF',
  },
  {
    id: 'champagne-cream-pearl',
    nameHi: 'शैम्पेन मोती व कांस्य',
    nameEn: 'Champagne Pearl Heritage',
    bgGradientCss: 'linear-gradient(160deg, #FBF4E4 0%, #F1DFBE 55%, #E3C998 100%)',
    canvasBgStart: '#FBF4E4',
    canvasBgMid: '#F1DFBE',
    canvasBgEnd: '#E3C998',
    goldPrimary: '#7C4B12',
    goldSecondary: '#A86E24',
    textPrimary: '#2E1806',
    textMuted: '#5C3714',
    isLightPaper: true,
  },
  {
    id: 'indigo-rajput-gold',
    nameHi: 'नील राजसी दरबार',
    nameEn: 'Royal Indigo Darbar',
    bgGradientCss: 'linear-gradient(155deg, #1E1B5E 0%, #12103E 54%, #090824 100%)',
    canvasBgStart: '#1E1B5E',
    canvasBgMid: '#12103E',
    canvasBgEnd: '#090824',
    goldPrimary: '#F8D982',
    goldSecondary: '#CF9C3B',
    textPrimary: '#FFFDF7',
    textMuted: '#D6D9FA',
  },
];

export const ROYAL_THEME_MAP: Record<string, RoyalThemeDefinition> = Object.fromEntries(
  ROYAL_THEMES.map((theme) => [theme.id, theme])
);

export const ROYAL_FRAME_OPTIONS: {
  id: RoyalFrameStyle;
  labelHi: string;
  labelEn: string;
}[] = [
  { id: 'mughal_arch', labelHi: 'मुगल मेहराब', labelEn: 'Mughal Arch' },
  { id: 'rajput_crest', labelHi: 'राजपूताना मुकुट', labelEn: 'Rajputana Crest' },
  { id: 'lotus_mandala', labelHi: 'कमल मंडल', labelEn: 'Lotus Mandala' },
  { id: 'velvet_filigree', labelHi: 'मखमली नक्काशी', labelEn: 'Velvet Filigree' },
  { id: 'palace_pillars', labelHi: 'राजमहल स्तंभ', labelEn: 'Palace Pillars' },
  { id: 'imperial_double', labelHi: 'शाही दोहरा फ्रेम', labelEn: 'Imperial Double' },
  { id: 'peacock_crown', labelHi: 'मयूर किरीट', labelEn: 'Peacock Crown' },
  { id: 'baroque_floral', labelHi: 'पुष्प जरी बॉर्डर', labelEn: 'Baroque Floral' },
  { id: 'shahi_darbar', labelHi: 'शाही दरबार द्वार', labelEn: 'Shahi Darbar Gate' },
  { id: 'starlight_crest', labelHi: 'नक्षत्र राजमुकुट', labelEn: 'Starlight Crest' },
];

export const DEFAULT_ROYAL_CARDS: RoyalCardTemplate[] = [
  // =========================================================================
  // 10 ROYAL GREETING CARDS (शुभकामना कार्ड्स)
  // =========================================================================
  {
    id: 'royal-greeting-01',
    category: 'greeting',
    designNumber: 1,
    designLabelHi: 'शाही मखमली दीप वैभव',
    designLabelEn: 'Imperial Crimson Diya',
    themeId: 'crimson-diya-art',
    frameStyle: 'mughal_arch',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ लाभ · मंगल कामना ॥',
        title: 'हार्दिक शुभकामनाएं',
        subtitle: 'सुख, समृद्धि और उजाले का शाही संदेश',
        message: 'माँ लक्ष्मी और श्री गणेश की कृपा से आपका जीवन सदैव सुख, शांति, उत्तम स्वास्थ्य और अपार समृद्धि से आलोकित रहे।',
        eventDetails: 'शुभ अवसर · मंगल वर्ष',
        sender: 'सप्रेम — आपका परिवार',
      },
      en: {
        invocation: 'Royal Blessings · Warm Wishes',
        title: 'Heartfelt Greetings',
        subtitle: 'A Royal Message of Joy & Prosperity',
        message: 'May your home shine forever with eternal peace, radiant health, abundant prosperity, and cherished moments with loved ones.',
        eventDetails: 'Auspicious Occasion · Golden Wishes',
        sender: 'With Warm Regards — Your Family',
      },
    },
  },
  {
    id: 'royal-greeting-02',
    category: 'greeting',
    designNumber: 2,
    designLabelHi: 'हाथीदांत शाही सुप्रभात',
    designLabelEn: 'Ivory Heritage Morning',
    themeId: 'ivory-parchment-gold',
    frameStyle: 'lotus_mandala',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ ॐ नमः शिवाय · शुभ प्रभात ॥',
        title: 'मंगलमय सुप्रभात',
        subtitle: 'नए दिन की पावन शुरुआत',
        message: 'सूर्य की प्रथम स्वर्णिम किरण आपके आँगन में नई ऊर्जा, मधुर मुस्कान और हर कार्य में सफलता लेकर आए।',
        eventDetails: 'पावन प्रभात · सुखद दिवस',
        sender: 'शुभेच्छु — दर्शनधना परिवार',
      },
      en: {
        invocation: 'Sacred Dawn · Golden Light',
        title: 'Blessed Morning',
        subtitle: 'A Radiant Beginning to Your Day',
        message: 'May the golden rays of this new morning bring serene joy, fresh strength, and grand success to every step you take.',
        eventDetails: 'Peaceful Morning · Bright Day Ahead',
        sender: 'Warmly — DarshanDhana Family',
      },
    },
  },
  {
    id: 'royal-greeting-03',
    category: 'greeting',
    designNumber: 3,
    designLabelHi: 'मोरपंखी नववर्ष सम्मान',
    designLabelEn: 'Peacock Darbar New Year',
    themeId: 'peacock-teal-gold',
    frameStyle: 'peacock_crown',
    motif: 'peacock',
    defaultCopy: {
      hi: {
        invocation: '॥ नूतन वर्ष अभिनंदन ॥',
        title: 'नववर्ष की शुभकामनाएं',
        subtitle: 'नई उम्मीदों और वैभव का स्वागत',
        message: 'आने वाला प्रत्येक दिन आपके जीवन में सुनहरी सफलता, अटूट प्रेम और राजसी गौरव के नए अध्याय जोड़े।',
        eventDetails: 'शुभ नववर्ष · नया सवेरा',
        sender: 'सादर — स्नेहीजन एवं परिवार',
      },
      en: {
        invocation: 'Imperial New Year Crest',
        title: 'Happy New Year',
        subtitle: 'Welcoming a Year of Grace & Triumph',
        message: 'May every sunrise of this coming year unfold golden opportunities, heartfelt happiness, and timeless prosperity for you.',
        eventDetails: 'New Year Celebration · Fresh Chapter',
        sender: 'Sincerely — Friends & Family',
      },
    },
  },
  {
    id: 'royal-greeting-04',
    category: 'greeting',
    designNumber: 4,
    designLabelHi: 'केसरिया उत्सव दरबार',
    designLabelEn: 'Saffron Festive Darbar',
    themeId: 'saffron-darbar',
    frameStyle: 'shahi_darbar',
    motif: 'ganesha_kalash',
    defaultCopy: {
      hi: {
        invocation: '॥ श्री गणेशाय नमः ॥',
        title: 'शुभ उत्सव बधाई',
        subtitle: 'उमंग, भक्ति और सद्भाव का पर्व',
        message: 'इस पावन पर्व पर आपके घर-परिवार में खुशियों के दीप जलें और हर मनोकामना पूर्ण हो।',
        eventDetails: 'पावन पर्व · सपरिवार मंगल उत्सव',
        sender: 'हार्दिक बधाई — परिवार सहित',
      },
      en: {
        invocation: 'Auspicious Festival Blessings',
        title: 'Festive Greetings',
        subtitle: 'Celebrating Light, Faith & Togetherness',
        message: 'May this sacred festival illuminate your hearth with boundless warmth, harmony, and cherished family celebrations.',
        eventDetails: 'Grand Festival · Joyful Gathering',
        sender: 'Festive Wishes — From Our Home to Yours',
      },
    },
  },
  {
    id: 'royal-greeting-05',
    category: 'greeting',
    designNumber: 5,
    designLabelHi: 'शाही जामुनी आभार संदेश',
    designLabelEn: 'Royal Plum Gratitude',
    themeId: 'royal-plum-rosegold',
    frameStyle: 'baroque_floral',
    motif: 'roses',
    defaultCopy: {
      hi: {
        invocation: '॥ हृदय से सादर धन्यवाद ॥',
        title: 'हार्दिक आभार',
        subtitle: 'आपके स्नेह और सहयोग के प्रति कृतज्ञता',
        message: 'आपके अमूल्य साथ, आशीर्वाद और आत्मीय व्यवहार ने हमारे इस अवसर को सदा के लिए अविस्मरणीय बना दिया।',
        eventDetails: 'सदैव कृतज्ञ · आत्मीय सम्मान',
        sender: 'सादर धन्यवाद — आपका शुभेच्छु',
      },
      en: {
        invocation: 'With Deepest Appreciation',
        title: 'Heartfelt Thank You',
        subtitle: 'Honoring Your Kindness & Grace',
        message: 'Your generous presence, warm blessings, and unwavering support have made our celebration truly unforgettable.',
        eventDetails: 'Forever Grateful · Royal Appreciation',
        sender: 'With Sincere Thanks — Gratefully Yours',
      },
    },
  },
  {
    id: 'royal-greeting-06',
    category: 'greeting',
    designNumber: 6,
    designLabelHi: 'पन्ना ताज गृह-प्रवेश बधाई',
    designLabelEn: 'Emerald Housewarming',
    themeId: 'emerald-taj-art',
    frameStyle: 'palace_pillars',
    motif: 'palace',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ गृह प्रवेश मंगलकामना ॥',
        title: 'नए घर की बधाई',
        subtitle: 'नए आशियाने में सुख-शांति का वास',
        message: 'आपके नए सुंदर आवास में सदैव आनंद, हँसी-खुशी, समृद्धि और शुभता का अखंड वास बना रहे।',
        eventDetails: 'शुभ गृह प्रवेश · मंगल प्रवास',
        sender: 'असीम शुभकामनाएं — सपरिवार',
      },
      en: {
        invocation: 'Blessings for Your New Home',
        title: 'Warm Housewarming',
        subtitle: 'May Peace & Fortune Fill Every Room',
        message: 'Wishing your brand new sanctuary endless laughter, warm hospitality, divine protection, and lifelong prosperity.',
        eventDetails: 'New Home Blessing · Auspicious Start',
        sender: 'With Love — From Our Family',
      },
    },
  },
  {
    id: 'royal-greeting-07',
    category: 'greeting',
    designNumber: 7,
    designLabelHi: 'काला मखमल स्वर्ण सफलता',
    designLabelEn: 'Obsidian Gold Success',
    themeId: 'obsidian-gold-luxury',
    frameStyle: 'imperial_double',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ गौरवशाली उपलब्धि सम्मान ॥',
        title: 'हार्दिक बधाई हो!',
        subtitle: 'आपकी शानदार सफलता पर हमें गर्व है',
        message: 'आपकी कड़ी मेहनत, समर्पण और प्रतिभा ने आज स्वर्णिम कीर्तिमान रचा है। उज्ज्वल भविष्य के लिए अनंत शुभकामनाएं!',
        eventDetails: 'ऐतिहासिक सफलता · स्वर्णिम शिखर',
        sender: 'गौरवान्वित — आपके अपने',
      },
      en: {
        invocation: 'Royal Salute to Excellence',
        title: 'Congratulations!',
        subtitle: 'Celebrating Your Grand Achievement',
        message: 'Your dedication, vision, and perseverance have crowned you with remarkable triumph. Wishing you ever greater heights ahead.',
        eventDetails: 'Milestone Victory · Golden Horizon',
        sender: 'Proudly Celebrating You — Warm Wishes',
      },
    },
  },
  {
    id: 'royal-greeting-08',
    category: 'greeting',
    designNumber: 8,
    designLabelHi: 'जयपुर गुलाबी स्नेह मिलन',
    designLabelEn: 'Jaipur Rose Warmth',
    themeId: 'jaipur-rose-velvet',
    frameStyle: 'velvet_filigree',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ सस्नेह नमस्कार ॥',
        title: 'स्नेह भरा अभिनंदन',
        subtitle: 'रिश्तों की मिठास और अपनत्व का उत्सव',
        message: 'हमारे मधुर संबंध और आत्मीयता यूँ ही पीढ़ियों तक खिलते रहें — यही ईश्वर से मंगल प्रार्थना है।',
        eventDetails: 'पारिवारिक स्नेह · मधुर स्मृतियाँ',
        sender: 'सस्नेह — आपका अपना परिवार',
      },
      en: {
        invocation: 'Royal Warmth & Affection',
        title: 'Warmest Regards',
        subtitle: 'Cherishing Our Timeless Bond',
        message: 'May the sweetness of our friendship and family bonds blossom with joy, loyalty, and unforgettable memories forever.',
        eventDetails: 'Cherished Bond · Sent with Love',
        sender: 'Affectionately — Always Yours',
      },
    },
  },
  {
    id: 'royal-greeting-09',
    category: 'greeting',
    designNumber: 9,
    designLabelHi: 'शैम्पेन मोती शुभारंभ कार्ड',
    designLabelEn: 'Champagne New Venture',
    themeId: 'champagne-cream-pearl',
    frameStyle: 'rajput_crest',
    motif: 'star_crest',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ आरंभ · श्री गणेशाय नमः ॥',
        title: 'नए शुभारंभ की बधाई',
        subtitle: 'प्रगति और उन्नति का स्वर्णिम मार्ग',
        message: 'आपके नए व्यवसाय एवं शुभ कार्य को दिन दूनी रात चौगुनी उन्नति, सम्मान और अपार सफलता प्राप्त हो।',
        eventDetails: 'भव्य शुभारंभ · मंगल भविष्य',
        sender: 'शुभकामनाओं सहित — मित्र एवं परिवार',
      },
      en: {
        invocation: 'Auspicious New Beginning',
        title: 'Best Wishes Always',
        subtitle: 'To Prosperity & Grand Success',
        message: 'May your new venture flourish with prestige, abundant growth, trusted partnerships, and lasting fulfillment.',
        eventDetails: 'Grand Inauguration · Golden Path',
        sender: 'Rooting for Your Success — Warm Wishes',
      },
    },
  },
  {
    id: 'royal-greeting-10',
    category: 'greeting',
    designNumber: 10,
    designLabelHi: 'नील दरबार आशीर्वाद पत्र',
    designLabelEn: 'Indigo Darbar Blessings',
    themeId: 'indigo-rajput-gold',
    frameStyle: 'starlight_crest',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ सर्वे भवन्तु सुखिनः ॥',
        title: 'मंगल आशीर्वाद',
        subtitle: 'सद्भाव, शांति और कल्याण की कामना',
        message: 'ईश्वर की असीम अनुकंपा आप और आपके समस्त परिवार पर सदैव बनी रहे। जीवन में हर क्षण आनंदमय हो।',
        eventDetails: 'अखंड मंगल कामना · शुभ संदेश',
        sender: 'सप्रेम आशीर्वाद — समस्त परिवार',
      },
      en: {
        invocation: 'May All Be Blessed With Peace',
        title: 'Divine Blessings',
        subtitle: 'Wishing Harmony, Grace & Well-Being',
        message: 'May divine grace surround you and your entire family today and always, filling every chapter with serenity and light.',
        eventDetails: 'Eternal Goodwill · Royal Blessing',
        sender: 'With Blessings — Entire Family',
      },
    },
  },

  // =========================================================================
  // 10 ROYAL SHAADI CARDS (शाही शादी कार्ड्स)
  // =========================================================================
  {
    id: 'royal-shaadi-01',
    category: 'shaadi',
    designNumber: 1,
    designLabelHi: 'राजपूताना शाही विवाह पत्रिका',
    designLabelEn: 'Rajputana Palace Vivah',
    themeId: 'rajput-maroon-art',
    frameStyle: 'mughal_arch',
    motif: 'ganesha_kalash',
    defaultCopy: {
      hi: {
        invocation: '॥ श्री गणेशाय नमः ॥',
        title: 'आर्यन संग अनन्या',
        subtitle: 'शाही शुभ विवाह निमंत्रण',
        message: 'मांगलिक परिणय उत्सव के पावन अवसर पर वर-वधू को आशीर्वाद देने हेतु सपरिवार पधारने का सादर आमंत्रण है।',
        eventDetails: 'रविवार, 24 नवम्बर · सायं 7:00 बजे · राजवाड़ा पैलेस, राँची',
        sender: 'दर्शनाभिलाषी — समस्त शर्मा एवं वर्मा परिवार',
      },
      en: {
        invocation: 'With the Blessings of Lord Ganesha',
        title: 'Aryan weds Ananya',
        subtitle: 'Royal Wedding Invitation',
        message: 'We cordially request the honor of your gracious presence and blessings as our children unite in sacred matrimony.',
        eventDetails: 'Sunday, 24 Nov · 7:00 PM · Rajwada Palace, Ranchi',
        sender: 'Cordially Invited By — Sharma & Verma Families',
      },
    },
  },
  {
    id: 'royal-shaadi-02',
    category: 'shaadi',
    designNumber: 2,
    designLabelHi: 'हाथीदांत बनारस विवाह पत्र',
    designLabelEn: 'Ivory Banaras Patrika',
    themeId: 'ivory-parchment-gold',
    frameStyle: 'palace_pillars',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ वक्रतुण्ड महाकाय · शुभ विवाह ॥',
        title: 'रोहित संग प्रिया',
        subtitle: 'पावन परिणय सूत्र निमंत्रण',
        message: 'ईश्वर की असीम कृपा से आयोजित इस मंगल विवाह समारोह में आपकी गरिमामयी उपस्थिति हमारे हर्ष को द्विगुणित करेगी।',
        eventDetails: 'शनिवार, 12 दिसम्बर · रात्रि 8:00 बजे · स्वर्ण मंडपम हॉल',
        sender: 'स्वागतोत्सुक — समस्त परिवारजन',
      },
      en: {
        invocation: 'Auspicious Wedding Scroll',
        title: 'Rohit weds Priya',
        subtitle: 'Sacred Union Celebration',
        message: 'Together with our families, we joyfully invite you to celebrate the wedding ceremony and bless the newlyweds.',
        eventDetails: 'Saturday, 12 Dec · 8:00 PM · Swarna Mandapam Hall',
        sender: 'With Joyful Hearts — Both Families',
      },
    },
  },
  {
    id: 'royal-shaadi-03',
    category: 'shaadi',
    designNumber: 3,
    designLabelHi: 'पन्ना ताज शाही निकाह व विवाह',
    designLabelEn: 'Emerald Taj Royal Wedding',
    themeId: 'emerald-taj-art',
    frameStyle: 'shahi_darbar',
    motif: 'palace',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही विवाह एवं प्रीतिभोज ॥',
        title: 'विवान संग मीरा',
        subtitle: 'दो दिलों और दो परिवारों का मंगल मिलन',
        message: 'शहनाई की मधुर गूँज और स्नेहिल आशीर्वाद के बीच इस शाही विवाह उत्सव में पधारकर हमें कृतार्थ करें।',
        eventDetails: 'शुक्रवार, 18 दिसम्बर · सायं 7:30 बजे · रॉयल हेरिटेज लॉन',
        sender: 'निवेदक — समस्त परिवार एवं स्नेहीजन',
      },
      en: {
        invocation: 'Imperial Wedding & Reception',
        title: 'Vivaan & Meera',
        subtitle: 'A Royal Union of Two Hearts',
        message: 'Join us beneath golden arches for an evening of timeless traditions, royal hospitality, and heartfelt celebration.',
        eventDetails: 'Friday, 18 Dec · 7:30 PM · Royal Heritage Lawn',
        sender: 'Hosted with Love — Both Families',
      },
    },
  },
  {
    id: 'royal-shaadi-04',
    category: 'shaadi',
    designNumber: 4,
    designLabelHi: 'जयपुर गुलाबी उदयपुर शादी',
    designLabelEn: 'Jaipur Rose Palace Shaadi',
    themeId: 'jaipur-rose-velvet',
    frameStyle: 'rajput_crest',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ श्री गणेशाय नमः · पधारो म्हारे देश ॥',
        title: 'कबीर संग काव्या',
        subtitle: 'रजवाड़ी शुभ विवाह उत्सव',
        message: 'हल्दी, मेहँदी, संगीत और पावन फेरों के इस भव्य उत्सव में आप सपरिवार सादर आमंत्रित हैं।',
        eventDetails: 'रविवार, 27 दिसम्बर · सायं 6:30 बजे · जयपुर हवेली गार्डन',
        sender: 'विनीत — समस्त परिवारजन',
      },
      en: {
        invocation: 'Royal Rajputana Celebration',
        title: 'Kabir weds Kavya',
        subtitle: 'Grand Heritage Wedding',
        message: 'From vibrant Haldi & Sangeet to the sacred wedding vows, we invite you to share in every joyful moment.',
        eventDetails: 'Sunday, 27 Dec · 6:30 PM · Jaipur Haveli Garden',
        sender: 'With Warmest Welcome — Our Family',
      },
    },
  },
  {
    id: 'royal-shaadi-05',
    category: 'shaadi',
    designNumber: 5,
    designLabelHi: 'मोरपंखी मयूर मंगल विवाह',
    designLabelEn: 'Peacock Darbar Matrimony',
    themeId: 'peacock-teal-gold',
    frameStyle: 'peacock_crown',
    motif: 'peacock',
    defaultCopy: {
      hi: {
        invocation: '॥ मंगलम् भगवान विष्णुः ॥',
        title: 'सिद्धार्थ संग तन्वी',
        subtitle: 'शाही विवाह एवं आशीर्वाद समारोह',
        message: 'परमपिता परमेश्वर की कृपा से हमारे परिवार में आयोजित इस पावन विवाह में आपकी उपस्थिति हमारे लिए परम सौभाग्य होगी।',
        eventDetails: 'शनिवार, 9 जनवरी · रात्रि 7:30 बजे · मयूर महल बैंक्वेट',
        sender: 'स्नेहाकांक्षी — समस्त परिवार',
      },
      en: {
        invocation: 'Sacred Vows · Eternal Bond',
        title: 'Siddharth weds Tanvi',
        subtitle: 'Wedding Ceremony & Dinner',
        message: 'With gratitude and joy, we invite you and your family to witness their sacred vows and grace the royal banquet.',
        eventDetails: 'Saturday, 9 Jan · 7:30 PM · Mayur Mahal Banquet',
        sender: 'Awaiting Your Presence — Both Families',
      },
    },
  },
  {
    id: 'royal-shaadi-06',
    category: 'shaadi',
    designNumber: 6,
    designLabelHi: 'मखमली लाल शुभ लग्न',
    designLabelEn: 'Crimson Velvet Shubh Lagn',
    themeId: 'crimson-diya-art',
    frameStyle: 'velvet_filigree',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ लग्न · सात फेरों का वचन ॥',
        title: 'आदित्य संग साक्षी',
        subtitle: 'पावन विवाह व स्वागत समारोह',
        message: 'सात जन्मों के इस पवित्र बंधन को आपका स्नेह और आशीर्वाद मिले — इसी अभिलाषा के साथ सादर निमंत्रण।',
        eventDetails: 'गुरुवार, 21 जनवरी · सायं 7:00 बजे · दीप महल रिसॉर्ट',
        sender: 'आकांक्षी — समस्त परिवारजन',
      },
      en: {
        invocation: 'Seven Sacred Vows of Forever',
        title: 'Aditya weds Sakshi',
        subtitle: 'Wedding & Grand Reception',
        message: 'Bless the couple as they embark on a lifetime of companionship, devotion, and happiness together.',
        eventDetails: 'Thursday, 21 Jan · 7:00 PM · Deep Mahal Resort',
        sender: 'With Blessings — Entire Family',
      },
    },
  },
  {
    id: 'royal-shaadi-07',
    category: 'shaadi',
    designNumber: 7,
    designLabelHi: 'शाही जामुनी संगीत व रिसेप्शन',
    designLabelEn: 'Plum Rose-Gold Reception',
    themeId: 'royal-plum-rosegold',
    frameStyle: 'baroque_floral',
    motif: 'rings',
    defaultCopy: {
      hi: {
        invocation: '॥ भव्य स्वागत एवं प्रीतिभोज ॥',
        title: 'अर्जुन संग रिया',
        subtitle: 'शाही विवाह रिसेप्शन निमंत्रण',
        message: 'नवदम्पति को शुभाशीष प्रदान करने एवं स्वादिष्ट प्रीतिभोज का आनंद लेने हेतु आप सपरिवार पधारें।',
        eventDetails: 'रविवार, 31 जनवरी · रात्रि 8:00 बजे · ग्रैंड रॉयल पैलेस',
        sender: 'स्वागतकर्ता — समस्त परिवार',
      },
      en: {
        invocation: 'Royal Wedding Reception',
        title: 'Arjun & Riya',
        subtitle: 'Evening of Music & Royal Feast',
        message: 'Please join us for a dazzling reception gala honoring the newlyweds with blessings, music, and fine dining.',
        eventDetails: 'Sunday, 31 Jan · 8:00 PM · Grand Royal Palace',
        sender: 'Warmly Welcoming You — Both Families',
      },
    },
  },
  {
    id: 'royal-shaadi-08',
    category: 'shaadi',
    designNumber: 8,
    designLabelHi: 'केसरिया कलश मांगलिक कार्ड',
    designLabelEn: 'Saffron Kalash Vivah',
    themeId: 'saffron-darbar',
    frameStyle: 'lotus_mandala',
    motif: 'ganesha_kalash',
    defaultCopy: {
      hi: {
        invocation: '॥ ॐ श्री गणेशाय नमः ॥',
        title: 'दीपक संग पूजा',
        subtitle: 'मांगलिक शुभ विवाह आमंत्रण',
        message: 'बजेंगी शहनाइयाँ और सजेगा मंडप प्यारा — हमारे इस पावन विवाह उत्सव में पधारना है आपको सपरिवार हमारा।',
        eventDetails: 'बुधवार, 10 फरवरी · सायं 7:00 बजे · मंगल भवन परिसर',
        sender: 'निवेदक — समस्त माता-पिता एवं परिवार',
      },
      en: {
        invocation: 'Traditional Auspicious Wedding',
        title: 'Deepak weds Pooja',
        subtitle: 'Manglik Wedding Invitation',
        message: 'With joyful hearts and traditional grace, we invite your entire family to shower blessings on our wedding day.',
        eventDetails: 'Wednesday, 10 Feb · 7:00 PM · Mangal Bhawan Grounds',
        sender: 'With Respect & Love — Parents & Family',
      },
    },
  },
  {
    id: 'royal-shaadi-09',
    category: 'shaadi',
    designNumber: 9,
    designLabelHi: 'शैम्पेन मोती शाही परिणय',
    designLabelEn: 'Champagne Pearl Vivah',
    themeId: 'champagne-cream-pearl',
    frameStyle: 'imperial_double',
    motif: 'rings',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ परिणय उत्सव ॥',
        title: 'राघव संग नंदिनी',
        subtitle: 'शाही सगाई एवं विवाह निमंत्रण',
        message: 'स्नेह और विश्वास के इस पावन संगम पर आपकी उपस्थिति ही हमारे लिए सबसे बड़ा उपहार है।',
        eventDetails: 'शुक्रवार, 19 फरवरी · सायं 7:30 बजे · पर्ल कोर्टयार्ड पैलेस',
        sender: 'सस्नेह आमंत्रक — दोनों परिवार',
      },
      en: {
        invocation: 'Royal Engagement & Wedding',
        title: 'Raghav & Nandini',
        subtitle: 'An Imperial Celebration of Love',
        message: 'Your gracious presence and heartfelt blessings are the greatest gift as we begin our forever together.',
        eventDetails: 'Friday, 19 Feb · 7:30 PM · Pearl Courtyard Palace',
        sender: 'With Affection — Both Families',
      },
    },
  },
  {
    id: 'royal-shaadi-10',
    category: 'shaadi',
    designNumber: 10,
    designLabelHi: 'काला मखमल स्वर्ण रिसेप्शन',
    designLabelEn: 'Obsidian Gold Royal Gala',
    themeId: 'obsidian-gold-luxury',
    frameStyle: 'starlight_crest',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही विवाह महा-उत्सव ॥',
        title: 'देव संग ईशा',
        subtitle: 'रॉयल नाइट विवाह समारोह',
        message: 'सितारों से सजी इस शाही शाम में हमारे जीवन के सबसे खूबसूरत अध्याय की शुरुआत में सपरिवार शामिल हों।',
        eventDetails: 'शनिवार, 27 फरवरी · रात्रि 8:00 बजे · इम्पीरियल दरबार हॉल',
        sender: 'सादर आमंत्रित — समस्त परिवार',
      },
      en: {
        invocation: 'Imperial Evening Matrimony',
        title: 'Dev weds Isha',
        subtitle: 'Royal Velvet Wedding Gala',
        message: 'Step into an unforgettable night of royal splendor, warm melodies, and eternal vows as two souls become one.',
        eventDetails: 'Saturday, 27 Feb · 8:00 PM · Imperial Darbar Hall',
        sender: 'Cordially Yours — Both Families',
      },
    },
  },

  // =========================================================================
  // 10 ROYAL ANNIVERSARY CARDS (सालगिरह कार्ड्स)
  // =========================================================================
  {
    id: 'royal-anniversary-01',
    category: 'anniversary',
    designNumber: 1,
    designLabelHi: 'पन्ना ताज अमर प्रेम सालगिरह',
    designLabelEn: 'Emerald Taj Forever',
    themeId: 'emerald-taj-art',
    frameStyle: 'mughal_arch',
    motif: 'palace',
    defaultCopy: {
      hi: {
        invocation: '॥ अमर प्रेम · पावन दाम्पत्य ॥',
        title: 'विवाह वर्षगाँठ बधाई',
        subtitle: 'अटूट प्रेम और साथ का शाही उत्सव',
        message: 'आप दोनों की यह खूबसूरत जोड़ी सदैव मुस्कुराती रहे, प्यार और विश्वास हर गुजरते वर्ष के साथ और भी गहरा होता जाए।',
        eventDetails: 'शुभ विवाह वर्षगाँठ · सदा साथ रहें',
        sender: 'हार्दिक शुभकामनाएं — समस्त परिवार',
      },
      en: {
        invocation: 'Timeless Love · Royal Heritage',
        title: 'Happy Anniversary',
        subtitle: 'Celebrating a Lifetime of Devotion',
        message: 'May your beautiful bond grow richer with every passing year, blessed with laughter, harmony, and royal grace.',
        eventDetails: 'Wedding Anniversary · Forever Together',
        sender: 'With Endless Love — Entire Family',
      },
    },
  },
  {
    id: 'royal-anniversary-02',
    category: 'anniversary',
    designNumber: 2,
    designLabelHi: 'शाही जामुनी सिल्वर जुबली 25वीं',
    designLabelEn: 'Plum Rose-Gold 25th Jubilee',
    themeId: 'royal-plum-rosegold',
    frameStyle: 'baroque_floral',
    motif: 'rings',
    defaultCopy: {
      hi: {
        invocation: '॥ रजत जयंती · 25 गौरवशाली वर्ष ॥',
        title: '25वीं सालगिरह मुबारक',
        subtitle: 'प्रेम, समर्पण और साथ के 25 स्वर्णिम साल',
        message: 'आपकी पच्चीस वर्षों की यह प्रेममयी यात्रा हम सभी के लिए प्रेरणा है। ईश्वर आपको सदा स्वस्थ और प्रसन्न रखें।',
        eventDetails: '25वीं रजत जयंती · शाही उत्सव',
        sender: 'सादर बधाई — बच्चे एवं समस्त परिवार',
      },
      en: {
        invocation: 'Silver Jubilee · 25 Glorious Years',
        title: '25th Anniversary',
        subtitle: 'A Quarter Century of Pure Love',
        message: 'Twenty-five remarkable years of shared dreams, strength, and grace. May the coming decades shine even brighter.',
        eventDetails: 'Silver Jubilee Celebration · 25 Years',
        sender: 'With Pride & Love — Family & Friends',
      },
    },
  },
  {
    id: 'royal-anniversary-03',
    category: 'anniversary',
    designNumber: 3,
    designLabelHi: 'काला मखमल स्वर्ण जयंती 50वीं',
    designLabelEn: 'Obsidian 50th Golden Jubilee',
    themeId: 'obsidian-gold-luxury',
    frameStyle: 'imperial_double',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ स्वर्ण जयंती · 50 पावन वर्ष ॥',
        title: '50वीं सालगिरह बधाई',
        subtitle: 'अर्धशतक का शाही दाम्पत्य गौरव',
        message: 'पचास वर्षों के अटूट स्नेह, संस्कार और आशीर्वाद ने हमारे पूरे परिवार को सँवारा है। आपको कोटि-कोटि नमन एवं बधाई!',
        eventDetails: '50वीं स्वर्ण जयंती · अमूल्य विरासत',
        sender: 'सप्रेम प्रणाम — समस्त परिवारजन',
      },
      en: {
        invocation: 'Golden Jubilee · 50 Sacred Years',
        title: '50th Anniversary',
        subtitle: 'Half a Century of Royal Companionship',
        message: 'Fifty golden years of unwavering love and wisdom have blessed every generation around you. Wishing you eternal joy.',
        eventDetails: 'Golden Jubilee · 50 Years Together',
        sender: 'Honoring You Always — Loving Family',
      },
    },
  },
  {
    id: 'royal-anniversary-04',
    category: 'anniversary',
    designNumber: 4,
    designLabelHi: 'जयपुर गुलाबी प्रथम वर्षगाँठ',
    designLabelEn: 'Jaipur Rose First Year',
    themeId: 'jaipur-rose-velvet',
    frameStyle: 'velvet_filigree',
    motif: 'roses',
    defaultCopy: {
      hi: {
        invocation: '॥ प्रथम विवाह वर्षगाँठ ॥',
        title: 'पहली सालगिरह मुबारक',
        subtitle: 'साथ बिताए पहले सुनहरे वर्ष का जश्न',
        message: 'शादी का पहला साल मुबारक हो! यूँ ही हर दिन नई खुशियों, मधुर यादों और बेइंतहा प्यार से सजा रहे।',
        eventDetails: 'प्रथम वर्षगाँठ · अनंत सफ़र की शुरुआत',
        sender: 'ढेर सारा प्यार — स्नेहीजन',
      },
      en: {
        invocation: 'First Year of Forever',
        title: '1st Anniversary',
        subtitle: 'To Your First Golden Year Together',
        message: 'Cheers to your very first year of wedded bliss! May every year ahead be filled with deeper romance and joy.',
        eventDetails: 'First Milestone · Forever to Go',
        sender: 'Sending Love — Friends & Family',
      },
    },
  },
  {
    id: 'royal-anniversary-05',
    category: 'anniversary',
    designNumber: 5,
    designLabelHi: 'हाथीदांत शाही दाम्पत्य पत्र',
    designLabelEn: 'Ivory Calligraphy Bond',
    themeId: 'ivory-parchment-gold',
    frameStyle: 'lotus_mandala',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ सप्तपदी का पावन बंधन ॥',
        title: 'शुभ विवाह वर्षगाँठ',
        subtitle: 'मंगलमय जीवन यात्रा की हार्दिक बधाई',
        message: 'सात फेरों का यह पवित्र बंधन युगों-युगों तक सुख, समृद्धि और आत्मीयता की सुगंध बिखेरता रहे।',
        eventDetails: 'मंगल वर्षगाँठ · स्नेहिल कामना',
        sender: 'शुभेच्छु — आपका परिवार',
      },
      en: {
        invocation: 'Sacred Companionship Scroll',
        title: 'Happy Anniversary',
        subtitle: 'Blessings on Your Life Journey',
        message: 'May your sacred union continue to blossom with tenderness, mutual respect, and timeless serenity year after year.',
        eventDetails: 'Auspicious Anniversary · Warm Wishes',
        sender: 'Warmly — With Love & Respect',
      },
    },
  },
  {
    id: 'royal-anniversary-06',
    category: 'anniversary',
    designNumber: 6,
    designLabelHi: 'मखमली लाल सात जन्म साथ',
    designLabelEn: 'Crimson Velvet Eternal Bond',
    themeId: 'crimson-diya-art',
    frameStyle: 'rajput_crest',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ जन्म-जन्मांतर का साथ ॥',
        title: 'सालगिरह की बधाई',
        subtitle: 'आपकी प्यारी जोड़ी सदा सलामत रहे',
        message: 'दीपों की तरह आपका जीवन सदा रोशन रहे और आप दोनों एक-दूसरे की ताकत व मुस्कान बने रहें।',
        eventDetails: 'पावन वर्षगाँठ · मंगल उत्सव',
        sender: 'सप्रेम बधाई — समस्त परिवार',
      },
      en: {
        invocation: 'A Royal Flame of Devotion',
        title: 'Joyful Anniversary',
        subtitle: 'May Your Light Shine Forever',
        message: 'Like golden lamps glowing side by side, may your love keep illuminating every season of your lives together.',
        eventDetails: 'Anniversary Celebration · Eternal Glow',
        sender: 'With Warmest Blessings — Family',
      },
    },
  },
  {
    id: 'royal-anniversary-07',
    category: 'anniversary',
    designNumber: 7,
    designLabelHi: 'मोरपंखी दशक उत्सव (10 वर्ष)',
    designLabelEn: 'Peacock Decade of Love',
    themeId: 'peacock-teal-gold',
    frameStyle: 'peacock_crown',
    motif: 'peacock',
    defaultCopy: {
      hi: {
        invocation: '॥ स्नेह और विश्वास के सुनहरे वर्ष ॥',
        title: 'सालगिरह मुबारक हो',
        subtitle: 'खुशियों से भरा एक अद्भुत सफ़र',
        message: 'हर मोड़ पर एक-दूसरे का हाथ थामे रहने की आपकी कहानी सचमुच बेहद खास है। अनंत मंगलकामनाएं!',
        eventDetails: 'यादगार वर्षगाँठ · शाही बधाई',
        sender: 'स्नेह सहित — मित्र व परिवार',
      },
      en: {
        invocation: 'A Decade of Royal Grace',
        title: 'Happy Anniversary',
        subtitle: 'Tenfold Joy, Endless Memories',
        message: 'Walking hand in hand through every season, you have built a love story worthy of admiration. Cheers to forever!',
        eventDetails: 'Cherished Milestone · Golden Years',
        sender: 'Celebrating You — Friends & Family',
      },
    },
  },
  {
    id: 'royal-anniversary-08',
    category: 'anniversary',
    designNumber: 8,
    designLabelHi: 'नीलम नक्षत्र जीवनसाथी कार्ड',
    designLabelEn: 'Sapphire Starlight Couple',
    themeId: 'indigo-rajput-gold',
    frameStyle: 'starlight_crest',
    motif: 'star_crest',
    defaultCopy: {
      hi: {
        invocation: '॥ तारों सी चमकती प्यारी जोड़ी ॥',
        title: 'हैप्पी एनिवर्सरी',
        subtitle: 'दो आत्माओं का सुंदर संगम',
        message: 'चाँद-तारों की तरह आपका रिश्ता हमेशा दमकता रहे और हर दिन आपके लिए नए आनंद की सौगात लाए।',
        eventDetails: 'शुभ विवाह वर्षगाँठ · मधुर संध्या',
        sender: 'दिल से बधाई — आपके अपने',
      },
      en: {
        invocation: 'Written in the Royal Stars',
        title: 'Happy Anniversary',
        subtitle: 'Two Souls, One Beautiful Destiny',
        message: 'May your love continue to sparkle like starlight over a royal night, growing deeper and sweeter every day.',
        eventDetails: 'Starlight Anniversary · Endless Love',
        sender: 'From the Heart — Always Wishing You Well',
      },
    },
  },
  {
    id: 'royal-anniversary-09',
    category: 'anniversary',
    designNumber: 9,
    designLabelHi: 'शैम्पेन मोती माता-पिता सालगिरह',
    designLabelEn: 'Champagne Pearl Parents',
    themeId: 'champagne-cream-pearl',
    frameStyle: 'palace_pillars',
    motif: 'roses',
    defaultCopy: {
      hi: {
        invocation: '॥ पूज्य माता-पिता को सादर नमन ॥',
        title: 'मम्मी-पापा सालगिरह बधाई',
        subtitle: 'हमारी दुनिया के सबसे प्यारे आदर्श',
        message: 'आपके स्नेह, त्याग और आशीर्वाद से ही हमारा जीवन सार्थक है। ईश्वर आपको दीर्घायु और सदा खुशहाल रखें।',
        eventDetails: 'माता-पिता विवाह वर्षगाँठ · सादर प्रणाम',
        sender: 'आपका स्नेही परिवार एवं बच्चे',
      },
      en: {
        invocation: 'To Our Dearest Parents',
        title: 'Happy Anniversary',
        subtitle: 'Our Greatest Inspiration in Love',
        message: 'Thank you for showing us what true devotion, patience, and family warmth mean. Wishing you boundless joy always.',
        eventDetails: 'Parents Anniversary · Eternal Gratitude',
        sender: 'With All Our Love — Your Children & Family',
      },
    },
  },
  {
    id: 'royal-anniversary-10',
    category: 'anniversary',
    designNumber: 10,
    designLabelHi: 'राजपूताना मैरून शाही जोड़ी',
    designLabelEn: 'Rajputana Royal Couple',
    themeId: 'rajput-maroon-art',
    frameStyle: 'shahi_darbar',
    motif: 'rings',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही दाम्पत्य अभिनंदन ॥',
        title: 'विवाह वर्षगाँठ शुभकामना',
        subtitle: 'प्रेम और सम्मान का राजसी उत्सव',
        message: 'आप दोनों का साथ यूँ ही राजसी वैभव, हँसी-खुशी और अखंड प्रेम के साथ सदा महकता रहे।',
        eventDetails: 'शाही वर्षगाँठ समारोह · मंगल कामना',
        sender: 'सादर शुभेच्छु — समस्त परिवार',
      },
      en: {
        invocation: 'Imperial Celebration of Union',
        title: 'Royal Anniversary',
        subtitle: 'Honoring a Truly Regal Bond',
        message: 'May your marriage remain a royal sanctuary of love, laughter, mutual pride, and abundant blessings forever.',
        eventDetails: 'Grand Anniversary · Timeless Grace',
        sender: 'With Warmest Wishes — Entire Family',
      },
    },
  },

  // =========================================================================
  // 10 ROYAL BIRTHDAY CARDS (जन्मदिन कार्ड्स)
  // =========================================================================
  {
    id: 'royal-birthday-01',
    category: 'birthday',
    designNumber: 1,
    designLabelHi: 'नीलम राजमुकुट शाही जन्मदिन',
    designLabelEn: 'Sapphire Crown Birthday',
    themeId: 'sapphire-crown-art',
    frameStyle: 'starlight_crest',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ जन्मदिन का शाही अभिनंदन ॥',
        title: 'जन्मदिन मुबारक हो!',
        subtitle: 'दीर्घायु, यश और अपार खुशियों की कामना',
        message: 'ईश्वर आपको उत्तम स्वास्थ्य, स्वर्णिम सफलता और हर कदम पर राजसी सम्मान प्रदान करें। आपका हर सपना साकार हो!',
        eventDetails: 'शुभ जन्मदिवस · विशेष उत्सव',
        sender: 'ढेर सारी शुभकामनाएं — आपका परिवार',
      },
      en: {
        invocation: 'A Royal Salute on Your Special Day',
        title: 'Happy Birthday!',
        subtitle: 'Wishing You Majesty, Joy & Triumph',
        message: 'May this magnificent new year of your life crown you with radiant health, grand achievements, and boundless happiness.',
        eventDetails: 'Royal Birthday · Celebrate in Style',
        sender: 'With Warmest Wishes — Your Family',
      },
    },
  },
  {
    id: 'royal-birthday-02',
    category: 'birthday',
    designNumber: 2,
    designLabelHi: 'मखमली लाल सुनहरा जन्मदिवस',
    designLabelEn: 'Crimson Velvet Golden Day',
    themeId: 'crimson-diya-art',
    frameStyle: 'mughal_arch',
    motif: 'cake',
    defaultCopy: {
      hi: {
        invocation: '॥ शतायु भव · शुभ जन्मदिवस ॥',
        title: 'शुभ जन्मदिन बधाई',
        subtitle: 'खुशियों और उल्लास का पावन दिन',
        message: 'आपके जीवन में हर सुबह नई उमंग लेकर आए और आने वाला वर्ष आपको नई ऊँचाइयों व सुख-समृद्धि से भर दे।',
        eventDetails: 'जन्मदिन उत्सव · अनंत आशीर्वाद',
        sender: 'सप्रेम बधाई — समस्त स्नेहीजन',
      },
      en: {
        invocation: 'Blessed With Long Life & Grace',
        title: 'Happy Birthday',
        subtitle: 'A Day of Celebration & Joy',
        message: 'Wishing you a royal day brimming with sweet laughter, heartfelt surprises, and golden memories that last forever.',
        eventDetails: 'Birthday Celebration · Golden Year Ahead',
        sender: 'With Lots of Love — Family & Friends',
      },
    },
  },
  {
    id: 'royal-birthday-03',
    category: 'birthday',
    designNumber: 3,
    designLabelHi: 'जयपुर गुलाबी राजकुमारी जन्मदिन',
    designLabelEn: 'Jaipur Rose Queen Birthday',
    themeId: 'jaipur-rose-velvet',
    frameStyle: 'baroque_floral',
    motif: 'roses',
    defaultCopy: {
      hi: {
        invocation: '॥ मुस्कान और वैभव का उत्सव ॥',
        title: 'हैप्पी बर्थडे डियर!',
        subtitle: 'आपकी मुस्कान यूँ ही सदा खिलती रहे',
        message: 'गुलाबों की तरह आपका जीवन महकता रहे, हर ख्वाहिश पूरी हो और खुशियाँ आपके कदम चूमती रहें।',
        eventDetails: 'रॉयल बर्थडे सेलिब्रेशन · खास दिन',
        sender: 'अनंत स्नेह सहित — आपके अपने',
      },
      en: {
        invocation: 'For Someone Truly Extraordinary',
        title: 'Happy Birthday!',
        subtitle: 'Shining Brighter Every Single Year',
        message: 'May your life bloom like royal roses—filled with elegance, endless warmth, sweet dreams, and joyful milestones.',
        eventDetails: 'Special Birthday · Queen of the Day',
        sender: 'Sending Warm Hugs — With Love',
      },
    },
  },
  {
    id: 'royal-birthday-04',
    category: 'birthday',
    designNumber: 4,
    designLabelHi: 'काला मखमल स्वर्ण सितारा जन्मदिन',
    designLabelEn: 'Obsidian Gold VIP Birthday',
    themeId: 'obsidian-gold-luxury',
    frameStyle: 'imperial_double',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ स्वर्णिम जन्मदिन सम्मान ॥',
        title: 'शाही जन्मदिन बधाई',
        subtitle: 'सितारों सी चमकती रहे आपकी कामयाबी',
        message: 'आपका व्यक्तित्व और कर्मठता हम सबके लिए प्रेरणा है। जन्मदिन पर असीम सफलता और गौरव की हार्दिक शुभकामनाएं!',
        eventDetails: 'रॉयल माइलस्टोन · सुनहरा वर्ष',
        sender: 'हार्दिक अभिनंदन — मित्र व परिवार',
      },
      en: {
        invocation: 'Golden Milestone Celebration',
        title: 'Royal Birthday!',
        subtitle: 'Here Is to a Legend in the Making',
        message: 'Wishing you a year of bold victories, timeless style, unshakable peace, and unforgettable royal celebrations.',
        eventDetails: 'VIP Celebration · Golden Year',
        sender: 'Cheers to You — Friends & Family',
      },
    },
  },
  {
    id: 'royal-birthday-05',
    category: 'birthday',
    designNumber: 5,
    designLabelHi: 'हाथीदांत शाही दीर्घायु आशीर्वाद',
    designLabelEn: 'Ivory Heritage Blessing',
    themeId: 'ivory-parchment-gold',
    frameStyle: 'lotus_mandala',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ जीवेम शरदः शतम् ॥',
        title: 'पावन जन्मदिवस बधाई',
        subtitle: 'ईश्वर आपको सौ वर्ष का सुखमय जीवन दें',
        message: 'कमल की भाँति आपका जीवन सदैव पवित्र, शांत और यशस्वी बना रहे। बड़े-बुजुर्गों का आशीर्वाद सदा आपके साथ हो।',
        eventDetails: 'शुभ जन्मदिवस · मंगल आशीष',
        sender: 'शुभाशीष — समस्त परिवारजन',
      },
      en: {
        invocation: 'May You Live a Hundred Glorious Years',
        title: 'Blessed Birthday',
        subtitle: 'Honoring Your Life With Grace',
        message: 'May peace, wisdom, good health, and divine favor guide every step of your journey in the beautiful year ahead.',
        eventDetails: 'Auspicious Birthday · Sacred Wishes',
        sender: 'With Blessings — Entire Family',
      },
    },
  },
  {
    id: 'royal-birthday-06',
    category: 'birthday',
    designNumber: 6,
    designLabelHi: 'पन्ना महल शाही जन्मदिन',
    designLabelEn: 'Emerald Palace Birthday',
    themeId: 'emerald-taj-art',
    frameStyle: 'palace_pillars',
    motif: 'cake',
    defaultCopy: {
      hi: {
        invocation: '॥ राजमहल उत्सव · शुभ जन्मदिन ॥',
        title: 'जन्मदिन की हार्दिक बधाई',
        subtitle: 'सुख, समृद्धि और नई ऊँचाइयों का वर्ष',
        message: 'पन्ने की तरह आपका जीवन सदा हरा-भरा, समृद्ध और आनंदमय रहे। जन्मदिन के इस पावन दिन पर ढेरों शुभकामनाएं!',
        eventDetails: 'भव्य जन्मदिन उत्सव · खुशियों की सौगात',
        sender: 'सप्रेम — आपका शुभचिंतक परिवार',
      },
      en: {
        invocation: 'Emerald Palace Celebration',
        title: 'Happy Birthday!',
        subtitle: 'A Year of Abundance & Splendor',
        message: 'May your days sparkle with prosperity, cherished company, and grand moments worth celebrating forever.',
        eventDetails: 'Grand Birthday · Royal Wishes',
        sender: 'With Warmest Regards — Family',
      },
    },
  },
  {
    id: 'royal-birthday-07',
    category: 'birthday',
    designNumber: 7,
    designLabelHi: 'केसरिया सूर्यतेज जन्मदिन',
    designLabelEn: 'Saffron Sunshine Birthday',
    themeId: 'saffron-darbar',
    frameStyle: 'rajput_crest',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ तेजस्वी भव · आयुष्मान भव ॥',
        title: 'शुभ जन्मदिवस!',
        subtitle: 'सूर्य सा तेज और हिमालय सा गौरव मिले',
        message: 'जन्मदिन की अनंत मंगलकामनाएं! आपके जीवन में सदैव नई ऊर्जा, आत्मविश्वास और सफलता का प्रकाश बना रहे।',
        eventDetails: 'मंगल जन्मदिवस · स्वर्णिम भविष्य',
        sender: 'सस्नेह आशीर्वाद — समस्त परिवार',
      },
      en: {
        invocation: 'Radiant Strength & Long Life',
        title: 'Happy Birthday!',
        subtitle: 'Shine With Warmth & Courage',
        message: 'May the year ahead fill your life with vibrant energy, inspiring adventures, and golden victories at every turn.',
        eventDetails: 'Bright Celebration · Golden Horizon',
        sender: 'Wishing You the Best — Always',
      },
    },
  },
  {
    id: 'royal-birthday-08',
    category: 'birthday',
    designNumber: 8,
    designLabelHi: 'मोरपंखी खुशियों का जन्मदिन',
    designLabelEn: 'Peacock Royal Celebration',
    themeId: 'peacock-teal-gold',
    frameStyle: 'peacock_crown',
    motif: 'peacock',
    defaultCopy: {
      hi: {
        invocation: '॥ रंगों और उमंग का जन्मदिन ॥',
        title: 'जन्मदिन मुबारक!',
        subtitle: 'हर पल हो संगीत और मुस्कान से भरा',
        message: 'मोरपंख के रंगों जैसी खूबसूरत खुशियाँ आपके जीवन को सजाएं। आज का दिन आपके लिए बेहद यादगार बने!',
        eventDetails: 'शाही जन्मदिन पार्टी · आनंद उत्सव',
        sender: 'ढेर सारी बधाई — दोस्त एवं परिवार',
      },
      en: {
        invocation: 'Vibrant Royal Birthday',
        title: 'Happy Birthday!',
        subtitle: 'May Every Moment Sparkle With Joy',
        message: 'Like the shimmering hues of a royal peacock, may your new year overflow with color, creativity, and joy.',
        eventDetails: 'Joyful Celebration · Memorable Day',
        sender: 'Celebrating You Today — Friends & Family',
      },
    },
  },
  {
    id: 'royal-birthday-09',
    category: 'birthday',
    designNumber: 9,
    designLabelHi: 'शाही जामुनी रोज़-गोल्ड बर्थडे',
    designLabelEn: 'Plum Rose-Gold Sparkle',
    themeId: 'royal-plum-rosegold',
    frameStyle: 'velvet_filigree',
    motif: 'star_crest',
    defaultCopy: {
      hi: {
        invocation: '॥ खास इंसान के लिए खास दुआ ॥',
        title: 'जन्मदिन की अनंत बधाई',
        subtitle: 'दिल की हर दुआ आज पूरी हो',
        message: 'आपके जैसा प्यारा इंसान हर किसी के जीवन में रोशनी भर देता है। खुश रहें, मुस्कुराते रहें — जन्मदिन मुबारक!',
        eventDetails: 'अविस्मरणीय जन्मदिन · स्नेहिल भेंट',
        sender: 'दिल से शुभकामनाएं — आपका अपना',
      },
      en: {
        invocation: 'A Royal Wish From the Heart',
        title: 'Happy Birthday!',
        subtitle: 'May Every Heartfelt Wish Come True',
        message: 'You bring grace and kindness wherever you go. May today return that warmth to you a hundredfold.',
        eventDetails: 'Unforgettable Birthday · Sent With Love',
        sender: 'With Deepest Affection — Yours Always',
      },
    },
  },
  {
    id: 'royal-birthday-10',
    category: 'birthday',
    designNumber: 10,
    designLabelHi: 'शैम्पेन मोती ग्रैंड बर्थडे',
    designLabelEn: 'Champagne Pearl Milestone',
    themeId: 'champagne-cream-pearl',
    frameStyle: 'shahi_darbar',
    motif: 'cake',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही जन्मदिन आमंत्रण व बधाई ॥',
        title: 'शुभ जन्मदिन उत्सव',
        subtitle: 'स्वर्णिम स्मृतियों और अपनों का संगम',
        message: 'खुशियों का यह सुनहरा दिन आपके जीवन में अनगिनत मधुर यादें और अपनों का भरपूर प्यार लेकर आए।',
        eventDetails: 'शाही जन्मदिवस · सपरिवार शुभकामनाएं',
        sender: 'सादर स्नेह — समस्त परिवारजन',
      },
      en: {
        invocation: 'Champagne & Pearl Celebration',
        title: 'Happy Birthday!',
        subtitle: 'Golden Memories & Cherished Company',
        message: 'Wishing you a day steeped in royal warmth, joyful toasts, cherished family laughter, and bright horizons.',
        eventDetails: 'Milestone Birthday · Timeless Joy',
        sender: 'With Warmest Celebration — Entire Family',
      },
    },
  },

  // =========================================================================
  // 10 ROYAL HAPPY NEW YEAR 2027 CARDS (नववर्ष 2027 कार्ड्स)
  // =========================================================================
  {
    id: 'royal-ny2027-01',
    category: 'newyear2027',
    designNumber: 1,
    designLabelHi: 'नीलम राजमुकुट नववर्ष 2027',
    designLabelEn: 'Sapphire Crown New Year 2027',
    themeId: 'sapphire-crown-art',
    frameStyle: 'starlight_crest',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही स्वागत · नूतन वर्ष 2027 ॥',
        title: 'हैप्पी न्यू ईयर 2027',
        subtitle: 'नए साल 2027 की राजसी शुभकामनाएं',
        message: 'नया साल 2027 आपके जीवन में नई कामयाबी, अटूट स्वास्थ्य, सुख-शांति और अपार समृद्धि की स्वर्णिम सौगात लेकर आए।',
        eventDetails: '1 जनवरी 2027 · मंगलमय नववर्ष',
        sender: 'सप्रेम शुभकामनाएं — आपका परिवार',
      },
      en: {
        invocation: 'Royal Welcome · Year 2027',
        title: 'Happy New Year 2027',
        subtitle: 'A Royal Dawn of Prosperity & Glory',
        message: 'May 2027 crown your days with grand achievements, vibrant health, serene joy, and golden moments with loved ones.',
        eventDetails: '1 January 2027 · Golden New Chapter',
        sender: 'With Royal Wishes — Your Family',
      },
    },
  },
  {
    id: 'royal-ny2027-02',
    category: 'newyear2027',
    designNumber: 2,
    designLabelHi: 'मखमली लाल स्वर्ण दीप 2027',
    designLabelEn: 'Crimson Velvet Glow 2027',
    themeId: 'crimson-diya-art',
    frameStyle: 'mughal_arch',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ शुभ नववर्ष · मंगल कामना 2027 ॥',
        title: 'नववर्ष 2027 मुबारक',
        subtitle: 'खुशियों के दीपों से सजे आपका नया साल',
        message: 'साल 2027 का हर दिन आपके घर-आँगन में उजाला, हँसी-खुशी और ईश्वर की असीम कृपा लेकर आए।',
        eventDetails: 'शुभ नववर्ष 2027 · पावन शुरुआत',
        sender: 'हार्दिक बधाई — समस्त परिवारजन',
      },
      en: {
        invocation: 'Auspicious Beginnings · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'May Light & Fortune Fill Your Home',
        message: 'Wishing you and your family a luminous 2027 filled with peace, warmth, blessings, and boundless success.',
        eventDetails: 'Welcome 2027 · Auspicious Year Ahead',
        sender: 'Warmest Regards — Entire Family',
      },
    },
  },
  {
    id: 'royal-ny2027-03',
    category: 'newyear2027',
    designNumber: 3,
    designLabelHi: 'काला मखमल शुद्ध स्वर्ण 2027',
    designLabelEn: 'Obsidian Pure Gold 2027',
    themeId: 'obsidian-gold-luxury',
    frameStyle: 'imperial_double',
    motif: 'star_crest',
    defaultCopy: {
      hi: {
        invocation: '॥ स्वर्णिम अध्याय · 2027 ॥',
        title: 'Happy New Year 2027',
        subtitle: 'बड़े सपने और शाही सफलता का वर्ष',
        message: 'बीते कल की यादों को संजोकर, नए साल 2027 में नए संकल्प, नई उड़ान और सुनहरे शिखर की ओर कदम बढ़ाएं!',
        eventDetails: 'नववर्ष 2027 · स्वर्णिम संकल्प',
        sender: 'शुभेच्छु — मित्र एवं परिवार',
      },
      en: {
        invocation: 'Imperial Gold Edition · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'Bold Dreams · Timeless Triumphs',
        message: 'Here is to a brilliant 2027 of soaring ambition, unforgettable victories, good health, and royal celebrations.',
        eventDetails: '2027 · Rise & Shine in Gold',
        sender: 'Cheers to 2027 — Friends & Family',
      },
    },
  },
  {
    id: 'royal-ny2027-04',
    category: 'newyear2027',
    designNumber: 4,
    designLabelHi: 'पन्ना ताज समृद्धि नववर्ष 2027',
    designLabelEn: 'Emerald Heritage 2027',
    themeId: 'emerald-taj-art',
    frameStyle: 'palace_pillars',
    motif: 'palace',
    defaultCopy: {
      hi: {
        invocation: '॥ सुख-समृद्धि का नववर्ष 2027 ॥',
        title: 'शुभ नववर्ष 2027',
        subtitle: 'हरियाली, खुशहाली और वैभव का नया साल',
        message: 'नए साल 2027 में आपके व्यापार, परिवार और जीवन में निरंतर उन्नति, सौभाग्य और शांति बनी रहे।',
        eventDetails: 'नववर्ष उत्सव 2027 · मंगलमय वर्ष',
        sender: 'सादर शुभकामनाएं — आपका शुभचिंतक',
      },
      en: {
        invocation: 'Emerald Prosperity · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'Abundance, Peace & Royal Grace',
        message: 'May 2027 bring flourishing prosperity, harmony at home, meaningful milestones, and endless reasons to smile.',
        eventDetails: 'New Year 2027 · Season of Growth',
        sender: 'With Blessings — Always Wishing You Well',
      },
    },
  },
  {
    id: 'royal-ny2027-05',
    category: 'newyear2027',
    designNumber: 5,
    designLabelHi: 'हाथीदांत शाही पत्रिका 2027',
    designLabelEn: 'Ivory Royal Scroll 2027',
    themeId: 'ivory-parchment-gold',
    frameStyle: 'lotus_mandala',
    motif: 'lotus',
    defaultCopy: {
      hi: {
        invocation: '॥ श्री गणेशाय नमः · नववर्ष 2027 ॥',
        title: 'नूतन वर्ष 2027 अभिनंदन',
        subtitle: 'पावन आशीर्वाद एवं हार्दिक शुभकामनाएं',
        message: 'प्रभु की असीम कृपा से यह नया साल 2027 आपके पूरे परिवार के लिए आरोग्य, आनंद और मंगलमय समाचार लेकर आए।',
        eventDetails: '1 जनवरी 2027 · शुभ प्रभात नववर्ष',
        sender: 'सादर प्रणाम व बधाई — सपरिवार',
      },
      en: {
        invocation: 'Sacred Blessings · New Year 2027',
        title: 'Blessed New Year 2027',
        subtitle: 'Grace, Serenity & Family Joy',
        message: 'May divine grace illuminate every single day of 2027 for you and your entire family with health and happiness.',
        eventDetails: 'January 1, 2027 · Auspicious Year',
        sender: 'With Respect & Warmth — Our Family',
      },
    },
  },
  {
    id: 'royal-ny2027-06',
    category: 'newyear2027',
    designNumber: 6,
    designLabelHi: 'राजपूताना मैरून शाही 2027',
    designLabelEn: 'Rajputana Palace 2027',
    themeId: 'rajput-maroon-art',
    frameStyle: 'shahi_darbar',
    motif: 'ganesha_kalash',
    defaultCopy: {
      hi: {
        invocation: '॥ शाही दरबार · नववर्ष 2027 ॥',
        title: 'नया साल 2027 मुबारक',
        subtitle: 'गौरव, सम्मान और समृद्धि का वर्ष',
        message: 'रजवाड़ी वैभव और अपनों के स्नेह के साथ आपका नववर्ष 2027 हर पल यादगार, सफल और खुशहाल बने।',
        eventDetails: 'शाही नववर्ष 2027 · मंगल अभिनंदन',
        sender: 'स्नेहाकांक्षी — समस्त परिवार',
      },
      en: {
        invocation: 'Royal Heritage Edition · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'A Regal Year of Pride & Fortune',
        message: 'Step into 2027 surrounded by royal hospitality, loving family bonds, and triumphant milestones all year long.',
        eventDetails: 'Grand Welcome 2027 · Royal Wishes',
        sender: 'Cordially Yours — Both Families',
      },
    },
  },
  {
    id: 'royal-ny2027-07',
    category: 'newyear2027',
    designNumber: 7,
    designLabelHi: 'मोरपंखी दरबार नववर्ष 2027',
    designLabelEn: 'Peacock Darbar 2027',
    themeId: 'peacock-teal-gold',
    frameStyle: 'peacock_crown',
    motif: 'peacock',
    defaultCopy: {
      hi: {
        invocation: '॥ रंगीन और खुशहाल नववर्ष 2027 ॥',
        title: 'हैप्पी न्यू ईयर 2027!',
        subtitle: 'नई उम्मीदों और मधुर मुस्कान का साल',
        message: 'मोरपंख के सुंदर रंगों की तरह साल 2027 आपके जीवन को अनगिनत खुशियाँ, सफलता और सुकून से सजा दे।',
        eventDetails: 'नववर्ष 2027 · खुशियों की सौगात',
        sender: 'दिल से बधाई — आपके अपने',
      },
      en: {
        invocation: 'Vibrant Celebration · 2027',
        title: 'Happy New Year 2027!',
        subtitle: 'Fresh Hopes · Colorful Memories',
        message: 'May 2027 paint your calendar with joyful adventures, sweet surprises, radiant health, and lasting laughter.',
        eventDetails: 'Hello 2027 · Celebrate Every Moment',
        sender: 'Sending Joy — Friends & Family',
      },
    },
  },
  {
    id: 'royal-ny2027-08',
    category: 'newyear2027',
    designNumber: 8,
    designLabelHi: 'केसरिया सूर्योदय 2027',
    designLabelEn: 'Saffron Sunrise 2027',
    themeId: 'saffron-darbar',
    frameStyle: 'rajput_crest',
    motif: 'diya',
    defaultCopy: {
      hi: {
        invocation: '॥ नव प्रभात · नव ऊर्जा 2027 ॥',
        title: 'शुभ नववर्ष 2027',
        subtitle: 'सूर्य सा तेज और नई शुरुआत का वर्ष',
        message: 'नए साल 2027 की पहली किरण आपके हर सपने को साकार करे और आपको नई ऊर्जा व सफलता से भर दे।',
        eventDetails: '1 जनवरी 2027 · स्वर्णिम सवेरा',
        sender: 'असीम शुभकामनाएं — सपरिवार',
      },
      en: {
        invocation: 'Golden Sunrise · Year 2027',
        title: 'Happy New Year 2027',
        subtitle: 'New Energy · Brighter Horizons',
        message: 'May the very first sunrise of 2027 ignite fresh purpose, fearless courage, and remarkable prosperity in your life.',
        eventDetails: 'January 2027 · Golden Dawn',
        sender: 'Warmly — With Best Wishes',
      },
    },
  },
  {
    id: 'royal-ny2027-09',
    category: 'newyear2027',
    designNumber: 9,
    designLabelHi: 'शाही जामुनी रोज़-गोल्ड 2027',
    designLabelEn: 'Plum Rose-Gold 2027',
    themeId: 'royal-plum-rosegold',
    frameStyle: 'baroque_floral',
    motif: 'roses',
    defaultCopy: {
      hi: {
        invocation: '॥ स्नेह और आत्मीयता का वर्ष 2027 ॥',
        title: 'नववर्ष 2027 की बधाई',
        subtitle: 'रिश्तों की मिठास सदा यूँ ही बनी रहे',
        message: 'आपका साथ और स्नेह हमारी सबसे बड़ी दौलत है। ईश्वर करे 2027 आपके लिए सबसे खूबसूरत और यादगार साल साबित हो!',
        eventDetails: 'हैप्पी न्यू ईयर 2027 · सप्रेम भेंट',
        sender: 'अनंत स्नेह सहित — आपका अपना',
      },
      en: {
        invocation: 'Sent With Love · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'Cherishing Our Bond Into 2027',
        message: 'Grateful for every memory we share. Wishing you a magical 2027 overflowing with kindness, romance, and peace.',
        eventDetails: 'New Year 2027 · Warmest Wishes',
        sender: 'With Deepest Affection — Yours Always',
      },
    },
  },
  {
    id: 'royal-ny2027-10',
    category: 'newyear2027',
    designNumber: 10,
    designLabelHi: 'शैम्पेन मोती ग्रैंड 2027',
    designLabelEn: 'Champagne Pearl 2027',
    themeId: 'champagne-cream-pearl',
    frameStyle: 'velvet_filigree',
    motif: 'crown',
    defaultCopy: {
      hi: {
        invocation: '॥ भव्य स्वागत · 2027 ॥',
        title: 'Happy New Year 2027',
        subtitle: 'खुशहाली, सुकून और वैभव का नया वर्ष',
        message: 'नया साल 2027 आपके जीवन के हर क्षेत्र में नई चमक, बेहतर अवसर और परिवार संग अनगिनत खुशियाँ लेकर आए।',
        eventDetails: 'नववर्ष 2027 · शाही शुभकामना कार्ड',
        sender: 'हार्दिक शुभकामनाएं — समस्त परिवार',
      },
      en: {
        invocation: 'Champagne & Pearl Edition · 2027',
        title: 'Happy New Year 2027',
        subtitle: 'To Elegance, Joy & New Milestones',
        message: 'Raising a royal toast to 2027 — may every month bring good news, cherished company, and lasting fulfillment.',
        eventDetails: 'Welcome 2027 · Timeless Elegance',
        sender: 'With Warmest Celebration — Family',
      },
    },
  },
];

