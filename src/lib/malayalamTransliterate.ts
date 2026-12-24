// Lightweight offline Malayalam <-> English dictionary + phonetic transliterator
// Used so Malayalam voice/text automatically translates cleanly into English quotations
// even when no Gemini API key is configured.

const KNOWN_WORDS: Record<string, string> = {
  // Common Kerala names
  റഷീദ്: 'Rasheed',
  റശീദ്: 'Rasheed',
  ഫൈസൽ: 'Faisal',
  അഹമ്മദ്: 'Ahmed',
  അഹ്മദ്: 'Ahmed',
  മുഹമ്മദ്: 'Muhammed',
  മൊഹമ്മദ്: 'Mohammed',
  അൻഫാസ്: 'Anfas',
  ഷഫീഖ്: 'Shafeeq',
  ഷാഫി: 'Shafi',
  നവാസ്: 'Navas',
  അബ്ദുല്ല: 'Abdulla',
  അബ്ദുൽ: 'Abdul',
  റഹ്മാൻ: 'Rahman',
  റഹീം: 'Raheem',
  സലീം: 'Saleem',
  സലിം: 'Saleem',
  ഹക്കീം: 'Hakeem',
  ബഷീർ: 'Basheer',
  ഹനീഫ്: 'Haneef',
  ലത്തീഫ്: 'Latheef',
  മജീദ്: 'Majeed',
  മുനീർ: 'Muneer',
  നസീർ: 'Naseer',
  നിസാർ: 'Nisar',
  റിയാസ്: 'Riyas',
  ഷമീർ: 'Shameer',
  അൻവർ: 'Anwar',
  അക്ബർ: 'Akbar',
  ആശിഖ്: 'Ashiq',
  അസ്ലം: 'Aslam',
  അമീൻ: 'Ameen',
  അഷ്റഫ്: 'Ashraf',
  അസീസ്: 'Azeez',
  ഹസ്സൻ: 'Hassan',
  ഹുസൈൻ: 'Hussain',
  ഇബ്രാഹിം: 'Ibrahim',
  ഇസ്മായിൽ: 'Ismail',
  ജാഫർ: 'Jafar',
  ജലീൽ: 'Jaleel',
  ജംഷീദ്: 'Jamsheed',
  കബീർ: 'Kabeer',
  കരീം: 'Kareem',
  ഖാദർ: 'Khader',
  കുഞ്ഞുമുഹമ്മദ്: 'Kunhumuhammed',
  മൻസൂർ: 'Mansoor',
  മൂസ: 'Moosa',
  മുസ്തഫ: 'Musthafa',
  നൗഷാദ്: 'Noushad',
  റഫീഖ്: 'Rafeeq',
  സാദിഖ്: 'Sadiq',
  സഫീർ: 'Safeer',
  സജിത്: 'Sajith',
  സൽമാൻ: 'Salman',
  സജീർ: 'Sajeer',
  ഷാനവാസ്: 'Shanavas',
  ഷറഫുദ്ദീൻ: 'Sharafudheen',
  ഷിജു: 'Shiju',
  സുബൈർ: 'Subair',
  സുധീർ: 'Sudheer',
  സുരേഷ്: 'Suresh',
  രമേശ്: 'Ramesh',
  രാജേഷ്: 'Rajesh',
  അനിൽ: 'Anil',
  അരുൺ: 'Arun',
  ജോൺ: 'John',
  തോമസ്: 'Thomas',
  ജോസഫ്: 'Joseph',
  മാത്യു: 'Mathew',
  ആന്റണി: 'Antony',
  അജയ്: 'Ajay',
  വിജയ്: 'Vijay',
  ദീപക്: 'Deepak',
  കൃഷ്ണ: 'Krishna',
  നാരായണൻ: 'Narayanan',
  ഗോപാലൻ: 'Gopalan',
  ഫാത്തിമ: 'Fathima',
  ആയിഷ: 'Ayisha',
  മറിയം: 'Mariyam',
  ഹസീന: 'Haseena',
  നസീമ: 'Naseema',
  ഷബ്ന: 'Shabna',

  // Kerala / TN places & districts
  കാട്ടിലങ്ങാടി: 'Kattilangadi',
  ആതവനാട്: 'Athavanad',
  അത്താവനാട്: 'Athavanad',
  കോഴിക്കോട്: 'Kozhikode',
  കാലിക്കറ്റ്: 'Calicut',
  മലപ്പുറം: 'Malappuram',
  തിരൂർ: 'Tirur',
  കോട്ടക്കൽ: 'Kottakkal',
  വളാഞ്ചേരി: 'Valanchery',
  പൊന്നാനി: 'Ponnani',
  മഞ്ചേരി: 'Manjeri',
  പെരിന്തൽമണ്ണ: 'Perinthalmanna',
  താനൂർ: 'Tanur',
  പരപ്പനങ്ങാടി: 'Parappanangadi',
  എടപ്പാൾ: 'Edappal',
  കൊണ്ടോട്ടി: 'Kondotty',
  നിലമ്പൂർ: 'Nilambur',
  വേങ്ങര: 'Vengara',
  വടകര: 'Vadakara',
  കൊയിലാണ്ടി: 'Koyilandy',
  കണ്ണൂർ: 'Kannur',
  തലശ്ശേരി: 'Thalassery',
  കാസർഗോഡ്: 'Kasaragod',
  വയനാട്: 'Wayanad',
  കൽപ്പറ്റ: 'Kalpetta',
  തൃശ്ശൂർ: 'Thrissur',
  തൃശൂർ: 'Thrissur',
  ഗുരുവായൂർ: 'Guruvayoor',
  പാലക്കാട്: 'Palakkad',
  ഒറ്റപ്പാലം: 'Ottapalam',
  എറണാകുളം: 'Ernakulam',
  കൊച്ചി: 'Kochi',
  ആലുവ: 'Aluva',
  കോട്ടയം: 'Kottayam',
  ആലപ്പുഴ: 'Alappuzha',
  കൊല്ലം: 'Kollam',
  തിരുവനന്തപുരം: 'Trivandrum',
  കോയമ്പത്തൂർ: 'Coimbatore',
  ചെന്നൈ: 'Chennai',
  ഊട്ടി: 'Ooty',
  മധുര: 'Madurai',

  // Venue & event words
  ഓഡിറ്റോറിയം: 'Auditorium',
  ഓഡിറ്റോറിയത്തിൽ: 'Auditorium',
  കൺവെൻഷൻ: 'Convention',
  സെന്റർ: 'Centre',
  ഹാൾ: 'Hall',
  ഹാളിൽ: 'Hall',
  മഹൽ: 'Mahal',
  പാലസ്: 'Palace',
  ഗ്രൗണ്ട്: 'Ground',
  ഹോട്ടൽ: 'Hotel',
  റിസോർട്ട്: 'Resort',
  റെസിഡൻസി: 'Residency',
  പ്ലാസ: 'Plaza',
  ഗാർഡൻ: 'Garden',
  റോയൽ: 'Royal',
  ഗ്രാൻഡ്: 'Grand',
  ഗ്രാന്റ്: 'Grand',
  ബീച്ച്: 'Beach',
  ടൗൺ: 'Town',
  സിറ്റി: 'City',
  പള്ളി: 'Mosque',
  വീട്: 'Home',
  വീട്ടിൽ: 'Home',

  // Common extra dish/catering words not covered by exact dictionary match
  സ്പെഷ്യൽ: 'Special',
  നാടൻ: 'Nadan',
  മലബാർ: 'Malabar',
  കേരള: 'Kerala',
  ചിക്കൻ: 'Chicken',
  കോഴി: 'Chicken',
  മട്ടൺ: 'Mutton',
  മട്ടൻ: 'Mutton',
  ബീഫ്: 'Beef',
  പോത്ത്: 'Beef',
  മീൻ: 'Fish',
  ഫിഷ്: 'Fish',
  ചെമ്മീൻ: 'Prawns',
  മുട്ട: 'Egg',
  വെജ്: 'Veg',
  വെജിറ്റബിൾ: 'Vegetable',
  പനീർ: 'Paneer',
  ബിരിയാണി: 'Biryani',
  മന്തി: 'Mandi',
  ദം: 'Dum',
  കറി: 'Curry',
  കുറുമ: 'Kurma',
  റോസ്റ്റ്: 'Roast',
  ഫ്രൈ: 'Fry',
  ഉലർത്തിയത്: 'Ularthiyathu',
  വരട്ടിയത്: 'Varattiyathu',
  പൊരിച്ചത്: 'Fry',
  പൊള്ളിച്ചത്: 'Pollichathu',
  പായസം: 'Payasam',
  പ്രഥമൻ: 'Pradhaman',
  സാലഡ്: 'Salad',
  ജ്യൂസ്: 'Juice',
  ചായ: 'Tea',
  കാപ്പി: 'Coffee',
  സ്നാക്സ്: 'Snacks',
  ഡെസർട്ട്: 'Dessert',
  സ്റ്റാർട്ടർ: 'Starter',
  കേക്ക്: 'Cake',
  ഹൽവ: 'Halwa',
  ലഡ്ഡു: 'Laddu',
  സേവനം: 'Service',
  സർവീസ്: 'Service',
  ചാർജ്: 'Charge',
  സ്റ്റാഫ്: 'Staff',
  സപ്ലൈ: 'Supply',
  ഡെക്കറേഷൻ: 'Decoration',
  സ്റ്റേജ്: 'Stage',
  ലൈറ്റിംഗ്: 'Lighting',
  സൗണ്ട്: 'Sound',
  ട്രാൻസ്പോർട്ട്: 'Transport',
  വണ്ടിക്കൂലി: 'Transportation',
  അഡ്വാൻസ്: 'Advance',
  തുക: 'Amount',
};

