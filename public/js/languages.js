// Shared by server and browser. [code, English name, own name, right-to-left?]
export const LANGUAGES = [
  ['af','Afrikaans','Afrikaans'],['sq','Albanian','Shqip'],['am','Amharic','አማርኛ'],['ar','Arabic','العربية',1],['hy','Armenian','Հայերեն'],
  ['az','Azerbaijani','Azərbaycanca'],['eu','Basque','Euskara'],['bn','Bengali','বাংলা'],['bs','Bosnian','Bosanski'],['bg','Bulgarian','Български'],
  ['my','Burmese','မြန်မာ'],['ca','Catalan','Català'],['ceb','Cebuano','Cebuano'],['zh','Chinese (Simplified)','简体中文'],['zh-TW','Chinese (Traditional)','繁體中文'],
  ['hr','Croatian','Hrvatski'],['cs','Czech','Čeština'],['da','Danish','Dansk'],['nl','Dutch','Nederlands'],['en','English','English'],
  ['et','Estonian','Eesti'],['fil','Filipino','Filipino'],['fi','Finnish','Suomi'],['fr','French','Français'],['ka','Georgian','ქართული'],
  ['de','German','Deutsch'],['el','Greek','Ελληνικά'],['gu','Gujarati','ગુજરાતી'],['ha','Hausa','Hausa'],['he','Hebrew','עברית',1],
  ['hi','Hindi','हिन्दी'],['hu','Hungarian','Magyar'],['is','Icelandic','Íslenska'],['ig','Igbo','Igbo'],['id','Indonesian','Bahasa Indonesia'],
  ['ga','Irish','Gaeilge'],['it','Italian','Italiano'],['ja','Japanese','日本語'],['jv','Javanese','Basa Jawa'],['kn','Kannada','ಕನ್ನಡ'],
  ['kk','Kazakh','Қазақша'],['km','Khmer','ខ្មែរ'],['ko','Korean','한국어'],['lo','Lao','ລາວ'],['lv','Latvian','Latviešu'],
  ['lt','Lithuanian','Lietuvių'],['ms','Malay','Bahasa Melayu'],['ml','Malayalam','മലയാളം'],['mr','Marathi','मराठी'],['mn','Mongolian','Монгол'],
  ['ne','Nepali','नेपाली'],['no','Norwegian','Norsk'],['ps','Pashto','پښتو',1],['fa','Persian','فارسی',1],['pl','Polish','Polski'],
  ['pt','Portuguese','Português'],['pa','Punjabi','ਪੰਜਾਬੀ'],['ro','Romanian','Română'],['ru','Russian','Русский'],['sr','Serbian','Српски'],
  ['si','Sinhala','සිංහල'],['sk','Slovak','Slovenčina'],['sl','Slovenian','Slovenščina'],['so','Somali','Soomaali'],['es','Spanish','Español'],
  ['sw','Swahili','Kiswahili'],['sv','Swedish','Svenska'],['ta','Tamil','தமிழ்'],['te','Telugu','తెలుగు'],['th','Thai','ไทย'],
  ['tr','Turkish','Türkçe'],['uk','Ukrainian','Українська'],['ur','Urdu','اردو',1],['uz','Uzbek','Oʻzbekcha'],['vi','Vietnamese','Tiếng Việt'],
  ['cy','Welsh','Cymraeg'],['yo','Yoruba','Yorùbá'],['zu','Zulu','isiZulu'],
];
const byCode = new Map(LANGUAGES.map((l) => [l[0], l]));
export const isLanguage = (c) => byCode.has(c);
export const findLanguage = (c) => byCode.get(c) ?? byCode.get(String(c).split('-')[0]);
export const languageName = (c) => findLanguage(c)?.[1] ?? c;
export const isRtl = (c) => Boolean(findLanguage(c)?.[3]);
