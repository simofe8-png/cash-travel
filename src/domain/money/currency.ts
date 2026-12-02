/**
 * Supported currencies with ISO 4217 minor-unit exponents. The exponent defines how an amount is
 * stored: integer minor units = major × 10^exponent (ILS 12.34 → 1234; JPY 500 → 500).
 */
export interface CurrencyInfo {
  readonly code: string;
  readonly exponent: number;
  readonly symbol: string;
  readonly nameHe: string;
}

const LIST: readonly CurrencyInfo[] = [
  { code: 'ILS', exponent: 2, symbol: '₪', nameHe: 'שקל חדש' },
  { code: 'USD', exponent: 2, symbol: '$', nameHe: 'דולר אמריקאי' },
  { code: 'EUR', exponent: 2, symbol: '€', nameHe: 'אירו' },
  { code: 'GBP', exponent: 2, symbol: '£', nameHe: 'לירה שטרלינג' },
  { code: 'THB', exponent: 2, symbol: '฿', nameHe: 'באט תאילנדי' },
  { code: 'JPY', exponent: 0, symbol: '¥', nameHe: 'ין יפני' },
  { code: 'CHF', exponent: 2, symbol: 'CHF', nameHe: 'פרנק שווייצרי' },
  { code: 'CAD', exponent: 2, symbol: 'CA$', nameHe: 'דולר קנדי' },
  { code: 'AUD', exponent: 2, symbol: 'A$', nameHe: 'דולר אוסטרלי' },
  { code: 'NZD', exponent: 2, symbol: 'NZ$', nameHe: 'דולר ניו זילנדי' },
  { code: 'CNY', exponent: 2, symbol: 'CN¥', nameHe: 'יואן סיני' },
  { code: 'HKD', exponent: 2, symbol: 'HK$', nameHe: 'דולר הונג קונגי' },
  { code: 'SGD', exponent: 2, symbol: 'S$', nameHe: 'דולר סינגפורי' },
  { code: 'KRW', exponent: 0, symbol: '₩', nameHe: 'וון דרום קוריאני' },
  { code: 'INR', exponent: 2, symbol: '₹', nameHe: 'רופי הודי' },
  { code: 'IDR', exponent: 2, symbol: 'Rp', nameHe: 'רופיה אינדונזית' },
  { code: 'PHP', exponent: 2, symbol: '₱', nameHe: 'פסו פיליפיני' },
  { code: 'MYR', exponent: 2, symbol: 'RM', nameHe: 'רינגיט מלזי' },
  { code: 'VND', exponent: 0, symbol: '₫', nameHe: 'דונג וייטנאמי' },
  { code: 'TRY', exponent: 2, symbol: '₺', nameHe: 'לירה טורקית' },
  { code: 'CZK', exponent: 2, symbol: 'Kč', nameHe: 'קורונה צ׳כית' },
  { code: 'PLN', exponent: 2, symbol: 'zł', nameHe: 'זלוטי פולני' },
  { code: 'HUF', exponent: 2, symbol: 'Ft', nameHe: 'פורינט הונגרי' },
  { code: 'RON', exponent: 2, symbol: 'lei', nameHe: 'לאו רומני' },
  { code: 'SEK', exponent: 2, symbol: 'kr', nameHe: 'כתר שוודי' },
  { code: 'NOK', exponent: 2, symbol: 'kr', nameHe: 'כתר נורווגי' },
  { code: 'DKK', exponent: 2, symbol: 'kr', nameHe: 'כתר דני' },
  { code: 'ISK', exponent: 0, symbol: 'kr', nameHe: 'כתר איסלנדי' },
  { code: 'GEL', exponent: 2, symbol: '₾', nameHe: 'לארי גאורגי' },
  { code: 'AED', exponent: 2, symbol: 'AED', nameHe: 'דירהם אמירותי' },
  { code: 'JOD', exponent: 3, symbol: 'JD', nameHe: 'דינר ירדני' },
  { code: 'EGP', exponent: 2, symbol: 'E£', nameHe: 'לירה מצרית' },
  { code: 'MAD', exponent: 2, symbol: 'MAD', nameHe: 'דירהם מרוקאי' },
  { code: 'ZAR', exponent: 2, symbol: 'R', nameHe: 'ראנד דרום אפריקאי' },
  { code: 'MXN', exponent: 2, symbol: 'MX$', nameHe: 'פסו מקסיקני' },
  { code: 'BRL', exponent: 2, symbol: 'R$', nameHe: 'ריאל ברזילאי' },
];

/**
 * Every other active ISO 4217 cash currency (owner: "all currencies"), shown after the common ones,
 * sorted by Hebrew name. Exponents follow ISO 4217 (0: BIF CLP DJF GNF KMF PYG RWF UGX VUV XAF XOF
 * XPF; 3: BHD IQD KWD LYD OMR TND). Fund/metal/test codes are not travel cash and are left out.
 */
