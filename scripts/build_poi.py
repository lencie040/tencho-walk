#!/usr/bin/env python3
"""OpenStreetMap の日本データから、駅・モール・公園の軽いJSONを作る。

使い方: build_poi.py 入力.geojsonseq 出力フォルダ
入力は osmium export --add-unique-id=type_id -f geojsonseq の結果（.github/workflows/poi.yml を参照）。

出力:
  index.json      件数・更新日・チャンク一覧
  c/{x}_{y}.json  ズーム11のタイルごとの地点（ゲームが近くの分だけ読む）
  pref/{code}.json 都道府県ごとの駅とモール（スタンプ帳用）
"""
import datetime
import json
import math
import re
import shutil
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ZOOM = 11
PREFS = ('北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 '
         '新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 '
         '奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 '
         '熊本県 大分県 宮崎県 鹿児島県 沖縄県').split()
# これより少なければ元データか抽出の失敗とみなし、今あるデータを上書きしない
MINIMUM = {'s': 7000, 'm': 1200, 'p': 70000}

CHAIN = re.compile(r'^(イオン(?!シネマ|薬局|銀行|ペット|バイク|サイクル|リカー|コーヒー|化粧品|クリニック|保険|ラウンジ|エンジン)'
                   r'|AEON|そよら|イトーヨーカドー|アリオ|Ario|ゆめタウン|アピタ|フジグラン|アル・プラザ|アルプラザ|イズミヤ)')
MALL_NAME = re.compile(r'イオンモール|イオンタウン|イオンスタイル|イオンレイクタウン|ららぽーと|^アリオ|イトーヨーカドー|'
                       r'ショッピングモール|ショッピングセンター|ショッピングパーク|アウトレット')
NOT_MALL = re.compile(r'^旧|閉店|閉鎖|商店街|駐車|駐輪|立体P|パーキング|バス|行き|前$|入口|出口|交差点|跡地|建設|予定|倉庫|事務所|店員')
# 駅として登録されているが、寺や園内の乗り物・案内板など、電車の駅ではないもの
NOT_STATION = re.compile(r'^(駐車場|寺務所|本堂|山頂|冒険ステーション|First floor|HAGA FOREST STATION|旧出雲広瀬)$|(のりば|乗り場)$|^坑(外|道)|交通遊園')
# shop=mall / department_store と登録されていても、モールとは呼びにくい店
SMALL_SHOP = re.compile(r'無印良品|ダイソー|セリア|キャンドゥ|ロフト|LOFT|ドン・?キホーテ|ドンキ|ニトリ|トライアル|ラ・ムー|ニシムタ|ナフコ|ホームセンター|リサイクル|'
                        r'Duty Free|免税|しまむら|ユニクロ|UNIQLO|コーナン|カインズ|コメリ|ハードオフ|ブックオフ|セカンドストリート|業務スーパー|道の駅|'
                        r'まいばすけっと|マックスバリュ|ザ・ビッグ|イオンリカー|イオンバイク')
PARK_NAME = re.compile(r'公園|遊園|庭園|緑地|広場')


def norm(s):
    return re.sub(r'[\s・\-ー()（）「」]', '', unicodedata.normalize('NFKC', s or '')).lower()


def metres(a, b):
    kx = 111320 * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110950)


def tile(lon, lat):
    n = 1 << ZOOM
    r = math.radians(lat)
    return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * n)


def b36(n):
    digits, out = '0123456789abcdefghijklmnopqrstuvwxyz', ''
    while True:
        n, r = divmod(n, 36)
        out = digits[r] + out
        if not n:
            return out


