"""Produce a repeatable section using the actual Ishizu wall, atlas, reeds and AO bake."""
from pathlib import Path
import sys
sys.argv.append('--shore')
ham=Path(__file__).resolve().parents[1]/'hamadera'
kit=(ham/'build.py').read_text()
exec(kit[:kit.index('def road(')])
exec(kit[kit.index('def shrub('):kit.index('def dwelling(')])
asset='senshu-bank'
# A straight eight metre template. Move it to the eastern side of the source
# frame to avoid Ishizu's western abutment return and its under-bridge gap.
profile=(ham/'shore.py').read_text()
profile=profile.replace("edges=json.loads(Path(__file__).with_name('shore.json').read_text())","edges=[[(6+2*j,0) for j in range(5)]]")
profile=profile.replace("zip((-1,1),edges)","zip((1,),edges)")
exec(profile.replace('def shore(', 'def riverbank('))
for fine in (False,True):
 riverbank(begin,local,face,box,shrub,fine)
exec(kit[kit.index('# Ray-baked'):kit.index('if not seats',kit.index('# Commit only'))])
