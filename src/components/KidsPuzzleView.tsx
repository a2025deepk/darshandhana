import {
  Award,
  Check,
  Grid3X3,
  HelpCircle,
  Puzzle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';

type PuzzleTab = 'picture' | 'memory' | 'word';
type Lang = 'hi' | 'en';

interface PicturePuzzleItem {
  id: string;
  titleHi: string;
  titleEn: string;
  imageUrl: string;
  factHi: string;
  factEn: string;
}

const PICTURE_PUZZLES: PicturePuzzleItem[] = [
  {
    id: 'puz-elephant',
    titleHi: 'हाथी (Wild Elephant)',
    titleEn: 'Wild Elephant',
    imageUrl: 'https://cdn.pixabay.com/photo/2016/11/14/04/45/elephant-1822636_640.jpg',
    factHi: 'हाथी की सूंड बहुत ताकतवर होती है और वह ज़मीन का सबसे बड़ा जानवर है।',
    factEn: 'Elephants are the largest land animals and have super strong trunks!',
  },
  {
    id: 'puz-earth',
    titleHi: 'हमारी पृथ्वी (Planet Earth)',
    titleEn: 'Planet Earth',
    imageUrl:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~large.jpg',
    factHi: 'पृथ्वी को नीला ग्रह कहते हैं क्योंकि यहाँ बहुत सारा पानी और जीवन है।',
    factEn: 'Earth is called the Blue Planet because oceans cover most of it!',
  },
  {
    id: 'puz-puppy',
    titleHi: 'प्यारा पिल्ला (Cute Puppy)',
    titleEn: 'Cute Puppy',
    imageUrl: 'https://cdn.pixabay.com/photo/2016/12/13/05/15/puppy-1903313_640.jpg',
    factHi: 'कुत्ते इंसान के सबसे वफ़ादार दोस्त होते हैं और उनकी सूँघने की शक्ति तेज़ होती है।',
    factEn: 'Puppies are loyal friends and have an amazing sense of smell!',
  },
  {
    id: 'puz-cat',
    titleHi: 'प्यारी बिल्ली (Cute Cat)',
    titleEn: 'Cute Cat',
    imageUrl: 'https://cdn.pixabay.com/photo/2014/11/30/14/11/cat-551554_640.jpg',
    factHi: 'बिल्लियाँ अँधेरे में भी बहुत अच्छी तरह देख सकती हैं।',
    factEn: 'Cats have great night vision and can jump very high!',
  },
  {
    id: 'puz-saturn',
    titleHi: 'शनि ग्रह (Saturn Rings)',
    titleEn: 'Saturn Rings',
    imageUrl:
      'https://images-assets.nasa.gov/video/GSFC_20170912_Cassini_m12709_CIRS_Long/GSFC_20170912_Cassini_m12709_CIRS_Long~large.jpg',
    factHi: 'शनि ग्रह के चारों ओर बर्फ और पत्थर के खूबसूरत छल्ले चमकते हैं।',
    factEn: 'Saturn has sparkling rings made of ice and rocks!',
  },
];

interface MemoryCardSpec {
  pairId: string;
  symbol: string;
  labelHi: string;
  labelEn: string;
  bg: string;
}

const MEMORY_PAIRS: MemoryCardSpec[] = [
  { pairId: 'sun', symbol: '☀️', labelHi: 'सूरज', labelEn: 'Sun', bg: 'from-amber-500 to-orange-600' },
  { pairId: 'earth', symbol: '🌍', labelHi: 'पृथ्वी', labelEn: 'Earth', bg: 'from-sky-500 to-blue-600' },
  { pairId: 'elephant', symbol: '🐘', labelHi: 'हाथी', labelEn: 'Elephant', bg: 'from-slate-500 to-slate-700' },
  { pairId: 'tree', symbol: '🌳', labelHi: 'पेड़', labelEn: 'Tree', bg: 'from-emerald-500 to-green-700' },
  { pairId: 'rocket', symbol: '🚀', labelHi: 'रॉकेट', labelEn: 'Rocket', bg: 'from-rose-500 to-pink-600' },
  { pairId: 'star', symbol: '⭐', labelHi: 'तारा', labelEn: 'Star', bg: 'from-violet-500 to-purple-700' },
];

interface WordPuzzleItem {
  id: string;
  word: string;
  hindiMeaning: string;
  hintHi: string;
  hintEn: string;
  imageUrl: string;
}

const WORD_PUZZLES: WordPuzzleItem[] = [
  {
    id: 'w-sun',
    word: 'SUN',
    hindiMeaning: 'सूरज',
    hintHi: 'जो रोज़ सुबह आसमान में चमकता है और रोशनी देता है',
    hintEn: 'The bright star that gives us daylight every morning',
    imageUrl:
      'https://images-assets.nasa.gov/video/GSFC_20160426_SDO_m12224_SolarFlare_4K/GSFC_20160426_SDO_m12224_SolarFlare_4K~large.jpg',
  },
  {
    id: 'w-cat',
    word: 'CAT',
    hindiMeaning: 'बिल्ली',
    hintHi: 'दूध पीने वाला प्यारा पालतू जानवर (म्याऊँ!)',
    hintEn: 'A cute furry pet that says Meow!',
    imageUrl: 'https://cdn.pixabay.com/photo/2014/11/30/14/11/cat-551554_640.jpg',
  },
  {
    id: 'w-tree',
    word: 'TREE',
    hindiMeaning: 'पेड़',
    hintHi: 'जो हमें शुद्ध ऑक्सीजन और ठंडी छाया देता है',
    hintEn: 'Tall green plant that gives us oxygen and shade',
    imageUrl: 'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
  },
  {
    id: 'w-star',
    word: 'STAR',
    hindiMeaning: 'तारा',
    hintHi: 'जो रात के अँधेरे आसमान में टिमटिमाता है',
    hintEn: 'Twinkles high in the night sky',
    imageUrl: 'https://cdn.pixabay.com/photo/2017/08/30/01/05/milky-way-2695569_640.jpg',
  },
  {
    id: 'w-earth',
    word: 'EARTH',
    hindiMeaning: 'पृथ्वी',
    hintHi: 'हमारा नीला ग्रह जहाँ हम सब रहते हैं',
    hintEn: 'Our blue home planet where we all live',
    imageUrl:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~large.jpg',
  },
];

function playPuzzleSound(type: 'tap' | 'win' | 'wrong') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const seq =
      type === 'win'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'wrong'
          ? [240, 190]
          : [480];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'win' ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 650);
  } catch {
    // Ignore audio context lock
  }
}