def classify(t):
    """地点の種類: s=駅 m=モール p=公園。関係ないものは None。"""
    name = t.get('name:ja') or t.get('name') or ''
    if t.get('railway') in ('station', 'halt', 'tram_stop'):
        freight = t.get('station') == 'freight' or t.get('railway:traffic_mode') == 'freight' or '貨物' in name
        gone = any(t.get(k) in ('yes', 'only') for k in ('disused', 'abandoned')) or t.get('usage') == 'tourism'
        if not name or freight or gone or '信号場' in name or '信号所' in name or NOT_STATION.search(name.strip()):
            return None
        return 's'
    if t.get('leisure') in ('park', 'garden', 'playground'):
        if t.get('access') in ('private', 'no'):
            return None
        if t['leisure'] == 'park' or PARK_NAME.search(name):
            return 'p'
        return None
    if name and not NOT_MALL.search(name) and not SMALL_SHOP.search(name) and not any(k in t for k in ('highway', 'public_transport', 'amenity', 'office')):
        shop = t.get('shop')
        if shop in ('mall', 'department_store'):
            return 'm'
        if shop in ('supermarket', 'general', 'yes') and (CHAIN.search(name) or CHAIN.search(t.get('brand', ''))):
            return 'm'
        if MALL_NAME.search(name) and (t.get('landuse') == 'retail' or 'building' in t) and not shop:
            return 'm'
    return None


def station_name(t):
    name = (t.get('name:ja') or t.get('name')).strip()
    name = re.split(r'[;；]', name)[0].strip()
    # 「押上〈スカイツリー前〉」「人形町 (都営地下鉄浅草線)」は、となりの同名駅とまとめられるよう駅名だけにする
    name = re.sub(r'\s*(〈[^〉]*〉|[（(][^）)]*線[^）)]*[）)])$', '', name).strip() or name
    return name[:-1] if len(name) > 2 and name.endswith('駅') else name


def mall_name(t):
    name = (t.get('name:ja') or t.get('name')).strip()
    branch = (t.get('branch:ja') or t.get('branch') or '').strip()
    return f'{name} {branch}' if branch and norm(branch) not in norm(name) and norm(re.sub('店$', '', branch)) not in norm(name) else name


def tell_apart(malls, stations):
    """「イオンモール」のように名前だけでは区別できない所に、最寄り駅を付ける。"""
    count = defaultdict(int)
    for m in malls:
        count[m['key']] += 1
    for m in malls:
        if count[m['key']] > 1:
            d, near = min(((metres(m['pos'], s['pos']), s['name']) for s in stations if abs(s['pos'][1] - m['pos'][1]) < 0.06), default=(9e9, ''))
            if d < 6000:
                m['name'] = f"{m['name']}（{near}駅{'前' if d < 400 else '近く'}）"


def cluster(items, same, reach):
    """近くにある同じ場所を1つにまとめる（乗り換え駅やホームごとの登録など）。"""
    cell, groups, grid = reach / 90000, [], defaultdict(list)
    for it in items:
        gx, gy = int(it['pos'][0] / cell), int(it['pos'][1] / cell)
        hit = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for g in grid[gx + dx, gy + dy]:
                    if same(g[0], it) and metres(g[0]['pos'], it['pos']) <= reach:
                        hit = g
                        break
        if hit is None:
            hit = []
            groups.append(hit)
            grid[gx, gy].append(hit)
        hit.append(it)
    return groups


def merge_stations(items):
    items.sort(key=lambda i: (i['tags'].get('railway') == 'tram_stop', i['osm']))
    out = []
    for g in cluster(items, lambda a, b: a['key'] == b['key'], 450):
        lines = set()
        for i in g:
            for k in ('operator', 'network', 'line'):
                lines.update(x.strip() for x in re.split(r'[;；,]', i['tags'].get(k, '')) if x.strip())
        n = len(g)
        x = sum(i['pos'][0] for i in g) / n
        y = sum(i['pos'][1] for i in g) / n
        ops = {i['tags'].get('operator', '') for i in g}
        size = min(5, max(1, len(ops) + (1 if n > 3 else 0)))
        if all(i['tags'].get('railway') == 'tram_stop' for i in g):
            size = 1
        out.append({**g[0], 'osm': min(i['osm'] for i in g), 'pos': (x, y), 'size': size})
    return out


