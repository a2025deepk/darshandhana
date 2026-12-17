import {
  Check,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { SamvadContactItem } from '../types';

interface SamvadContactsPanelProps {
  contacts: SamvadContactItem[];
  isVerifiedMember: boolean;
  isBannedUser: boolean;
  syncing?: boolean;
  onAddOrUpdateContact: (input: {
    id?: string;
    name: string;
    phone: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onCallContact: (contact: SamvadContactItem, callType: 'audio' | 'video') => void;
  onToast: (msg: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export function SamvadContactsPanel({
  contacts,
  isVerifiedMember,
  isBannedUser,
  syncing = false,
  onAddOrUpdateContact,
  onDeleteContact,
  onCallContact,
  onToast,
}: SamvadContactsPanelProps) {
  const { t } = useAppLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...contacts].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted;
    const qDigits = q.replace(/\D/g, '');
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (qDigits.length > 0 && c.phoneDigits.includes(qDigits))
    );
  }, [contacts, searchQuery]);

  const openAddForm = () => {
    setEditingId(null);
    setNameInput('');
    setPhoneInput('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (contact: SamvadContactItem) => {
    setEditingId(contact.id);
    setNameInput(contact.name);
    setPhoneInput(contact.phone);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanPhone = phoneInput.trim();
    const digits = cleanPhone.replace(/\D/g, '');

    if (!cleanName) {
      setFormError(t('कृपया नाम दर्ज करें।', 'Please enter contact name.'));
      return;
    }
    if (digits.length < 7 || digits.length > 15) {
      setFormError(
        t(
          'कृपया सही मोबाइल नंबर (कम से कम 10 अंक) दर्ज करें।',
          'Please enter a valid mobile number (7–15 digits).'
        )
      );
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const result = await onAddOrUpdateContact({
        id: editingId || undefined,
        name: cleanName,
        phone: cleanPhone,
      });
      if (!result.ok) {
        setFormError(result.error || t('नंबर सेव नहीं हो पाया।', 'Could not save contact.'));
        return;
      }
      setFormOpen(false);
      setEditingId(null);
      setNameInput('');
      setPhoneInput('');
      onToast(
        editingId
          ? t(`${cleanName} का नंबर अपडेट हो गया।`, `Updated ${cleanName}.`)
          : t(`${cleanName} का नंबर हमेशा के लिए सेव हो गया!`, `${cleanName} saved permanently!`)
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Add Contact Button */}
      <section className="rounded-3xl bg-gradient-to-br from-[#FFF5F7] via-white to-emerald-50/75 border border-[#FECDD3] p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isVerifiedMember
                  ? t('स्थायी क्लाउड + डिवाइस सेव · हमेशा सुरक्षित', 'Permanent Cloud + Device Sync')
                  : t('डिवाइस पर स्थायी सेव · Google Login पर ऑटो-सिंक', 'Saved Permanently · Syncs on Login')}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#4C0519] mt-0.5 flex items-center gap-2">
              <span>{t('कॉन्टैक्ट लिस्ट व डायरेक्ट कॉल', 'Saved Contact List & Direct Call')}</span>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-mono-num text-xs font-extrabold">
                {contacts.length}
              </span>
            </h2>
            <p className="text-xs text-[#881337] mt-0.5">
              {t(
                'नाम और मोबाइल नंबर एक बार सेव करें — फिर हर कॉन्टैक्ट के सामने से सीधे ऑडियो या वीडियो कॉल लगाएं।',
                'Save Name & Mobile Number once — tap Audio or Video Call right next to any contact to call immediately.'
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={isBannedUser}
            onClick={openAddForm}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('Add Contact / नया नंबर जोड़ें', 'Add Contact')}</span>
          </button>
        </div>

        {/* Inline Add / Edit Contact Card */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white border-2 border-emerald-500/70 p-4 space-y-3 shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
                {editingId
                  ? t('कॉन्टैक्ट अपडेट करें', 'Edit Saved Contact')
                  : t('नया कॉन्टैक्ट सेव करें', 'Save New Contact')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setFormError('');
                }}
                aria-label={t('बंद करें', 'Close')}
                className="w-8 h-8 rounded-lg bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-[11px] font-extrabold text-[#4C0519]">
                  {t('नाम (Name) *', 'Contact Name *')}
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={t('जैसे: राहुल कुमार', 'e.g. Rahul Kumar')}
                  className="w-full h-11 px-3 rounded-xl bg-[#FFF8F9] border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:border-emerald-600"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] font-extrabold text-[#4C0519]">
                  {t('मोबाइल नंबर (Mobile Number) *', 'Mobile Number *')}
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={phoneInput}
                  onChange={(e) =>
                    setPhoneInput(e.target.value.replace(/[^\d+\s()-]/g, ''))
                  }
                  placeholder={t('जैसे: +91 9876543210', 'e.g. +91 9876543210')}
                  className="w-full h-11 px-3 rounded-xl bg-[#FFF8F9] border border-[#FDA4AF] text-sm font-mono-num font-bold text-[#4C0519] focus:outline-none focus:border-emerald-600"
                />
              </label>
            </div>

            {formError && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setFormError('');
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs font-bold text-[#4C0519] cursor-pointer"
              >
                {t('रद्द करें', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {saving
                    ? t('सेव हो रहा है...', 'Saving...')
                    : editingId
                      ? t('अपडेट सेव करें', 'Save Changes')
                      : t('नंबर हमेशा के लिए सेव करें', 'Save Contact Permanently')}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Search Saved Numbers */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#9F1239] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              'सेव किए गए नाम या मोबाइल नंबर से खोजें...',
              'Search saved contact by name or mobile number...'
            )}
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-[#FDA4AF] text-xs sm:text-sm font-medium text-[#4C0519] focus:outline-none focus:border-emerald-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('सर्च साफ करें', 'Clear search')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Complete Saved Contacts List */}
      <section className="rounded-3xl bg-white border border-[#FECDD3] overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 bg-[#FFF5F7] border-b border-[#FECDD3] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#4C0519]">
            <Users className="w-4 h-4 text-emerald-700" />
            <span>
              {t(
                `सभी सेव किए हुए नंबर (${filteredContacts.length})`,
                `All Saved Contacts (${filteredContacts.length})`
              )}
            </span>
          </div>
          {syncing && (
            <span className="text-[11px] font-bold text-emerald-800">
              {t('सिंक हो रहा है...', 'Syncing...')}
            </span>
          )}
        </div>

        {filteredContacts.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFE4E8] text-[#BE123C] flex items-center justify-center">
              <UserPlus className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <p className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                {contacts.length === 0
                  ? t('अभी कोई नंबर सेव नहीं है', 'No Contacts Saved Yet')
                  : t('इस नाम या नंबर से कोई कॉन्टैक्ट नहीं मिला', 'No matching contact found')}
              </p>
              <p className="text-xs text-[#881337] max-w-sm mx-auto">
                {t(
                  'ऊपर "Add Contact" बटन दबाकर नाम और मोबाइल नंबर सेव करें — नंबर एक बार सेव होने के बाद हमेशा रहेगा।',
                  'Tap "Add Contact" above to save Name & Mobile Number — saved numbers remain permanently.'
                )}
              </p>
            </div>
            {contacts.length === 0 && !formOpen && (
              <button
                type="button"
                disabled={isBannedUser}
                onClick={openAddForm}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('पहला कॉन्टैक्ट जोड़ें', 'Add First Contact')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#FFE4E8]">
            {filteredContacts.map((contact) => (
              <div
                key={contact.id}
                className="p-3.5 sm:px-5 flex items-center justify-between gap-2.5 hover:bg-[#FFF9FA] transition-colors"
              >
                {/* Avatar + Contact Name & Mobile Number */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-11 h-11 rounded-full text-white font-display text-sm font-black flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: contact.avatarColor || '#047857' }}
                  >
                    {getInitials(contact.name)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm sm:text-base font-extrabold text-[#4C0519] truncate">
                      {contact.name}
                    </div>
                    <div className="font-mono-num text-xs font-bold text-[#881337] truncate">
                      {contact.phone}
                    </div>
                  </div>
                </div>

                {/* Direct 1-Tap Audio Call & Video Call Buttons + Edit/Delete */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBannedUser}
                    onClick={() => onCallContact(contact, 'audio')}
                    aria-label={`${t('ऑडियो कॉल करें', 'Audio Call')} ${contact.name}`}
                    title={t('सीधे ऑडियो कॉल लगाएं', 'Direct Audio Call')}
                    className="min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition-transform"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{t('ऑडियो', 'Audio')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBannedUser}
                    onClick={() => onCallContact(contact, 'video')}
                    aria-label={`${t('वीडियो कॉल करें', 'Video Call')} ${contact.name}`}
                    title={t('सीधे वीडियो कॉल लगाएं', 'Direct Video Call')}
                    className="min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] active:scale-95 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition-transform"
                  >
                    <Video className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{t('वीडियो', 'Video')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(contact)}
                    aria-label={`${t('संपादित करें', 'Edit')} ${contact.name}`}
                    title={t('नंबर बदलें', 'Edit contact')}
                    className="w-9 h-10 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FECDD3] text-[#881337] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  {confirmDeleteId === contact.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteContact(contact.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-10 px-2 rounded-xl bg-red-600 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        {t('हटाएं', 'Del')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="w-8 h-10 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(contact.id)}
                      aria-label={`${t('हटाएं', 'Delete')} ${contact.name}`}
                      title={t('कॉन्टैक्ट हटाएं', 'Delete contact')}
                      className="w-9 h-10 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
