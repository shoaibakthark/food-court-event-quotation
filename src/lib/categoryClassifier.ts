import type { MenuCategory } from '../types/quotation';

const SECTION_HEADING_MAP: Array<{ category: MenuCategory; regex: RegExp }> = [
  {
    category: 'welcome_drinks',
    regex:
      /^(?:welcome\s*drinks?|drinks?|beverages?|വെൽക്കം\s*ഡ്രിങ്ക്(?:സ്)?|ഡ്രിങ്ക്സ്|പാനീയങ്ങൾ)\s*[:\-–]?$/i,
  },
  {
    category: 'starters',
    regex:
      /^(?:starters?|starterers?|appetizers?|snacks?|സ്റ്റാർട്ടർ|സ്റ്റാർട്ടേഴ്സ്|സ്നാക്സ്)\s*[:\-–]?$/i,
  },
  {
    category: 'main_course',
    regex:
      /^(?:main\s*courses?|mains?|മെയിൻ\s*കോഴ്സ്|പ്രധാന\s*വിഭവങ്ങൾ)\s*[:\-–]?$/i,
  },
  {
    category: 'breads',
    regex: /^(?:breads?|roti|parotta|pathiri|ബ്രെഡ്|ബ്രെഡ്സ്|പൊറോട്ട|പത്തിരി)\s*[:\-–]?$/i,
  },
  {
    category: 'sp_salad',
    regex:
      /^(?:sp\.?\s*salads?|special\s*salads?|salads?|സ്പെഷ്യൽ\s*സാലഡ്|സാലഡ്)\s*[:\-–]?$/i,
  },
  {
    category: 'desserts',
    regex:
      /^(?:desserts?|deserts?|sweets?|payasam|ഡെസർട്ട്(?:സ്)?|സ്വീറ്റ്സ്|പായസം|മധുരം)\s*[:\-–]?$/i,
  },
  {
    category: 'settings_others',
    regex:
      /^(?:settings?\s*(?:&|and)?\s*others?|others?|counters?|decor(?:ation)?|arrangements?|extras?|services?|സെറ്റിംഗ്സ്(?:\s*(?:&|and|ഉം)?\s*മറ്റുള്ളവ)?|മറ്റുള്ളവ|സർവീസ്)\s*[:\-–]?$/i,
  },
];

// Check inline section prefix like "WELCOME DRINKS: Passion fruit mojito, Dry fruits"
const INLINE_PREFIX_MAP: Array<{ category: MenuCategory; regex: RegExp }> = [
  {
    category: 'welcome_drinks',
    regex: /^(?:welcome\s*drinks?|വെൽക്കം\s*ഡ്രിങ്ക്(?:സ്)?)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'starters',
    regex: /^(?:starters?|starterers?|appetizers?|സ്റ്റാർട്ടർ|സ്റ്റാർട്ടേഴ്സ്)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'main_course',
    regex: /^(?:main\s*courses?|മെയിൻ\s*കോഴ്സ്)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'breads',
    regex: /^(?:breads?|ബ്രെഡ്(?:സ്)?)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'sp_salad',
    regex: /^(?:sp\.?\s*salads?|special\s*salads?|salads?|സ്പെഷ്യൽ\s*സാലഡ്|സാലഡ്)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'desserts',
    regex: /^(?:desserts?|deserts?|sweets?|ഡെസർട്ട്(?:സ്)?)\s*[:\-–]\s*(.+)$/i,
  },
  {
    category: 'settings_others',
    regex:
      /^(?:settings?\s*(?:&|and)?\s*others?|others?|arrangements?|സെറ്റിംഗ്സ്(?:\s*(?:&|and)?\s*മറ്റുള്ളവ)?|മറ്റുള്ളവ)\s*[:\-–]\s*(.+)$/i,
  },
];

function stripWhatsAppDecorators(raw: string): string {
  // Strip WhatsApp formatting markers (*bold*, _italic_, ~strike~), leading bullets, and trailing colons/dashes
  return raw
    .trim()
    .replace(/^[•\-*_~\s]+/, '')
    .replace(/[*_~\s:;\-–]+$/, '')
    .trim();
}

export function matchSectionHeading(line: string): MenuCategory | null {
  const clean = stripWhatsAppDecorators(line);
  if (!clean) return null;
  for (const entry of SECTION_HEADING_MAP) {
    if (entry.regex.test(clean)) return entry.category;
  }
  return null;
}

export function matchInlineSectionPrefix(
  line: string
): { category: MenuCategory; rest: string } | null {
  const clean = line.trim().replace(/^[*_~\s]+/, '');
  for (const entry of INLINE_PREFIX_MAP) {
    const m = clean.match(entry.regex);
    if (m && m[1]) {
      const rest = m[1].replace(/^[*_~\s]+/, '').trim();
      return { category: entry.category, rest };
    }
  }
  return null;
}