def merge_malls(items):
    big = lambda n: bool(re.search(r'モール|タウン|ららぽーと|^アリオ|アウトレット|そよら', n))
    items.sort(key=lambda i: (not big(i['name']), -i['area'], i['osm']))

    def same(a, b):
        ka, kb = a['key'], b['key']
        if ka == kb or ka in kb or kb in ka:
            return True
        fam = lambda n: 'aeon' if re.match(r'イオン|AEON', n) else 'iy' if re.match(r'アリオ|Ario|イトーヨーカドー', n) else n
        return fam(a['name']) == fam(b['name'])

    out = []
    for g in cluster(items, same, 350):
        area = max(i['area'] for i in g)
        size = 5 if area > 60000 else 4 if area > 25000 else 3 if area > 8000 else 2
        out.append({**g[0], 'size': size})
    return out


def merge_parks(items):
    items.sort(key=lambda i: (-i['area'], i['osm']))
    out = []
    named = [i for i in items if i['name']]
    for g in cluster(named, lambda a, b: a['key'] == b['key'], 250):
        out.append(g[0])
    out += [i for i in items if not i['name']]
    for i in out:
        i['size'] = 4 if i['area'] > 100000 else 3 if i['area'] > 20000 else 2 if i['area'] > 2500 else 1
    return out


def keep_ids(kind, items, old):
    """前の月のデータと名前・場所が同じなら同じIDを使い続ける（占領や制覇の記録が消えないように）。"""
    used = set()
    for it in items:
        best = None
        for oid, pos in old.get((kind, norm(it['name'])), []):
            d = metres(pos, it['pos'])
            if oid not in used and d < 800 and (best is None or d < best[0]):
                best = (d, oid)
        it['id'] = best[1] if best else None
        if best:
            used.add(best[1])
    for it in items:
        if it['id'] is None:
            base = kind + b36(it['osm'])
            nid, n = base, 0
            while nid in used:
                n += 1
                nid = f'{base}-{n}'
            it['id'] = nid
            used.add(nid)


def load_old(out):
    old = defaultdict(list)
    for f in (out / 'pref').glob('*.json') if (out / 'pref').exists() else []:
        for kind, rows in json.loads(f.read_text('utf-8')).items():
            for r in rows:
                old[kind, norm(r[3])].append((r[0], (r[1] / 1e5, r[2] / 1e5)))
    return old


