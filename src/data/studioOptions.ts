import studioBgMotivationalDawn from '../assets/images/studio_bg_motivational_dawn_1797695559371.jpg';
import studioBgMusicPodcast from '../assets/images/studio_bg_music_podcast_1797695557586.jpg';
import studioBgNeonCreator from '../assets/images/studio_bg_neon_creator_1797695559410.jpg';
import studioBgRoyalGold from '../assets/images/studio_bg_royal_gold_1797695557231.jpg';

export const COUNTRY_OPTIONS = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'United Arab Emirates',
  'Singapore',
  'Nepal',
  'Bangladesh',
  'Saudi Arabia',
  'Qatar',
  'Kuwait',
  'Oman',
  'Germany',
  'France',
  'Italy',
  'Spain',
  'Japan',
  'South Korea',
  'Malaysia',
  'Thailand',
  'Indonesia',
  'New Zealand',
  'South Africa',
  'Brazil',
  'Russia',
  'Sri Lanka',
  'Mauritius',
  'Other',
] as const;

export const INDIA_STATES = [
  'Jharkhand',
  'Bihar',
  'Uttar Pradesh',
  'Delhi',
  'Maharashtra',
  'West Bengal',
  'Madhya Pradesh',
  'Rajasthan',
  'Gujarat',
  'Punjab',
  'Haryana',
  'Uttarakhand',
  'Chhattisgarh',
  'Odisha',
  'Assam',
  'Karnataka',
  'Tamil Nadu',
  'Telangana',
  'Andhra Pradesh',
  'Kerala',
  'Goa',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Tripura',
  'Manipur',
  'Meghalaya',
  'Nagaland',
  'Mizoram',
  'Sikkim',
  'Arunachal Pradesh',
  'Chandigarh',
  'Puducherry',
] as const;

export const UPLOAD_LANGUAGES = [
  'Hindi',
  'English',
  'Hinglish (Hindi + English)',
  'Bhojpuri',
  'Bengali',
  'Maithili',
  'Magahi',
  'Nagpuri / Khortha',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Urdu',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Odia',
  'Assamese',
  'Nepali',
  'Arabic',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Korean',
  'Other',
] as const;

export interface StudioDesignBackdrop {
  id: string;
  label: string;
  category: string;
  url: string;
  tone: 'sunset' | 'monsoon' | 'hearth' | 'river' | 'courtyard';
  accentClass: string;
}

export const STUDIO_DESIGN_BACKDROPS: StudioDesignBackdrop[] = [
  {
    id: 'royal-gold',
    label: 'Royal Gold',
    category: 'Design',
    url: studioBgRoyalGold,
    tone: 'sunset',
    accentClass: 'from-amber-500 to-purple-800',
  },
  {
    id: 'motivational-dawn',
    label: 'Sunrise Peak',
    category: 'Motivational',
    url: studioBgMotivationalDawn,
    tone: 'sunset',
    accentClass: 'from-orange-500 to-indigo-900',
  },
  {
    id: 'neon-creator',
    label: 'Neon Studio',
    category: 'Shorts & Tech',
    url: studioBgNeonCreator,
    tone: 'courtyard',
    accentClass: 'from-cyan-500 to-fuchsia-700',
  },
  {
    id: 'music-podcast',
    label: 'Soundwave Pod',
    category: 'Audio & Dhun',
    url: studioBgMusicPodcast,
    tone: 'river',
    accentClass: 'from-emerald-500 to-violet-800',
  },
];

export const TEXT_OVERLAY_COLORS = [
  { id: 'white', hex: '#FFFFFF', label: 'White' },
  { id: 'gold', hex: '#FDE047', label: 'Gold' },
  { id: 'orange', hex: '#FB923C', label: 'Orange' },
  { id: 'pink', hex: '#F472B6', label: 'Pink' },
  { id: 'cyan', hex: '#22D3EE', label: 'Cyan' },
  { id: 'emerald', hex: '#34D399', label: 'Mint' },
] as const;

export const AUDIO_EQ_PRESETS = [
  { id: 'normal', label: 'Normal', desc: 'Original clean audio' },
  { id: 'bass', label: 'Bass Boost', desc: 'Warm punchy low-end' },
  { id: 'clarity', label: 'Voice Clarity', desc: 'Crisp vocals & speech' },
  { id: 'echo', label: 'Studio Echo', desc: 'Soft hall depth' },
] as const;
