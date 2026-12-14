/**
 * 100% Copyright-Free, Original Cricket Match Center Data Engine.
 * - Zero third-party API scraping (no Cricbuzz, ESPN, Cricinfo, or broadcaster feeds)
 * - Zero live commentary & zero live ball-by-ball score claims
 * - Original Hindi & English Pitch Reports, Player Role Predictions, Score Updates & Upcoming Date Schedule
 */

export type MatchBucket = 'update' | 'upcoming' | 'result';
export type MatchFormat = 'T20' | 'ODI' | 'Test';

export interface TeamSummary {
  name: string;
  abbr: string;
  accent: string;
  scoreUpdate: string;
}

export interface OriginalPitchReport {
  surfaceType: string;
  avgFirstInnings: string;
  pacePercent: number;
  spinPercent: number;
  dewFactor: string;
  tossAdviceHi: string;
  tossAdviceEn: string;
  analysisHi: string;
  analysisEn: string;
}

export interface OriginalPlayerPrediction {
  role: string;
  focusPick: string;
  reasonHi: string;
  reasonEn: string;
  impactRating: string;
}

export interface CopyrightFreeMatch {
  id: string;
  series: string;
  regionTag: 'india' | 'international';
  format: MatchFormat;
  bucket: MatchBucket;
  statusNote: string;
  venue: string;
  city: string;
  dayOffset: number;
  dateKey: string;
  dateLabel: string;
  timeIst: string;
  teams: [TeamSummary, TeamSummary];
  winEdge: {
    teamA: number;
    teamB: number;
  };
  pitch: OriginalPitchReport;
  predictions: OriginalPlayerPrediction[];
  captainStrategyHi: string;
  captainStrategyEn: string;
  isManual?: boolean;
}

function formatDateFromOffset(offsetDays: number): { dateKey: string; dateLabel: string } {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;

  const shortStr = d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });

  if (offsetDays === 0) return { dateKey, dateLabel: `Today · ${shortStr}` };
  if (offsetDays === 1) return { dateKey, dateLabel: `Tomorrow · ${shortStr}` };
  if (offsetDays === -1) return { dateKey, dateLabel: `Yesterday · ${shortStr}` };
  return { dateKey, dateLabel: shortStr };
}

interface RawMatchSeed {
  id: string;
  series: string;
  regionTag: 'india' | 'international';
  format: MatchFormat;
  bucket: MatchBucket;
  statusNote: string;
  venue: string;
  city: string;
  dayOffset: number;
  timeIst: string;
  teams: [TeamSummary, TeamSummary];
  winEdge: { teamA: number; teamB: number };
  pitch: OriginalPitchReport;
  predictions: OriginalPlayerPrediction[];
  captainStrategyHi: string;
  captainStrategyEn: string;
}