const ML_VOWELS: Record<string, string> = {
  അ: 'a',
  ആ: 'aa',
  ഇ: 'i',
  ഈ: 'ee',
  ഉ: 'u',
  ഊ: 'oo',
  ഋ: 'ru',
  എ: 'e',
  ഏ: 'e',
  ഐ: 'ai',
  ഒ: 'o',
  ഓ: 'o',
  ഔ: 'au',
};

const ML_CONSONANTS: Record<string, string> = {
  ക: 'k',
  ഖ: 'kh',
  ഗ: 'g',
  ഘ: 'gh',
  ങ: 'ng',
  ച: 'ch',
  ഛ: 'chh',
  ജ: 'j',
  ഝ: 'jh',
  ഞ: 'nj',
  ട: 't',
  ഠ: 'th',
  ഡ: 'd',
  ഢ: 'dh',
  ണ: 'n',
  ത: 'th',
  ഥ: 'th',
  ദ: 'd',
  ധ: 'dh',
  ന: 'n',
  ഩ: 'n',
  പ: 'p',
  ഫ: 'f',
  ബ: 'b',
  ഭ: 'bh',
  മ: 'm',
  യ: 'y',
  ര: 'r',
  റ: 'r',
  ല: 'l',
  ള: 'l',
  ഴ: 'zh',
  വ: 'v',
  ശ: 'sh',
  ഷ: 'sh',
  സ: 's',
  ഹ: 'h',
};

