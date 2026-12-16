/** 「まもなく、電車が…」だけは、定型文の続きまで一拍空ける。 */
export const SOON_TRAIN_PAUSE = .30;
export function soonTrainParts(text: string): [string, string] | undefined {
  const head = /^(?:皆さま|みなさま)、まもなく、(?=(?:[0-9０-９]+番のりば[にを]、)?電車が)/.exec(text)?.[0];
  return head ? [head, text.slice(head.length)] : undefined;
}

/** 一息で読める文節に分け、同じ駅名や注意文の音声を共有する。 */
export function platformPhrases(ja: string): string[] {
  if (ja.startsWith('ただいま到着の電車は、')) return ja.split(/(?<=。)(?=次は)/);
  const split = soonTrainParts(ja);
  // 読みが同じ既存の導入音声を共有。注意文も従来どおり別の文節にする。
  if (split) return ['皆さま、まもなく、', ...split[1].split(/(?<=。)(?=危険|この電車)/)];
  return ja.startsWith('皆さま、まもなく、')
    ? ja.split(/(?<=番線[にを]、)|(?<=ホーム[にを]、)|(?<=まもなく、)(?![0-9]+番線|反対側)|(?<=。)(?=危険|この電車)/)
    : [ja];
}
