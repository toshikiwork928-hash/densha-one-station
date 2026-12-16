/** 読み上げ原稿専用。画面の表記・録音を引くキー・英語はここで変更しない。 */
const readings: Record<string, string> = {
  'お体の不自由な方': 'おからだの ふじゆうな かた',
  '体の不自由な方': 'からだの ふじゆうな かた',
  '妊婦の方': 'にんぷの かた',
  '南海電鉄': 'なんかいでんてつ',
  'お待たせいたしました': 'おまたせいたしました',
  'ご利用くださいまして': 'ごりようくださいまして',
  'お年寄り': 'おとしより',
  '各車両': 'かくしゃりょう',
  '優先座席': 'ゆうせんざせき',
  '設けています': 'もうけています',
  'ご利用いただけますよう': 'ごりよういただけますよう',
  'ご協力': 'ごきょうりょく',
  'お願いいたします': 'おねがいいたします',
  'ただいま到着': 'ただいまとうちゃく',
  '扉が閉まります': 'とびらがしまります',
  '扉にご注意ください': 'とびらにごちゅういください',
  'ご注意ください': 'ごちゅういください',
  'この電車が普通車より先に発車します': 'このでんしゃが ふつうしゃより さきに はっしゃします',
  '点字タイル': 'てんじたいる',
  'お下がりください': 'おさがりください',
  '反対側': 'はんたいがわ',
  '区間急行': 'くかんきゅうこう',
  '空港急行': 'くうこうきゅうこう',
  '皆さま': 'みなさま',
  '次は': 'つぎは',
  '終点': 'しゅうてん',
  '普通車': 'ふつうしゃ',
  '普通': 'ふつう',
  '各停': 'かくてい',
  '特急': 'とっきゅう',
  '準急': 'じゅんきゅう',
  '急行': 'きゅうこう',
  '電車': 'でんしゃ',
  '発車': 'はっしゃ',
  '到着': 'とうちゃく',
  '通過': 'つうか',
  '危険': 'きけん',
  '足元': 'あしもと',
  '黄色い': 'きいろい',
  '行き': 'ゆき',
  α: 'あるふぁ',
  β: 'べーた',
};
const phrase = new RegExp(Object.keys(readings).sort((a, b) => b.length - a.length).join('|'), 'g');
const numerals = ['ぜろ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
function trackNumber(raw: string) {
  const n = Number(raw.normalize('NFKC'));
  if (Number.isInteger(n) && n >= 0 && n < 100)
    return n < 10 ? numerals[n] : ((n < 20 ? '' : numerals[Math.floor(n / 10)]) + 'じゅう' + (n % 10 ? numerals[n % 10] : ''));
  return raw;
}
export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
export function japaneseReading(text: string): string {
  return toHiragana(text.replace(/([0-9０-９]+)番([線]|乗り場|のりば)/g, (_, num: string, suffix: string) =>
    trackNumber(num) + (suffix === '線' ? 'ばんせん' : 'ばんのりば')).replace(phrase, x => readings[x]));
}

/** 車内の定型文を文単位で共有。停車駅や行先を選び直しても読み上げの並びは変えない。 */
export function cabPhrases(text: string): string[] {
  return text.match(/[^。]+。?/g) ?? [];
}