const ML_VOWEL_SIGNS: Record<string, string> = {
  '\u0D3E': 'a', // ാ
  '\u0D3F': 'i', // ി
  '\u0D40': 'ee', // ീ
  '\u0D41': 'u', // ു
  '\u0D42': 'oo', // ൂ
  '\u0D43': 'ru', // ൃ
  '\u0D46': 'e', // െ
  '\u0D47': 'e', // േ
  '\u0D48': 'ai', // ൈ
  '\u0D4A': 'o', // ൊ
  '\u0D4B': 'o', // ോ
  '\u0D4C': 'au', // ൌ
  '\u0D57': 'au',
};

const ML_CHILLU: Record<string, string> = {
  ൺ: 'n',
  ൻ: 'n',
  ർ: 'r',
  ൽ: 'l',
  ൾ: 'l',
  ൿ: 'k',
};

const VIRAMA = '\u0D4D'; // ്
const ANUSVARA = '\u0D02'; // ം
const VISARGA = '\u0D03'; // ഃ
const ZWNJ = '\u200C';
const ZWJ = '\u200D';

export function hasMalayalamScript(text: string): boolean {
  return /[\u0D00-\u0D7F]/.test(text);
}

function transliterateWordPhonetic(word: string): string {
  const cleaned = word.replace(new RegExp(`[${ZWNJ}${ZWJ}]`, 'g'), '');
  const chars = Array.from(cleaned);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (ML_VOWELS[ch]) {
      out += ML_VOWELS[ch];
      continue;
    }

    if (ML_CHILLU[ch]) {
      out += ML_CHILLU[ch];
      continue;
    }

    if (ch === ANUSVARA) {
      out += 'm';
      continue;
    }

    if (ch === VISARGA) {
      out += 'h';
      continue;
    }

    if (ML_CONSONANTS[ch]) {
      const base = ML_CONSONANTS[ch];
      if (next === VIRAMA) {
        out += base;
        i += 1;
        // Trailing virama (samvruthokaram) in Malayalam often sounds like a soft "u"
        if (i === chars.length - 1 && !['n', 'r', 'l', 'm', 'k', 't', 'p'].includes(base)) {
          out += 'u';
        }
      } else if (next && ML_VOWEL_SIGNS[next]) {
        out += base + ML_VOWEL_SIGNS[next];
        i += 1;
      } else {
        out += base + 'a';
      }
      continue;
    }

    if (ML_VOWEL_SIGNS[ch]) {
      out += ML_VOWEL_SIGNS[ch];
      continue;
    }

    if (ch !== VIRAMA) {
      out += ch;
    }
  }

  return out;
}