const MATCH_SEEDS: RawMatchSeed[] = [
  {
    id: 'cf-ind-aus-t20-ranchi',
    series: 'India T20 Bilateral Series',
    regionTag: 'india',
    format: 'T20',
    bucket: 'update',
    statusNote: 'Score Update · Innings Break Summary',
    venue: 'JSCA International Stadium Complex',
    city: 'Ranchi, Jharkhand',
    dayOffset: 0,
    timeIst: '7:00 PM IST',
    teams: [
      { name: 'India', abbr: 'IND', accent: '#2563EB', scoreUpdate: '184/5 (20.0 ov)' },
      { name: 'Australia', abbr: 'AUS', accent: '#CA8A04', scoreUpdate: 'Chase Scheduled' },
    ],
    winEdge: { teamA: 56, teamB: 44 },
    pitch: {
      surfaceType: 'Balanced Clay · Spin Aid in 2nd Half',
      avgFirstInnings: '168–176 runs',
      pacePercent: 44,
      spinPercent: 56,
      dewFactor: 'Moderate evening dew after 8:30 PM',
      tossAdviceHi: 'टॉस जीतकर पहले गेंदबाजी करना फायदेमंद रहता है क्योंकि शाम को ओस से लक्ष्य पीछा करना आसान होता है।',
      tossAdviceEn: 'Winning the toss and chasing is preferred as evening dew makes gripping the ball harder.',
      analysisHi:
        'रांची की JSCA पिच शुरुआत में बल्लेबाजों को अच्छा उछाल देती है, लेकिन बीच के ओवरों में स्पिनर और स्लोअर बॉल असरदार हो जाती हैं। 175+ का स्कोर चुनौतीपूर्ण माना जाता है।',
      analysisEn:
        'The JSCA Ranchi surface offers true bounce early for stroke makers, while slower balls and finger spin grip nicely through the middle overs. Anything above 175 is competitive.',
    },
    predictions: [
      {
        role: 'Top-Order Batter',
        focusPick: 'Opening Powerplay Aggressor (IND)',
        reasonHi: 'नई गेंद सीधे बल्ले पर आती है, पावरप्ले में तेज रन बनने की पूरी संभावना है।',
        reasonEn: 'New ball comes cleanly onto the bat in the first 6 overs, favoring aggressive openers.',
        impactRating: 'High Impact',
      },
      {
        role: 'Middle-Overs Spinner',
        focusPick: 'Wrist Spinner / Left-Arm Orthodox',
        reasonHi: 'रांची की लंबी बाउंड्री पर बीच के ओवरों में स्पिनर विकेट निकाल सकते हैं।',
        reasonEn: 'Larger square boundaries in Ranchi reward spinners who vary pace through overs 7 to 15.',
        impactRating: 'Key Pick',
      },
      {
        role: 'Death-Overs All-Rounder',
        focusPick: 'Pace All-Rounder with Slower Cutters',
        reasonHi: 'अंतिम 4 ओवरों में स्लो कटर गेंदबाजी और फिनिशिंग बैटिंग दोनों से बड़ा अंतर पैदा होगा।',
        reasonEn: 'Slower cutters at the death combined with lower-order hitting create dual match value.',
        impactRating: 'Match Changer',
      },
    ],
    captainStrategyHi: 'बल्लेबाजी के साथ स्पिन या डेथ-ओवर ऑलराउंडर को मुख्य विकल्प चुनना संतुलित रणनीति है।',
    captainStrategyEn: 'Pairing a top-order powerplay batter with a middle-overs spinner or death-overs all-rounder offers strong balance.',
  },
  {
    id: 'cf-jhk-mum-odi',
    series: 'Indian Domestic 50-Over Trophy',
    regionTag: 'india',
    format: 'ODI',
    bucket: 'update',
    statusNote: 'Score Update · First Innings Summary',
    venue: 'Wankhede Stadium',
    city: 'Mumbai, India',
    dayOffset: 0,
    timeIst: '1:30 PM IST',
    teams: [
      { name: 'Jharkhand', abbr: 'JHK', accent: '#16A34A', scoreUpdate: '268/7 (50.0 ov)' },
      { name: 'Mumbai', abbr: 'MUM', accent: '#1D4ED8', scoreUpdate: '112/2 (21.4 ov)' },
    ],
    winEdge: { teamA: 48, teamB: 52 },
    pitch: {
      surfaceType: 'Red Soil · Fast Outfield & True Bounce',
      avgFirstInnings: '285–305 runs',
      pacePercent: 64,
      spinPercent: 36,
      dewFactor: 'Sea breeze assists swing under lights',
      tossAdviceHi: 'पहले बल्लेबाजी कर बड़ा स्कोर बनाना या लाइट्स में चेज करना दोनों अच्छे विकल्प हैं।',
      tossAdviceEn: 'Chasing under lights is popular here, though 300+ totals create strong scoreboard pressure.',
      analysisHi:
        'वानखेड़े की लाल मिट्टी वाली पिच पर गेंद तेज़ी से बल्ले पर आती है और आउटफील्ड बहुत तेज है। शुरुआती ओवरों में तेज गेंदबाजों को स्विंग मिलता है, उसके बाद बल्लेबाज हावी रहते हैं।',
      analysisEn:
        'Wankhede red soil yields consistent bounce and a lightning outfield. New-ball seamers get early movement off the sea breeze before batters dominate.',
    },
    predictions: [
      {
        role: 'Anchor No. 3 Batter',
        focusPick: 'Classical Stroke-Maker (MUM / JHK)',
        reasonHi: 'सच्चे उछाल पर नंबर 3 का बल्लेबाज बड़ी पारी और शतक की नींव रख सकता है।',
        reasonEn: 'True bounce suits a fluent No. 3 anchor capable of rotating strike and building a century.',
        impactRating: 'High Impact',
      },
      {
        role: 'New-Ball Swing Bowler',
        focusPick: 'Right-Arm Seam Bowler',
        reasonHi: 'पहले 10 ओवर में समुद्री हवा से स्विंग और शुरुआती विकेट मिलने की संभावना अधिक है।',
        reasonEn: 'Early swing during the first powerplay makes strike seamers crucial wicket-takers.',
        impactRating: 'Key Pick',
      },
      {
        role: 'Finisher Keeper-Batter',
        focusPick: 'Attacking Middle-Order Wicketkeeper',
        reasonHi: 'तेज आउटफील्ड में अंतिम 10 ओवरों में तेजी से बाउंड्री लग सकती हैं।',
        reasonEn: 'Fast outfield rewards late-order hitters who accelerate between overs 40 and 50.',
        impactRating: 'Value Pick',
      },
    ],
    captainStrategyHi: 'शीर्ष क्रम के बल्लेबाज और नई गेंद के स्विंग गेंदबाज इस मैदान पर सबसे भरोसेमंद रहते हैं।',
    captainStrategyEn: 'Top-order batters and new-ball swing bowlers historically deliver the strongest output at Wankhede.',
  },
  {
    id: 'cf-ind-eng-odi-eden',
    series: 'India ODI Home Series',
    regionTag: 'india',
    format: 'ODI',
    bucket: 'upcoming',
    statusNote: 'Upcoming Match · Preview & Pitch Ready',
    venue: 'Eden Gardens',
    city: 'Kolkata, India',
    dayOffset: 1,
    timeIst: '1:30 PM IST',
    teams: [
      { name: 'India', abbr: 'IND', accent: '#2563EB', scoreUpdate: 'Starts 1:30 PM IST' },
      { name: 'England', abbr: 'ENG', accent: '#DC2626', scoreUpdate: 'Squad Preview Ready' },
    ],
    winEdge: { teamA: 58, teamB: 42 },
    pitch: {
      surfaceType: 'Black Soil · Sporting Bounce & Turn',
      avgFirstInnings: '275–292 runs',
      pacePercent: 52,
      spinPercent: 48,
      dewFactor: 'High dew expected after sunset',
      tossAdviceHi: 'ओस को देखते हुए टॉस जीतकर पहले फील्डिंग चुनना सुरक्षित फैसला रहेगा।',
      tossAdviceEn: 'Bowling first is strongly favored due to heavy evening dew in Kolkata.',
      analysisHi:
        'ईडन गार्डन्स की पिच पर शुरुआत में तेज गेंदबाजों को अच्छी कैरी मिलती है। दोपहर के बाद स्पिनर खेल में आते हैं और शाम को ओस गिरने पर बल्लेबाजी काफी आसान हो जाती है।',
      analysisEn:
        'Eden Gardens provides crisp early carry for quicks, moderate grip for spinners in the afternoon, and smooth chasing conditions under evening dew.',
    },
    predictions: [
      {
        role: 'Powerplay Opener',
        focusPick: 'Attacking Opener with Pull Shot Strength',
        reasonHi: 'ईडन के सच्चे उछाल पर क्रॉस-बैट शॉट्स और ड्राइव आसानी से चौके दिलाते हैं।',
        reasonEn: 'Consistent bounce rewards openers who attack short lengths and drive on the up.',
        impactRating: 'High Impact',
      },
      {
        role: 'Strike Fast Bowler',
        focusPick: 'Express Pace Bowler (140+ km/h)',
        reasonHi: 'शाम की लाइट्स में हार्ड लेंथ और सीम मूवमेंट से विकेट निकालने के मौके बनते हैं।',
        reasonEn: 'Under lights, hard-length seam movement often triggers early top-order breakthroughs.',
        impactRating: 'Key Pick',
      },
      {
        role: 'Spin All-Rounder',
        focusPick: 'Left-Arm Spin All-Rounder',
        reasonHi: 'मिडिल ओवरों में किफायती गेंदबाजी के साथ निचले क्रम में उपयोगी रन जोड़ सकते हैं।',
        reasonEn: 'Controls middle-overs run rate while adding vital lower-order runs.',
        impactRating: 'Balanced Pick',
      },
    ],
    captainStrategyHi: 'चेज़ करने वाली टीम के टॉप-3 बल्लेबाज ईडन गार्डन्स की ओस में बेहतरीन प्रदर्शन करते हैं।',
    captainStrategyEn: 'Top-3 batters from the chasing side typically thrive once dew settles at Eden Gardens.',
  },
  {
    id: 'cf-ind-sa-t20-bengaluru',
    series: 'T20 International Series',
    regionTag: 'india',
    format: 'T20',
    bucket: 'upcoming',
    statusNote: 'Upcoming Match · High-Scoring Venue',
    venue: 'M. Chinnaswamy Stadium',
    city: 'Bengaluru, India',
    dayOffset: 2,
    timeIst: '7:00 PM IST',
    teams: [
      { name: 'India', abbr: 'IND', accent: '#2563EB', scoreUpdate: 'Starts 7:00 PM IST' },
      { name: 'South Africa', abbr: 'SA', accent: '#15803D', scoreUpdate: 'Preview Ready' },
    ],
    winEdge: { teamA: 54, teamB: 46 },
    pitch: {
      surfaceType: 'Flat Batting Surface · Short Boundaries',
      avgFirstInnings: '192–208 runs',
      pacePercent: 58,
      spinPercent: 42,
      dewFactor: 'Light dew with fast outfield',
      tossAdviceHi: 'बेंगलुरु में बड़े से बड़ा लक्ष्य चेज हो जाता है, इसलिए टॉस जीतकर पहले गेंदबाजी बेहतर रहती है।',
      tossAdviceEn: 'Chasing is heavily preferred in Bengaluru because even 200+ totals are regularly hunted down.',
      analysisHi:
        'चिन्नास्वामी स्टेडियम बल्लेबाजों का स्वर्ग माना जाता है। छोटी बाउंड्री और सपाट पिच के कारण छक्कों की बरसात होती है। गेंदबाजों को यॉर्कर और वाइड स्लोअर का सटीक उपयोग करना होता है।',
      analysisEn:
        'Chinnaswamy offers flat batting decks and compact boundaries. Six-hitting dominates, requiring bowlers to rely on wide yorkers and deceptive pace changes.',
    },
    predictions: [
      {
        role: 'Explosive Power Hitter',
        focusPick: 'No. 4 / No. 5 Six-Hitter',
        reasonHi: 'छोटी बाउंड्री पर मिडिल ऑर्डर का पावर हिटर 25 गेंदों में मैच पलट सकता है।',
        reasonEn: 'Short straight boundaries allow clean middle-order strikers to dominate overs 10 to 18.',
        impactRating: 'Top Pick',
      },
      {
        role: 'Death-Overs Specialist',
        focusPick: 'Yorker Specialist Pacer',
        reasonHi: 'अंतिम ओवरों में बड़े शॉट खेलने के चक्कर में बल्लेबाज विकेट गंवाते हैं।',
        reasonEn: 'Accurate death-overs bowlers collect wickets as batters swing hard in the final 4 overs.',
        impactRating: 'Key Pick',
      },
      {
        role: 'Wrist Spinner',
        focusPick: 'Attacking Leg-Spinner',
        reasonHi: 'तेज गति से रन रोकने की कोशिश में लेग स्पिनर अहम ब्रेकथ्रू दिलाते हैं।',
        reasonEn: 'Attacking leg-spinners thrive on aggressive intent by tempting batters into miscues.',
        impactRating: 'Differential',
      },
    ],
    captainStrategyHi: 'इस हाई-स्कोरिंग ग्राउंड पर पावर हिटर बल्लेबाज को प्राथमिकता देना सबसे समझदारी भरा निर्णय है।',
    captainStrategyEn: 'Prioritizing boundary-hitting batters from either top-4 yields the strongest return at Chinnaswamy.',
  },
  {
    id: 'cf-nz-eng-test',
    series: 'Red-Ball Test Championship',
    regionTag: 'international',
    format: 'Test',
    bucket: 'update',
    statusNote: 'Score Update · Day 2 Stumps Summary',
    venue: 'Basin Reserve',
    city: 'Wellington, New Zealand',
    dayOffset: 0,
    timeIst: '3:30 AM IST',
    teams: [
      { name: 'New Zealand', abbr: 'NZ', accent: '#334155', scoreUpdate: '342 & 64/1' },
      { name: 'England', abbr: 'ENG', accent: '#DC2626', scoreUpdate: '298 all out' },
    ],
    winEdge: { teamA: 55, teamB: 45 },
    pitch: {
      surfaceType: 'Green Seam Early · Flattens Days 2–4',
      avgFirstInnings: '310–345 runs',
      pacePercent: 78,
      spinPercent: 22,
      dewFactor: 'Strong cross-breeze aids swing',
      tossAdviceHi: 'पहले दिन सुबह की नमी का लाभ उठाने के लिए पहले गेंदबाजी चुनना कारगर रहता है।',
      tossAdviceEn: 'Bowling first on Day 1 morning extracts maximum seam movement before the pitch flattens.',
      analysisHi:
        'बेसिन रिज़र्व पर पहले दिन तेज गेंदबाजों को सीम और हवा से स्विंग मिलता है। दूसरे और तीसरे दिन पिच सपाट होकर लंबी टेस्ट पारियों के लिए बेहतरीन बन जाती है।',
      analysisEn:
        'Basin Reserve offers lively green seam on Day 1 morning, then settles into a true batting track across Days 2 and 3 before wearing slightly late.',
    },
    predictions: [
      {
        role: 'Seam Strike Bowler',
        focusPick: 'Swing & Seam All-Format Pacer',
        reasonHi: 'तेज हवा के कारण दोनों पारियों में नई गेंद से विकेट मिलने की संभावना सबसे अधिक है।',
        reasonEn: 'Persistent crosswind helps disciplined seamers strike with both new balls.',
        impactRating: 'Top Pick',
      },
      {
        role: 'Classical No. 4 Batter',
        focusPick: 'Patient Red-Ball Specialist',
        reasonHi: 'दूसरे और तीसरे दिन की सपाट पिच पर धैर्यवान बल्लेबाज बड़ा शतक बना सकता है।',
        reasonEn: 'Patient batters who leave well outside off stump capitalize heavily on Days 2 and 3.',
        impactRating: 'High Impact',
      },
    ],
    captainStrategyHi: 'टेस्ट मैच में मुख्य सीम गेंदबाज और भरोसेमंद नंबर 4 बल्लेबाज सबसे सुरक्षित विकल्प हैं।',
    captainStrategyEn: 'Backing a frontline seam bowler alongside a disciplined No. 4 batter provides steady multi-day value.',
  },
  {
    id: 'cf-ind-nz-test-chennai',
    series: 'India Test Home Series',
    regionTag: 'india',
    format: 'Test',
    bucket: 'upcoming',
    statusNote: 'Upcoming Test · 5-Day Schedule',
    venue: 'M. A. Chidambaram Stadium (Chepauk)',
    city: 'Chennai, India',
    dayOffset: 3,
    timeIst: '9:30 AM IST',
    teams: [
      { name: 'India', abbr: 'IND', accent: '#2563EB', scoreUpdate: 'Day 1 · 9:30 AM IST' },
      { name: 'New Zealand', abbr: 'NZ', accent: '#334155', scoreUpdate: '5-Day Test Match' },
    ],
    winEdge: { teamA: 64, teamB: 36 },
    pitch: {
      surfaceType: 'Traditional Red Clay · Spin Dominant',
      avgFirstInnings: '355–380 runs',
      pacePercent: 32,
      spinPercent: 68,
      dewFactor: 'High humidity · Dry surface from Day 3',
      tossAdviceHi: 'चेपॉक में टॉस जीतकर पहले बल्लेबाजी करना सबसे बड़ा फायदा माना जाता है।',
      tossAdviceEn: 'Batting first is vital at Chepauk before footmarks and turn intensify on Days 4 and 5.',
      analysisHi:
        'चेन्नई के चेपॉक स्टेडियम में पहले दो दिन बल्लेबाजी के लिए बढ़िया रहते हैं, लेकिन तीसरे दिन से पिच टूटने लगती है और स्पिन गेंदबाजों को तेज टर्न व बाउंस मिलता है।',
      analysisEn:
        'Chepauk starts good for batting over the opening two days before developing substantial turn and variable bounce for spinners from Day 3 onwards.',
    },
    predictions: [
      {
        role: 'Lead Off-Spinner / Left-Arm Spinner',
        focusPick: 'Home Spin All-Rounder (IND)',
        reasonHi: 'चेपॉक की लाल मिट्टी पर स्पिन ऑलराउंडर दोनों पारियों में विकेट और रन दोनों दे सकते हैं।',
        reasonEn: 'Spin all-rounders control the game at Chepauk with wickets across both innings plus key lower-order runs.',
        impactRating: 'Top Pick',
      },
      {
        role: 'Sweep-Shot Specialist Batter',
        focusPick: 'Middle-Order Player of Spin',
        reasonHi: 'स्पिन के खिलाफ फुटवर्क और स्वीप शॉट खेलने वाले बल्लेबाज यहाँ लंबी पारी खेलते हैं।',
        reasonEn: 'Batters with proactive footwork against spin score heavily during the first innings.',
        impactRating: 'Key Pick',
      },
    ],
    captainStrategyHi: 'चेपॉक में स्पिन ऑलराउंडर को कप्तान/प्रमुख खिलाड़ी मानना सबसे मजबूत दांव है।',
    captainStrategyEn: 'Home spin all-rounders are historically the highest-value match winners at Chepauk.',
  },
  {
    id: 'cf-jhk-del-t20-ahmedabad',
    series: 'Syed Mushtaq Domestic T20',
    regionTag: 'india',
    format: 'T20',
    bucket: 'upcoming',
    statusNote: 'Upcoming Match · Domestic T20 Spotlight',
    venue: 'Narendra Modi Stadium',
    city: 'Ahmedabad, India',
    dayOffset: 4,
    timeIst: '7:30 PM IST',
    teams: [
      { name: 'Jharkhand', abbr: 'JHK', accent: '#16A34A', scoreUpdate: 'Starts 7:30 PM IST' },
      { name: 'Delhi', abbr: 'DEL', accent: '#7C3AED', scoreUpdate: 'Domestic T20 Clash' },
    ],
    winEdge: { teamA: 51, teamB: 49 },
    pitch: {
      surfaceType: 'True Bounce · Big Square Boundaries',
      avgFirstInnings: '174–186 runs',
      pacePercent: 56,
      spinPercent: 44,
      dewFactor: 'Noticeable evening dew',
      tossAdviceHi: 'शाम के मैच में पहले गेंदबाजी कर लक्ष्य का पीछा करना अधिक सफल रहता है।',
      tossAdviceEn: 'Bowling first in night T20s at Ahmedabad helps take advantage of evening dew.',
      analysisHi:
        'अहमदाबाद की पिच पर अच्छा उछाल मिलता है और बड़े मैदान के कारण गैप्स में 2-2 रन निकालना अहम होता है। तेज गेंदबाजों को हार्ड लेंथ से फायदा मिलता है।',
      analysisEn:
        'Ahmedabad provides even bounce with expansive square pockets, rewarding quick running between wickets and disciplined hard-length pace bowling.',
    },
    predictions: [
      {
        role: 'Aggressive Wicketkeeper-Opener',
        focusPick: 'Jharkhand Top-Order Keeper-Batter',
        reasonHi: 'पावरप्ले में सीधी और ऊँची बाउंस वाली गेंद पर तेज स्ट्राइक रेट से रन बनते हैं।',
        reasonEn: 'Clean bounce in the powerplay allows fearless wicketkeeper-openers to score briskly.',
        impactRating: 'High Impact',
      },
      {
        role: 'Hit-The-Deck Pacer',
        focusPick: 'Tall Fast Bowler (DEL / JHK)',
        reasonHi: 'बड़ी बाउंड्री पर शॉर्ट और हार्ड लेंथ गेंद पर कैच के मौके बनते हैं।',
        reasonEn: 'Large square boundaries create catching chances off hard-length deliveries.',
        impactRating: 'Key Pick',
      },
    ],
    captainStrategyHi: 'पावरप्ले ओपनर और मिडिल ओवर ऑलराउंडर का कॉम्बिनेशन इस बड़े मैदान पर बेहतरीन चलता है।',
    captainStrategyEn: 'Combining an aggressive powerplay batter with a utility all-rounder works well on Ahmedabad’s big outfield.',
  },
  {
    id: 'cf-aus-sa-odi-mcg',
    series: 'Southern Hemisphere ODI Cup',
    regionTag: 'international',
    format: 'ODI',
    bucket: 'upcoming',
    statusNote: 'Upcoming ODI · Classic Venue',
    venue: 'Melbourne Cricket Ground (MCG)',
    city: 'Melbourne, Australia',
    dayOffset: 5,
    timeIst: '8:50 AM IST',
    teams: [
      { name: 'Australia', abbr: 'AUS', accent: '#CA8A04', scoreUpdate: 'Starts 8:50 AM IST' },
      { name: 'South Africa', abbr: 'SA', accent: '#15803D', scoreUpdate: '50-Over Clash' },
    ],
    winEdge: { teamA: 53, teamB: 47 },
    pitch: {
      surfaceType: 'Drop-In Turf · Extra Bounce & Large Ground',
      avgFirstInnings: '265–282 runs',
      pacePercent: 68,
      spinPercent: 32,
      dewFactor: 'Minimal dew · Crisp evening breeze',
      tossAdviceHi: 'पहले बल्लेबाजी कर 280+ स्कोर बनाना एमसीजी की बड़ी बाउंड्री पर सुरक्षित रहता है।',
      tossAdviceEn: 'Setting 280+ on the large MCG outfield puts real scoreboard pressure on chasing sides.',
      analysisHi:
        'एमसीजी की बड़ी बाउंड्री के कारण सिर्फ बड़े छक्के नहीं बल्कि गैप्स में दौड़ना और सटीक लाइन-लेंथ गेंदबाजी मैच का नतीजा तय करती है।',
      analysisEn:
        'At the spacious MCG, strike rotation and disciplined seam bowling trump pure power hitting, with extra bounce testing back-foot technique.',
    },
    predictions: [
      {
        role: 'Back-Foot Anchor',
        focusPick: 'Experienced ODI No. 3 / No. 4',
        reasonHi: 'बड़े मैदान पर लगातार सिंगल्स और डबल्स लेकर पारी संभालने वाले बल्लेबाज चमकते हैं।',
        reasonEn: 'High-fitness accumulators who work the expansive pockets thrive across 50 overs.',
        impactRating: 'High Impact',
      },
      {
        role: 'Bounce-Extracting Pacer',
        focusPick: 'Tall Seam Bowler',
        reasonHi: 'अतिरिक्त उछाल से शुरुआती और मिडिल ओवरों में महत्वपूर्ण विकेट मिलते हैं।',
        reasonEn: 'Extra bounce from a good length produces edges and top-edged pulls.',
        impactRating: 'Top Pick',
      },
    ],
    captainStrategyHi: 'ऑल-राउंड सीम गेंदबाज और फिट मिडिल-ऑर्डर बल्लेबाज एमसीजी में निर्णायक रहते हैं।',
    captainStrategyEn: 'Tall seamers and gap-piercing ODI accumulators deliver the highest consistency at the MCG.',
  },
  {
    id: 'cf-ind-wi-t20-lucknow',
    series: 'T20 International Series',
    regionTag: 'india',
    format: 'T20',
    bucket: 'upcoming',
    statusNote: 'Upcoming Match · Spin-Friendly Track',
    venue: 'BRSABV Ekana Cricket Stadium',
    city: 'Lucknow, India',
    dayOffset: 6,
    timeIst: '7:00 PM IST',
    teams: [
      { name: 'India', abbr: 'IND', accent: '#2563EB', scoreUpdate: 'Starts 7:00 PM IST' },
      { name: 'West Indies', abbr: 'WI', accent: '#991B1B', scoreUpdate: 'Evening T20' },
    ],
    winEdge: { teamA: 60, teamB: 40 },
    pitch: {
      surfaceType: 'Black Soil · Grippy & Bowler-Friendly',
      avgFirstInnings: '156–166 runs',
      pacePercent: 42,
      spinPercent: 58,
      dewFactor: 'Light dew late in 2nd innings',
      tossAdviceHi: 'धीमी पिच पर पहले बल्लेबाजी कर 165+ रन बोर्ड पर लगाना अक्सर मैच जिता देता है।',
      tossAdviceEn: 'Batting first and posting 165+ is frequently match-winning on Lucknow’s grippy black soil.',
      analysisHi:
        'लखनऊ के इकाना स्टेडियम में गेंद थोड़ी रुककर आती है। स्पिनर और ऑफ-कटर गेंदबाज यहाँ सबसे ज्यादा खतरनाक साबित होते हैं।',
      analysisEn:
        'Ekana’s black soil holds slightly in the surface, rewarding spinners and pace bowlers who take pace off the ball.',
    },
    predictions: [
      {
        role: 'Mystery / Wrist Spinner',
        focusPick: 'Leading T20 Spinner (IND)',
        reasonHi: 'धीमी और टर्न लेने वाली पिच पर स्पिनर्स आसानी से 2-3 विकेट ले सकते हैं।',
        reasonEn: 'Grippy pitch turns the middle overs into prime wicket-taking territory for quality spinners.',
        impactRating: 'Top Pick',
      },
      {
        role: 'Cutter Specialist Pacer',
        focusPick: 'Slower-Ball Death Bowler',
        reasonHi: 'बड़ी बाउंड्री पर स्लोअर कटर खेलना बल्लेबाजों के लिए कठिन होता है।',
        reasonEn: 'Pace-off cutters into the pitch force mishits to deep fielders.',
        impactRating: 'Key Pick',
      },
    ],
    captainStrategyHi: 'इकाना में शुद्ध बल्लेबाजों के बजाय स्पिन ऑलराउंडर और कटर गेंदबाजों को आगे रखें।',
    captainStrategyEn: 'Favoring spin all-rounders and slower-ball pacers is the smartest approach at Ekana.',
  },
  {
    id: 'cf-jhk-kar-odi-result',
    series: 'Indian Domestic 50-Over Trophy',
    regionTag: 'india',
    format: 'ODI',
    bucket: 'result',
    statusNote: 'Final Score Update · Jharkhand won by 4 wickets',
    venue: 'JSCA International Stadium Complex',
    city: 'Ranchi, Jharkhand',
    dayOffset: -1,
    timeIst: 'Completed',
    teams: [
      { name: 'Karnataka', abbr: 'KAR', accent: '#B45309', scoreUpdate: '254/8 (50.0 ov)' },
      { name: 'Jharkhand', abbr: 'JHK', accent: '#16A34A', scoreUpdate: '257/6 (48.2 ov)' },
    ],
    winEdge: { teamA: 0, teamB: 100 },
    pitch: {
      surfaceType: 'Balanced Clay · Smooth Chase Under Lights',
      avgFirstInnings: '255–270 runs',
      pacePercent: 48,
      spinPercent: 52,
      dewFactor: 'Evening dew aided the successful chase',
      tossAdviceHi: 'शाम को लक्ष्य का पीछा करते समय साझेदारी बनाना जीत की कुंजी रही।',
      tossAdviceEn: 'Building calm middle-overs partnerships under evening dew sealed the chase.',
      analysisHi:
        'रांची की पिच पर पहले सत्र में स्पिनरों ने रन गति रोकी, लेकिन दूसरी पारी में झारखंड के मिडिल ऑर्डर ने समझदारी से लक्ष्य हासिल कर लिया।',
      analysisEn:
        'Spinners kept scoring tight during the afternoon, before Jharkhand’s composed middle order paced the chase cleanly under lights.',
    },
    predictions: [
      {
        role: 'Match Review · Key Factor',
        focusPick: 'Middle-Order Partnership & Spin Control',
        reasonHi: 'बीच के 20 ओवरों में कम डॉट बॉल खेलना और विकेट बचाना जीत का सबसे बड़ा कारण बना।',
        reasonEn: 'Minimizing dot balls during overs 15 to 35 proved decisive on Ranchi’s balanced surface.',
        impactRating: 'Decisive',
      },
    ],
    captainStrategyHi: 'रांची में 50-ओवर मैचों में मिडिल-ऑर्डर एंकर और स्पिनर सबसे प्रभावशाली रहते हैं।',
    captainStrategyEn: 'Middle-order anchors and economical spinners remain key pillars in Ranchi 50-over games.',
  },
];

export function buildCopyrightFreeMatches(): CopyrightFreeMatch[] {
  return MATCH_SEEDS.map((seed) => {
    const { dateKey, dateLabel } = formatDateFromOffset(seed.dayOffset);
    return {
      ...seed,
      dateKey,
      dateLabel,
    };
  });
}
