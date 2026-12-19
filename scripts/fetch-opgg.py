# -*- coding: utf-8 -*-
"""
抓取 OP.GG 英雄数据（全球 · 翡翠及以上段位）并生成 assets/js/data/meta.js
数据内容：分路排名/梯度/胜率/登场率/禁用率、符文、召唤师技能、技能加点、出门装/鞋子/核心三件套/第四件、克制与被克制对位。
用法：python scripts/fetch-opgg.py
"""
import os, re, json, time, random, sys
from concurrent.futures import ThreadPoolExecutor, as_completed
import urllib.request

from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'js', 'data', 'meta.js')
CHAMPS_JS = os.path.join(ROOT, 'assets', 'js', 'data', 'champions.js')
CACHE = os.path.join(os.environ.get('TEMP') or os.environ.get('TMP') or '/tmp', 'opgg_cache')
os.makedirs(CACHE, exist_ok=True)

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
REGION = 'global'
TIER = 'emerald_plus'
# 每次运行自动从 Data Dragon 取最新版本号；抓不到时才退回上次已知版本
PATCH = '16.24'
DD = '16.24.1'
CACHE_TAG = PATCH
POSITIONS = [('top', 'top'), ('jungle', 'jungle'), ('mid', 'mid'), ('adc', 'bot'), ('support', 'support')]

STAT_SHARDS = {
    '5001': '生命值成长', '5002': '护甲', '5003': '魔抗', '5005': '攻击速度', '5007': '技能急速',
    '5008': '自适应之力', '5010': '移动速度', '5011': '生命值', '5013': '韧性与减速抗性',
}


def detect_versions():
    """从 Data Dragon 读取最新游戏版本，保证物品/符文中文名与版本号跟游戏同步。"""
    global DD, PATCH, CACHE_TAG
    try:
        req = urllib.request.Request('https://ddragon.leagueoflegends.com/api/versions.json',
                                     headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=25) as r:
            versions = json.loads(r.read().decode('utf-8'))
        latest = str(versions[0])
        parts = latest.split('.')
        if len(parts) >= 2:
            DD = latest
            PATCH = parts[0] + '.' + parts[1]
            CACHE_TAG = PATCH
            print(f'[version] ddragon {DD} / patch {PATCH}', flush=True)
            return
    except Exception as e:
        print(f'[version] 读取 Data Dragon 版本失败，沿用 {DD}：{e}', flush=True)
    CACHE_TAG = PATCH


def http_get(url, cache_name=None, tries=3):
    if cache_name:
        fp = os.path.join(CACHE, CACHE_TAG + '_' + cache_name)
        if os.path.exists(fp) and os.path.getsize(fp) > 20000:
            return open(fp, encoding='utf-8', errors='ignore').read()
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9'})
            with urllib.request.urlopen(req, timeout=35) as r:
                data = r.read().decode('utf-8', errors='ignore')
            if cache_name:
                with open(fp, 'w', encoding='utf-8') as f:
                    f.write(data)
            return data
        except Exception as e:
            last = e
            time.sleep(1.2 * (i + 1) + random.random())
    raise last


def pct(s):
    m = re.search(r'([\d.]+)%', s or '')
    return round(float(m.group(1)) / 100.0, 4) if m else None


def num(s):
    m = re.search(r'([\d,]+)', s or '')
    return int(m.group(1).replace(',', '')) if m else None


def load_ddragon():
    items = json.loads(http_get(f'https://ddragon.leagueoflegends.com/cdn/{DD}/data/zh_CN/item.json', 'dd_items.json'))
    summs = json.loads(http_get(f'https://ddragon.leagueoflegends.com/cdn/{DD}/data/zh_CN/summoner.json', 'dd_summs.json'))
    runes = json.loads(http_get(f'https://ddragon.leagueoflegends.com/cdn/{DD}/data/zh_CN/runesReforged.json', 'dd_runes.json'))
    item_map = {k: v.get('name', k) for k, v in items.get('data', {}).items()}
    spell_map = {v.get('id', k): v.get('name', k) for k, v in summs.get('data', {}).items()}
    rune_map, style_map = {}, {}
    for tree in runes:
        style_map[str(tree['id'])] = {'n': tree.get('name', ''), 'i': tree.get('icon', '')}
        for sl in tree.get('slots', []):
            for r in sl.get('runes', []):
                rune_map[str(r['id'])] = {'n': r.get('name', ''), 'i': r.get('icon', '')}
    return {'items': item_map, 'spells': spell_map, 'runes': rune_map, 'styles': style_map, 'shards': STAT_SHARDS}