function titleCaseEnglish(s: string): string {
  return s
    .split(/\s+/)
    .map((w) => (w.length > 0 && /^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/**
 * Translates common Malayalam names/places/catering words into crisp English,
 * falling back to phonetic transliteration for any unknown Malayalam word.
 */
export function translateMalayalamTextToEnglish(input: string): string {
  if (!input || !hasMalayalamScript(input)) return input;

  // Replace word tokens while preserving punctuation/spacing
  const result = input.replace(/[\u0D00-\u0D7F\u200C\u200D]+/g, (token) => {
    const direct = KNOWN_WORDS[token];
    if (direct) return direct;
    // Strip trailing Malayalam case endings lightly if base matches dictionary
    const stripped = token.replace(/(?:ിൽ|യിൽ|ൽ|ന്റെ|യുടെ|ക്ക്|യ്ക്ക്|ആണ്)$/, '');
    if (stripped && KNOWN_WORDS[stripped]) return KNOWN_WORDS[stripped];
    return transliterateWordPhonetic(token);
  });

  return titleCaseEnglish(result.replace(/\s+/g, ' ').trim());
}

/**
 * Translates common English terms (places/venues/names) to Malayalam when known.
 */
const REVERSE_EN_WORDS: Record<string, string> = Object.entries(KNOWN_WORDS).reduce(
  (acc, [ml, en]) => {
    const key = en.toLowerCase();
    if (!acc[key]) acc[key] = ml;
    return acc;
  },
  {} as Record<string, string>
);

export function translateKnownEnglishToMalayalam(input: string): string {
  if (!input) return input;
  return input.replace(/[A-Za-z]+/g, (word) => {
    const found = REVERSE_EN_WORDS[word.toLowerCase()];
    return found || word;
  });
}

// Common Malayalam catering terms / conditions translations
export function translateTermLine(term: string, targetLang: 'en' | 'ml' | 'both'): string {
  const clean = term.trim();
  if (!clean) return clean;
  if (/final guest count|ഗസ്റ്റ് എണ്ണം|അന്തിമ ഗസ്റ്റ്/i.test(clean)) {
    if (targetLang === 'ml') return 'അന്തിമ ഗസ്റ്റ് എണ്ണം അനുസരിച്ച് വിലയിൽ മാറ്റം ഉണ്ടാകാം.';
    if (targetLang === 'both')
      return 'Prices are subject to final guest count. (അന്തിമ ഗസ്റ്റ് എണ്ണം അനുസരിച്ച് വില മാറാം.)';
    return 'Prices are subject to final guest count.';
  }
  if (/50%?\s*advance|അഡ്വാൻസ്/i.test(clean)) {
    if (targetLang === 'ml') return 'ബുക്കിംഗ് ഉറപ്പാക്കാൻ 50% അഡ്വാൻസ് ആവശ്യമാണ്.';
    if (targetLang === 'both')
      return '50% advance required to confirm booking. (ബുക്കിംഗിന് 50% അഡ്വാൻസ്)';
    return '50% advance required to confirm booking.';
  }
  if (targetLang === 'en' && hasMalayalamScript(clean)) {
    return translateMalayalamTextToEnglish(clean);
  }
  return clean;
}
