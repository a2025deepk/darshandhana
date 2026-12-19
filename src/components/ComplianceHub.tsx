import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  FileText,
  HelpCircle,
  Info,
  Lightbulb,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { useAppLanguage } from '../context/LanguageContext';

export type LegalPageId = 'about' | 'privacy' | 'terms' | 'contact';

const CONTACT_EMAIL = 'dgope645@gmail.com';
const LAST_UPDATED_LABEL = 'December 18, 2026';

interface FaqItem {
  qHi: string;
  qEn: string;
  aHi: string;
  aEn: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    qHi: 'DarshanDhana kya hai aur kya yeh free hai?',
    qEn: 'What is DarshanDhana and is it free to use?',
    aHi: 'DarshanDhana ek free 2-in-1 platform hai jahan aap original videos, shorts, kids learning lessons, news, wallpapers aur DarshanSamvad community chats ek hi jagah dekh sakte hain.',
    aEn: 'DarshanDhana is a free 2-in-1 platform featuring original videos, shorts, kids learning lessons, news, wallpapers, and DarshanSamvad community chats in one place.',
  },
  {
    qHi: 'Kya rewards ya income ki guarantee hoti hai?',
    qEn: 'Are earnings or rewards guaranteed?',
    aHi: 'Nahi. Users tasks complete karke reward points earn kar sakte hain, lekin rewards guaranteed nahi hote. Points aur recognition platform activity, eligibility aur rules par depend karte hain aur inki koi fixed cash guarantee nahi hoti.',
    aEn: 'No. Users can earn reward points by completing tasks, rewards are not guaranteed. Points and recognition depend on genuine activity, eligibility, and current platform guidelines, with no fixed income guarantee.',
  },
  {
    qHi: 'Main kis tarah ka content upload kar sakta hoon?',
    qEn: 'What kind of content is allowed on DarshanDhana?',
    aHi: 'Sirf aapka apna original aur family-friendly content allowed hai. Copyrighted movies, songs, watermarked clips, scams, adult (18+) ya illegal posts automatically block aur remove kiye ja sakte hain.',
    aEn: 'Only original, family-friendly content created by you is allowed. Copyrighted movies, music, watermarked clips, scams, adult (18+), or illegal posts may be blocked or removed automatically.',
  },
  {
    qHi: 'Is website par ads aur cookies kaise kaam karte hain?',
    qEn: 'How do ads and cookies work on this site?',
    aHi: 'Free platform chalane ke liye hum third-party ad partners (jaise Monetag) ke ads dikha sakte hain. Yeh partners relevant ads dikhane ke liye standard cookies ya device identifiers ka istemal kar sakte hain. Detail ke liye Privacy Policy dekhein.',
    aEn: 'To keep the platform free, we may display ads from third-party advertising partners (such as Monetag). These partners may use standard cookies or device identifiers to deliver and measure ads. See our Privacy Policy for details.',
  },
  {
    qHi: 'Kisi post ko report karne ya help lene ke liye kahan sampark karein?',
    qEn: 'How can I report content or contact support?',
    aHi: 'Footer me diye gaye Contact Us page ka upyog karein ya seedha dgope645@gmail.com par email bhejein. Aam taur par 24–48 ghante me jawab diya jata hai.',
    aEn: 'Use the Contact Us page linked in the footer or email dgope645@gmail.com directly. Most inquiries receive a response within 24–48 hours.',
  },
];

