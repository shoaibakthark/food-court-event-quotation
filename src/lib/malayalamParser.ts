import type {
  MenuCategory,
  OutputLanguage,
  ParsedMenuItem,
  ParsedQuotationResult,
} from '../types/quotation';
import { addDaysISO, todayISO } from './formatters';
import {
  classifyMenuCategory,
  matchInlineSectionPrefix,
  matchSectionHeading,
} from './categoryClassifier';
import {
  hasMalayalamScript,
  translateKnownEnglishToMalayalam,
  translateMalayalamTextToEnglish,
  translateTermLine,
} from './malayalamTransliterate';

interface DishEntry {
  en: string;
  ml: string;
  patterns: string[];
}

// Comprehensive Kerala / Malabar / South Indian catering menu dictionary
// Longer patterns should come first when matching.
export const DISH_DICTIONARY: DishEntry[] = [
  { en: 'Chicken Dum Biryani', ml: 'ചിക്കൻ ദം ബിരിയാണി', patterns: ['ചിക്കൻ ദം ബിരിയാണി', 'ചിക്കൻദം ബിരിയാണി', 'chicken dum biryani', 'chicken dum biriyani'] },
  { en: 'Mutton Dum Biryani', ml: 'മട്ടൺ ദം ബിരിയാണി', patterns: ['മട്ടൺ ദം ബിരിയാണി', 'mutton dum biryani', 'mutton dum biriyani'] },
  { en: 'Beef Dum Biryani', ml: 'ബീഫ് ദം ബിരിയാണി', patterns: ['ബീഫ് ദം ബിരിയാണി', 'beef dum biryani', 'beef dum biriyani'] },
  { en: 'Malabar Chicken Biryani', ml: 'മലബാർ ചിക്കൻ ബിരിയാണി', patterns: ['മലബാർ ചിക്കൻ ബിരിയാണി', 'malabar chicken biryani', 'malabar chicken biriyani', 'thalassery chicken biryani'] },
  { en: 'Kuttan Biryani', ml: 'കുട്ടൻ ബിരിയാണി', patterns: ['കുട്ടൻ ബിരിയാണി', 'കുട്ടൻ ബിരിയാണിയും', 'kuttan biryani', 'kuttan biriyani'] },
  { en: 'Chicken Biryani', ml: 'ചിക്കൻ ബിരിയാണി', patterns: ['ചിക്കൻ ബിരിയാണി', 'ചിക്കൻബിരിയാണി', 'കോഴി ബിരിയാണി', 'chicken biryani', 'chicken biriyani', 'kozhi biriyani'] },
  { en: 'Mutton Biryani', ml: 'മട്ടൺ ബിരിയാണി', patterns: ['മട്ടൺ ബിരിയാണി', 'മട്ടൻ ബിരിയാണി', 'ആട്ടിറച്ചി ബിരിയാണി', 'mutton biryani', 'mutton biriyani'] },
  { en: 'Beef Biryani', ml: 'ബീഫ് ബിരിയാണി', patterns: ['ബീഫ് ബിരിയാണി', 'പോത്ത് ബിരിയാണി', 'beef biryani', 'beef biriyani'] },
  { en: 'Fish Biryani', ml: 'മീൻ ബിരിയാണി', patterns: ['മീൻ ബിരിയാണി', 'ഫിഷ് ബിരിയാണി', 'fish biryani', 'fish biriyani', 'meen biryani'] },
  { en: 'Prawns Biryani', ml: 'ചെമ്മീൻ ബിരിയാണി', patterns: ['ചെമ്മീൻ ബിരിയാണി', 'പ്രോൺസ് ബിരിയാണി', 'prawns biryani', 'prawn biryani', 'chemmeen biryani'] },
  { en: 'Egg Biryani', ml: 'മുട്ട ബിരിയാണി', patterns: ['മുട്ട ബിരിയാണി', 'എഗ് ബിരിയാണി', 'egg biryani', 'egg biriyani'] },
  { en: 'Veg Biryani', ml: 'വെജ് ബിരിയാണി', patterns: ['വെജ് ബിരിയാണി', 'വെജിറ്റബിൾ ബിരിയാണി', 'പച്ചക്കറി ബിരിയാണി', 'veg biryani', 'vegetable biryani', 'veg biriyani'] },
  { en: 'Alfaham Mandi', ml: 'അൽഫഹാം മന്തി', patterns: ['അൽഫഹാം മന്തി', 'അൽഫാം മന്തി', 'alfaham mandi', 'al faham mandi'] },
  { en: 'Chicken Mandi', ml: 'ചിക്കൻ മന്തി', patterns: ['ചിക്കൻ മന്തി', 'chicken mandi', 'kuzhimanthi', 'കുഴിമന്തി'] },
  { en: 'Mutton Mandi', ml: 'മട്ടൺ മന്തി', patterns: ['മട്ടൺ മന്തി', 'മട്ടൻ മന്തി', 'mutton mandi'] },
  { en: 'Beef Mandi', ml: 'ബീഫ് മന്തി', patterns: ['ബീഫ് മന്തി', 'beef mandi'] },
  { en: 'Ghee Rice (Neychoru)', ml: 'നെയ്ച്ചോറ്', patterns: ['നെയ്ച്ചോറ്', 'നെയ്ചോറ്', 'നെയ് ചോറ്', 'ഗീ റൈസ്', 'ghee rice', 'neychoru', 'ney choru', 'neychor'] },
  { en: 'Fried Rice', ml: 'ഫ്രൈഡ് റൈസ്', patterns: ['ഫ്രൈഡ് റൈസ്', 'ചിക്കൻ ഫ്രൈഡ് റൈസ്', 'fried rice', 'veg fried rice', 'chicken fried rice'] },
  { en: 'Kerala Sadya', ml: 'കേരള സദ്യ', patterns: ['കേരള സദ്യ', 'വിവാഹ സദ്യ', 'സദ്യ', 'kerala sadya', 'sadya', 'sadhya'] },
  { en: 'White Rice', ml: 'ചോറ്', patterns: ['വൈറ്റ് റൈസ്', 'സാധാ ചോറ്', 'ചോറ്', 'white rice', 'steamed rice'] },
  { en: 'Chicken Kurma', ml: 'ചിക്കൻ കുറുമ', patterns: ['ചിക്കൻ കുറുമ', 'ചിക്കൻ കുർമ', 'chicken kurma', 'chicken korma'] },
  { en: 'Chicken Curry', ml: 'ചിക്കൻ കറി', patterns: ['ചിക്കൻ കറി', 'കോഴി കറി', 'chicken curry'] },
  { en: 'Chicken Roast', ml: 'ചിക്കൻ റോസ്റ്റ്', patterns: ['ചിക്കൻ റോസ്റ്റ്', 'chicken roast'] },
  { en: 'Chicken Fry', ml: 'ചിക്കൻ ഫ്രൈ', patterns: ['ചിക്കൻ ഫ്രൈ', 'കോഴി പൊരിച്ചത്', 'chicken fry'] },
  { en: 'Chicken 65', ml: 'ചിക്കൻ 65', patterns: ['ചിക്കൻ 65', 'ചിക്കൻ സിക്സ്റ്റി ഫൈവ്', 'chicken 65'] },
  { en: 'Chicken Kondattam', ml: 'ചിക്കൻ കൊണ്ടാട്ടം', patterns: ['ചിക്കൻ കൊണ്ടാട്ടം', 'chicken kondattam'] },
  { en: 'Pepper Chicken', ml: 'പെപ്പർ ചിക്കൻ', patterns: ['പെപ്പർ ചിക്കൻ', 'pepper chicken'] },
  { en: 'Chilli Chicken', ml: 'ചില്ലി ചിക്കൻ', patterns: ['ചില്ലി ചിക്കൻ', 'chilli chicken', 'chili chicken'] },
  { en: 'Butter Chicken', ml: 'ബട്ടർ ചിക്കൻ', patterns: ['ബട്ടർ ചിക്കൻ', 'butter chicken'] },
  { en: 'Chicken Stew', ml: 'ചിക്കൻ സ്റ്റ്യൂ', patterns: ['ചിക്കൻ സ്റ്റ്യൂ', 'ചിക്കൻ ഇഷ്ടു', 'chicken stew'] },
  { en: 'Chicken Varutharachathu', ml: 'ചിക്കൻ വറുത്തരച്ചത്', patterns: ['ചിക്കൻ വറുത്തരച്ചത്', 'chicken varutharachathu'] },
  { en: 'Chicken Tikka', ml: 'ചിക്കൻ ടിക്ക', patterns: ['ചിക്കൻ ടിക്ക', 'chicken tikka'] },
  { en: 'Alfaham', ml: 'അൽഫഹാം', patterns: ['അൽഫഹാം', 'അൽഫാം', 'alfaham', 'al faham'] },
  { en: 'Mutton Kurma', ml: 'മട്ടൺ കുറുമ', patterns: ['മട്ടൺ കുറുമ', 'മട്ടൻ കുറുമ', 'മട്ടൺ കുർമ', 'mutton kurma', 'mutton korma'] },
  { en: 'Mutton Stew', ml: 'മട്ടൺ സ്റ്റ്യൂ', patterns: ['മട്ടൺ സ്റ്റ്യൂ', 'മട്ടൻ ഇഷ്ടു', 'mutton stew'] },
  { en: 'Mutton Roast', ml: 'മട്ടൺ റോസ്റ്റ്', patterns: ['മട്ടൺ റോസ്റ്റ്', 'മട്ടൻ റോസ്റ്റ്', 'mutton roast'] },
  { en: 'Mutton Chops', ml: 'കുട്ടൻ ചാപ്സ്', patterns: ['കുട്ടൻ ചാപ്സ്', 'മട്ടൺ ചാപ്സ്', 'kuttan chaps', 'mutton chops'] },
  { en: 'Mutton Curry', ml: 'മട്ടൺ കറി', patterns: ['മട്ടൺ കറി', 'മട്ടൻ കറി', 'mutton curry'] },
  { en: 'Mutton Fry', ml: 'മട്ടൺ ഫ്രൈ', patterns: ['മട്ടൺ ഫ്രൈ', 'mutton fry'] },
  { en: 'Beef Ularthiyathu', ml: 'ബീഫ് ഉലർത്തിയത്', patterns: ['ബീഫ് ഉലർത്തിയത്', 'beef ularthiyathu', 'beef ularthu'] },
  { en: 'Beef Roast', ml: 'ബീഫ് റോസ്റ്റ്', patterns: ['ബീഫ് റോസ്റ്റ്', 'beef roast'] },
  { en: 'Beef Fry', ml: 'ബീഫ് ഫ്രൈ', patterns: ['ബീഫ് ഫ്രൈ', 'പോത്ത് ഫ്രൈ', 'beef fry'] },
  { en: 'Beef Curry', ml: 'ബീഫ് കറി', patterns: ['ബീഫ് കറി', 'beef curry'] },
  { en: 'Beef Varattiyathu', ml: 'ബീഫ് വരട്ടിയത്', patterns: ['ബീഫ് വരട്ടിയത്', 'beef varattiyathu'] },
  { en: 'Beef Dry Fry (BDF)', ml: 'ബീഫ് ഡ്രൈ ഫ്രൈ', patterns: ['ബീഫ് ഡ്രൈ ഫ്രൈ', 'ബിഡിഎഫ്', 'bdf', 'beef dry fry'] },
  { en: 'Fish Pollichathu', ml: 'മീൻ പൊള്ളിച്ചത്', patterns: ['മീൻ പൊള്ളിച്ചത്', 'കരിമീൻ പൊള്ളിച്ചത്', 'fish pollichathu', 'karimeen pollichathu'] },
  { en: 'Fish Fry', ml: 'മീൻ ഫ്രൈ', patterns: ['മീൻ ഫ്രൈ', 'മീൻ പൊരിച്ചത്', 'ഫിഷ് ഫ്രൈ', 'fish fry', 'meen fry'] },
  { en: 'Fish Curry', ml: 'മീൻ കറി', patterns: ['മീൻ കറി', 'ഫിഷ് കറി', 'fish curry', 'meen curry'] },
  { en: 'Fish Molee', ml: 'മീൻ മോളി', patterns: ['മീൻ മോളി', 'ഫിഷ് മോളി', 'fish molee', 'fish moilee'] },
  { en: 'Prawns Roast', ml: 'ചെമ്മീൻ റോസ്റ്റ്', patterns: ['ചെമ്മീൻ റോസ്റ്റ്', 'prawns roast', 'chemmeen roast'] },
  { en: 'Prawns Fry', ml: 'ചെമ്മീൻ ഫ്രൈ', patterns: ['ചെമ്മീൻ ഫ്രൈ', 'പ്രോൺസ് ഫ്രൈ', 'prawns fry', 'prawn fry', 'chemmeen fry'] },
  { en: 'Veg Kurma', ml: 'വെജ് കുറുമ', patterns: ['വെജ് കുറുമ', 'വെജിറ്റബിൾ കുറുമ', 'veg kurma', 'vegetable kurma', 'veg korma'] },
  { en: 'Veg Stew', ml: 'വെജ് സ്റ്റ്യൂ', patterns: ['വെജ് സ്റ്റ്യൂ', 'veg stew', 'vegetable stew'] },
  { en: 'Paneer Butter Masala', ml: 'പനീർ ബട്ടർ മസാല', patterns: ['പനീർ ബട്ടർ മസാല', 'paneer butter masala'] },
  { en: 'Gobi Manchurian', ml: 'ഗോബി മഞ്ചൂരിയൻ', patterns: ['ഗോബി മഞ്ചൂരിയൻ', 'gobi manchurian'] },
  { en: 'Dal Fry', ml: 'ദാൽ ഫ്രൈ', patterns: ['ദാൽ ഫ്രൈ', 'dal fry', 'dal tadka'] },
  { en: 'Nool Parotta', ml: 'നൂൽ പൊറോട്ട', patterns: ['നൂൽ പൊറോട്ട', 'nool parotta'] },
  { en: 'Kerala Parotta', ml: 'കേരള പൊറോട്ട', patterns: ['കേരള പൊറോട്ട', 'പൊറോട്ട', 'porotta', 'parotta', 'kerala parotta'] },
  { en: 'Wheat Parotta', ml: 'ഗോതമ്പ് പൊറോട്ട', patterns: ['ഗോതമ്പ് പൊറോട്ട', 'wheat parotta', 'wheat porotta'] },
  { en: 'Ney Pathiri', ml: 'നെയ്പ്പത്തിരി', patterns: ['നെയ്പ്പത്തിരി', 'നെയ് പത്തിരി', 'ney pathiri', 'neypathiri'] },
  { en: 'Ari Pathiri', ml: 'അരിപ്പത്തിരി', patterns: ['അരിപ്പത്തിരി', 'പത്തിരി', 'pathiri', 'ari pathiri'] },
  { en: 'Appam', ml: 'അപ്പം', patterns: ['അപ്പം', 'പാലപ്പം', 'vellayappam', 'palappam', 'appam'] },
  { en: 'Idiyappam', ml: 'ഇടിയപ്പം', patterns: ['ഇടിയപ്പം', 'നൂലപ്പം', 'idiyappam', 'noolappam'] },
  { en: 'Kallappam', ml: 'കള്ളപ്പം', patterns: ['കള്ളപ്പം', 'kallappam'] },
  { en: 'Chapathi', ml: 'ചപ്പാത്തി', patterns: ['ചപ്പാത്തി', 'chapathi', 'chapati'] },
  { en: 'Dosa', ml: 'ദോശ', patterns: ['ദോശ', 'dosa'] },
  { en: 'Idli', ml: 'ഇഡ്ഡലി', patterns: ['ഇഡ്ഡലി', 'ഇഡലി', 'idli'] },
  { en: 'Palada Payasam', ml: 'പാലട പായസം', patterns: ['പാലട പായസം', 'പാലട പ്രഥമൻ', 'പാലട', 'palada payasam', 'palada pradhaman', 'palada'] },
  { en: 'Ada Pradhaman', ml: 'അട പ്രഥമൻ', patterns: ['അട പ്രഥമൻ', 'അടപ്രഥമൻ', 'ada pradhaman', 'ada payasam'] },
  { en: 'Semiya Payasam', ml: 'സേമിയ പായസം', patterns: ['സേമിയ പായസം', 'semiya payasam', 'vermicelli payasam'] },
  { en: 'Payasam', ml: 'പായസം', patterns: ['പായസം', 'payasam', 'pradhaman'] },
  { en: 'Gulab Jamun', ml: 'ഗുലാബ് ജാമുൻ', patterns: ['ഗുലാബ് ജാമുൻ', 'ഗുലാബ് ജാം', 'gulab jamun'] },
  { en: 'Ice Cream', ml: 'ഐസ്ക്രീം', patterns: ['ഐസ്ക്രീം', 'ഐസ് ക്രീം', 'ice cream', 'icecream'] },
  { en: 'Fruit Salad', ml: 'ഫ്രൂട്ട് സാലഡ്', patterns: ['ഫ്രൂട്ട് സാലഡ്', 'fruit salad'] },
  { en: 'Pudding', ml: 'പുഡ്ഡിംഗ്', patterns: ['പുഡ്ഡിംഗ്', 'പുഡിംഗ്', 'pudding', 'tender coconut pudding'] },
  { en: 'Mandi Rice', ml: 'മന്തി റൈസ്', patterns: ['മന്തി റൈസ്', 'mandi rice'] },
  { en: 'Kuboos', ml: 'കുബൂസ്', patterns: ['കുബൂസ്', 'ഖുബൂസ്', 'kuboos', 'khubus'] },
  { en: 'Rumali Roti', ml: 'റൊമാലി റൊട്ടി', patterns: ['റൊമാലി റൊട്ടി', 'റുമാലി റൊട്ടി', 'rumali roti'] },
  { en: 'Raita', ml: 'റൈത്ത', patterns: ['റൈത്ത', 'തൈര് സാലഡ്', 'raita', 'curd salad'] },
  { en: 'Special Salad', ml: 'സ്പെഷ്യൽ സാലഡ്', patterns: ['സ്പെഷ്യൽ സാലഡ്', 'special salad', 'sp salad'] },
  { en: 'Salad', ml: 'സലാഡ്', patterns: ['സലാഡ്', 'കച്ചമ്പർ', 'salad'] },
  { en: 'Mayonnaise', ml: 'മയോണൈസ്', patterns: ['മയോണൈസ്', 'മയോനൈസ്', 'മയോണീസ്', 'mayonnaise', 'mayo'] },
  { en: 'Pickle & Pappadam', ml: 'അച്ചാറും പപ്പടവും', patterns: ['അച്ചാറും പപ്പടവും', 'pickle and pappadam', 'pickle & pappadam'] },
  { en: 'Pickle', ml: 'അച്ചാർ', patterns: ['അച്ചാർ', 'അച്ചാറും', 'pickle'] },
  { en: 'Pappadam', ml: 'പപ്പടം', patterns: ['പപ്പടം', 'pappadam', 'papad'] },
  { en: 'Green Chutney', ml: 'പുതിന ചട്ണി', patterns: ['പുതിന ചട്ണി', 'green chutney'] },
  { en: 'Tomato Chutney', ml: 'തക്കാളി ചട്ണി', patterns: ['തക്കാളി ചട്ണി', 'tomato chutney'] },
  { en: 'Welcome Drink', ml: 'വെൽക്കം ഡ്രിങ്ക്', patterns: ['വെൽക്കം ഡ്രിങ്ക്സ്', 'വെൽക്കം ഡ്രിങ്ക്', 'വെൽക്കം ഡ്രിക്ക്', 'വെൽക്കം ഡ്രിങ്ക', 'വെൽക്കംഡ്രിങ്ക്', 'welcome drinks', 'welcome drink'] },
  { en: 'Papaya', ml: 'പപ്പായ', patterns: ['പപ്പായ', 'papaya'] },
  { en: 'Watermelon', ml: 'വാട്ടർ മെലൺ', patterns: ['വാട്ടർ മെലൺ', 'വാട്ടർ മെല ൺ', 'വാട്ടർമെലൺ', 'തണ്ണിമത്തൻ', 'watermelon'] },
  { en: 'Pineapple', ml: 'പൈനാപ്പിൾ', patterns: ['പൈനാപ്പിളും', 'പൈനാപ്പിൾ', 'പൈനാപ്പിള്', 'പൈനാപിൾ', 'pineapple'] },
  { en: 'Muskmelon', ml: 'ഷമാം', patterns: ['ഷമാം', 'മുസ്ക് മെലൺ', 'shamam', 'muskmelon'] },
  { en: 'Passion Fruit Mojito', ml: 'പാഷൻ ഫ്രൂട്ട് മൊജിറ്റോ', patterns: ['പാഷൻ ഫ്രൂട്ട് മൊജിറ്റോ', 'passion fruit mojito'] },
  { en: 'Passion Fruit', ml: 'പാഷൻ ഫ്രൂട്ട്', patterns: ['പാഷൻ ഫ്രൂട്ട്', 'passion fruit'] },
  { en: 'Grapes', ml: 'മുന്തിരി', patterns: ['മുന്തിരി', 'grapes'] },
  { en: 'Orange', ml: 'ഓറഞ്ച്', patterns: ['ഓറഞ്ച്', 'orange'] },
  { en: 'Apple', ml: 'ആപ്പിൾ', patterns: ['ആപ്പിൾ', 'apple'] },
  { en: 'Mango', ml: 'മാങ്ങ', patterns: ['മാങ്ങ', 'മാംഗോ', 'mango'] },
  { en: 'Kunafa', ml: 'കുനാഫ', patterns: ['കുനാഫ', 'kunafa'] },
  { en: 'Elaneer Pudding', ml: 'ഇളനീർ പുഡ്ഡിംഗ്', patterns: ['ഇളനീർ പുഡ്ഡിംഗ്', 'elaneer pudding'] },
  { en: 'Elaneer', ml: 'ഇളനീർ', patterns: ['ഇളനീർ', 'elaneer'] },
  { en: 'Butter Scotch', ml: 'ബട്ടർ സ്കോച്ച്', patterns: ['ബട്ടർ സ്കോച്ച്', 'butter scotch', 'butterscotch'] },
  { en: 'Fresh Lime Juice', ml: 'ലൈം ജ്യൂസ്', patterns: ['ലൈം ജ്യൂസ്', 'നാരങ്ങാ വെള്ളം', 'lime juice', 'fresh lime'] },
  { en: 'Fresh Juice', ml: 'ഫ്രഷ് ജ്യൂസ്', patterns: ['ഫ്രഷ് ജ്യൂസ്', 'ജ്യൂസ്', 'fresh juice', 'juice'] },
  { en: 'Water Bottles', ml: 'മിനറൽ വാട്ടർ', patterns: ['മിനറൽ വാട്ടർ', 'വാട്ടർ ബോട്ടിൽ', 'കുടിവെള്ളം', 'mineral water', 'water bottle', 'water bottles', 'drinking water'] },
  { en: 'Sulaimani', ml: 'സുലൈമാനി', patterns: ['സുലൈമാനി', 'sulaimani'] },
  { en: 'Tea & Coffee', ml: 'ചായയും കാപ്പിയും', patterns: ['ചായയും കാപ്പിയും', 'tea and coffee', 'tea & coffee'] },
  { en: 'Tea & Snacks', ml: 'ചായയും സ്നാക്സും', patterns: ['ചായയും സ്നാക്സും', 'ഈവനിംഗ് സ്നാക്സ്', 'tea and snacks', 'evening snacks', 'snacks'] },
  { en: 'Shawarma Counter', ml: 'ഷവർമ കൗണ്ടർ', patterns: ['ഷവർമ കൗണ്ടർ', 'ഷവർമ', 'shawarma counter', 'shawarma'] },
  { en: 'Live Counter', ml: 'ലൈവ് കൗണ്ടർ', patterns: ['ലൈവ് കൗണ്ടർ', 'live counter'] },
  { en: 'Serving Staff & Service Charge', ml: 'സെർവിംഗ് സ്റ്റാഫ് & സർവീസ് ചാർജ്', patterns: ['സെർവിംഗ് സ്റ്റാഫ്', 'സപ്ലൈ', 'സർവീസ് ചാർജ്', 'സെർവിംഗ്', 'serving staff', 'service charge', 'catering service', 'serving charge'] },
  { en: 'Transportation', ml: 'ട്രാൻസ്പോർട്ടേഷൻ', patterns: ['ട്രാൻസ്പോർട്ടേഷൻ', 'ട്രാൻസ്പോർട്ട്', 'വണ്ടിക്കൂലി', 'transportation', 'transport'] },
  { en: 'Stage & Decoration', ml: 'സ്റ്റേജ് & ഡെക്കറേഷൻ', patterns: ['സ്റ്റേജ് ഡെക്കറേഷൻ', 'ഡെക്കറേഷൻ', 'stage decoration', 'decoration'] },
];