def load_champion_ids():
    txt = open(CHAMPS_JS, encoding='utf-8').read()
    return set(re.findall(r'\{"id":"([A-Za-z0-9]+)","key":\d+', txt))


TIER_BY_FILL = {'currentColor': 0, '#0093FF': 1, '#00BBA3': 2, '#FFB900': 3, '#9AA4AF': 4, '#A88A67': 5}


def parse_meta(pos_key, valid_ids):
    url = f'https://op.gg/lol/champions?region={REGION}&tier={TIER}&position={pos_key}'
    html = http_get(url, f'meta_{pos_key}.html')
    soup = BeautifulSoup(html, 'lxml')
    tbl = None
    for t in soup.find_all('table'):
        if t.find('a', href=re.compile(r'/build/')):
            tbl = t
            break
    rows = []
    if not tbl:
        print('[warn] no meta table for', pos_key)
        return rows
    for tr in tbl.find_all('tr'):
        a = tr.find('a', href=re.compile(r'/champions/[^/]+/build/'))
        if not a:
            continue
        href = a.get('href', '')
        m = re.search(r'/champions/([^/]+)/build/([^?]+)', href)
        if not m:
            continue
        slug, opgg_pos = m.group(1), m.group(2)
        img = tr.find('img', src=re.compile(r'/champion/'))
        cid_m = re.search(r'/champion/([A-Za-z0-9]+)\.png', img.get('src', '') if img else '')
        cid = cid_m.group(1) if cid_m else None
        if not cid:
            continue
        cells = tr.find_all('td', recursive=False)
        if len(cells) < 7:
            continue
        rank_txt = cells[0].get_text(' ', strip=True).split()
        rank = int(rank_txt[0]) if rank_txt and rank_txt[0].isdigit() else None
        tier = None
        svg = cells[2].find('svg')
        if svg:
            ps = svg.find_all('path')
            if ps:
                tier = TIER_BY_FILL.get(ps[0].get('fill', ''), None)
        win = pct(cells[4].get_text(' ', strip=True))
        pick = pct(cells[5].get_text(' ', strip=True))
        ban = pct(cells[6].get_text(' ', strip=True))
        rows.append({'id': cid, 'slug': slug, 'opgg_pos': opgg_pos, 'our_pos': pos_key, 'rank': rank,
                     'tier': tier if tier is not None else 3, 'win': win, 'pick': pick, 'ban': ban,
                     'known': cid in valid_ids})
    return rows


def parse_flight_rune(html):
    parts = re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html)
    flight = ''.join(json.loads(x) for x in parts)
    lines = [l for l in flight.split('\n') if re.match(r'^\d+:', l)]
    for ln in lines:
        if '"rune_pages"' not in ln or '"single_rune_builds"' not in ln:
            continue
        try:
            j = json.loads(ln[ln.index(':') + 1:])
        except Exception:
            continue

        def find(n):
            if isinstance(n, dict):
                if 'rune_pages' in n and 'single_rune_builds' in n and isinstance(n.get('rune_pages'), list):
                    return n
                for v in n.values():
                    r = find(v)
                    if r is not None:
                        return r
            elif isinstance(n, list):
                for v in n:
                    r = find(v)
                    if r is not None:
                        return r
            return None
        d = find(j)
        if not d or not d.get('rune_pages'):
            continue
        rp = d['rune_pages'][0]
        ids = (rp.get('importClientData') or {}).get('selectedPerkIds') or []
        return {
            'ps': (rp.get('primary_perk_style') or {}).get('id'),
            'k': (rp.get('primary_rune') or {}).get('id'),
            'ss': (rp.get('perk_sub_style') or {}).get('id'),
            'ids': ids,
            'pick': round(float(rp.get('pick_rate') or 0), 4),
            'win': round(float(rp.get('win_rate') or 0), 4),
        }
    return None


