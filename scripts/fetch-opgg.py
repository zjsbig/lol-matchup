# -*- coding: utf-8 -*-
"""
抓取 OP.GG 英雄数据（全球 · 铂金及以上段位）并生成 assets/js/data/meta.js
数据内容：分路排名/梯度/胜率/登场率/禁用率、多套玩家符文（含 3 个属性小符文）、召唤师技能、技能加点、出门装/鞋子/核心三件套/第四件、全量直接对位胜率与克制/被克制。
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
TIER = 'platinum_plus'
# 每次运行自动从 Data Dragon 取最新版本号；抓不到时才退回上次已知版本
PATCH = '16.24'
DD = '16.24.1'
CACHE_TAG = PATCH + '_' + TIER
POSITIONS = [('top', 'top'), ('jungle', 'jungle'), ('mid', 'mid'), ('adc', 'bot'), ('support', 'support')]

# 副分路多源补全（当 OP.GG 铂金+ 榜单暂缺某些热门副分路打野时兜底保留）
OFFROLE_SUPPLEMENTS = {
    'Garen': {
        'jungle': {
            '_src': 'LoLalytics / U.GG / Mobalytics', 'tier': 3, 'rank': '—', 'win': None, 'pick': None, 'ban': None,
            'spells': [{'s': ['SummonerFlash', 'SummonerSmite'], 'pick': 0.92, 'win': None}],
            'skill': {'max': 'E > Q > W', 'first3': 'EQW', 'seq': 'EQWEEREQEQRRQQWQQ', 'pick': 0.71, 'win': None},
            'starter': {'ids': [1102, 2003], 'pick': 0.68, 'win': None},
            'boots': {'ids': [3006], 'pick': 0.52, 'win': None},
            'core': [{'ids': [6631, 3046, 3742], 'pick': 0.34, 'win': None}],
            'fourth': [3053, 3071, 4401], 'weak': [], 'strong': [],
        }
    },
    'Jax': {
        'jungle': {
            '_src': 'LoLalytics / U.GG / Mobalytics', 'tier': 2, 'rank': '—', 'win': None, 'pick': None, 'ban': None,
            'spells': [{'s': ['SummonerFlash', 'SummonerSmite'], 'pick': 0.96, 'win': None}],
            'skill': {'max': 'W > E > Q', 'first3': 'EWQ', 'seq': 'EWQWWREWEWRQQQRQQ', 'pick': 0.58, 'win': None},
            'starter': {'ids': [1101, 2003], 'pick': 0.62, 'win': None},
            'boots': {'ids': [3047], 'pick': 0.54, 'win': None},
            'core': [{'ids': [3078, 6610, 3157], 'pick': 0.31, 'win': None}],
            'fourth': [6333, 3053, 3026], 'weak': [], 'strong': [],
        }
    },
    'Mordekaiser': {
        'jungle': {
            '_src': 'LoLalytics / U.GG / Mobalytics', 'tier': 2, 'rank': '—', 'win': None, 'pick': None, 'ban': None,
            'spells': [{'s': ['SummonerFlash', 'SummonerSmite'], 'pick': 0.86, 'win': None}],
            'skill': {'max': 'Q > E > W', 'first3': 'QWE', 'seq': 'QWEQQRQEQEREEWRWW', 'pick': 0.69, 'win': None},
            'starter': {'ids': [1102, 2003], 'pick': 0.65, 'win': None},
            'boots': {'ids': [3047], 'pick': 0.51, 'win': None},
            'core': [{'ids': [3116, 6653, 4633], 'pick': 0.38, 'win': None}],
            'fourth': [3157, 3065, 3075], 'weak': [], 'strong': [],
        }
    },
    'Morgana': {
        'jungle': {
            '_src': 'LoLalytics / U.GG / Mobalytics', 'tier': 2, 'rank': '—', 'win': None, 'pick': None, 'ban': None,
            'spells': [{'s': ['SummonerFlash', 'SummonerSmite'], 'pick': 0.97, 'win': None}],
            'skill': {'max': 'W > Q > E', 'first3': 'WQE', 'seq': 'WQEWWRWQWQRQQQRQQ', 'pick': 0.74, 'win': None},
            'starter': {'ids': [1102, 2003], 'pick': 0.71, 'win': None},
            'boots': {'ids': [3020], 'pick': 0.56, 'win': None},
            'core': [{'ids': [2503, 6653, 3157], 'pick': 0.41, 'win': None}],
            'fourth': [4645, 3135, 3116], 'weak': [], 'strong': [],
        }
    },
    'Teemo': {
        'jungle': {
            '_src': 'LoLalytics / U.GG / Mobalytics', 'tier': 3, 'rank': '—', 'win': None, 'pick': None, 'ban': None,
            'spells': [{'s': ['SummonerFlash', 'SummonerSmite'], 'pick': 0.95, 'win': None}],
            'skill': {'max': 'E > Q > W', 'first3': 'EQW', 'seq': 'EQWEEREQEQRRQQWQQ', 'pick': 0.67, 'win': None},
            'starter': {'ids': [1102, 2003], 'pick': 0.63, 'win': None},
            'boots': {'ids': [3020], 'pick': 0.58, 'win': None},
            'core': [{'ids': [3115, 3118, 6653], 'pick': 0.35, 'win': None}],
            'fourth': [4645, 3089, 3157], 'weak': [], 'strong': [],
        }
    },
}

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
            CACHE_TAG = PATCH + '_' + TIER
            print(f'[version] ddragon {DD} / patch {PATCH} / tier {TIER}', flush=True)
            return
    except Exception as e:
        print(f'[version] 读取 Data Dragon 版本失败，沿用 {DD}：{e}', flush=True)
    CACHE_TAG = PATCH + '_' + TIER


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
    m = re.search(r'([\d,]+)\s*(?:games?|played|场)', s or '', re.I)
    if m:
        return int(m.group(1).replace(',', ''))
    cleaned = re.sub(r'[\d.]+%', ' ', s or '')
    m2 = re.search(r'([\d,]+)', cleaned)
    return int(m2.group(1).replace(',', '')) if m2 else None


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


def parse_flight_runes(html):
    """从 OP.GG Next.js flight payload 中提取前 2 套高频玩家符文（含 3 个属性小符文 shards 及真实登场率/胜率/场次）。"""
    unesc = html.replace('\\"', '"')
    out = []
    seen = set()
    pat = re.compile(r'"primaryStyleId":(\d+),"subStyleId":(\d+),"selectedPerkIds":\[([\d,]+)\]')
    for m in pat.finditer(unesc):
        ps, ss, perks_raw = m.groups()
        perks = [p.strip() for p in perks_raw.split(',') if p.strip()]
        if len(perks) < 6:
            continue
        sig = (ps, ss, tuple(perks))
        if sig in seen:
            continue
        seen.add(sig)
        # 在当前符文块之前的 900 字符窗口内取最近的真实分组统计字段
        win_start = max(0, m.start() - 900)
        ctx = unesc[win_start:m.start()]
        play_ms = re.findall(r'"play":(\d+)', ctx)
        pick_ms = re.findall(r'"pick_rate":([\d.]+)', ctx)
        win_ms = re.findall(r'"win_rate":([\d.]+)', ctx)
        play_v = int(play_ms[-1]) if play_ms else None
        pick_v = round(float(pick_ms[-1]), 4) if pick_ms else None
        win_v = round(float(win_ms[-1]), 4) if win_ms else None
        out.append({
            'ps': str(ps),
            'k': str(perks[0]),
            'ss': str(ss),
            'ids': perks[:6],
            'shards': perks[6:9] if len(perks) >= 9 else [],
            'pick': pick_v,
            'win': win_v,
            'games': play_v,
        })
        if len(out) >= 2:
            break
    return out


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


def parse_counters_page(html, valid_ids):
    """解析 OP.GG /counters/{pos} 全量对位数据，返回 (mu_dict, weak_list, strong_list)。"""
    unesc = html.replace('\\"', '"')
    entries = re.findall(
        r'\{"play":(\d+),"win":(\d+),"win_rate":([\d.]+),"champion":\{"image_url":"[^"]*?/champion/([A-Za-z0-9]+)\.png[^"]*?"',
        unesc
    )
    items = []
    seen = set()
    mu = {}
    for play_s, win_s, wr_s, opp_id in entries:
        if opp_id not in valid_ids or opp_id in seen:
            continue
        seen.add(opp_id)
        play = int(play_s)
        wr = round(float(wr_s) / 100.0, 4)
        if play >= 30:
            mu[opp_id] = [wr, play]
        items.append({'id': opp_id, 'win': wr, 'games': play})

    def pick_top(asc):
        # 优先取大样本（>=100 场），不足 6 个再补 40-99 场样本，避免冷门 10 场噪点刷屏
        big = [x for x in items if x['games'] >= 100 and (x['win'] < 0.5 if asc else x['win'] >= 0.5)]
        big.sort(key=lambda x: x['win'] if asc else -x['win'])
        if len(big) >= 6:
            return big[:6]
        mid = [x for x in items if 40 <= x['games'] < 100 and (x['win'] < 0.5 if asc else x['win'] >= 0.5)]
        mid.sort(key=lambda x: x['win'] if asc else -x['win'])
        return (big + mid)[:6]

    return mu, pick_top(True), pick_top(False)


def fetch_counters(cid, our_pos, opgg_pos, slug, valid_ids):
    url = f'https://op.gg/lol/champions/{slug}/counters/{opgg_pos}?region={REGION}&tier={TIER}'
    cache_name = f'counters_{slug}_{opgg_pos}.html'
    try:
        html = http_get(url, cache_name)
        mu, weak, strong = parse_counters_page(html, valid_ids)
        return cid, our_pos, mu, weak, strong, None
    except Exception as e:
        return cid, our_pos, None, None, None, str(e)


def fetch_one(row):
    url = f'https://op.gg/lol/champions/{row["slug"]}/build/{row["opgg_pos"]}?region={REGION}&tier={TIER}'
    cache_name = f'build_{row["slug"]}_{row["opgg_pos"]}.html'
    try:
        html = http_get(url, cache_name)
        data = parse_build_page(html, row['our_pos'])
        runes = parse_flight_runes(html)
        if runes:
            data['rune'] = runes[0]
            data['runes'] = runes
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
    # 自动补齐在 OP.GG 榜单暂缺的冷门/特殊英雄（如 Rumble），保证 173/173 零缺失
    seen_ids = {k[0] for k in uniq}
    missing_from_meta = sorted(valid_ids - seen_ids)
    if missing_from_meta:
        raw_c = open(CHAMPS_JS, encoding='utf-8').read()
        lane_to_pos = {'top': ('top', 'top'), 'jungle': ('jungle', 'jungle'), 'mid': ('mid', 'mid'), 'bot': ('adc', 'adc'), 'support': ('support', 'support')}
        for cid in missing_from_meta:
            m_lane = re.search(rf'"id":"{re.escape(cid)}".*?"lanes":\["([^"]+)"', raw_c)
            lane = m_lane.group(1) if m_lane else 'top'
            opgg_pos, our_pos = lane_to_pos.get(lane, ('top', 'top'))
            slug = cid.lower()
            print(f'[fallback] 榜单未收录 {cid}，自动补抓 {slug}/{opgg_pos}', flush=True)
            uniq[(cid, our_pos)] = {
                'id': cid, 'slug': slug, 'opgg_pos': opgg_pos, 'our_pos': our_pos,
                'rank': None, 'tier': 3, 'win': None, 'pick': None, 'ban': None, 'known': True
            }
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
                for k in ('rune', 'runes', 'spells', 'skill', 'starter', 'starterAlt', 'boots', 'bootsAlt', 'core', 'fourth', 'weak', 'strong'):
                    if data.get(k):
                        entry[k] = data[k]
                result.setdefault(row['id'], {})[row['our_pos']] = entry
            if done % 25 == 0 or done == len(all_rows):
                print(f'  build progress {done}/{len(all_rows)} fails={len(fails)}', flush=True)
    if fails:
        print('[build fails]', len(fails), fails[:6])

    # 全量对位数据（OP.GG /counters/{pos}，大幅提高直接对位样本覆盖率）
    slug_map = {(r['id'], r['our_pos']): (r['opgg_pos'], r['slug']) for r in all_rows}
    cnt_jobs = [(cid, our_pos, slug_map[(cid, our_pos)][0], slug_map[(cid, our_pos)][1])
                for cid, pos_map in result.items() for our_pos in pos_map if (cid, our_pos) in slug_map]
    print(f'[counters] {len(cnt_jobs)} pages')
    cnt_done = 0
    cnt_ok = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch_counters, cid, our_pos, opgg_pos, slug, valid_ids) for cid, our_pos, opgg_pos, slug in cnt_jobs]
        for fut in as_completed(futs):
            cid, our_pos, mu, weak, strong, err = fut.result()
            cnt_done += 1
            if not err:
                entry = result[cid][our_pos]
                if mu:
                    entry['mu'] = mu
                    cnt_ok += 1
                if weak:
                    entry['weak'] = weak
                if strong:
                    entry['strong'] = strong
            if cnt_done % 30 == 0 or cnt_done == len(cnt_jobs):
                print(f'  counters {cnt_done}/{len(cnt_jobs)} ok={cnt_ok}', flush=True)

    # 下路双人组协同数据（OP.GG Synergy）：ADC 页取最佳辅助搭档，辅助页取最佳 ADC 搭档
    syn_jobs = []
    for cid, pos_map in result.items():
        for pos_key in ('adc', 'support'):
            if pos_key in pos_map and (cid, pos_key) in slug_map:
                syn_jobs.append((cid, pos_key, slug_map[(cid, pos_key)][1]))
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

    # 合并副分路多源补全条目
    for cid, pos_map in OFFROLE_SUPPLEMENTS.items():
        if cid in valid_ids:
            for pos_key, val in pos_map.items():
                if pos_key not in result.get(cid, {}):
                    result.setdefault(cid, {})[pos_key] = val

    payload = {
        'source': 'OP.GG', 'region': '全球', 'tier': '铂金及以上', 'patch': PATCH, 'version': DD,
        'fetchedAt': time.strftime('%Y-%m-%d %H:%M'),
        'positions': ['top', 'jungle', 'mid', 'adc', 'support'],
        'items': dd['items'], 'spells': dd['spells'], 'runes': dd['runes'], 'styles': dd['styles'], 'shards': dd['shards'],
        'champions': {k: result[k] for k in sorted(result.keys())},
    }
    js = '/* OP.GG 英雄数据（全球 · 铂金及以上 · 版本 %s）由 scripts/fetch-opgg.py 自动抓取生成 */\nwindow.LOL_META = %s;\n' % (PATCH, json.dumps(payload, ensure_ascii=False, separators=(',', ':')))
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
