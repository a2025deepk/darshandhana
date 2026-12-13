import { AppSettings, FestivalPresetId } from '../types';

export interface FestivalThemePreset {
  id: FestivalPresetId;
  label: string;
  hindiTag: string;
  bgColor: string;
  bgColorEnd: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  festivalBannerEnabled: boolean;
  festivalTitle: string;
  festivalSubtitle: string;
}

export const FESTIVAL_THEMES: FestivalThemePreset[] = [
  {
    id: 'default',
    label: 'Dark Cinema',
    hindiTag: 'Original DarshanDhana Dark',
    bgColor: '#0E0711',
    bgColorEnd: '#1C0A1A',
    accentColor: '#E11D48',
    surfaceColor: '#190D1C',
    textColor: '#FFF1F2',
    festivalBannerEnabled: false,
    festivalTitle: '',
    festivalSubtitle: '',
  },
  {
    id: 'diwali',
    label: 'Diwali (Deepavali)',
    hindiTag: 'Golden Saffron Glow',
    bgColor: '#FEF9C3',
    bgColorEnd: '#FDE68A',
    accentColor: '#D97706',
    surfaceColor: '#FFFBEB',
    textColor: '#451A03',
    festivalBannerEnabled: true,
    festivalTitle: 'Shubh Deepavali!',
    festivalSubtitle: 'Maa Lakshmi ki kripa aur deepakon ka ujala aapke jeevan me sada bana rahe.',
  },
  {
    id: 'holi',
    label: 'Holi (Rangotsav)',
    hindiTag: 'Festive Rangoli Pink',
    bgColor: '#FCE7F3',
    bgColorEnd: '#F5D0FE',
    accentColor: '#DB2777',
    surfaceColor: '#FDF2F8',
    textColor: '#500724',
    festivalBannerEnabled: true,
    festivalTitle: 'Happy Holi — Rangotsav!',
    festivalSubtitle: 'Rangon ka yeh paavan tyohar aapke parivar me khushiyan aur prem bhar de.',
  },
  {
    id: 'mahashivratri',
    label: 'Mahashivratri / Sawan',
    hindiTag: 'Har Har Mahadev',
    bgColor: '#EEF2FF',
    bgColorEnd: '#C7D2FE',
    accentColor: '#4F46E5',
    surfaceColor: '#F5F7FF',
    textColor: '#1E1B4B',
    festivalBannerEnabled: true,
    festivalTitle: 'Har Har Mahadev — Shubh Mahashivratri!',
    festivalSubtitle: 'Bholenath ki kripa aap aur aapke parivar par hamesha bani rahe.',
  },
  {
    id: 'navratri',
    label: 'Navratri / Durga Puja',
    hindiTag: 'Shakti Crimson',
    bgColor: '#FEF2F2',
    bgColorEnd: '#FECACA',
    accentColor: '#DC2626',
    surfaceColor: '#FFF5F5',
    textColor: '#450A0A',
    festivalBannerEnabled: true,
    festivalTitle: 'Jai Mata Di — Shubh Navratri!',
    festivalSubtitle: 'Maa Durga aapko shakti, sukh, shanti aur samriddhi pradan karein.',
  },
  {
    id: 'ramnavami',
    label: 'Ram Navami / Hanuman Jayanti',
    hindiTag: 'Bhagwa Kesariya',
    bgColor: '#FFF7ED',
    bgColorEnd: '#FED7AA',
    accentColor: '#EA580C',
    surfaceColor: '#FFFBEB',
    textColor: '#431407',
    festivalBannerEnabled: true,
    festivalTitle: 'Jai Shri Ram — Shubh Ram Navami!',
    festivalSubtitle: 'Prabhu Shri Ram aur Bajrangbali ka aashirwad sada aapke saath rahe.',
  },
  {
    id: 'janmashtami',
    label: 'Janmashtami',
    hindiTag: 'Krishna Peacock Blue',
    bgColor: '#EFF6FF',
    bgColorEnd: '#BFDBFE',
    accentColor: '#2563EB',
    surfaceColor: '#F0F9FF',
    textColor: '#172554',
    festivalBannerEnabled: true,
    festivalTitle: 'Jai Shri Krishna — Shubh Janmashtami!',
    festivalSubtitle: 'Kanha ji ki bansuri aapke jeevan me aanand aur shanti laaye.',
  },
  {
    id: 'chhath',
    label: 'Chhath Puja',
    hindiTag: 'Surya Dev Sunrise',
    bgColor: '#FFFBEB',
    bgColorEnd: '#FCD34D',
    accentColor: '#C2410C',
    surfaceColor: '#FFFDF5',
    textColor: '#451A03',
    festivalBannerEnabled: true,
    festivalTitle: 'Jai Chhathi Maiya — Shubh Chhath Puja!',
    festivalSubtitle: 'Surya Dev aur Chhathi Maiya aapke ghar me sukh-shanti aur aarogya dein.',
  },
  {
    id: 'ganesh',
    label: 'Ganesh Chaturthi',
    hindiTag: 'Ganpati Bappa Morya',
    bgColor: '#FFF1F2',
    bgColorEnd: '#FDBA74',
    accentColor: '#E11D48',
    surfaceColor: '#FFF8F6',
    textColor: '#4C0519',
    festivalBannerEnabled: true,
    festivalTitle: 'Ganpati Bappa Morya — Shubh Ganesh Chaturthi!',
    festivalSubtitle: 'Vighnaharta Shri Ganesh aapke sabhi kaam mangalmay karein.',
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  appEnabled: true,
  maintenanceMessage:
    'DarshanDhana abhi update/maintenance par hai. Thodi der baad dobara check karein!',
  themePreset: 'default',
  bgColor: '#0E0711',
  bgColorEnd: '#1C0A1A',
  accentColor: '#E11D48',
  surfaceColor: '#190D1C',
  textColor: '#FFF1F2',
  festivalBannerEnabled: false,
  festivalTitle: '',
  festivalSubtitle: '',
};