function createShuffledTiles(): number[] {
  const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure it's not already solved on start
  if (arr.every((v, idx) => v === idx)) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

function createMemoryDeck() {
  const doubled = [...MEMORY_PAIRS, ...MEMORY_PAIRS].map((item, idx) => ({
    ...item,
    uid: `${item.pairId}-${idx}`,
  }));
  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

function scrambleWord(word: string): Array<{ id: string; char: string }> {
  const letters = word.split('').map((char, idx) => ({ id: `${char}-${idx}`, char }));
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  if (letters.map((l) => l.char).join('') === word && letters.length > 1) {
    [letters[0], letters[letters.length - 1]] = [letters[letters.length - 1], letters[0]];
  }
  return letters;
}

export function KidsPuzzleView({
  initialTab = 'picture',
  onToast,
}: {
  initialTab?: PuzzleTab;
  onToast?: (msg: string) => void;
}) {
  const [tab, setTab] = useState<PuzzleTab>(initialTab);
  const [lang, setLang] = useState<Lang>('hi');
  const [stars, setStars] = useState(0);

  // 1. 3x3 Picture Swap Puzzle state
  const [picIdx, setPicIdx] = useState(0);
  const [tiles, setTiles] = useState<number[]>(() => createShuffledTiles());
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [picMoves, setPicMoves] = useState(0);
  const [showNumbers, setShowNumbers] = useState(true);
  const [picWon, setPicWon] = useState(false);

  // 2. Memory Match state
  const [deck, setDeck] = useState(() => createMemoryDeck());
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [memMoves, setMemMoves] = useState(0);
  const [memBusy, setMemBusy] = useState(false);

  // 3. Word Spelling Puzzle state
  const [wordIdx, setWordIdx] = useState(0);
  const currentWord = WORD_PUZZLES[wordIdx % WORD_PUZZLES.length];
  const [letterPool, setLetterPool] = useState(() => scrambleWord(WORD_PUZZLES[0].word));
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [wordSolved, setWordSolved] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const currentPic = PICTURE_PUZZLES[picIdx % PICTURE_PUZZLES.length];

  const resetPicturePuzzle = (nextIdx = picIdx) => {
    setPicIdx(nextIdx);
    setTiles(createShuffledTiles());
    setSelectedSlot(null);
    setPicMoves(0);
    setPicWon(false);
  };

  const handleTileClick = (slotIdx: number) => {
    if (picWon) return;
    if (selectedSlot === null) {
      setSelectedSlot(slotIdx);
      playPuzzleSound('tap');
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    const next = [...tiles];
    [next[selectedSlot], next[slotIdx]] = [next[slotIdx], next[selectedSlot]];
    setTiles(next);
    setSelectedSlot(null);
    setPicMoves((m) => m + 1);

    const solved = next.every((val, idx) => val === idx);
    if (solved) {
      setPicWon(true);
      setStars((s) => s + 3);
      playPuzzleSound('win');
      onToast?.('शाबाश! Picture Puzzle पूरा हो गया ★★★ (+3 Stars)');
    } else {
      playPuzzleSound('tap');
    }
  };

  const resetMemoryGame = () => {
    setDeck(createMemoryDeck());
    setFlippedIndices([]);
    setMatchedPairs([]);
    setMemMoves(0);
    setMemBusy(false);
  };

  const handleFlipCard = (idx: number) => {
    if (memBusy || flippedIndices.includes(idx) || matchedPairs.includes(deck[idx].pairId)) {
      return;
    }
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);
    playPuzzleSound('tap');

    if (nextFlipped.length === 2) {
      setMemMoves((m) => m + 1);
      const [first, second] = nextFlipped;
      if (deck[first].pairId === deck[second].pairId) {
        const nextMatched = [...matchedPairs, deck[first].pairId];
        setMatchedPairs(nextMatched);
        setFlippedIndices([]);
        setStars((s) => s + 1);
        if (nextMatched.length === MEMORY_PAIRS.length) {
          playPuzzleSound('win');
          onToast?.('वाह! सारे Memory Pairs मिल गए ★');
        }
      } else {
        setMemBusy(true);
        window.setTimeout(() => {
          setFlippedIndices([]);
          setMemBusy(false);
        }, 750);
      }
    }
  };

  const loadWordPuzzle = (nextIdx: number) => {
    const target = WORD_PUZZLES[nextIdx % WORD_PUZZLES.length];
    setWordIdx(nextIdx);
    setLetterPool(scrambleWord(target.word));
    setPickedIds([]);
    setWordSolved(false);
  };

  const handlePickLetter = (letterId: string) => {
    if (wordSolved || pickedIds.includes(letterId)) return;
    const nextPicked = [...pickedIds, letterId];
    setPickedIds(nextPicked);
    const built = nextPicked
      .map((id) => letterPool.find((l) => l.id === id)?.char ?? '')
      .join('');

    if (built.length === currentWord.word.length) {
      if (built === currentWord.word) {
        setWordSolved(true);
        setStars((s) => s + 2);
        playPuzzleSound('win');
        onToast?.(`शाबाश! सही Spelling: ${currentWord.word} (${currentWord.hindiMeaning}) ✓`);
      } else {
        playPuzzleSound('wrong');
        onToast?.('थोड़ा सा गलत — फिर से कोशिश करें!');
        window.setTimeout(() => setPickedIds([]), 550);
      }
    } else {
      playPuzzleSound('tap');
    }
  };

  const speakWord = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      lang === 'hi'
        ? `${currentWord.hindiMeaning}, English mein ${currentWord.word}`
        : `${currentWord.word}. ${currentWord.hintEn}`
    );
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#0F172A] border border-emerald-400/35 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
              <Puzzle className="w-4 h-4" />
              <span>Kids Learning Puzzle · 100% Free &amp; No Copyright</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-1">
              बच्चों का Learning Puzzle (Picture · Memory · Spelling)
            </h1>
            <p className="text-xs text-emerald-100/80 mt-1">
              खेल-खेल में सीखें — 3×3 Picture Puzzle जोड़ें, Memory Pair मिलाएं और English-Hindi Spelling बनाएं!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
              <span>Stars: {stars}</span>
            </div>
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'hi' ? 'en' : 'hi'))}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
            >
              {lang === 'hi' ? 'हिंदी' : 'English'}
            </button>
          </div>
        </div>

        {/* 3 Puzzle Mode Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[
            { id: 'picture' as PuzzleTab, label: 'Picture Puzzle (3×3)', icon: Grid3X3 },
            { id: 'memory' as PuzzleTab, label: 'Memory Match', icon: Sparkles },
            { id: 'word' as PuzzleTab, label: 'Word Spelling', icon: HelpCircle },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-black/30 text-emerald-100 hover:bg-black/45 border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODE 1: 3x3 Picture Swap Puzzle */}
      {tab === 'picture' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
          <div className="rounded-3xl bg-[#11191D] border border-emerald-400/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-display font-extrabold text-white">
                  {lang === 'hi' ? currentPic.titleHi : currentPic.titleEn}
                </h2>
                <p className="text-xs text-emerald-200/75">
                  {lang === 'hi'
                    ? 'किन्हीं 2 टुकड़ों (tiles) पर tap करके उनकी जगह बदलें और पूरी तस्वीर बनाएं!'
                    : 'Tap any 2 tiles to swap them and complete the picture!'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNumbers((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                >
                  1-9 Hint: {showNumbers ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => resetPicturePuzzle(picIdx)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>

            {/* 3x3 Puzzle Board */}
            <div className="max-w-sm mx-auto grid grid-cols-3 gap-1.5 p-2 rounded-2xl bg-black/50 border border-white/10">
              {tiles.map((pieceIndex, slotIdx) => {
                const col = pieceIndex % 3;
                const row = Math.floor(pieceIndex / 3);
                const isSelected = selectedSlot === slotIdx;
                const isCorrectSpot = pieceIndex === slotIdx;

                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => handleTileClick(slotIdx)}
                    style={{
                      backgroundImage: `url("${currentPic.imageUrl}")`,
                      backgroundSize: '300% 300%',
                      backgroundPosition: `${col * 50}% ${row * 50}%`,
                    }}
                    className={`relative aspect-square rounded-xl overflow-hidden transition-all cursor-pointer ${
                      isSelected
                        ? 'ring-4 ring-amber-400 scale-95 z-10'
                        : isCorrectSpot
                          ? 'ring-2 ring-emerald-400/75'
                          : 'ring-1 ring-white/20 hover:ring-amber-300'
                    }`}
                  >
                    {showNumbers && !picWon && (
                      <span
                        className={`absolute top-1 left-1 w-5 h-5 rounded-md text-[10px] font-extrabold flex items-center justify-center ${
                          isCorrectSpot
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-black/75 text-white'
                        }`}
                      >
                        {pieceIndex + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs text-white/75 pt-1">
              <span>Moves: {picMoves}</span>
              <span>
                Correct Pieces: {tiles.filter((v, i) => v === i).length} / 9
              </span>
            </div>

            {picWon && (
              <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Award className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      {lang === 'hi' ? 'शाबाश! पज़ल पूरा हो गया ✓' : 'Awesome! Picture Solved ✓'}
                    </p>
                    <p className="text-xs text-emerald-100 mt-0.5">
                      {lang === 'hi' ? currentPic.factHi : currentPic.factEn}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => resetPicturePuzzle((picIdx + 1) % PICTURE_PUZZLES.length)}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Next Picture →
                </button>
              </div>
            )}
          </div>

          {/* Reference Preview & Picture Chooser */}
          <div className="rounded-3xl bg-[#11191D] border border-white/10 p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Goal Picture (ऐसा बनाएं)
            </p>
            <img
              src={currentPic.imageUrl}
              alt={currentPic.titleEn}
              className="w-full aspect-square object-cover rounded-2xl border border-white/15"
            />
            <p className="text-xs font-bold text-white/80">Choose Another Picture:</p>
            <div className="grid grid-cols-3 gap-2">
              {PICTURE_PUZZLES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => resetPicturePuzzle(idx)}
                  className={`rounded-xl overflow-hidden border-2 cursor-pointer ${
                    idx === picIdx ? 'border-amber-400' : 'border-white/10 opacity-80 hover:opacity-100'
                  }`}
                >
                  <img src={item.imageUrl} alt={item.titleEn} className="w-full aspect-square object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Memory Pair Match */}
      {tab === 'memory' && (
        <div className="rounded-3xl bg-[#11191D] border border-emerald-400/25 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-extrabold text-white">
                {lang === 'hi' ? 'Memory Match — एक जैसे जोड़े मिलाएं' : 'Memory Match — Find Matching Pairs'}
              </h2>
              <p className="text-xs text-emerald-200/75">
                Matched: {matchedPairs.length} / {MEMORY_PAIRS.length} · Moves: {memMoves}
              </p>
            </div>
            <button
              type="button"
              onClick={resetMemoryGame}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Game</span>
            </button>
          </div>

          <div className="max-w-lg mx-auto grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {deck.map((card, idx) => {
              const isMatched = matchedPairs.includes(card.pairId);
              const isOpen = isMatched || flippedIndices.includes(idx);
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleFlipCard(idx)}
                  className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    isOpen
                      ? `bg-gradient-to-br ${card.bg} border-white/40 text-white shadow-lg`
                      : 'bg-[#1D2832] hover:bg-[#243442] border-emerald-400/30 text-amber-300'
                  }`}
                >
                  {isOpen ? (
                    <>
                      <span className="text-3xl sm:text-4xl">{card.symbol}</span>
                      <span className="text-[11px] font-extrabold">
                        {lang === 'hi' ? card.labelHi : card.labelEn}
                      </span>
                    </>
                  ) : (
                    <span className="text-2xl font-display font-black">?</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 3: Word Spelling Puzzle */}
      {tab === 'word' && (
        <div className="rounded-3xl bg-[#11191D] border border-amber-400/30 p-4 sm:p-5 space-y-4 max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-xl bg-amber-400/20 text-amber-300 text-xs font-extrabold">
              Word {wordIdx + 1} / {WORD_PUZZLES.length} · {currentWord.hindiMeaning}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={speakWord}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Sunien</span>
              </button>
              <button
                type="button"
                onClick={() => setPickedIds([])}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <img
              src={currentWord.imageUrl}
              alt={currentWord.word}
              className="w-full aspect-video sm:aspect-square object-cover rounded-2xl border border-white/15"
            />

            <div className="space-y-4">
              <p className="text-sm font-bold text-white leading-relaxed">
                {lang === 'hi' ? currentWord.hintHi : currentWord.hintEn}
              </p>

              {/* Answer Slots */}
              <div className="flex items-center gap-2 justify-center sm:justify-start">
                {currentWord.word.split('').map((_, idx) => {
                  const lid = pickedIds[idx];
                  const char = lid ? letterPool.find((l) => l.id === lid)?.char : '';
                  return (
                    <div
                      key={idx}
                      className={`w-11 h-12 rounded-xl border-2 flex items-center justify-center text-lg font-display font-black ${
                        wordSolved
                          ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                          : char
                            ? 'bg-amber-400/20 border-amber-400 text-white'
                            : 'bg-black/40 border-white/20 text-white/30'
                      }`}
                    >
                      {char || '_'}
                    </div>
                  );
                })}
              </div>

              {/* Scrambled Letter Tiles */}
              <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                {letterPool.map((tile) => {
                  const used = pickedIds.includes(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={used || wordSolved}
                      onClick={() => handlePickLetter(tile.id)}
                      className={`w-11 h-11 rounded-xl font-display font-black text-base transition-all ${
                        used
                          ? 'bg-white/5 text-white/20 border border-white/10'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-300/40 cursor-pointer shadow'
                      }`}
                    >
                      {tile.char}
                    </button>
                  );
                })}
              </div>

              {wordSolved && (
                <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/50 p-3 flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-emerald-200 flex items-center gap-1.5">
                    <Check className="w-4 h-4 stroke-[3]" />
                    {currentWord.word} = {currentWord.hindiMeaning}
                  </span>
                  <button
                    type="button"
                    onClick={() => loadWordPuzzle((wordIdx + 1) % WORD_PUZZLES.length)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Next Word →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact strip rendered inside Home -> 'All' so Kids Learning Puzzle
 * also appears inside the unified All view!
 */
export function AllKidsPuzzleShowcase({
  onOpenPuzzle,
}: {
  onOpenPuzzle: () => void;
}) {
  return (
    <div className="px-3 py-3 bg-[#0C1718] border-b border-white/10">
      <div className="rounded-2xl bg-gradient-to-r from-[#064E3B] via-[#065F46] to-[#111827] border border-emerald-400/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
            <Puzzle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-display font-extrabold text-white">
              बच्चों के लिए Learning Puzzle (3 Games · Free)
            </h2>
            <p className="text-xs text-emerald-100/80 truncate">
              3×3 Picture Puzzle · Memory Pair Match · English-Hindi Word Spelling
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPuzzle}
          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
        >
          Play Puzzle →
        </button>
      </div>
    </div>
  );
}