def parse_sums_row(tr, spell_map):
    ids = []
    for im in tr.find_all('img'):
        m = re.search(r'/spell/([A-Za-z0-9]+)\.png', im.get('src', ''))
        if m and (im.get('alt') in spell_map or m.group(1) in spell_map):
            ids.append(m.group(1) if m.group(1) in spell_map else im.get('alt'))
    txt = tr.get_text(' ', strip=True)
    ps = re.findall(r'([\d.]+)%', txt)
    games = num(txt)
    if not ids:
        return None
    return {'s': ids[:2], 'pick': round(float(ps[0]) / 100, 4) if len(ps) > 0 else None,
            'win': round(float(ps[1]) / 100, 4) if len(ps) > 1 else None, 'games': games}


def parse_item_row(tr):
    ids = []
    for im in tr.find_all('img'):
        m = re.search(r'/item/(\d+)\.png', im.get('src', ''))
        if m and m.group(1) not in ids:
            ids.append(m.group(1))
    txt = tr.get_text(' ', strip=True)
    ps = re.findall(r'([\d.]+)%', txt)
    if not ids:
        return None
    return {'ids': ids, 'pick': round(float(ps[0]) / 100, 4) if len(ps) > 0 else None,
            'win': round(float(ps[1]) / 100, 4) if len(ps) > 1 else None, 'games': num(txt)}


def parse_skill_row(tr):
    cells = tr.find_all('td')
    seq = []
    rest = []
    for c in cells:
        t = c.get_text(' ', strip=True)
        if t in ('Q', 'W', 'E', 'R'):
            seq.append(t)
        else:
            rest.append(t)
    txt = ' '.join(rest)
    ps = re.findall(r'([\d.]+)%', txt)
    if len(seq) < 9:
        # fallback: scan raw text tokens
        toks = re.findall(r'\b[QWER]\b', tr.get_text(' ', strip=True))
        seq = toks[:18]
    if not seq:
        return None
    counts = {}
    for i, s in enumerate(seq):
        counts.setdefault(s, []).append(i)
    order = sorted([s for s in 'QWE' if s in counts], key=lambda s: (counts[s][4] if len(counts[s]) > 4 else 99, counts[s][0]))
    max_order = ' > '.join(order)
    return {'seq': ''.join(seq[:18]), 'max': max_order, 'first3': ''.join(seq[:3]),
            'pick': round(float(ps[0]) / 100, 4) if ps else None,
            'win': round(float(ps[1]) / 100, 4) if len(ps) > 1 else None}


def parse_build_page(html, pos_key):
    soup = BeautifulSoup(html, 'lxml')
    out = {}
    # spells
    spell_tables = [t for t in soup.find_all('table') if 'SummonerSpells' in (t.find('caption').get_text(' ', strip=True) if t.find('caption') else '')]
    spells = []
    if spell_tables:
        for tr in spell_tables[0].find_all('tr'):
            keys = []
            for im in tr.find_all('img'):
                sm = re.search(r'/spell/([A-Za-z0-9]+)\.png', im.get('src', ''))
                if sm and sm.group(1) not in keys:
                    keys.append(sm.group(1))
            if not keys:
                continue
            txt = tr.get_text(' ', strip=True)
            ps = re.findall(r'([\d.]+)%', txt)
            if len(ps) >= 2:
                spells.append({'s': keys[:2], 'pick': round(float(ps[0]) / 100, 4), 'win': round(float(ps[1]) / 100, 4)})
    if spells:
        out['spells'] = spells[:2]
    # skills
    for t in soup.find_all('table'):
        cap = t.find('caption').get_text(' ', strip=True) if t.find('caption') else ''
        if 'SkillOrder' in cap:
            for tr in t.find_all('tr'):
                row = parse_skill_row(tr)
                if row:
                    out['skill'] = row
                    break
            break
    # items
    for t in soup.find_all('table'):
        cap = t.find('caption').get_text(' ', strip=True) if t.find('caption') else ''
        if not cap:
            # caption may be inside first cell text for Items Table/ Boots Table
            first = t.find('tr')
            cap = first.get_text(' ', strip=True) if first and len(t.find_all('tr')) <= 8 else cap
        if 'Items Table' in cap and 'Depth' not in cap and 'starter' not in out:
            rows = [parse_item_row(tr) for tr in t.find_all('tr')]
            rows = [r for r in rows if r]
            if rows:
                out['starter'] = rows[0]
                if len(rows) > 1:
                    out['starterAlt'] = rows[1]
        elif 'Boots Table' in cap and 'boots' not in out:
            rows = [parse_item_row(tr) for tr in t.find_all('tr')]
            rows = [r for r in rows if r]
            if rows:
                out['boots'] = rows[0]
                if len(rows) > 1:
                    out['bootsAlt'] = rows[1]
        elif 'Builds Table' in cap and 'core' not in out:
            rows = [parse_item_row(tr) for tr in t.find_all('tr')]
            rows = [r for r in rows if r and len(r['ids']) >= 2]
            if rows:
                out['core'] = rows[:2]
        elif 'Depth 4' in cap and 'fourth' not in out:
            rows = [parse_item_row(tr) for tr in t.find_all('tr')]
            rows = [r for r in rows if r]
            if rows:
                out['fourth'] = [r['ids'][0] for r in rows[:3] if r['ids']]
    # counters
    weak, strong = [], []
    seen = set()
    for a in soup.find_all('a', href=re.compile(r'/counters/.*target_champion=')):
        href = a.get('href', '')
        tm = re.search(r'target_champion=([a-z0-9]+)', href)
        im = a.find('img')
        if not im:
            continue
        im_src = im.get('src', '')
        cm = re.search(r'/champion/([A-Za-z0-9]+)\.png', im_src)
        cid = cm.group(1) if cm else (im.get('alt') or '').replace(' ', '')
        p = pct(a.get_text(' ', strip=True))
        g = num(a.get_text(' ', strip=True))
        if not cid or p is None or cid in seen:
            continue
        seen.add(cid)
        item = {'id': cid, 'win': p, 'games': g}
        if p < 0.5:
            weak.append(item)
        else:
            strong.append(item)
    weak.sort(key=lambda x: x['win'])
    strong.sort(key=lambda x: -x['win'])
    if weak:
        out['weak'] = weak[:6]
    if strong:
        out['strong'] = strong[:6]
    return out


