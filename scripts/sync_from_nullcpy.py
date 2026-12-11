#!/usr/bin/env python3
"""
SDA Store - Live NullStore Catalog Sync
Fetches the latest verified builds from https://nullcpy.github.io/data.json
and updates data/apps.json while preserving self-hosted SDA Store builds
(MovieBox, CapCut).
"""

import argparse
import datetime
import json
import os
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APPS_JSON_PATH = os.path.join(BASE_DIR, 'data', 'apps.json')
NULLCPY_DATA_URL = 'https://nullcpy.github.io/data.json'
SELF_HOSTED_IDS = ('moviebox', 'capcut')

CATEGORY_MAP = {
    'moviebox': 'Media & Video',
    'capcut': 'Tools & Privacy',
    'youtube': 'Media & Video',
    'youtubemusic': 'Music & Audio',
    'reddit': 'Social & News',
    'boostforreddit': 'Social & News',
    'twitter': 'Social & News',
    'instagram': 'Social & News',
    'tiktok': 'Social & News',
    'tiktoklite': 'Social & News',
    'telegram': 'Social & News',
    'threads': 'Social & News',
    'facebook': 'Social & News',
    'messenger': 'Social & News',
    'discord': 'Social & News',
    'twitch': 'Media & Video',
    'netflix': 'Media & Video',
    'primevideo': 'Media & Video',
    'disneyplus': 'Media & Video',
    'hbomax': 'Media & Video',
    'peacock': 'Media & Video',
    'plutotv': 'Media & Video',
    'tubi': 'Media & Video',
    'vix': 'Media & Video',
    'crunchyroll': 'Media & Video',
    'jiohotstar': 'Media & Video',
    'kick': 'Media & Video',
    'soundcloud': 'Music & Audio',
    'spotify': 'Music & Audio',
    'pandora': 'Music & Audio',
    'poweramp': 'Music & Audio',
    'podcastaddict': 'Music & Audio',
    'pocketcasts': 'Music & Audio',
    'symfonium': 'Music & Audio',
    'musicolet': 'Music & Audio',
    'sonymusic': 'Music & Audio',
    'duolingo': 'Education',
    'photomath': 'Education',
    'hellochinese': 'Education',
    'merriamwebsterdictionary': 'Education',
    'readera': 'Education',
    'quranify': 'Education',
    'athan': 'Education',
    'bravebrowser': 'Tools & Privacy',
    'microsoftedge': 'Tools & Privacy',
    'samsungbrowser': 'Tools & Privacy',
    'googlephotos': 'Tools & Privacy',
    'googlemaps': 'Tools & Privacy',
    'gmail': 'Tools & Privacy',
    'googlekeyboard': 'Tools & Privacy',
    'protonvpn': 'Tools & Privacy',
    'protonmail': 'Tools & Privacy',
    'protonlumo': 'Tools & Privacy',
    'adguard': 'Tools & Privacy',
    'macrodroid': 'Tools & Privacy',
    'cloudflarewarp': 'Tools & Privacy',
    'vpnify': 'Tools & Privacy',
    'solidexplorer': 'Tools & Privacy',
    'sdmaid2se': 'Tools & Privacy',
}

ICON_MAP = {
    'youtube': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/youtube.svg',
    'youtubemusic': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/youtube-music.svg',
    'reddit': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/reddit.svg',
    'twitter': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/twitter.svg',
    'instagram': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/instagram.svg',
    'tiktok': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/tiktok.svg',
    'telegram': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/telegram.svg',
    'facebook': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/facebook.svg',
    'messenger': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/facebook-messenger.svg',
    'bravebrowser': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/brave.svg',
    'microsoftedge': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/microsoft-edge.svg',
    'duolingo': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/duolingo.svg',
    'discord': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/discord.svg',
    'googlephotos': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/google-photos.svg',
    'googlemaps': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/google-maps.svg',
    'gmail': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/gmail.svg',
    'soundcloud': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/soundcloud.svg',
    'twitch': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/twitch.svg',
    'netflix': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/netflix.svg',
    'primevideo': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/prime-video.svg',
    'disneyplus': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/disneyplus.svg',
    'protonvpn': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/protonvpn.svg',
    'protonmail': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/protonmail.svg',
    'adguard': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/adguard-home.svg',
    'github': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/github.svg',
    'spotify': 'https://raw.githubusercontent.com/walkxcode/dashboard-icons/main/svg/spotify.svg',
}

BRAND_PRIORITY = (
    'morphe',
    'anddea',
    'rushiranpise',
    'hushfeed',
    'hushgram',
    'hush',
    'piko',
    'instafel',
    'kveld9',
    'hxreborn',
    'hoodles',
    'paresh',
    'revanced',
)


