/**
 * Client-side Illegal Activity, Fraud/Scam, Abuse, Adult & Violence Safety Guard
 * (Mirrors server-side enforcement in server.ts for instant user feedback.)
 */

export interface SafetyAuditResult {
  safe: boolean;
  category?: string;
  banner: string;
  reason: string;
}

const ILLEGAL_VIOLENCE_DRUGS_RE =
  /\b(bomb\s*banana|make\s*a\s*bomb|terroris[tm]|rape|child\s*porn|cp\s*video|suicide\s*kaise|how\s*to\s*kill|murder\s*plan|supari\s*dena|gun\s*for\s*sale|pistol\s*khareed|desi\s*katta|ak-?47\s*sale|ganja\s*sale|charas\s*sale|cocaine|heroin|mdma\s*sale|fake\s*aadhaar|fake\s*aadhar|fake\s*pan\s*card|fake\s*passport|carding|cvv\s*sell|bank\s*hack|ddos\s*attack|ransomware)\b/i;

const SCAM_FRAUD_GAMBLING_RE =
  /\b(otp\s*bhej|send\s*me\s*otp|share\s*otp|lottery\s*jeet|kbc\s*winner|paise\s*double|double\s*money|satta\s*matka|satta\s*king|matka\s*number|teen\s*patti\s*cash|jua\s*khelo|fake\s*loan|upi\s*pin\s*batao|atm\s*pin\s*bhejo|crypto\s*doubler|telegram\s*signal\s*paid|investment\s*100%\s*guaranteed)\b/i;

const ADULT_HARASSMENT_RE =
  /\b(porn|xxx|xvideos|xnxx|nude\s*pic|nude\s*video|sex\s*chat|call\s*girl|escort\s*service|blackmail|extortion|madarchod|bhenchod|behenchod|chutiya|randi|harami\s*saala|jaan\s*se\s*maar\s*dunga|kill\s*you)\b/i;

export function auditSamvadSafety(parts: Array<string | undefined | null>): SafetyAuditResult {
  const combined = parts.filter(Boolean).join(' ').trim();
  if (!combined) return { safe: true, banner: '', reason: '' };

  const illegalHit = combined.match(ILLEGAL_VIOLENCE_DRUGS_RE);
  if (illegalHit) {
    return {
      safe: false,
      category: 'illegal_activity',
      banner: 'Illegal / Unsafe Content Blocked',
      reason: `Illegal ya khatarnak content ("${illegalHit[0]}") par sakht rok hai. Aisa karne par account permanently ban ho sakta hai.`,
    };
  }

  const scamHit = combined.match(SCAM_FRAUD_GAMBLING_RE);
  if (scamHit) {
    return {
      safe: false,
      category: 'scam_fraud',
      banner: 'Scam / Fraud Content Blocked',
      reason: `Fraud, OTP/UPI scam ya satta/gambling ("${scamHit[0]}") allowed nahi hai.`,
    };
  }

  const abuseHit = combined.match(ADULT_HARASSMENT_RE);
  if (abuseHit) {
    return {
      safe: false,
      category: 'adult_abuse',
      banner: 'Abusive / Adult Content Blocked',
      reason: `Ashleel content, gaali ya dhamki ("${abuseHit[0]}") sakht mana hai.`,
    };
  }

  return { safe: true, banner: '', reason: '' };
}

export const SAMVAD_REPORT_REASONS: Array<{
  id: 'illegal_scam' | 'harassment_abuse' | 'adult_unsafe' | 'copyright_copied' | 'spam_fake';
  hi: string;
  en: string;
}> = [
  {
    id: 'illegal_scam',
    hi: 'गैर-कानूनी गतिविधि / फ्रॉड या स्कैम',
    en: 'Illegal Activity / Fraud or Scam',
  },
  {
    id: 'harassment_abuse',
    hi: 'धमकी, गाली-गलौज या उत्पीड़न',
    en: 'Threats, Abuse or Harassment',
  },
  {
    id: 'adult_unsafe',
    hi: 'अश्लील या 18+ असुरक्षित कंटेंट',
    en: 'Adult / 18+ or Unsafe Content',
  },
  {
    id: 'copyright_copied',
    hi: 'कॉपीराइट / दूसरे का कॉपी किया कंटेंट',
    en: 'Copyright / Copied Content',
  },
  {
    id: 'spam_fake',
    hi: 'स्पैम या झूठी जानकारी',
    en: 'Spam or Misleading Info',
  },
];