def parse_synergy(html, partner_pos_word):
    soup = BeautifulSoup(html, 'lxml')
    for tb in soup.find_all('table'):
        cap = tb.find('caption').get_text(' ', strip=True) if tb.find('caption') else ''
        if cap.startswith('Synergies') and partner_pos_word in cap:
            out = []
            for tr in tb.find_all('tr'):
                im = tr.find('img', src=re.compile(r'/champion/'))
                if not im:
                    continue
                cm = re.search(r'/champion/([A-Za-z0-9]+)\.png', im.get('src', ''))
                txt = tr.get_text(' | ', strip=True)
                ps = re.findall(r'([\d.]+)%', txt)
                gm = re.search(r'%\s*\|?\s*([\d,]+)', txt)
                if cm and len(ps) >= 2:
                    out.append({'id': cm.group(1), 'share': round(float(ps[0]) / 100, 4),
                                'games': int(gm.group(1).replace(',', '')) if gm else None,
                                'win': round(float(ps[1]) / 100, 4)})
            return out
    return []


def fetch_synergy(cid, pos_key, slug):
    if pos_key == 'adc':
        url = f'https://op.gg/lol/champions/{slug}/synergies/adc?region={REGION}&tier={TIER}'
        cache_name = f'synergy_{slug}_adc.html'
        partner_word, role = 'Support', 'support'
    else:
        url = f'https://op.gg/lol/champions/{slug}/synergies/support?region={REGION}&tier={TIER}'
        cache_name = f'synergy_{slug}_support.html'
        partner_word, role = 'Bottom', 'adc'
    try:
        html = http_get(url, cache_name)
        lst = parse_synergy(html, partner_word)
        return cid, pos_key, ({'role': role, 'with': lst[:10]} if lst else None), None
    except Exception as e:
        return cid, pos_key, None, str(e)


def fetch_one(row):
    url = f'https://op.gg/lol/champions/{row["slug"]}/build/{row["opgg_pos"]}?region={REGION}&tier={TIER}'
    cache_name = f'build_{row["slug"]}_{row["opgg_pos"]}.html'
    try:
        html = http_get(url, cache_name)
        data = parse_build_page(html, row['our_pos'])
        data['rune'] = parse_flight_rune(html)
        return row, data, None
    except Exception as e:
        return row, None, str(e)