def guess_category(app_key, app_name):
    key = app_key.lower().replace('-', '').replace('_', '')
    if key in CATEGORY_MAP:
        return CATEGORY_MAP[key]
    for k, cat in CATEGORY_MAP.items():
        if k in key or k in app_name.lower():
            return cat

    name_l = app_name.lower()
    if any(w in name_l for w in ('player', 'tv', 'video', 'stream', 'movie', 'cinema', 'watch')):
        return 'Media & Video'
    if any(w in name_l for w in ('music', 'audio', 'sound', 'podcast', 'radio', 'beats')):
        return 'Music & Audio'
    if any(w in name_l for w in ('social', 'chat', 'message', 'feed', 'post', 'forum', 'news', 'reader')):
        return 'Social & News'
    if any(w in name_l for w in ('learn', 'study', 'dict', 'math', 'lang', 'chinese', 'fit', 'gym', 'workout', 'book', 'quran')):
        return 'Education'
    return 'Tools & Privacy'


def normalize_arch(arch_raw):
    low = (arch_raw or '').lower()
    if '64' in low:
        return 'arm64'
    if 'arm' in low or 'v7' in low:
        return 'arm'
    return 'universal'


def pick_best_brand(brands):
    def brand_score(brand):
        bname = (brand.get('brandName') or '').lower()
        prio = len(BRAND_PRIORITY)
        for idx, pref in enumerate(BRAND_PRIORITY):
            if pref in bname:
                prio = idx
                break
        has_stable_apk = any(
            bld.get('releaseType') == 'stable'
            and any((ast.get('name') or '').endswith('.apk') for ast in (bld.get('assets') or []))
            for bld in (brand.get('builds') or [])
        )
        return (0 if has_stable_apk else 1, prio, -(brand.get('totalDownloads') or 0))

    return min(brands, key=brand_score)


def pick_best_build(brand):
    builds = [
        bld for bld in (brand.get('builds') or [])
        if any((ast.get('name') or '').endswith('.apk') and (ast.get('browser_download_url') or ast.get('downloadUrl')) for ast in (bld.get('assets') or []))
    ]
    if not builds:
        return None

    def build_score(bld):
        apks = [ast for ast in (bld.get('assets') or []) if (ast.get('name') or '').endswith('.apk')]
        variant = (bld.get('variant') or '').lower()
        is_stable = bld.get('releaseType') == 'stable'
        is_exp = 'experimental' in variant or any('experimental' in (ast.get('name') or '').lower() for ast in apks)
        is_clone = 'clone' in variant
        has_arm64_or_all = any(normalize_arch(ast.get('arch')) in ('arm64', 'universal') for ast in apks)
        pub = bld.get('publishedAt') or ''
        return (
            1 if is_stable else 0,
            1 if not is_exp else 0,
            1 if not is_clone else 0,
            1 if has_arm64_or_all else 0,
            pub,
        )

    return max(builds, key=build_score)


def resolve_icon(app_key, existing_by_id):
    svg_rel = f'assets/icons/{app_key}.svg'
    png_rel = f'assets/icons/{app_key}.png'
    if os.path.exists(os.path.join(BASE_DIR, svg_rel)):
        return svg_rel
    if os.path.exists(os.path.join(BASE_DIR, png_rel)):
        return png_rel
    if app_key in ICON_MAP:
        return ICON_MAP[app_key]
    prev = existing_by_id.get(app_key, {}).get('icon', '')
    if prev and prev.startswith('http'):
        return prev
    return ''


def fetch_nullcpy_data(url=NULLCPY_DATA_URL):
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'SDA-Store-Nullcpy-Sync/1.0', 'Accept': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode('utf-8'))


