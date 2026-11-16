"""Refresh youtube.json from the channel's public pages (no login, no API key).
    python -X utf8 fetch_youtube.py
Video ids come from the public playlist page (YouTube serves the first ~75 per page), the title and publish date from each
public watch page. Videos already in youtube.json are not fetched again; if a page cannot be read the old file is kept."""
import html, json, os, re, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'youtube.json')
CHANNEL = {'name': 'Bezalel Raz', 'handle': '@BezalelRaz', 'url': 'https://www.youtube.com/@BezalelRaz'}
PLAYLISTS = [
    {'name': 'AI Art', 'id': 'PL9lrIIK_4pgfMu-C2oZ8LNslSPeSMjM14', 'count': 92},
    {'name': 'Video Art', 'id': 'PL9lrIIK_4pgeGDKMPXZKIG0YRXR1jLGXS', 'count': 6},
]
HEAD = {'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US,en;q=0.9', 'Cookie': 'CONSENT=YES+1; SOCS=CAI'}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=HEAD), timeout=30).read().decode('utf-8', 'ignore')

def playlist_ids(pid):
    ids = []
    for m in re.finditer(r'"(?:videoId|contentId)":"([A-Za-z0-9_-]{11})"', get(f'https://www.youtube.com/playlist?list={pid}&hl=en')):
        if m.group(1) not in ids: ids.append(m.group(1))
    return ids

def watch_info(vid):
    h = get(f'https://www.youtube.com/watch?v={vid}&hl=en')
    d = re.search(r'itemprop="datePublished" content="(\d{4}-\d{2}-\d{2})', h)
    t = re.search(r'<meta name="title" content="([^"]*)"', h) or re.search(r'<title>(.*?) - YouTube</title>', h)
    return (d.group(1), html.unescape(t.group(1))) if d and t else None

def main():
    old = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {'videos': []}
    videos = {v['id']: v for v in old['videos']}
    for pl in PLAYLISTS:
        try: ids = playlist_ids(pl['id'])
        except Exception as e: print('playlist failed', pl['name'], e); continue
        for n, vid in enumerate(ids):
            if vid in videos: continue
            try: info = watch_info(vid)
            except Exception as e: print('video failed', vid, e); continue
            if info: videos[vid] = {'id': vid, 'd': info[0], 't': info[1], 'pl': pl['name']}
            time.sleep(0.3)
    data = {'channel': CHANNEL, 'playlists': PLAYLISTS, 'videos': sorted(videos.values(), key=lambda v: v['d'])}
    json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(data['videos']), 'videos,', data['videos'][0]['d'], '->', data['videos'][-1]['d'])

if __name__ == '__main__':
    main()