export const EVENT_DICTIONARY: Array<{ en: string; ml: string; patterns: string[] }> = [
  { en: 'Wedding Reception', ml: 'വിവാഹ റിസപ്ഷൻ', patterns: ['വിവാഹ റിസപ്ഷൻ', 'കല്യാണ റിസപ്ഷൻ', 'wedding reception'] },
  { en: 'Nikah', ml: 'നിക്കാഹ്', patterns: ['നിക്കാഹ്', 'നികാഹ്', 'nikah', 'nikkah'] },
  { en: 'Wedding', ml: 'വിവാഹം', patterns: ['കല്യാണം', 'കല്യാണ', 'വിവാഹം', 'വിവാഹ', 'wedding', 'marriage', 'kalyanam'] },
  { en: 'Reception', ml: 'റിസപ്ഷൻ', patterns: ['റിസപ്ഷൻ', 'reception'] },
  { en: 'Engagement', ml: 'വിവാഹ നിശ്ചയം', patterns: ['എൻഗേജ്മെന്റ്', 'നിശ്ചയം', 'വിവാഹ നിശ്ചയം', 'engagement', 'betrothal'] },
  { en: 'Birthday Party', ml: 'ജന്മദിന ആഘോഷം', patterns: ['ബർത്ത്ഡേ', 'പിറന്നാൾ', 'ജന്മദിനം', 'birthday party', 'birthday', 'pirannal'] },
  { en: 'Housewarming', ml: 'ഗൃഹപ്രവേശം', patterns: ['പാലുകാച്ചൽ', 'ഗൃഹപ്രവേശം', 'വീട് താമസം', 'housewarming', 'house warming', 'palukachal'] },
  { en: 'Naming Ceremony', ml: 'പേര് ഇടൽ ചടങ്ങ്', patterns: ['നൂലുകെട്ട്', 'പേരിടൽ', 'പേര് ഇടൽ', 'naming ceremony', 'noolukettu'] },
  { en: 'Anniversary', ml: 'വാർഷിക ആഘോഷം', patterns: ['ആനിവേഴ്സറി', 'വാർഷികം', 'anniversary'] },
  { en: 'Corporate Event', ml: 'കോർപ്പറേറ്റ് ഇവന്റ്', patterns: ['കോർപ്പറേറ്റ്', 'മീറ്റിംഗ്', 'സമ്മേളനം', 'corporate event', 'corporate', 'conference', 'meeting'] },
  { en: 'Iftar Party', ml: 'ഇഫ്താർ പാർട്ടി', patterns: ['ഇഫ്താർ', 'നോമ്പ് തുറ', 'iftar'] },
];