def main(src, out):
    from shapely.geometry import Point, shape
    from shapely.strtree import STRtree

    found, borders = defaultdict(dict), []
    with open(src, encoding='utf-8') as fh:
        for line in fh:
            line = line.strip('\x1e\n ')
            if not line:
                continue
            f = json.loads(line)
            t = f['properties']
            if t.get('boundary') == 'administrative' and t.get('admin_level') == '4' and 'Polygon' in f['geometry']['type']:
                name = t.get('name:ja') or t.get('name')
                if name in PREFS:
                    borders.append((PREFS.index(name) + 1, shape(f['geometry'])))
                continue
            kind = classify(t)
            if not kind:
                continue
            raw = str(f['id'])
            num = int(raw[1:])
            # a… は面。元がウェイなら番号の2倍、リレーションなら2倍+1
            osm = num if raw[0] == 'n' else (num // 2 if raw[0] == 'a' else num)
            g = shape(f['geometry'])
            area = 0
            if 'Polygon' in g.geom_type:
                lat = g.centroid.y
                area = g.area * 111320 * 110950 * math.cos(math.radians(lat))
                c = g.centroid if g.contains(g.centroid) else g.representative_point()
            else:
                c = g.centroid
            name = station_name(t) if kind == 's' else mall_name(t) if kind == 'm' else (t.get('name:ja') or t.get('name') or '').strip()
            key = ('n' if raw[0] == 'n' else 'r' if raw[0] == 'a' and num % 2 else 'w', osm)
            prev = found[kind].get(key)
            if prev and prev['area'] >= area:
                continue
            found[kind][key] = {'osm': osm, 'pos': (c.x, c.y), 'name': name[:40], 'key': norm(name), 'area': area, 'tags': t}

    # 境界は誰でも編集できるので、月によって1つ壊れていることがある。
    # 1県だけなら「どの県にも入らない地点」がその県だとわかる
    missing = sorted(set(range(1, 48)) - {b[0] for b in borders})
    if missing:
        print('境界が読めない都道府県:', '、'.join(PREFS[i - 1] for i in missing))
    if len(missing) > 1:
        sys.exit('都道府県の境界が足りないため中止します')

    pois = {
        's': merge_stations(list(found['s'].values())),
        'm': merge_malls(list(found['m'].values())),
        'p': merge_parks(list(found['p'].values())),
    }
    tell_apart(pois['m'], pois['s'])
    print({k: len(v) for k, v in pois.items()})
    for k, n in MINIMUM.items():
        if len(pois[k]) < n:
            sys.exit(f'{k} が少なすぎます: {len(pois[k])} < {n}')

    tree = STRtree([b[1] for b in borders])
    old = load_old(out)
    chunks = defaultdict(lambda: {'s': [], 'm': [], 'p': []})
    prefs = {i + 1: {'s': [], 'm': [], 'p': 0} for i in range(47)}
    for kind, items in pois.items():
        if kind == 'p':
            seen = set()
            for i in items:
                i['id'] = 'p' + b36(i['osm'])
                while i['id'] in seen:
                    i['id'] += 'r'
                seen.add(i['id'])
        else:
            keep_ids(kind, items, old)
        for i in items:
            p = Point(i['pos'])
            inside = [borders[k][0] for k in tree.query(p, predicate='intersects')]
            i['pref'] = inside[0] if inside else missing[0] if missing else borders[tree.nearest(p)][0]
            lon, lat = round(i['pos'][0] * 1e5), round(i['pos'][1] * 1e5)
            x, y = tile(*i['pos'])
            chunks[f'{x}_{y}'][kind].append([i['id'], lon, lat, i['name'], i['pref'], i['size']])
            if kind == 'p':
                prefs[i['pref']]['p'] += 1
            else:
                prefs[i['pref']][kind].append([i['id'], lon, lat, i['name'], i['size']])

    empty = [n for i, n in enumerate(PREFS) if len(prefs[i + 1]['s']) < 5 or prefs[i + 1]['p'] < 100]
    if empty:
        sys.exit(f"地点が少なすぎる都道府県があります: {'、'.join(empty)}")
    for d in ('c', 'pref'):
        shutil.rmtree(out / d, ignore_errors=True)
        (out / d).mkdir(parents=True)
    dump = lambda p, o: p.write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    for k, v in chunks.items():
        for rows in v.values():
            rows.sort()
        dump(out / 'c' / f'{k}.json', v)
    for code, v in prefs.items():
        dump(out / 'pref' / f'{code}.json', {k: sorted(v[k]) for k in ('s', 'm')})
    dump(out / 'index.json', {
        'date': datetime.date.today().isoformat(), 'zoom': ZOOM,
        'total': {k: len(v) for k, v in pois.items()},
        'prefs': [[n, len(prefs[i + 1]['s']), len(prefs[i + 1]['m']), prefs[i + 1]['p']] for i, n in enumerate(PREFS)],
        'chunks': sorted(chunks),
    })
    print('チャンク', len(chunks), '県ごと', [(n, len(prefs[i + 1]['s']), len(prefs[i + 1]['m']), prefs[i + 1]['p']) for i, n in enumerate(PREFS)])


if __name__ == '__main__':
    main(sys.argv[1], Path(sys.argv[2]))