/**
 * Classifies any English or Malayalam catering item into the Food Court Package Menu categories.
 */
export function classifyMenuCategory(itemName: string): MenuCategory {
  const s = itemName.toLowerCase();

  // 1. Settings, counters, furniture, lights, sound, staff, transport
  if (
    /counter|dinner\s*set|banquet|crockery|cutlery|glassware|candle\s*stand|sofa|chair|acrylic|cushion|light|sound|mic\b|background\s*music|technician|technition|stage|decoration|decor|serving\s*staff|service\s*charge|supply|transport|വാട്ടർ\s*ബോട്ടിൽ|കൗണ്ടർ|സോഫ|ചെയർ|ലൈറ്റ്|സൗണ്ട്|സ്റ്റേജ്|ഡെക്കറേഷൻ|സെർവിംഗ്\s*സ്റ്റാഫ്|സർവീസ്\s*ചാർജ്|ട്രാൻസ്പോർട്ട്|ഡിന്നർ\s*സെറ്റ്|ബാൻക്വറ്റ്/.test(
      s
    )
  ) {
    return 'settings_others';
  }

  // 2. Welcome Drinks (keep "fresh juice counter" in settings_others above!)
  if (
    /mojito|welcome\s*drink|dry\s*fruit|lime\s*juice|fresh\s*juice|juice|sulaimani|milk\s*shake|lassi|drink|sharbat|mocktail|papaya|watermelon|pineapple|muskmelon|shamam|വെൽക്കം\s*ഡ്രിങ്ക്|വെൽക്കം\s*ഡ്രിക്ക്|മൊജിറ്റോ|ഡ്രൈ\s*ഫ്രൂട്ട്|ജ്യൂസ്|സുലൈമാനി|നാരങ്ങാ\s*വെള്ളം|മോക്ക്ടെയിൽ|പപ്പായ|വാട്ടർ\s*മെല|തണ്ണിമത്തൻ|പൈനാപ്പിൾ|ഷമാം/.test(
      s
    )
  ) {
    return 'welcome_drinks';
  }

  // 3. Desserts
  if (
    /pudding|elaneer|kunafa|butter\s*scotch|ice\s*cream|panipoori\s*chocolate|pani\s*puri\s*chocolate|chocolate|payasam|pradhaman|palada|gulab\s*jamun|fruit\s*salad|halwa|cake|brownie|sweet|dessert|desert|mousse|custard|kulfi|പുഡ്ഡിംഗ്|ഇളനീർ|കുനാഫ|ബട്ടർ\s*സ്കോച്ച്|ഐസ്ക്രീം|പായസം|പ്രഥമൻ|പാലട|ഗുലാബ്\s*ജാമുൻ|ഫ്രൂട്ട്\s*സാലഡ്|ഹൽവ|കേക്ക്|ഡെസർട്ട്/.test(
      s
    )
  ) {
    return 'desserts';
  }

  // 4. Special Salad / Raita / Pickle / Pappadam / Mayonnaise
  if (
    /sp\.?\s*salad|special\s*salad|salad|raita|kachumber|pickle|pappadam|papad|mayonnaise|mayo|chutney|സാലഡ്|റൈത്ത|അച്ചാർ|പപ്പടം|മയോണൈസ്|മയോനൈസ്|മയോണീസ്|ചട്ണി/.test(
      s
    )
  ) {
    return 'sp_salad';
  }

  // 5. Starters
  if (
    /crab\s*finger|chicken\s*bowl|chiken\s*bowl|nugget|lollipop|spring\s*roll|cutlet|starter|kebab|kabab|samosa|finger|wing|soup|shawarma|momos|puffs\b|ഷവർമ|സ്റ്റാർട്ടർ|നഗറ്റ്|ലോലിപോപ്പ്|കട്ട്ലറ്റ്|ക്രാബ്|സൂപ്പ്|കബാബ്/.test(
      s
    )
  ) {
    return 'starters';
  }

  // 6. Breads
  if (
    /parotta|porotta|pathiri|pathal|chapathi|chapati|rotti|roti|kulcha|naan|battura|bhatura|appam|idiyappam|dosa|idli|egg\s*pug|egg\s*puff|bread|puttu|പൊറോട്ട|പത്തിരി|നെയ്പ്പത്തൽ|നെയ്പ്പത്തിരി|ചപ്പാത്തി|കുൽച്ച|റൊട്ടി|നാൻ|ബട്ടൂര|അപ്പം|ഇടിയപ്പം|ദോശ|ഇഡ്ഡലി|ബ്രെഡ്/.test(
      s
    )
  ) {
    return 'breads';
  }

  // 7. Default -> Main Course
  return 'main_course';
}
