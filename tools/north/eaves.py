"""Reproduce the additional under-canopy comparisons in the same inspector."""
import runpy,sys
from pathlib import Path
sys.argv.append('--stations')
runpy.run_path(str(Path(__file__).with_name('river.py')),run_name='__main__')
