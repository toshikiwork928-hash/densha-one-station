"""保存済みの鉄道運用Hub個別ページと南海の車号順を照合する。通信・スクリプト実行なし。

--list は資料のファイル名とURL、ディレクトリ指定は検査。--unit で1組に絞れる。
所属・記載順の照合に限る。特定日の走行、増結、営業復帰を証明する検査ではない。
"""
import argparse
import csv
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
import re

roster = Path(__file__).resolve().parents[2] / 'docs/fleet/units.csv'
lines = {'nankai': '本線系統', 'koya': '高野線・泉北線系統'}


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.descriptions = []

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == 'link' and data.get('rel') == 'canonical':
            self.canonical.append(data.get('href'))
        if tag == 'meta' and data.get('name') == 'description':
            self.descriptions.append(data.get('content'))


def identify(row):
    url, unit = row['source'], row['set']
    match = re.fullmatch(r'https://unyohub\.2pd\.jp/railroad_(nankai|koya)/formations/([0-9]+)F/', url)
    if not match or match[2]+'F' != unit:
        raise ValueError(f'{unit} 出典URLの編成を確認 {url}')
    date.fromisoformat(row['checkedJST'])
    return match[1], f'hub-{match[1]}-{match[2]}.html'


def verify(row, line, path):
    head = Head()
    head.feed(path.read_text(encoding='utf-8'))
    head.close()
    if head.canonical != [row['source']] or len(head.descriptions) != 1:
        raise ValueError(f'{path.name} 出典ページ・説明欄を確認')
    series = '7100' if row['slot'] == '7169' else row['slot']
    text = ' '.join((head.descriptions[0] or '').split())
    expected = f"南海 {lines[line]}で運用されている{series}系の編成 {row['set']} ( "
    if not text.startswith(expected):
        raise ValueError(f'{path.name} 所属・在籍表示・系列・編成を再確認')
    numbers = row['order'].split()
    ordered, end, _ = text[len(expected):].partition(' )')
    if not end or ordered != ' - '.join('C#'+n for n in numbers):
        raise ValueError(f'{path.name} 車号・記載順を再確認 {row["order"]}')
    return len(numbers)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('directory', type=Path, nargs='?')
    cli.add_argument('--list', action='store_true')
    cli.add_argument('--unit')
    opts = cli.parse_args()
    if opts.list == bool(opts.directory):
        cli.error('保存先フォルダーまたは --list を一方だけ指定')
    with roster.open(encoding='utf-8', newline='') as f:
        rows = [r for r in csv.DictReader(f) if r['operator']=='南海' and (not opts.unit or opts.unit==r['set'])]
    if not rows or len({r['set'] for r in rows}) != len(rows):
        cli.error('南海の編成名が未登録または重複')
    cars = 0
    for r in rows:
        line, filename = identify(r)
        if opts.list:
            print(filename, r['checkedJST'], r['source'], sep='\t')
        else:
            cars += verify(r, line, opts.directory/filename)
    if not opts.list:
        print(f'南海 {len(rows)}組 {cars}両。編成表の所属と車号順が一致')


if __name__ == '__main__':
    main()
