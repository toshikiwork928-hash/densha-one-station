"""Exercise the reusable coordinate checker with synthetic data and a photographed example."""
import csv
import io
import runpy
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

folder = Path(__file__).resolve().parent
script = folder / 'points.py'
compare = runpy.run_path(str(script))['compare']
sample = folder.parents[1] / '.agents/skills/densha-vehicle/templates/points.csv'


class MeasurementTests(unittest.TestCase):
    base = dict(car='test-1', view='sea', axis='x', feature='pane', source='test fixture',
                photo0=10, photo1=210, refL=30, refR=50,
                game0=40, game1=140, drawL=50, drawR=60, maxCentre=3, maxWidth=2)

    def test_scale_and_reverse(self):
        for row in [self.base, self.base | dict(photo0=210, photo1=10, drawL=120, drawR=130),
                    self.base | dict(game0=140, game1=40, drawL=120, drawR=130),
                    self.base | dict(photo0=210, photo1=10, game0=140, game1=40),
                    self.base | dict(axis='y', refR=30, drawR=50)]:
            self.assertEqual(compare(row), (0, 0, True))

    def test_centre_and_width_independently(self):
        self.assertEqual(compare(self.base | dict(drawL=52, drawR=64)), (3, 2, True))
        self.assertFalse(compare(self.base | dict(drawL=53.01, drawR=63.01))[2])
        self.assertFalse(compare(self.base | dict(drawL=48, drawR=62))[2])

    def test_invalid_bounds(self):
        for invalid in [dict(photo1=10), dict(game1=40), dict(refL=60), dict(drawR=49),
                        dict(refL=9), dict(drawR=141), dict(maxCentre=-1), dict(maxWidth='nan')]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                compare(self.base | invalid)

    def test_cli(self):
        def run(path):
            return subprocess.run([sys.executable, str(script), str(path)], check=False,
                                  capture_output=True, text=True)

        result = run(sample)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(list(csv.DictReader(io.StringIO(result.stdout)))), 6)
        with tempfile.TemporaryDirectory() as folder_name:
            path = Path(folder_name) / 'test.csv'
            for rows in [[], [self.base] * 2, [self.base | dict(source='')],
                         [self.base | dict(axis='z')], [self.base | dict(drawL=58)]]:
                with self.subTest(rows=rows):
                    with path.open('w', newline='') as f:
                        output = csv.DictWriter(f, fieldnames=self.base)
                        output.writeheader()
                        output.writerows(rows)
                    self.assertNotEqual(run(path).returncode, 0)


if __name__ == '__main__':
    unittest.main()
