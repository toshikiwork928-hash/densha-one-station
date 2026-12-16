export const announcementRate = 22050;
export type AnnouncementOffsets = Record<string, number[]>;

/** 音声バンクは生成時のサンプル周波数で保持する（再生時は出力機器に合わせる）。 */
export function loadAnnouncementBank(url: URL): Promise<AudioBuffer | null> {
  return fetch(url).then(async response => {
    if (!response.ok) throw new Error('放送音声を取得できません。');
    const decoder = new OfflineAudioContext(1, 1, announcementRate);
    return decoder.decodeAudioData(await response.arrayBuffer());
  }).catch(() => null);
}

/** 読み込みが間に合わないときも、次の言語や発車をブロックしない。 */
export async function waitForAnnouncement(bank: Promise<AudioBuffer | null>): Promise<AudioBuffer | null> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([bank, new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), 1200); })]);
  } finally {
    clearTimeout(timeout);
  }
}