def main():
    detect_versions()
    dd = load_ddragon()
    valid_ids = load_champion_ids()
    print(f'[ddragon] items {len(dd["items"])} spells {len(dd["spells"])} runes {len(dd["runes"])} styles {len(dd["styles"])} | 本站英雄 {len(valid_ids)}')
    all_rows = []
    for pos_key, _ in POSITIONS:
        rows = parse_meta(pos_key, valid_ids)
        print(f'[meta] {pos_key}: {len(rows)} rows, known {sum(1 for r in rows if r["known"])}')
        all_rows.extend([r for r in rows if r['known']])
    # dedupe
    uniq = {}
    for r in all_rows:
        uniq[(r['id'], r['our_pos'])] = r
    all_rows = list(uniq.values())
    print(f'[total] {len(all_rows)} champion-position pages to fetch')
    result = {}
    done = 0
    fails = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch_one, r) for r in all_rows]
        for fut in as_completed(futs):
            row, data, err = fut.result()
            done += 1
            if err:
                fails.append((row['id'], row['our_pos'], err))
            else:
                entry = {
                    'pos': row['opgg_pos'], 'rank': row['rank'], 'tier': row['tier'],
                    'win': row['win'], 'pick': row['pick'], 'ban': row['ban'],
                }
                for k in ('rune', 'spells', 'skill', 'starter', 'starterAlt', 'boots', 'bootsAlt', 'core', 'fourth', 'weak', 'strong'):
                    if data.get(k):
                        entry[k] = data[k]
                result.setdefault(row['id'], {})[row['our_pos']] = entry
            if done % 25 == 0 or done == len(all_rows):
                print(f'  progress {done}/{len(all_rows)} fails={len(fails)}', flush=True)
    if fails:
        print('[fails]', len(fails), fails[:6])
    # 下路双人组协同数据（OP.GG Synergy）：ADC 页取最佳辅助搭档，辅助页取最佳 ADC 搭档
    slug_map = {(r['id'], r['our_pos']): r['slug'] for r in all_rows}
    syn_jobs = []
    for cid, pos_map in result.items():
        for pos_key in ('adc', 'support'):
            if pos_key in pos_map and (cid, pos_key) in slug_map:
                syn_jobs.append((cid, pos_key, slug_map[(cid, pos_key)]))
    print(f'[synergy] {len(syn_jobs)} pages')
    syn_done = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch_synergy, *j) for j in syn_jobs]
        for fut in as_completed(futs):
            cid, pos_key, syn, err = fut.result()
            syn_done += 1
            if err:
                print('[synergy fail]', cid, pos_key, err)
            elif syn:
                result[cid][pos_key]['synergy'] = syn
            if syn_done % 20 == 0 or syn_done == len(syn_jobs):
                print(f'  synergy {syn_done}/{len(syn_jobs)}', flush=True)
    payload = {
        'source': 'OP.GG', 'region': '全球', 'tier': '翡翠及以上', 'patch': PATCH, 'version': DD,
        'fetchedAt': time.strftime('%Y-%m-%d %H:%M'),
        'positions': ['top', 'jungle', 'mid', 'adc', 'support'],
        'items': dd['items'], 'spells': dd['spells'], 'runes': dd['runes'], 'styles': dd['styles'], 'shards': dd['shards'],
        'champions': {k: result[k] for k in sorted(result.keys())},
    }
    js = '/* OP.GG 英雄数据（全球 · 翡翠及以上 · 版本 %s）由 scripts/fetch-opgg.py 自动抓取生成 */\nwindow.LOL_META = %s;\n' % (PATCH, json.dumps(payload, ensure_ascii=False, separators=(',', ':')))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'[done] champions={len(result)} positions={sum(len(v) for v in result.values())} size={len(js)//1024}KB -> {OUT}')
    # 完整性断言：确保全部收录英雄均已抓到有效分路数据，缺失即 CI 失败
    champ_file = os.path.join(os.path.dirname(OUT), 'champions.js')
    if os.path.exists(champ_file):
        import re as _re
        raw_c = open(champ_file, 'r', encoding='utf-8').read()
        expected_ids = set(_re.findall(r'"id":"([A-Za-z0-9_]+)"', raw_c))
        missing = sorted(expected_ids - set(result.keys()))
        if missing:
            print(f'[ERROR] Missing {len(missing)} champions in OP.GG data: {missing}')
            sys.exit(1)


if __name__ == '__main__':
    main()