export function UsefulContentSection({
  onOpenLegalPage,
}: {
  onOpenLegalPage: (page: LegalPageId) => void;
}) {
  const { t } = useAppLanguage();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <section
      id="platform-info-guide"
      aria-label={t('कैसे काम करता है, टिप्स और FAQ', 'How It Works, Tips and FAQ')}
      className="max-w-7xl mx-auto px-3 sm:px-5 pt-8 pb-4 space-y-5"
    >
      {/* Reward Disclaimer Strip */}
      <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#7A1B35]">
        <Sparkles className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#4C0519]">
            {t('इनाम सूचना: ', 'Rewards Notice: ')}
          </strong>
          {t(
            'यूज़र्स टास्क पूरे करके रिवॉर्ड पॉइंट्स अर्न कर सकते हैं, लेकिन रिवॉर्ड्स की कोई गारंटी नहीं होती। यहाँ किसी भी निश्चित दैनिक आय या फिक्स्ड पैसे का वादा नहीं किया जाता।',
            'Users can earn reward points by completing tasks, rewards are not guaranteed. DarshanDhana does not promise fixed daily income or guaranteed payouts.'
          )}
        </p>
      </div>

      {/* How It Works */}
      <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#E11D48]" />
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#4C0519]">
            {t('यह कैसे काम करता है (How It Works)', 'How It Works')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              step: '01',
              titleHi: 'Original Content Dekhein & Share Karein',
              titleEn: 'Explore & Share Original Content',
              descHi:
                'Original videos, shorts, music, news, wallpapers aur Kids Learning lessons bina kisi subscription ke dekhein. Apne khud ke safe videos upload karein.',
              descEn:
                'Watch original videos, shorts, music, news, wallpapers, and Kids Learning lessons without paid subscriptions, or publish your own original videos.',
            },
            {
              step: '02',
              titleHi: 'DarshanSamvad Me Juden',
              titleEn: 'Connect Safely on DarshanSamvad',
              descHi:
                'Community chats, 24-Hr Moments, greeting cards aur personal notes ko safe moderation aur dual-language (Hindi + English) support ke saath use karein.',
              descEn:
                'Use community chats, 24-Hr Moments, greeting cards, and cloud notes with safety moderation and full Hindi + English support.',
            },
            {
              step: '03',
              titleHi: 'Tasks & Reward Points',
              titleEn: 'Complete Tasks for Reward Points',
              descHi:
                'Users genuine tasks aur original uploads karke reward points earn kar sakte hain. Rewards guaranteed nahi hote aur platform policies ke anusaar badal sakte hain.',
              descEn:
                'Users can earn reward points by completing tasks and contributing original content. Rewards are not guaranteed and remain subject to eligibility and policy review.',
            },
          ].map((item) => (
            <article
              key={item.step}
              className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-2"
            >
              <span className="font-mono-num inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg bg-[#FFE4E8] text-[#BE123C] text-xs font-extrabold">
                STEP {item.step}
              </span>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                {t(item.titleHi, item.titleEn)}
              </h3>
              <p className="text-xs sm:text-sm text-[#7A1B35] leading-relaxed">
                {t(item.descHi, item.descEn)}
              </p>
            </article>
          ))}
        </div>
      </div>

      {/* Tips + FAQ Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Helpful Tips */}
        <div className="lg:col-span-5 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-[#E11D48]" />
            <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
              {t('उपयोगी टिप्स (Helpful Tips)', 'Helpful Tips')}
            </h2>
          </div>

          <ul className="space-y-3 text-xs sm:text-sm text-[#7A1B35]">
            <li className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 leading-relaxed">
              <strong className="text-[#4C0519] block mb-0.5">
                {t('1. Sirf Original Videos Post Karein', '1. Upload Only Original Media')}
              </strong>
              {t(
                'Apni awaaz, apna camera aur copyright-free music use karein taki aapka video approve aur discover ho sake.',
                'Use your own footage, voice, and royalty-free audio so your uploads stay policy-compliant and discoverable.'
              )}
            </li>
            <li className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 leading-relaxed">
              <strong className="text-[#4C0519] block mb-0.5">
                {t('2. Online Safety Ka Dhyan Rakhein', '2. Protect Your Privacy & OTP')}
              </strong>
              {t(
                'Kisi ke saath bhi OTP, UPI PIN, bank details ya personal password chat me kabhi share na karein.',
                'Never share OTPs, UPI PINs, bank information, or passwords with anyone in chats or comments.'
              )}
            </li>
            <li className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 leading-relaxed">
              <strong className="text-[#4C0519] block mb-0.5">
                {t('3. Bachchon Ke Liye Safe Kids Zone', '3. Use Kids Zone for Young Viewers')}
              </strong>
              {t(
                'Kids tab me 50 bilingual learning lessons aur quizzes hain — bacchon ko age-appropriate section hi dikhayein.',
                'The Kids section offers 50 bilingual learning lessons and quizzes designed for younger learners.'
              )}
            </li>
            <li className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 leading-relaxed">
              <strong className="text-[#4C0519] block mb-0.5">
                {t('4. Spam Ya Fake Promises Se Bachein', '4. Report Misleading Claims')}
              </strong>
              {t(
                'Agar koi user jhoothe paise double karne ya guaranteed income ka dawa kare to turant hume Contact Us se batayein.',
                'If you spot misleading offers or spam claiming guaranteed money, please report it via Contact Us.'
              )}
            </li>
          </ul>
        </div>

        {/* FAQ Accordion */}
        <div className="lg:col-span-7 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#E11D48]" />
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                {t('अक्सर पूछे जाने वाले सवाल (FAQ)', 'Frequently Asked Questions')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenLegalPage('contact')}
              className="text-xs font-extrabold text-[#BE123C] hover:underline cursor-pointer shrink-0"
            >
              {t('सवाल पूछें', 'Ask Support')}
            </button>
          </div>

          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.qEn}
                  className="rounded-2xl bg-white border border-[#FECDD3] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#FFF5F7] transition-colors cursor-pointer"
                  >
                    <span className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519]">
                      {t(item.qHi, item.qEn)}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#BE123C] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-3.5 text-xs sm:text-sm text-[#7A1B35] leading-relaxed border-t border-[#FFE4E8] pt-2.5">
                      {t(item.aHi, item.aEn)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteComplianceFooter({
  onOpenLegalPage,
}: {
  onOpenLegalPage: (page: LegalPageId) => void;
}) {
  const { t } = useAppLanguage();

  const links: Array<{ id: LegalPageId; hi: string; en: string }> = [
    { id: 'about', hi: 'हमारे बारे में (About Us)', en: 'About Us' },
    { id: 'privacy', hi: 'प्राइवेसी पॉलिसी (Privacy Policy)', en: 'Privacy Policy' },
    { id: 'terms', hi: 'नियम व शर्तें (Terms & Conditions)', en: 'Terms & Conditions' },
    { id: 'contact', hi: 'संपर्क करें (Contact Us)', en: 'Contact Us' },
  ];

  return (
    <footer className="mt-6 border-t border-[#FECDD3] bg-[#FFF5F7]/95 text-[#4C0519] pb-28 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="max-w-md space-y-1.5">
            <div className="font-display text-base font-extrabold text-[#4C0519]">
              DarshanDhana
            </div>
            <p className="text-xs sm:text-sm text-[#7A1B35] leading-relaxed">
              {t(
                'ऑरिजिनल वीडियो, शॉर्ट्स, किड्स लर्निंग, न्यूज़, वॉलपेपर्स और सुरक्षित DarshanSamvad कम्युनिटी के लिए 2-इन-1 प्लेटफॉर्म।',
                'A 2-in-1 platform for original videos, shorts, kids learning, news, wallpapers, and safe DarshanSamvad community chats.'
              )}
            </p>
          </div>

          <nav
            aria-label={t('फुटर लिंक', 'Footer Legal & Info Links')}
            className="flex flex-wrap gap-x-5 gap-y-2.5 text-xs sm:text-sm font-extrabold"
          >
            {links.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => onOpenLegalPage(link.id)}
                className="text-[#881337] hover:text-[#E11D48] hover:underline transition-colors cursor-pointer"
              >
                {t(link.hi, link.en)}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#FECDD3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] sm:text-xs text-[#881337]">
          <p>
            {t(
              'अस्वीकरण: यूज़र्स टास्क पूरे करके रिवॉर्ड पॉइंट्स अर्न कर सकते हैं; रिवॉर्ड्स की गारंटी नहीं है।',
              'Disclaimer: Users can earn reward points by completing tasks; rewards are not guaranteed.'
            )}
          </p>
          <p className="shrink-0 font-semibold text-[#4C0519]">
            © {new Date().getFullYear()} DarshanDhana · {CONTACT_EMAIL}
          </p>
        </div>
      </div>
    </footer>
  );
}

export function LegalPageModal({
  activePage,
  onSelectPage,
  onClose,
}: {
  activePage: LegalPageId | null;
  onSelectPage: (page: LegalPageId) => void;
  onClose: () => void;
}) {
  const { t } = useAppLanguage();
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    if (!activePage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePage, onClose]);

  useEffect(() => {
    if (activePage !== 'contact') {
      setContactError(null);
      setContactSent(false);
    }
  }, [activePage]);

  if (!activePage) return null;

  const tabs: Array<{ id: LegalPageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'about', label: 'About Us', icon: Info },
    { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
    { id: 'terms', label: 'Terms & Conditions', icon: FileText },
    { id: 'contact', label: 'Contact Us', icon: Mail },
  ];

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = contactName.trim();
    const cleanEmail = contactEmail.trim();
    const cleanMsg = contactMessage.trim();
    if (cleanName.length < 2) {
      setContactError(t('कृपया अपना नाम लिखें।', 'Please enter your name.'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setContactError(t('कृपया सही ईमेल पता लिखें।', 'Please enter a valid email address.'));
      return;
    }
    if (cleanMsg.length < 10) {
      setContactError(
        t('कृपया कम से कम 10 अक्षरों का संदेश लिखें।', 'Please write a message of at least 10 characters.')
      );
      return;
    }
    setContactError(null);
    setContactSent(true);
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DarshanDhana Information Page"
      className="fixed inset-0 z-[1000] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] shadow-2xl flex flex-col overflow-hidden text-[#4C0519]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#FECDD3] flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="font-display text-lg font-extrabold text-[#4C0519]">
              DarshanDhana
            </div>
            <p className="text-[11px] text-[#881337]">
              {t('अंतिम अपडेट: ', 'Last updated: ')}
              {LAST_UPDATED_LABEL}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page"
            className="w-9 h-9 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 bg-[#FFF5F7] border-b border-[#FECDD3] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectPage(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#E11D48] text-white shadow-xs'
                    : 'bg-white border border-[#FECDD3] text-[#881337] hover:bg-[#FFE4E8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4 text-sm text-[#7A1B35] leading-relaxed">
          {activePage === 'about' && (
            <>
              <h2 className="font-display text-xl font-extrabold text-[#4C0519]">
                About Us
              </h2>
              <p>
                DarshanDhana is a bilingual (Hindi &amp; English) 2-in-1 digital platform built to
                make original videos, shorts, music, news, wallpapers, kids learning lessons, and
                DarshanSamvad community chats accessible in a single clean web app.
              </p>
              <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-2">
                <h3 className="font-display text-base font-extrabold text-[#4C0519]">
                  Our Mission
                </h3>
                <p>
                  We encourage creators and families to share 100% original, positive, and
                  copyright-safe content. Our built-in Kids Zone offers 50 bilingual educational
                  lessons and interactive quizzes to support safe learning.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-2">
                <h3 className="font-display text-base font-extrabold text-[#4C0519]">
                  Transparency on Rewards
                </h3>
                <p>
                  Users can earn reward points by completing tasks and participating honestly in
                  the community. Rewards are not guaranteed, do not represent a fixed salary or
                  promised daily income, and may be adjusted at any time.
                </p>
              </div>
              <p>
                Have suggestions or want to collaborate? Reach out anytime at{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-bold text-[#BE123C] underline"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </>
          )}

          {activePage === 'privacy' && (
            <>
              <h2 className="font-display text-xl font-extrabold text-[#4C0519]">
                Privacy Policy
              </h2>
              <p>
                Your privacy matters to us. This Privacy Policy explains what information
                DarshanDhana collects, how it is used, and your choices regarding your data.
              </p>
              <div className="space-y-3">
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    1. Information We Collect
                  </h3>
                  <p>
                    When you sign in, we may store your display name, email address, and profile
                    photo to support uploads, likes, saved items, and DarshanSamvad chats. Local
                    preferences such as language, notification settings, and theme are stored in
                    your browser&apos;s local storage.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    2. Advertising &amp; Third-Party Cookies
                  </h3>
                  <p>
                    To keep DarshanDhana free, we work with third-party advertising networks (such
                    as Monetag and potentially Google AdSense). These partners may use cookies,
                    web beacons, or device identifiers to serve, cap, and measure advertisements
                    based on your visits to this and other websites. You can manage or disable
                    cookies anytime in your browser settings.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    3. How We Use Information
                  </h3>
                  <p>
                    We use collected data solely to operate core features, maintain community
                    safety against spam/scams/copyright violations, improve platform stability, and
                    respond to user support requests. We never sell your personal phone numbers or
                    private account credentials.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    4. Data Deletion &amp; Contact
                  </h3>
                  <p>
                    You may request access to or deletion of your account information by emailing{' '}
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="font-bold text-[#BE123C] underline"
                    >
                      {CONTACT_EMAIL}
                    </a>{' '}
                    with your registered email address.
                  </p>
                </section>
              </div>
            </>
          )}

          {activePage === 'terms' && (
            <>
              <h2 className="font-display text-xl font-extrabold text-[#4C0519]">
                Terms &amp; Conditions
              </h2>
              <p>
                By accessing or using DarshanDhana, you agree to follow these Terms &amp;
                Conditions and all applicable laws.
              </p>
              <div className="space-y-3">
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    1. Original Content &amp; Copyright
                  </h3>
                  <p>
                    You are solely responsible for content you upload or share. Uploading
                    copyrighted movies, songs, pirated media, adult (18+) material, hate speech,
                    illegal goods, or fraudulent promotions is strictly prohibited and may result
                    in immediate removal or account suspension.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    2. Reward Points Disclaimer
                  </h3>
                  <p>
                    Users can earn reward points by completing tasks and participating in platform
                    features. Rewards are not guaranteed, hold no guaranteed cash value, and do not
                    constitute employment, salary, or guaranteed daily earnings. Any estimated
                    metrics shown in creator tools are illustrative only.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    3. Advertisements &amp; Third-Party Links
                  </h3>
                  <p>
                    DarshanDhana displays advertisements and local business listings. We do not
                    endorse or guarantee third-party products, external links, or offers. Please
                    verify details independently before making any purchase or sharing sensitive
                    information.
                  </p>
                </section>
                <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                    4. Updates to These Terms
                  </h3>
                  <p>
                    We may revise these Terms periodically to keep the platform safe and compliant.
                    Continued use of DarshanDhana after updates means you accept the revised Terms.
                  </p>
                </section>
              </div>
            </>
          )}

          {activePage === 'contact' && (
            <>
              <h2 className="font-display text-xl font-extrabold text-[#4C0519]">
                Contact Us
              </h2>
              <p>
                Have a question, feedback, privacy request, or copyright/content report? Send us a
                message below or email us directly at{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-bold text-[#BE123C] underline"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-3.5">
                  <div className="font-extrabold text-[#4C0519]">Support Email</div>
                  <div className="text-[#BE123C] font-semibold mt-0.5">{CONTACT_EMAIL}</div>
                </div>
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-3.5">
                  <div className="font-extrabold text-[#4C0519]">Typical Response Time</div>
                  <div className="mt-0.5">24–48 Business Hours</div>
                </div>
              </div>

              {contactSent ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div className="font-extrabold">Message received!</div>
                    <p>
                      Thank you for contacting DarshanDhana. For urgent matters or copyright
                      takedown notices, please also email{' '}
                      <a
                        href={`mailto:${CONTACT_EMAIL}`}
                        className="font-bold underline"
                      >
                        {CONTACT_EMAIL}
                      </a>
                      .
                    </p>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitContact}
                  className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#4C0519]">Your Name</span>
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#4C0519]">Your Email</span>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-[#4C0519]">Message</span>
                    <textarea
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Write your question, feedback, or content report..."
                      className="w-full p-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                    />
                  </label>

                  {contactError && (
                    <p className="text-xs font-bold text-[#BE123C]">{contactError}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>Send Message</span>
                    </button>
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=DarshanDhana%20Support`}
                      className="text-xs font-bold text-[#BE123C] hover:underline"
                    >
                      Or open email app →
                    </a>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