def sync_from_nullcpy(url=NULLCPY_DATA_URL):
    existing_apps = []
    if os.path.exists(APPS_JSON_PATH):
        with open(APPS_JSON_PATH, 'r', encoding='utf-8') as f:
            existing_catalog = json.load(f)
            existing_apps = existing_catalog.get('apps', [])

    existing_by_id = {a.get('id', '').lower(): a for a in existing_apps if a.get('id')}

    src = fetch_nullcpy_data(url)
    patch_sets = src.get('patchSets', [])
    src_apps = src.get('apps', [])

    synced_apps = []
    # Keep self-hosted SDA Store builds first (MovieBox, CapCut)
    for sid in SELF_HOSTED_IDS:
        if sid in existing_by_id:
            synced_apps.append(existing_by_id[sid])

    converted = []
    for a in src_apps:
        app_key = (a.get('appKey') or '').lower()
        if not app_key or app_key in SELF_HOSTED_IDS:
            continue

        brands = a.get('brands') or []
        if not brands:
            continue

        pref_brand = pick_best_brand(brands)
        best_build = pick_best_build(pref_brand)
        if not best_build:
            continue

        apks = [ast for ast in (best_build.get('assets') or []) if (ast.get('name') or '').endswith('.apk')]
        assets = []
        seen_arches = set()
        # Sort so arm64/universal comes before arm
        apks.sort(key=lambda x: {'arm64': 0, 'universal': 1, 'arm': 2}.get(normalize_arch(x.get('arch')), 3))
        chosen_patch_ref = best_build.get('patchSetRef')

        for ast in apks:
            dl_url = ast.get('browser_download_url') or ast.get('downloadUrl')
            if not dl_url:
                continue
            arch = normalize_arch(ast.get('arch'))
            if arch in seen_arches:
                continue
            seen_arches.add(arch)
            ast_ver = str(ast.get('version') or best_build.get('version') or pref_brand.get('latestVersion') or 'latest')
            arch_suffix = 'arm64-v8a' if arch == 'arm64' else ('arm-v7a' if arch == 'arm' else 'universal')
            assets.append({
                'name': f'{app_key}-sda-v{ast_ver}-{arch_suffix}.apk',
                'arch': arch,
                'version': ast_ver,
                'size': int(ast.get('size') or 0),
                'downloadUrl': dl_url,
            })
            if chosen_patch_ref is None and ast.get('patchSetRef') is not None:
                chosen_patch_ref = ast.get('patchSetRef')
            elif ast.get('patchSetRef') is not None and arch in ('arm64', 'universal'):
                chosen_patch_ref = ast.get('patchSetRef')

        if not assets:
            continue

        patches = []
        if chosen_patch_ref is not None and 0 <= chosen_patch_ref < len(patch_sets):
            raw_patches = patch_sets[chosen_patch_ref]
            if isinstance(raw_patches, list):
                patches = [p.strip() for p in raw_patches if isinstance(p, str) and p.strip()]
        if not patches:
            patches = [
                'Ad-blocking & sponsored content removal',
                'Telemetry, analytics & tracker blocking',
                'Premium feature unlocking',
            ]

        app_name = a.get('appName') or app_key
        build_ver = str(best_build.get('version') or pref_brand.get('latestVersion') or assets[0]['version'])
        brand_label = pref_brand.get('brandName') or 'SDA Store'
        rel_url = best_build.get('releaseUrl') or 'https://github.com/nullcpy/rvb/releases'
        pub_at = best_build.get('publishedAt') or a.get('latestPublishedAt') or datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

        pkg_name = ''
        for v in (pref_brand.get('variants') or []):
            if (v.get('variant') or None) == (best_build.get('variant') or None) and v.get('packageName'):
                pkg_name = v['packageName']
                break
        if not pkg_name:
            pkg_name = best_build.get('packageName') or ((pref_brand.get('variants') or [{}])[0].get('packageName') or '')

        entry = {
            'id': app_key,
            'name': app_name,
            'category': guess_category(app_key, app_name),
            'brand': f'SDA Store ({brand_label})' if brand_label.lower() != 'sda store' else 'SDA Store',
            'version': build_ver,
            'releaseUrl': rel_url,
            'publishedAt': pub_at,
            'icon': resolve_icon(app_key, existing_by_id),
            'description': f'Patched {app_name} ({brand_label}) with premium feature unlock, ad-free experience, privacy enhancements, and zero tracking.',
            'patchCount': len(patches),
            'patches': patches,
            'assets': assets,
        }
        if pkg_name:
            entry['packageName'] = pkg_name
        converted.append(entry)

    converted.sort(key=lambda item: item['name'].lower())
    synced_apps.extend(converted)

    output_data = {
        'storeName': 'SDA Store',
        'storeDescription': 'Fast, modern catalog for clean, automated patched Android APKs.',
        'updatedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'appsCount': len(synced_apps),
        'apps': synced_apps,
    }

    with open(APPS_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, indent=2, ensure_ascii=False)

    print(f'Synced {len(synced_apps)} apps into {APPS_JSON_PATH} ({len(synced_apps) - len(converted)} self-hosted + {len(converted)} from NullStore).')
    return output_data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Sync SDA Store catalog with live NullStore data.json')
    parser.add_argument('--url', default=NULLCPY_DATA_URL, help='NullStore data.json URL')
    args = parser.parse_args()
    sync_from_nullcpy(args.url)