const MORE: readonly CurrencyInfo[] = [
  { code: 'AFN', exponent: 2, symbol: '؋', nameHe: 'אפגני אפגניסטני' },
  { code: 'ALL', exponent: 2, symbol: 'L', nameHe: 'לק אלבני' },
  { code: 'AMD', exponent: 2, symbol: '֏', nameHe: 'דראם ארמני' },
  { code: 'AOA', exponent: 2, symbol: 'Kz', nameHe: 'קואנזה אנגולי' },
  { code: 'ARS', exponent: 2, symbol: 'AR$', nameHe: 'פסו ארגנטינאי' },
  { code: 'AWG', exponent: 2, symbol: 'ƒ', nameHe: 'פלורין ארובי' },
  { code: 'AZN', exponent: 2, symbol: '₼', nameHe: 'מנאט אזרבייג׳ני' },
  { code: 'BAM', exponent: 2, symbol: 'KM', nameHe: 'מארק בוסני' },
  { code: 'BBD', exponent: 2, symbol: 'Bds$', nameHe: 'דולר ברבדוסי' },
  { code: 'BDT', exponent: 2, symbol: '৳', nameHe: 'טאקה בנגלדשי' },
  { code: 'BHD', exponent: 3, symbol: 'BD', nameHe: 'דינר בחרייני' },
  { code: 'BIF', exponent: 0, symbol: 'FBu', nameHe: 'פרנק בורונדי' },
  { code: 'BMD', exponent: 2, symbol: 'BD$', nameHe: 'דולר ברמודי' },
  { code: 'BND', exponent: 2, symbol: 'B$', nameHe: 'דולר ברוניי' },
  { code: 'BOB', exponent: 2, symbol: 'Bs', nameHe: 'בוליביאנו בוליביאני' },
  { code: 'BSD', exponent: 2, symbol: 'B$', nameHe: 'דולר בהאמי' },
  { code: 'BTN', exponent: 2, symbol: 'Nu', nameHe: 'נגולטרום בהוטני' },
  { code: 'BWP', exponent: 2, symbol: 'P', nameHe: 'פולה בוטסואני' },
  { code: 'BYN', exponent: 2, symbol: 'Br', nameHe: 'רובל בלארוסי' },
  { code: 'BZD', exponent: 2, symbol: 'BZ$', nameHe: 'דולר בליזי' },
  { code: 'CDF', exponent: 2, symbol: 'FC', nameHe: 'פרנק קונגולזי' },
  { code: 'CLP', exponent: 0, symbol: 'CL$', nameHe: 'פסו צ׳יליאני' },
  { code: 'COP', exponent: 2, symbol: 'CO$', nameHe: 'פסו קולומביאני' },
  { code: 'CRC', exponent: 2, symbol: '₡', nameHe: 'קולון קוסטה ריקני' },
  { code: 'CUP', exponent: 2, symbol: '₱', nameHe: 'פסו קובני' },
  { code: 'CVE', exponent: 2, symbol: 'Esc', nameHe: 'אסקודו כף ורדי' },
  { code: 'DJF', exponent: 0, symbol: 'Fdj', nameHe: 'פרנק ג׳יבוטי' },
  { code: 'DOP', exponent: 2, symbol: 'RD$', nameHe: 'פסו דומיניקני' },
  { code: 'DZD', exponent: 2, symbol: 'DA', nameHe: 'דינר אלג׳ירי' },
  { code: 'ERN', exponent: 2, symbol: 'Nfk', nameHe: 'נאקפה אריתראי' },
  { code: 'ETB', exponent: 2, symbol: 'Br', nameHe: 'ביר אתיופי' },
  { code: 'FJD', exponent: 2, symbol: 'FJ$', nameHe: 'דולר פיג׳י' },
  { code: 'FKP', exponent: 2, symbol: '£', nameHe: 'לירת איי פוקלנד' },
  { code: 'GHS', exponent: 2, symbol: '₵', nameHe: 'סדי גאני' },
  { code: 'GIP', exponent: 2, symbol: '£', nameHe: 'לירה גיברלטרית' },
  { code: 'GMD', exponent: 2, symbol: 'D', nameHe: 'דלסי גמבי' },
  { code: 'GNF', exponent: 0, symbol: 'FG', nameHe: 'פרנק גינאי' },
  { code: 'GTQ', exponent: 2, symbol: 'Q', nameHe: 'קצל גואטמלי' },
  { code: 'GYD', exponent: 2, symbol: 'G$', nameHe: 'דולר גיאני' },
  { code: 'HNL', exponent: 2, symbol: 'L', nameHe: 'למפירה הונדורסי' },
  { code: 'HTG', exponent: 2, symbol: 'G', nameHe: 'גורד האיטי' },
  { code: 'IQD', exponent: 3, symbol: 'ID', nameHe: 'דינר עיראקי' },
  { code: 'IRR', exponent: 2, symbol: '﷼', nameHe: 'ריאל איראני' },
  { code: 'JMD', exponent: 2, symbol: 'J$', nameHe: 'דולר ג׳מייקני' },
  { code: 'KES', exponent: 2, symbol: 'KSh', nameHe: 'שילינג קנייתי' },
  { code: 'KGS', exponent: 2, symbol: 'с', nameHe: 'סום קירגיזי' },
  { code: 'KHR', exponent: 2, symbol: '៛', nameHe: 'ריאל קמבודי' },
  { code: 'KMF', exponent: 0, symbol: 'CF', nameHe: 'פרנק קומורי' },
  { code: 'KPW', exponent: 2, symbol: '₩', nameHe: 'וון צפון קוריאני' },
  { code: 'KWD', exponent: 3, symbol: 'KD', nameHe: 'דינר כוויתי' },
  { code: 'KYD', exponent: 2, symbol: 'CI$', nameHe: 'דולר איי קיימן' },
  { code: 'KZT', exponent: 2, symbol: '₸', nameHe: 'טנגה קזחסטני' },
  { code: 'LAK', exponent: 2, symbol: '₭', nameHe: 'קיפ לאי' },
  { code: 'LBP', exponent: 2, symbol: 'LL', nameHe: 'לירה לבנונית' },
  { code: 'LKR', exponent: 2, symbol: 'Rs', nameHe: 'רופי סרי לנקי' },
  { code: 'LRD', exponent: 2, symbol: 'L$', nameHe: 'דולר ליברי' },
  { code: 'LSL', exponent: 2, symbol: 'L', nameHe: 'לוטי לסותי' },
  { code: 'LYD', exponent: 3, symbol: 'LD', nameHe: 'דינר לובי' },
  { code: 'MDL', exponent: 2, symbol: 'L', nameHe: 'לאו מולדבי' },
  { code: 'MGA', exponent: 2, symbol: 'Ar', nameHe: 'אריארי מדגסקרי' },
  { code: 'MKD', exponent: 2, symbol: 'ден', nameHe: 'דנאר מקדוני' },
  { code: 'MMK', exponent: 2, symbol: 'K', nameHe: 'קיאט מיאנמרי' },
  { code: 'MNT', exponent: 2, symbol: '₮', nameHe: 'טוגרוג מונגולי' },
  { code: 'MOP', exponent: 2, symbol: 'MOP$', nameHe: 'פטקה מקאווית' },
  { code: 'MRU', exponent: 2, symbol: 'UM', nameHe: 'אוגייה מאוריטני' },
  { code: 'MUR', exponent: 2, symbol: 'Rs', nameHe: 'רופי מאוריציני' },
  { code: 'MVR', exponent: 2, symbol: 'Rf', nameHe: 'רופיה מלדיבית' },
  { code: 'MWK', exponent: 2, symbol: 'MK', nameHe: 'קוואצ׳ה מלאווית' },
  { code: 'MZN', exponent: 2, symbol: 'MT', nameHe: 'מטיקל מוזמביקי' },
  { code: 'NAD', exponent: 2, symbol: 'N$', nameHe: 'דולר נמיבי' },
  { code: 'NGN', exponent: 2, symbol: '₦', nameHe: 'נאירה ניגרית' },
  { code: 'NIO', exponent: 2, symbol: 'C$', nameHe: 'קורדובה ניקרגואית' },
  { code: 'NPR', exponent: 2, symbol: 'Rs', nameHe: 'רופי נפאלי' },
  { code: 'OMR', exponent: 3, symbol: 'OMR', nameHe: 'ריאל עומאני' },
  { code: 'PAB', exponent: 2, symbol: 'B/.', nameHe: 'בלבואה פנמי' },
  { code: 'PEN', exponent: 2, symbol: 'S/', nameHe: 'סול פרואני' },
  { code: 'PGK', exponent: 2, symbol: 'K', nameHe: 'קינה פפואה גינאה החדשה' },
  { code: 'PKR', exponent: 2, symbol: 'Rs', nameHe: 'רופי פקיסטני' },
  { code: 'PYG', exponent: 0, symbol: '₲', nameHe: 'גוארני פרגוואי' },
  { code: 'QAR', exponent: 2, symbol: 'QR', nameHe: 'ריאל קטארי' },
  { code: 'RSD', exponent: 2, symbol: 'din', nameHe: 'דינר סרבי' },
  { code: 'RUB', exponent: 2, symbol: '₽', nameHe: 'רובל רוסי' },
  { code: 'RWF', exponent: 0, symbol: 'FRw', nameHe: 'פרנק רואנדי' },
  { code: 'SAR', exponent: 2, symbol: 'SR', nameHe: 'ריאל סעודי' },
  { code: 'SBD', exponent: 2, symbol: 'SI$', nameHe: 'דולר איי שלמה' },
  { code: 'SCR', exponent: 2, symbol: 'SR', nameHe: 'רופי סיישלי' },
  { code: 'SDG', exponent: 2, symbol: 'SDG', nameHe: 'לירה סודנית' },
  { code: 'SHP', exponent: 2, symbol: '£', nameHe: 'לירת סנט הלנה' },
  { code: 'SLE', exponent: 2, symbol: 'Le', nameHe: 'ליאונה סיירה לאונית' },
  { code: 'SOS', exponent: 2, symbol: 'Sh', nameHe: 'שילינג סומלי' },
  { code: 'SRD', exponent: 2, symbol: 'SR$', nameHe: 'דולר סורינאמי' },
  { code: 'SSP', exponent: 2, symbol: 'SSP', nameHe: 'לירה דרום סודנית' },
  { code: 'STN', exponent: 2, symbol: 'Db', nameHe: 'דוברה סאו טומה' },
  { code: 'SVC', exponent: 2, symbol: '₡', nameHe: 'קולון סלבדורי' },
  { code: 'SYP', exponent: 2, symbol: 'LS', nameHe: 'לירה סורית' },
  { code: 'SZL', exponent: 2, symbol: 'E', nameHe: 'לילנגני אסוואטיני' },
  { code: 'TJS', exponent: 2, symbol: 'SM', nameHe: 'סומוני טג׳יקי' },
  { code: 'TMT', exponent: 2, symbol: 'm', nameHe: 'מנאט טורקמני' },
  { code: 'TND', exponent: 3, symbol: 'DT', nameHe: 'דינר תוניסאי' },
  { code: 'TOP', exponent: 2, symbol: 'T$', nameHe: 'פאאנגה טונגי' },
  { code: 'TTD', exponent: 2, symbol: 'TT$', nameHe: 'דולר טרינידדי' },
  { code: 'TWD', exponent: 2, symbol: 'NT$', nameHe: 'דולר טייוואני' },
  { code: 'TZS', exponent: 2, symbol: 'TSh', nameHe: 'שילינג טנזני' },
  { code: 'UAH', exponent: 2, symbol: '₴', nameHe: 'הריבניה אוקראינית' },
  { code: 'UGX', exponent: 0, symbol: 'USh', nameHe: 'שילינג אוגנדי' },
  { code: 'UYU', exponent: 2, symbol: '$U', nameHe: 'פסו אורוגוואי' },
  { code: 'UZS', exponent: 2, symbol: 'soʻm', nameHe: 'סום אוזבקי' },
  { code: 'VES', exponent: 2, symbol: 'Bs.S', nameHe: 'בוליבר ונצואלי' },
  { code: 'VUV', exponent: 0, symbol: 'VT', nameHe: 'ואטו ונואטי' },
  { code: 'WST', exponent: 2, symbol: 'WS$', nameHe: 'טאלה סמואי' },
  { code: 'XAF', exponent: 0, symbol: 'FCFA', nameHe: 'פרנק CFA מרכז אפריקאי' },
  { code: 'XCD', exponent: 2, symbol: 'EC$', nameHe: 'דולר מזרח קריבי' },
  { code: 'XCG', exponent: 2, symbol: 'Cg', nameHe: 'גילדן קריבי' },
  { code: 'XOF', exponent: 0, symbol: 'CFA', nameHe: 'פרנק CFA מערב אפריקאי' },
  { code: 'XPF', exponent: 0, symbol: '₣', nameHe: 'פרנק CFP פסיפי' },
  { code: 'YER', exponent: 2, symbol: '﷼', nameHe: 'ריאל תימני' },
  { code: 'ZMW', exponent: 2, symbol: 'ZK', nameHe: 'קוואצ׳ה זמבית' },
  { code: 'ZWG', exponent: 2, symbol: 'ZiG', nameHe: 'זהב זימבבואה' },
].sort((a, b) => (a.nameHe < b.nameHe ? -1 : a.nameHe > b.nameHe ? 1 : 0));

const ALL: readonly CurrencyInfo[] = [...LIST, ...MORE];

const BY_CODE: ReadonlyMap<string, CurrencyInfo> = new Map(ALL.map((c) => [c.code, c]));

export const SUPPORTED_CURRENCIES: readonly CurrencyInfo[] = ALL;

export function isSupportedCurrency(code: string): boolean {
  return BY_CODE.has(code);
}

export function currencyInfo(code: string): CurrencyInfo {
  const info = BY_CODE.get(code);
  if (!info) throw new Error(`Unsupported currency: ${code}`);
  return info;
}

export function currencyExponent(code: string): number {
  return currencyInfo(code).exponent;
}