const ML_DIGITS: Record<string, string> = {
  '൦': '0',
  '൧': '1',
  '൨': '2',
  '൩': '3',
  '൪': '4',
  '൫': '5',
  '൬': '6',
  '൭': '7',
  '൮': '8',
  '൯': '9',
};

const ML_NUMBER_PHRASES: Array<[RegExp, number]> = [
  [/ഒന്നര\s*ലക്ഷം/g, 150000],
  [/രണ്ടര\s*ലക്ഷം/g, 250000],
  [/മൂന്നര\s*ലക്ഷം/g, 350000],
  [/നാലര\s*ലക്ഷം/g, 450000],
  [/അര\s*ലക്ഷം/g, 50000],
  [/പത്ത്\s*ലക്ഷം/g, 1000000],
  [/അഞ്ച്\s*ലക്ഷം/g, 500000],
  [/നാല്\s*ലക്ഷം/g, 400000],
  [/മൂന്ന്\s*ലക്ഷം/g, 300000],
  [/രണ്ട്\s*ലക്ഷം/g, 200000],
  [/ഒരു\s*ലക്ഷം/g, 100000],
  [/അമ്പതിനായിരം|അൻപതിനായിരം/g, 50000],
  [/നാല്പതിനായിരം|നാൽപതിനായിരം/g, 40000],
  [/മുപ്പതിനായിരം/g, 30000],
  [/ഇരുപതിനായിരം/g, 20000],
  [/പതിനായിരം/g, 10000],
  [/അയ്യായിരം/g, 5000],
  [/രണ്ടായിരം/g, 2000],
  [/മൂവായിരം/g, 3000],
  [/നാലായിരം/g, 4000],
  [/ഒന്നര\s*ആയിരം/g, 1500],
  [/ആയിരം/g, 1000],
  [/അഞ്ഞൂറ്/g, 500],
  [/നാനൂറ്/g, 400],
  [/മുന്നൂറ്/g, 300],
  [/ഇരുനൂറ്/g, 200],
  [/നൂറ്/g, 100],
  [/അമ്പത്|അൻപത്/g, 50],
  [/നാല്പത്|നാൽപത്/g, 40],
  [/മുപ്പത്/g, 30],
  [/ഇരുപത്/g, 20],
  [/പത്ത്/g, 10],
];

