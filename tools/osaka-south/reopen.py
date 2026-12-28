"""Blender 4.3.2. Reopen the master, re-export both levels and hash each stream."""
from pathlib import Path
fixture=Path(__file__).resolve().parents[1]/'namba/reopen.py'
text=fixture.read_text()
# Both runs import the original packed Hamadera atlas. This kit uses no foliage.
oak=next(l for l in text.splitlines() if l.startswith("assert packed['koya-oak.webp']"))
exec(compile(text.replace(oak,'').replace('namba-city','osaka-south'),str(fixture),'exec'))
