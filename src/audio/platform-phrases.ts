/** 一息で読める文節に分け、同じ駅名や注意文の音声を共有する。 */
export function platformPhrases(ja: string, en = ''): string[] {
  const parts = ja.startsWith('皆さま、まもなく、')
    ? ja.split(/(?<=番線[にを]、)|(?<=ホーム[にを]、)|(?<=まもなく、)(?![0-9]+番線|反対側)|(?<=。)(?=危険|この電車)/)
    : [ja];
  if (en) parts.push(...en.split(/(?<=NK\d{2}(?:-\d)?\.) /));
  return parts;
}