const MONTHS_MAP: Array<[string[], number]> = [
  [['january', 'jan', 'ജനുവരി'], 1],
  [['february', 'feb', 'ഫെബ്രുവരി'], 2],
  [['march', 'mar', 'മാർച്ച്'], 3],
  [['april', 'apr', 'ഏപ്രിൽ'], 4],
  [['may', 'മേയ്', 'മെയ്'], 5],
  [['june', 'jun', 'ജൂൺ'], 6],
  [['july', 'jul', 'ജൂലൈ'], 7],
  [['august', 'aug', 'ഓഗസ്റ്റ്', 'ആഗസ്റ്റ്'], 8],
  [['september', 'sep', 'sept', 'സെപ്റ്റംബർ', 'സെപ്റ്റമ്പർ'], 9],
  [['october', 'oct', 'ഒക്ടോബർ'], 10],
  [['november', 'nov', 'നവംബർ'], 11],
  [['december', 'dec', 'ഡിസംബർ'], 12],
];

const MONTH_NAME_PATTERN =
  /(?:january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec|ജനുവരി|ഫെബ്രുവരി|മാർച്ച്|ഏപ്രിൽ|മേയ്|മെയ്|ജൂൺ|ജൂലൈ|ഓഗസ്റ്റ്|ആഗസ്റ്റ്|സെപ്റ്റംബർ|സെപ്റ്റമ്പർ|ഒക്ടോബർ|നവംബർ|ഡിസംബർ)/i;

