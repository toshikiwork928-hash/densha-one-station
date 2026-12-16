#!/usr/bin/env python3
"""Render Japanese PA assets locally with pyopenjtalk-plus 0.4.1.post10 (Mei) and FFmpeg.

The two inputs from Node are described in docs/mei-announcements.md.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path
import wave

import numpy as np
import pyopenjtalk as jtalk

RATE = 22050

def render(text):
    pcm, native_rate = jtalk.tts(text, speed=1.10)
    sample = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f64le", "-ar", str(native_rate), "-ac", "1", "-i", "-",
         "-ar", str(RATE), "-f", "f64le", "-"],
        input=pcm.astype("<f8").tobytes(), capture_output=True, check=True
    ).stdout
    x = np.frombuffer(sample, dtype="<f8").copy()
    audible = np.flatnonzero(np.abs(x) > 85)
    if not len(audible):
        raise RuntimeError(f"Silent phrase: {text}")
    x = x[max(0, audible[0] - 1764):min(len(x), audible[-1] + 2646)]
    scale = min(27600 / np.max(np.abs(x)), (32768 * 10 ** (-18 / 20)) / np.sqrt(np.mean(x * x)))
    x *= scale
    x[:112] *= np.linspace(0, 1, 112)
    x[-112:] *= np.linspace(1, 0, 112)
    return x.astype("<i2")

phrases = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
directory = Path("assets/voice")
directory.mkdir(parents=True, exist_ok=True)
supplement = "--supplement" in sys.argv[2:]
with tempfile.TemporaryDirectory(prefix="nankai-mei-") as temp:
    for channel, clips in phrases.items():
        if channel not in {"cab", "platform"}:
            raise RuntimeError(channel)
        if supplement:
            existing = json.loads((directory / f"mei-{channel}.json").read_text(encoding="utf-8"))
            clips = [x for x in clips if x["key"] not in existing]
        print(f"Rendering {channel}: {len(clips)} phrases", flush=True)
        offsets, cursor = {}, 0
        wav = Path(temp) / f"{channel}.wav"
        with wave.open(str(wav), "wb") as f:
            f.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            for entry in clips:
                pcm = render(entry["text"])
                offsets[entry["key"]] = [cursor, len(pcm)]
                f.writeframes(pcm.tobytes())
                f.writeframes(bytes(8820))
                cursor += len(pcm) + 4410
        stem = directory / (f"mei-{channel}" + ("-extra" if supplement else ""))
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-map_metadata", "-1", "-b:a", "32k",
             str(stem.with_suffix(".mp3"))], check=True
        )
        stem.with_suffix(".json").write_text(json.dumps(offsets, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"{channel}: {len(offsets)} clips; {cursor/RATE:.1f}s; {stem.with_suffix('.mp3').stat().st_size:,} bytes", flush=True)
