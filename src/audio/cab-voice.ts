import offsets from '../../assets/voice/mei-cab.json';
import { announcementRate, loadAnnouncementBank, waitForAnnouncement, type AnnouncementOffsets } from './announcement-bank';
import { cabPhrases } from './japanese-reading';

const clips: AnnouncementOffsets = offsets;

/** 構内放送の残響を通さず、車内チャイムと同じ音量バスに入れる。 */
export function createCabVoice(ac: BaseAudioContext, destination: AudioNode) {
  const bank = loadAnnouncementBank(new URL('../../assets/voice/mei-cab.mp3', import.meta.url));
  return (text: string, complete: (played: boolean) => void): (() => void) | undefined => {
    const keys = cabPhrases(text);
    if (!keys.length || keys.some(key => !Object.hasOwn(clips, key))) return;
    const sources = new Set<AudioBufferSourceNode>();
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
      sources.clear();
    };
    void waitForAnnouncement(bank).then(buffer => {
      if (cancelled) return;
      if (!buffer) { complete(false); return; }
      let at = ac.currentTime + .025;
      for (const [i, key] of keys.entries()) {
        const [from, length] = clips[key];
        const s = ac.createBufferSource();
        s.buffer = buffer;
        s.connect(destination);
        s.onended = () => {
          sources.delete(s);
          s.disconnect();
          if (!cancelled && i === keys.length - 1) complete(true);
        };
        s.start(at, from / announcementRate, length / announcementRate);
        sources.add(s);
        at += length / announcementRate + .08;
      }
    }).catch(() => {
      if (cancelled) return;
      cancel();
      complete(false);
    });
    return cancel;
  };
}
