"""Unmodified production build, real clock and real touch/keyboard events.

From the project root: QA_OUT=/tmp/qa QA_CACHE=/tmp/cc0 \
python3 tools/osaka-south/built.py release 393 [up]
Set NM_RELEASE_DIST to the baseline dist/ when running the control.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
fixture=Path(__file__).resolve().parents[1]/'namba/built.py'
sys.path.insert(0,str(fixture.parent))
text=fixture.read_text()
up=len(sys.argv)>3 and sys.argv[3]=='up'
route='izumisano-namba' if up else 'namba-izumisano'
first,second,last=('粉浜','岸里玉出','天下茶屋') if up else ('岸里玉出','粉浜','住吉大社')
def edit(before,after,n=1):
 global text
 assert text.count(before)==n,before
 text=text.replace(before,after)
edit("'namba-izumisano','southern','なんば','天下茶屋'",repr(route)+",'local',"+repr(first)+','+repr(last))
edit("'なんば'",repr(first))
edit("'新今宮'",repr(second),2)
edit('departed for Shin-Imamiya','departed for '+second)
edit("glob('namba-city*.gz')","glob('osaka-south*.gz')")
edit("name.startswith('namba-city')","name.startswith('osaka-south')")
exec(compile(text,str(fixture),'exec'))