function extractNaturalDate(text: string): string {
  // Explicit ISO or DD/MM/YYYY
  const numeric = text.match(/\b(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})\b/);
  if (numeric) return numeric[1];

  // Named month + day first (so "28 Dec 2026" is matched accurately and "2026" isn't read as day "20")
  const lower = text.toLowerCase();
  const currentYear = new Date().getFullYear();
  for (const [names, monthNum] of MONTHS_MAP) {
    for (const name of names) {
      const idx = lower.indexOf(name);
      if (idx === -1) continue;
      // Avoid matching English month substring inside another ASCII word (e.g. "may" inside "maybe" or "mar" inside "kurma")
      if (/^[a-z]+$/.test(name)) {
        const prevCh = idx > 0 ? lower[idx - 1] : '';
        const nextCh = idx + name.length < lower.length ? lower[idx + name.length] : '';
        if (/[a-z]/.test(prevCh) || /[a-z]/.test(nextCh)) continue;
      }
      const before = text.slice(Math.max(0, idx - 8), idx);
      const after = text.slice(idx + name.length, idx + name.length + 14);
      const mAfter = after.match(/^\s*(\d{1,2})(?!\d)(?:\s*,?\s*(\d{4}))?/);
      const mBefore = before.match(/(?<!\d)(\d{1,2})\s*$/);
      const mYearOnly = after.match(/^\s*(\d{4})/);
      const dayStr = mBefore?.[1] || mAfter?.[1];
      if (dayStr) {
        const day = Number(dayStr);
        if (day >= 1 && day <= 31) {
          const year = mAfter?.[2]
            ? Number(mAfter[2])
            : mYearOnly?.[1]
              ? Number(mYearOnly[1])
              : currentYear;
          return `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
      }
    }
  }

  // Relative Malayalam / English dates
  if (/(?:^|\s|,|\.)(?:മറ്റന്നാൾ|day after tomorrow)(?:\s|$|,|\.)/i.test(text)) return addDaysISO(2);
  if (/(?:^|\s|,|\.)(?:നാളെ|tomorrow)(?:\s|$|,|\.)/i.test(text)) return addDaysISO(1);
  if (/(?:^|\s|,|\.)(?:ഇന്ന്|today)(?:\s|$|,|\.)/i.test(text)) return todayISO();

  return '';
}

function normalizeDigitsAndNumbers(input: string): string {
  let out = input.replace(/[൦-൯]/g, (ch) => ML_DIGITS[ch] ?? ch);
  out = out.replace(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|ലക്ഷം)/gi, (_, n: string) =>
    String(Math.round(parseFloat(n) * 100000))
  );
  out = out.replace(/(\d+(?:\.\d+)?)\s*(?:ആയിരം|thousand|k\b)/gi, (_, n: string) =>
    String(Math.round(parseFloat(n) * 1000))
  );
  out = out.replace(/(\d+(?:\.\d+)?)\s*(?:നൂറ്|hundred)/gi, (_, n: string) =>
    String(Math.round(parseFloat(n) * 100))
  );
  for (const [regex, val] of ML_NUMBER_PHRASES) {
    out = out.replace(regex, ` ${val} `);
  }
  return out;
}

function formatByLanguage(entry: { en: string; ml: string }, lang: OutputLanguage): string {
  if (lang === 'ml') return entry.ml;
  if (lang === 'both') return `${entry.en} (${entry.ml})`;
  return entry.en;
}

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 && /^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function cleanCommandPrefix(raw: string): string {
  return raw
    .replace(
      /^(?:please\s+|pls\s+|also\s+)?(?:add|include|put|append|update|change|set|make|remove|delete|drop|cancel|ചേർക്കുക|ആഡ്(?:\s+ചെയ്യുക)?|മാറ്റി)\s+/i,
      ''
    )
    .replace(/\s+(?:ആക്കുക|ആക്കൂ|ആക്കണം|ചേർക്കുക|ചേർക്കൂ|വേണം|to|for)$/i, '')
    .trim();
}

function cleanFieldText(raw: string): string {
  return raw
    .replace(/^[:\-–—.,\s]+/, '')
    .replace(/^(?:to|is|as|into|at|മാറ്റി)\s+/i, '')
    .replace(/[:\-–—.,\s]+$/, '')
    .trim();
}

function extractNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? Math.round(val) : null;
}

export function findEventMatch(text: string): { en: string; ml: string; patterns: string[] } | null {
  const lower = text.toLowerCase();
  for (const ev of EVENT_DICTIONARY) {
    if (ev.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      return ev;
    }
  }
  return null;
}

export function findDishMatch(text: string): { dish: DishEntry; pattern: string } | null {
  const lower = text.toLowerCase();
  for (const dish of DISH_DICTIONARY) {
    for (const pat of dish.patterns) {
      if (lower.includes(pat.toLowerCase())) {
        return { dish, pattern: pat };
      }
    }
  }
  return null;
}

const SORTED_DISH_PATTERNS = DISH_DICTIONARY.flatMap((dish) =>
  dish.patterns.map((pat) => ({ dish, pat: pat.toLowerCase() }))
).sort((a, b) => b.pat.length - a.pat.length);

/**
 * Finds all non-overlapping dishes in order of appearance inside continuous,
 * unpunctuated Malayalam/English voice dictation transcripts.
 */
function findAllDishMatches(text: string): Array<{ dish: DishEntry; start: number; end: number; pattern: string }> {
  const lower = text.toLowerCase();
  const occupied: Array<[number, number]> = [];
  const hits: Array<{ dish: DishEntry; start: number; end: number; pattern: string }> = [];

  for (const entry of SORTED_DISH_PATTERNS) {
    let fromIdx = 0;
    while (fromIdx < lower.length) {
      const idx = lower.indexOf(entry.pat, fromIdx);
      if (idx === -1) break;
      const end = idx + entry.pat.length;
      // Avoid matching short ASCII patterns inside other English words (e.g. "mayo" inside "mayor")
      const isAscii = /^[a-z0-9\s]+$/.test(entry.pat);
      if (isAscii) {
        const prevCh = idx > 0 ? lower[idx - 1] : '';
        const nextCh = end < lower.length ? lower[end] : '';
        if (/[a-z]/.test(prevCh) || /[a-z]/.test(nextCh)) {
          fromIdx = idx + 1;
          continue;
        }
      }
      const overlaps = occupied.some(([s, e]) => idx < e && end > s);
      if (!overlaps) {
        occupied.push([idx, end]);
        hits.push({ dish: entry.dish, start: idx, end, pattern: entry.pat });
      }
      fromIdx = end;
    }
  }

  return hits.sort((a, b) => a.start - b.start);
}

const GUEST_UNIT_REGEX =
  '(?:guests?|pax|people|plates?|members?|persons?|ഗസ്റ്റ്(?:\\s*എണ്ണം)?|ഗസ്റ്റുകൾ|ആളുകൾ|ആൾക്കാർ|ആളു|ആള്|ആൾ|ആളിന്|പേർക്ക്|പേർക്കു|പേര്|പേർ|പ്ലേറ്റ്)';
const GUEST_STRIP_GLOBAL = new RegExp(`\\d[\\d,]*\\s*${GUEST_UNIT_REGEX}`, 'gi');

export function parseMalayalamLocally(
  rawInput: string,
  outputLanguage: OutputLanguage = 'en',
  knownGuestCount?: number | null
): ParsedQuotationResult {
  const transcript = rawInput.trim();
  const normalized = normalizeDigitsAndNumbers(transcript);

  const clearMenu =
    /(?:clear\s+(?:all|menu|items)|reset\s+(?:all|menu)|എല്ലാം\s*(?:ക്ലിയർ|മാറ്റുക|കളയുക))/i.test(
      normalized
    );

  // Split clauses on punctuation AND command conjunctions (without splitting "Tea and Coffee" / "Pickle and Pappadam")
  const segments = normalized
    .split(
      /[\n,;|•]+|(?<!\d)\.(?!\d)|\s+(?:and|then|also|plus|&)\s+(?=(?:add|include|update|change|set|remove|delete|drop|cancel)\b)|\s+(?:എന്നിട്ട്|കൂടാതെ|പിന്നെ)\s+/i
    )
    .map((s) => s.trim())
    .filter(Boolean);

  let clientName = '';
  let event = '';
  let venue = '';
  let guestCount: number | null = null;
  let date = extractNaturalDate(normalized);
  let totalAmount: number | null = null;
  let sawSectionHeading = false;
  const terms: string[] = [];
  const removeItems: string[] = [];

  // Detect explicit grand total ("Total amount 221350", "Grand total: ₹ 2,21,350", "ആകെ 221350 രൂപ", "package 221350")
  const totalMatch = normalized.match(
    /(?:total\s*amount|grand\s*total|package\s*(?:price|amount|total|cost)?|total|ആകെ(?:\s*തുക)?|മൊത്തം(?:\s*തുക)?)\s*[:\-–=]?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:രൂപ|roopa|rupees?|\/-)?/i
  );
  if (totalMatch) {
    const tVal = extractNumber(totalMatch[1]);
    if (tVal && tVal > 0) totalAmount = tVal;
  }

  // Also check explicit "Date: 11/12/2026" vs "Event: 25/12/26 Friday evening"
  const explicitDateField = normalized.match(
    /(?:date|തീയതി)\s*[:\-–]\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})/i
  );
  if (explicitDateField) date = explicitDateField[1];

  const explicitEventField = normalized.match(
    /(?:^|[\n,;])\s*(?:event|പരിപാടി|ചടങ്ങ്|ഇവന്റ്)\s*[:\-–]\s*([^\n,;]+)/i
  );
  if (explicitEventField) {
    const evCand = cleanFieldText(explicitEventField[1]);
    if (evCand && evCand.length >= 2 && evCand.length <= 70) {
      event = evCand;
    }
  }

  // Detect standalone event date/time line like "25/12/26 Friday evening" or "25/12/2026 Sunday lunch"
  if (!event) {
    const dateEventLine = normalized.match(
      /(?:^|\n)\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|morning|afternoon|evening|night|lunch|dinner|വൈകുന്നേരം|രാവിലെ|ഉച്ചയ്ക്ക്|രാത്രി)[^\n,;]*)/i
    );
    if (dateEventLine) {
      event = cleanFieldText(dateEventLine[1]);
    }
  }

  // Pass 1: Metadata (guests, client, venue, event, date, terms)
  for (const seg of segments) {
    const lower = seg.toLowerCase();

    const guestMatch =
      seg.match(
        new RegExp(`(?:no\\.?\\s*of\\s*guests?|guest\\s*(?:count|number|strength)?|${GUEST_UNIT_REGEX})\\s*(?:count|number|is|to|as|[:\\-=]|മാറ്റി)*\\s*(\\d[\\d,]*)`, 'i')
      ) ||
      seg.match(new RegExp(`(\\d[\\d,]*)\\s*${GUEST_UNIT_REGEX}`, 'i'));
    if (guestMatch) {
      const n = extractNumber(guestMatch[1]);
      if (n && n > 0 && n <= 100000) guestCount = n;
    }

    if (!clientName) {
      const clientMatch = seg.match(
        /(?:client(?:\s*name)?|customer(?:\s*name)?|name|ക്ലയന്റ്(?:\s*പേര്)?|കസ്റ്റമർ(?:\s*പേര്)?|പേര്|ഫോർ|for)\s*(?:മാറ്റി|is|to|as)?\s*[:\-–=]?\s*([^\d,;]+)/i
      );
      if (clientMatch) {
        const candidate = cleanFieldText(
          clientMatch[1]
            .replace(/\b(?:wedding|nikah|reception|engagement|birthday|at|on|venue|guests?|pax)\b.*/i, '')
            .replace(/(?:കല്യാണം|വിവാഹം|നിക്കാഹ്|റിസപ്ഷൻ|ബർത്ത്ഡേ|ഓഡിറ്റോറിയം|ഹാളിൽ|ഗസ്റ്റ്|പേർ|ആക്കുക|ആക്കൂ|ആക്കണം).*/i, '')
        );
        if (candidate && candidate.length >= 2 && candidate.length <= 60) {
          clientName = /[a-z]/.test(candidate) ? titleCase(candidate) : candidate;
        }
      }
    }

    if (!venue) {
      const venuePrefixMatch = seg.match(
        /(?:venue|location|place|സ്ഥലം|വെന്യൂ)\s*(?:മാറ്റി|is|to|as|at)?\s*[:\-–=]?\s*([^\d,;]+)/i
      );
      const venueSuffixMatch = seg.match(
        /([^\d,;]{2,65}?(?:ഓഡിറ്റോറിയം|കൺവെൻഷൻ\s*സെന്റർ|ഹാൾ|ഹാളിൽ|മഹൽ|പാലസ്|ഗ്രൗണ്ട്|ഹോട്ടൽ|റിസോർട്ട്|auditorium|convention\s*cent(?:re|er)|banquet\s*hall|mahal|palace|hotel|resort|residency|gardens?|plaza|ground|\bhall\b)(?:\s+[A-Za-z\u0D00-\u0D7F]+){0,2})/i
      );
      const venueMatch = venuePrefixMatch || venueSuffixMatch;
      if (venueMatch) {
        let candidate = venueMatch[1]
          .replace(/^(?:.*?\b(?:at|venue|location|place)\s+)/i, '')
          .replace(/^(?:.*?(?:കല്യാണം|വിവാഹം|നിക്കാഹ്|റിസപ്ഷൻ|ബർത്ത്ഡേ|wedding|nikah|reception|birthday)\s+(?:at\s+)?)/i, '')
          .replace(/\b(?:for|with|on|guests?|pax|menu)\b.*/i, '')
          .replace(/(?:ഗസ്റ്റ്|പേർ|ആളുകൾ|ആക്കുക|ആക്കൂ|ആക്കണം).*/i, '');
        candidate = cleanFieldText(candidate);
        if (candidate && candidate.length >= 2 && candidate.length <= 80) {
          venue = /[a-z]/.test(candidate) ? titleCase(candidate) : candidate;
        }
      }
    }

    if (!event) {
      const explicitEvent = seg.match(/(?:event|function|occasion|പരിപാടി|ചടങ്ങ്|ഇവന്റ്)\s*[:\-–]?\s*([^\d,;]+)/i);
      for (const ev of EVENT_DICTIONARY) {
        if (ev.patterns.some((p) => lower.includes(p.toLowerCase()))) {
          event = formatByLanguage(ev, outputLanguage);
          break;
        }
      }
      if (!event && explicitEvent) {
        const candidate = cleanFieldText(explicitEvent[1]);
        if (candidate.length >= 2 && candidate.length <= 50) {
          event = /[a-z]/.test(candidate) ? titleCase(candidate) : candidate;
        }
      }
    }

    if (!date) {
      const segDate = extractNaturalDate(seg);
      if (segDate) date = segDate;
    }

    if (/advance|അഡ്വാൻസ്|gst|ജിഎസ്ടി|final guest|ഗസ്റ്റ് എണ്ണം|transport extra/i.test(seg)) {
      if (seg.length > 6 && seg.length < 120) {
        terms.push(seg);
      }
    }
  }

  if (!clientName) {
    const mlNameWedding = normalized.match(
      /([^\n,;.]{2,35}?)(?:'s|\s+ന്റെ|\s+യുടെ)?\s+(?:കല്യാണം|വിവാഹം|നിക്കാഹ്|റിസപ്ഷൻ|ബർത്ത്ഡേ|wedding|nikah|reception|birthday)/i
    );
    if (mlNameWedding) {
      const cand = cleanFieldText(mlNameWedding[1]).replace(/^(?:client|customer|name|ഫോർ|for|പേര്)\s+/i, '');
      if (cand && cand.length >= 2 && cand.length <= 40 && !/\d/.test(cand)) {
        clientName = /[a-z]/.test(cand) ? titleCase(cand) : cand;
      }
    }
  }

  if (!venue) {
    const atMatch = normalized.match(
      /\bat\s+([A-Za-z][A-Za-z\s]{2,40}?)(?=[,.;\n]|\s+\d|\s+for\b|\s+menu\b|$)/i
    );
    if (atMatch) venue = titleCase(cleanFieldText(atMatch[1]));
  }

  const effectiveGuestCount = guestCount ?? knownGuestCount ?? null;

  // Pass 2: Extract removals + categorized menu items (with or without individual prices!)
  const items: ParsedMenuItem[] = [];
  const seenNames = new Set<string>();
  let activeSection: MenuCategory | null = null;
  let sawSpSaladHeading = false;

  for (const rawLine of normalized.split(/\n+/)) {
    const line = rawLine.trim().replace(/[ \t]{2,}/g, ' ');
    if (!line) continue;

    // Pure heading line e.g. "WELCOME DRINKS", "*Welcome drinks*", "*settings&others*", "MAIN COURSE:"
    const inlinePref = matchInlineSectionPrefix(line);
    const pureHeading = inlinePref ? null : matchSectionHeading(line);
    if (pureHeading) {
      activeSection = pureHeading;
      sawSectionHeading = true;
      if (pureHeading === 'sp_salad') sawSpSaladHeading = true;
      continue;
    }

    // Inline section line e.g. "WELCOME DRINKS: Passion fruit mojito, Dry fruits"
    let workingLine = line;
    if (inlinePref) {
      activeSection = inlinePref.category;
      sawSectionHeading = true;
      workingLine = inlinePref.rest;
    }

    const lineSegs = workingLine
      .split(
        /[,;|•]+|(?<!\d)\.(?!\d)|\s+(?:and|then|also|plus|&)\s+(?=(?:add|include|update|change|set|remove|delete|drop|cancel)\b)|\s+(?:എന്നിട്ട്|കൂടാതെ|പിന്നെ)\s+/i
      )
      .map((s) => s.trim())
      .filter(Boolean);

    // Preserve parenthetical details like "Premium dinner set (banquet table, chairs, crockery)"
    const recombinedSegs: string[] = [];
    for (let i = 0; i < lineSegs.length; i++) {
      let cur = lineSegs[i];
      const opens = (cur.match(/\(/g) || []).length;
      const closes = (cur.match(/\)/g) || []).length;
      if (opens > closes) {
        while (i + 1 < lineSegs.length && (cur.match(/\(/g) || []).length > (cur.match(/\)/g) || []).length) {
          i += 1;
          cur += `, ${lineSegs[i]}`;
        }
      }
      recombinedSegs.push(cur);
    }

    for (const seg of recombinedSegs) {
      // Only treat a segment as a section heading if this line wasn't already an inline section value (so "SP SALAD: Special Salad" keeps "Special Salad"!)
      const subInline = matchInlineSectionPrefix(seg);
      const subHeading = inlinePref || subInline ? null : matchSectionHeading(seg);
      if (subHeading) {
        activeSection = subHeading;
        sawSectionHeading = true;
        continue;
      }
      const effectiveSeg = subInline ? subInline.rest : seg;
      if (subInline) {
        activeSection = subInline.category;
        sawSectionHeading = true;
      }

      // Note: JS \b only matches ASCII word boundaries, so Malayalam words must NOT use \b.
      const isRemoveCmd =
        /(?:ഒഴിവാക്കുക|ഒഴിവാക്കൂ|ഒഴിവാക്കണം|വേണ്ട|കളയുക|കളയണം|\b(?:cancel|remove|delete|drop)\b)/i.test(
          effectiveSeg
        );
      const dishHit = findDishMatch(effectiveSeg);

      if (isRemoveCmd) {
        if (dishHit) {
          removeItems.push(dishHit.dish.en);
          removeItems.push(dishHit.dish.ml);
        } else {
          const cleaned = cleanFieldText(
            effectiveSeg.replace(/(?:remove|delete|cancel|drop|please|ഒഴിവാക്കുക|വേണ്ട|കളയുക)/gi, '')
          );
          if (cleaned.length >= 2 && cleaned.length <= 50) {
            removeItems.push(cleaned);
          }
        }
        continue;
      }

      // Skip total amount summary line
      if (
        /^(?:total\s*amount|grand\s*total|package\s*(?:price|amount|total|cost)?|total|ആകെ|മൊത്തം)\b/i.test(
          effectiveSeg
        )
      ) {
        continue;
      }

      // Extract optional parenthetical detail
      let baseSeg = effectiveSeg;
      let detail: string | undefined;
      const parenMatch = effectiveSeg.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
      if (parenMatch) {
        baseSeg = parenMatch[1].trim();
        detail = parenMatch[2].trim();
      }

      const isPerPlate =
        /per\s*(?:plate|head|person|pax|guest)|\/-\s*per|ഒരാൾക്ക്|ഓരോരുത്തർക്കും|ആളൊന്നിന്|പ്ലേറ്റിന്/i.test(
          baseSeg
        );
      const hasPriceHint = /₹|rs\.?|inr|രൂപ|roopa|rupees?|\/-/i.test(baseSeg) || /\d{2,}/.test(baseSeg);

      const isMetaOnly =
        /^(?:change|update|set)?\s*(?:client|customer|name|event|venue|location|place|guests?|no\.?\s*of\s*guests?|pax|date|തീയതി|ക്ലയന്റ്|പേര്|സ്ഥലം|വെന്യൂ|ഗസ്റ്റ്|പരിപാടി|wedding|nikah|reception|engagement|birthday|housewarming|anniversary|iftar|corporate)\b/i.test(
          baseSeg
        ) ||
        new RegExp(`(?:${GUEST_UNIT_REGEX})\\s*(?:count|number|is|to|[:\\-=])?\\s*\\d[\\d,]*\\s*(?:ആക്കുക|ആക്കൂ|ആക്കണം)?$`, 'i').test(
          baseSeg
        ) ||
        new RegExp(`^\\d[\\d,]*\\s*${GUEST_UNIT_REGEX}$`, 'i').test(baseSeg) ||
        /\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b/.test(baseSeg) ||
        (MONTH_NAME_PATTERN.test(baseSeg) && /\d{1,2}/.test(baseSeg)) ||
        /^(?:prices?\s*are\s*subject|terms|advance|gst)/i.test(baseSeg);

      // Inside an explicit Package section with NO price and English text, keep exact modifier phrasing
      // (e.g., "Fresh juice counter", "Nool porotta", "Madak chapathi", "Nice pathiri", "Ice cream sp")
      const preserveExactPackageText =
        Boolean(activeSection) && !hasPriceHint && !hasMalayalamScript(baseSeg);

      // Unpunctuated live voice dictation can contain many dishes in a single segment
      // (e.g., "500 ആള് നിക്കാഹ് മെനു വെൽക്കം ഡ്രിക്ക് പപ്പായ വാട്ടർ മെല ൺ പൈനാപ്പിളും കുട്ടൻ ബിരിയാണി ചിക്കൻ ഫ്രൈ ചിക്കൻ മന്തി സലാഡ് അച്ചാർ മയോണൈസ്")
      const multiHits = !isMetaOnly && !preserveExactPackageText ? findAllDishMatches(baseSeg) : [];
      if (multiHits.length >= 2) {
        const segWithoutGuest = baseSeg.replace(GUEST_STRIP_GLOBAL, ' ');
        const cleanHits = findAllDishMatches(segWithoutGuest);
        for (let hIdx = 0; hIdx < cleanHits.length; hIdx += 1) {
          const hit = cleanHits[hIdx];
          const nextStart = hIdx + 1 < cleanHits.length ? cleanHits[hIdx + 1].start : segWithoutGuest.length;
          const afterGap = segWithoutGuest.slice(hit.end, nextStart);
          // Only attach a price that sits strictly after this dish (never bleed a guest count or earlier number!)
          const gapPriceMatch = afterGap.match(
            /(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:രൂപ|roopa|rupees?|\/-)?/i
          );
          const candidatePrice = gapPriceMatch ? extractNumber(gapPriceMatch[1]) : null;
          // Ignore tiny stray numbers (< 10) unless paired with explicit currency/per-plate wording
          const explicitCurrency = /(?:₹|rs\.?|inr|രൂപ|roopa|rupees?|\/-)/i.test(afterGap);
          let price =
            candidatePrice !== null && (explicitCurrency || candidatePrice >= 20)
              ? candidatePrice
              : null;
          let qty: number | null = null;
          let rate: number | null = null;
          const gapPerPlate =
            /per\s*(?:plate|head|person|pax|guest)|\/-\s*per|ഒരാൾക്ക്|ഓരോരുത്തർക്കും|ആളൊന്നിന്|പ്ലേറ്റിന്/i.test(
              afterGap
            );
          if (gapPerPlate && price && effectiveGuestCount) {
            qty = effectiveGuestCount;
            rate = price;
            price = effectiveGuestCount * price;
          }

          const displayName = formatByLanguage(hit.dish, outputLanguage);
          const category = activeSection || classifyMenuCategory(hit.dish.en);
          if (!seenNames.has(displayName.toLowerCase())) {
            seenNames.add(displayName.toLowerCase());
            items.push({ name: displayName, category, price, qty, rate });
          }
        }
        continue;
      }

      if (dishHit && !isMetaOnly && !preserveExactPackageText) {
        const segWithoutGuest = baseSeg.replace(GUEST_STRIP_GLOBAL, ' ');
        const idx = segWithoutGuest.toLowerCase().indexOf(dishHit.pattern.toLowerCase());
        const afterDish =
          idx >= 0 ? segWithoutGuest.slice(idx + dishHit.pattern.length) : segWithoutGuest;
        const numMatch =
          afterDish.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:രൂപ|roopa|rupees?|\/-)?/i) ||
          segWithoutGuest.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:രൂപ|roopa|rupees?|\/-)?/i);

        const rawPrice = numMatch ? extractNumber(numMatch[1]) : null;
        let price: number | null = rawPrice;
        let qty: number | null = null;
        let rate: number | null = null;

        if (isPerPlate && rawPrice && effectiveGuestCount) {
          qty = effectiveGuestCount;
          rate = rawPrice;
          price = effectiveGuestCount * rawPrice;
        } else if (segWithoutGuest.match(/(\d+)\s*[x×*]\s*(\d[\d,]*)/i)) {
          const mult = segWithoutGuest.match(/(\d+)\s*[x×*]\s*(\d[\d,]*)/i)!;
          qty = extractNumber(mult[1]);
          rate = extractNumber(mult[2]);
          if (qty && rate) price = qty * rate;
        }

        const displayName = formatByLanguage(dishHit.dish, outputLanguage);
        const category = activeSection || classifyMenuCategory(dishHit.dish.en);
        if (!seenNames.has(displayName.toLowerCase())) {
          seenNames.add(displayName.toLowerCase());
          items.push({ name: displayName, detail, category, price, qty, rate });
        }
        continue;
      }

      if (!isMetaOnly && hasPriceHint) {
        const pairMatch = baseSeg.match(
          /^([^\d₹]+?)\s*(?:[-:=]|₹|rs\.?|inr|\s)+\s*(\d[\d,]*)\s*(?:രൂപ|roopa|rupees?|\/-|ആക്കുക|ആക്കൂ|ആക്കണം|ആഡ്|per\s*(?:plate|head|person)|ഒരാൾക്ക്)?/i
        );
        if (pairMatch) {
          const itemName = cleanFieldText(
            cleanCommandPrefix(
              pairMatch[1].replace(/(?:₹|rs\.?|inr|ആകെ|total|rate|price|വില|ആഡ്|add)$/i, '')
            )
          );
          const rawPrice = extractNumber(pairMatch[2]);
          if (
            itemName.length >= 2 &&
            itemName.length <= 65 &&
            rawPrice !== null &&
            rawPrice > 0 &&
            !/^(?:total|ആകെ|gst|advance|അഡ്വാൻസ്|date|തീയതി|guests?|pax|wedding|nikah|reception|birthday)$/i.test(
              itemName
            )
          ) {
            let price = rawPrice;
            let qty: number | null = null;
            let rate: number | null = null;
            if (isPerPlate && effectiveGuestCount) {
              qty = effectiveGuestCount;
              rate = rawPrice;
              price = effectiveGuestCount * rawPrice;
            }
            const finalName =
              outputLanguage === 'en' && hasMalayalamScript(itemName)
                ? translateMalayalamTextToEnglish(itemName)
                : outputLanguage === 'both' && hasMalayalamScript(itemName)
                  ? `${translateMalayalamTextToEnglish(itemName)} (${itemName})`
                  : /[a-z]/.test(itemName)
                    ? titleCase(itemName)
                    : itemName;
            const category = activeSection || classifyMenuCategory(finalName);
            if (!seenNames.has(finalName.toLowerCase())) {
              seenNames.add(finalName.toLowerCase());
              items.push({ name: finalName, detail, category, price, qty, rate });
            }
          }
        }
        continue;
      }

      // Unpriced item inside an explicit Package section (e.g. "Passion fruit mojito", "Crab finger", "Kunafa")
      if (!isMetaOnly && activeSection) {
        const cleaned = cleanFieldText(cleanCommandPrefix(baseSeg.replace(/^[•\-*]\s*/, '')));
        if (
          cleaned.length >= 2 &&
          cleaned.length <= 80 &&
          !/^(?:total|ആകെ|gst|advance|അഡ്വാൻസ്|date|തീയതി|client|venue|event|guests?)$/i.test(cleaned)
        ) {
          const finalName =
            outputLanguage === 'en' && hasMalayalamScript(cleaned)
              ? translateMalayalamTextToEnglish(cleaned)
              : outputLanguage === 'both' && hasMalayalamScript(cleaned)
                ? `${translateMalayalamTextToEnglish(cleaned)} (${cleaned})`
                : /^[a-z]/.test(cleaned)
                  ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
                  : cleaned;
          if (!seenNames.has(finalName.toLowerCase())) {
            seenNames.add(finalName.toLowerCase());
            items.push({ name: finalName, detail, category: activeSection, price: null });
          }
        }
      }
    }
  }

  // If a standalone "Sp salad" line appeared with no separate bullet items underneath,
  // include "Special Salad" (or Malayalam label in ML mode) automatically so nothing is missed!
  if (sawSpSaladHeading && !items.some((i) => i.category === 'sp_salad')) {
    items.push({
      name:
        outputLanguage === 'ml'
          ? 'സ്പെഷ്യൽ സാലഡ്'
          : outputLanguage === 'both'
            ? 'Special Salad (സ്പെഷ്യൽ സാലഡ്)'
            : 'Special Salad',
      category: 'sp_salad',
      price: null,
    });
  }

  // Translate clientName, venue, and terms to match the target quotation language
  const finalClientName =
    outputLanguage === 'en' || outputLanguage === 'both'
      ? translateMalayalamTextToEnglish(clientName)
      : outputLanguage === 'ml'
        ? translateKnownEnglishToMalayalam(clientName)
        : clientName;

  const finalVenue =
    outputLanguage === 'en' || outputLanguage === 'both'
      ? translateMalayalamTextToEnglish(venue)
      : outputLanguage === 'ml'
        ? translateKnownEnglishToMalayalam(venue)
        : venue;

  const finalTerms = terms.map((t) => translateTermLine(t, outputLanguage));

  const unpricedCount = items.filter((i) => i.price === null).length;
  const suggestedLayout =
    sawSectionHeading || totalAmount !== null || (items.length >= 3 && unpricedCount >= items.length - 1)
      ? 'package'
      : undefined;

  return {
    transcript,
    clientName: finalClientName,
    event,
    venue: finalVenue,
    guestCount,
    date,
    suggestedLayout,
    totalAmount,
    items,
    removeItems,
    clearMenu,
    terms: finalTerms,
    engine: 'local',
  };
}

export interface SamplePrompt {
  id: string;
  label: string;
  text: string;
}

export const SAMPLE_PROMPTS: SamplePrompt[] = [
  {
    id: 'pkg-pattanadakavu',
    label: 'Package Menu (₹2,21,350)',
    text: [
      'Date: 11/12/2026, Event: 25/12/26 Friday evening, Venue: Pattanadakavu, 100 guests.',
      'WELCOME DRINKS: Passion fruit mojito, Dry fruits.',
      'STARTERS: Crab finger, Chicken bowl or nuggets.',
      'MAIN COURSE: Basmathi rice, Biriyani spring, Kuttan chaps, Butter chicken, Fish curry, Vegetable kashmiri, Beef chilli, Tikka 2 item (malayi, mixed), Mutton mashvazhi, Meen pollichathu avoli, Pasta, Palkappa.',
      'BREADS: Nool porotta, Neypathal, Madak chapathi, Nice pathiri, Egg puff, Battura, Kulcha rotty.',
      'SP SALAD: Special Salad.',
      'DESSERTS: Pudding, Elaneer, Kunafa, Butter scotch, Ice cream sp, Panipoori chocolate.',
      'SETTINGS & OTHERS: Fresh juice counter, Dessert counter, Premium dinner set (banquet table, chairs, crockery, gold cutlery, glassware, flora & candle stands), Single sofa, Premium acrylic chair with cushion, Full premium light & minimal sound (ambient, table & highlight, wireless mic, background music, technician).',
      'Total amount 221350.',
    ].join('\n'),
  },
  {
    id: 'ml-nikah',
    label: 'മലബാർ നിക്കാഹ് (ML)',
    text: 'ക്ലയന്റ് റഷീദ്, നിക്കാഹ്, കാട്ടിലങ്ങാടി ഓഡിറ്റോറിയം, 25/12/2026, 500 ഗസ്റ്റ്. ചിക്കൻ ദം ബിരിയാണി 150000 രൂപ, മട്ടൺ കുറുമ 45000 രൂപ, നെയ്പ്പത്തിരി 15000 രൂപ, പാലട പായസം 20000 രൂപ, വെൽക്കം ഡ്രിങ്ക് 10000 രൂപ, ഐസ്ക്രീം 15000 രൂപ.',
  },
  {
    id: 'en-wedding',
    label: 'English Wedding (EN)',
    text: 'Client Name: John Thomas, Wedding on 28 Dec 2026 at Crown Plaza Kochi, 400 guests. Chicken Dum Biryani 120000, Mutton Roast 45000, Kerala Parotta 15000, Palada Payasam 18000, Ice Cream 12000.',
  },
  {
    id: 'mixed-manglish',
    label: 'Mixed ML + EN (Manglish)',
    text: 'Client Faisal, കല്യാണം at Calicut Beach Hotel, 300 guests, tomorrow. ചിക്കൻ ബിരിയാണി 220 per plate, mutton stew 35000, Kerala parotta 12000, fruit salad ഒരാൾക്ക് 60 രൂപ.',
  },
];
