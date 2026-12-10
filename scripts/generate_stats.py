#!/usr/bin/env python3
"""
SDA Store - Release & Catalog Stats Generator
Aggregates catalog metrics from data/apps.json and GitHub Release download
counts from SDA-Store/sda-store.github.io into data/stats.json.
"""

import argparse
import datetime
import json
import os
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APPS_JSON_PATH = os.path.join(BASE_DIR, 'data', 'apps.json')
STATS_JSON_PATH = os.path.join(BASE_DIR, 'data', 'stats.json')
DEFAULT_REPO = 'SDA-Store/sda-store.github.io'


def fetch_json(url):
    """Fetch JSON from GitHub REST API with optional token auth."""
    headers = {
        'User-Agent': 'SDA-Store-Stats-Generator',
        'Accept': 'application/vnd.github.v3+json',
    }
    token = os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN')
    if token:
        headers['Authorization'] = f'Bearer {token}'

    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as res:
        return json.loads(res.read().decode('utf-8'))


def fetch_all_releases(repo_name):
    """Fetch every non-draft GitHub release across all pages."""
    releases = []
    page = 1
    while True:
        url = f'https://api.github.com/repos/{repo_name}/releases?per_page=100&page={page}'
        batch = fetch_json(url)
        if not batch:
            break
        releases.extend(r for r in batch if not r.get('draft'))
        if len(batch) < 100:
            break
        page += 1
    return releases


def match_app_from_asset(asset_name, catalog_apps):
    """Match an APK asset filename back to its catalog app entry."""
    lower = asset_name.lower()
    if not lower.endswith('.apk'):
        return None

    # Prefer longest normalized match so 'youtubemusic' beats 'youtube'
    best_match = None
    best_len = 0
    for app in catalog_apps:
        app_id = (app.get('id') or '').lower()
        app_slug = (app.get('name') or '').lower().replace(' ', '').replace('-', '')
        normalized_asset = lower.replace('-', '')
        for key in (app_id, app_slug):
            if key and key in normalized_asset and len(key) > best_len:
                best_match = app
                best_len = len(key)
    return best_match


def load_existing_stats():
    """Load existing stats.json if present for offline fallback."""
    if os.path.exists(STATS_JSON_PATH):
        try:
            with open(STATS_JSON_PATH, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
    return {}


def compute_catalog_metrics(catalog):
    """Compute static catalog metrics from data/apps.json."""
    apps = catalog.get('apps', [])
    total_patches = sum(
        int(a.get('patchCount') or len(a.get('patches') or []))
        for a in apps
    )
    categories = {}
    hosted_apps = 0
    for app in apps:
        cat = app.get('category') or 'Tools & Privacy'
        categories[cat] = categories.get(cat, 0) + 1
        assets = app.get('assets') or []
        if any('sda-store' in (asset.get('downloadUrl') or '').lower() for asset in assets):
            hosted_apps += 1

    return {
        'catalogApps': len(apps),
        'totalPatches': total_patches,
        'hostedApps': hosted_apps,
        'mirrorApps': max(0, len(apps) - hosted_apps),
        'categories': categories,
    }


def aggregate_release_stats(releases, catalog_apps):
    """Aggregate download counts, release totals, and per-app totals."""
    total_downloads = 0
    total_assets = 0
    per_app = {}
    latest_release = None

    for rel in releases:
        tag = rel.get('tag_name') or ''
        published_at = rel.get('published_at') or ''
        html_url = rel.get('html_url') or ''

        if latest_release is None:
            latest_release = {
                'tag': tag,
                'url': html_url,
                'publishedAt': published_at,
            }

        seen_in_release = set()
        for asset in rel.get('assets') or []:
            name = asset.get('name') or ''
            if not name.lower().endswith('.apk'):
                continue
            dl = int(asset.get('download_count') or 0)
            total_downloads += dl
            total_assets += 1

            matched = match_app_from_asset(name, catalog_apps)
            if matched:
                app_id = matched.get('id')
                entry = per_app.setdefault(app_id, {
                    'id': app_id,
                    'name': matched.get('name') or app_id,
                    'downloads': 0,
                    'releases': 0,
                    'latestTag': tag,
                    'latestVersion': tag.replace('release-', '').lstrip('v'),
                    'latestReleaseUrl': html_url,
                    'latestAssetDownloads': dl,
                })
                entry['downloads'] += dl
                if app_id not in seen_in_release:
                    entry['releases'] += 1
                    seen_in_release.add(app_id)
            else:
                slug = name.split('-')[0].lower()
                entry = per_app.setdefault(slug, {
                    'id': slug,
                    'name': slug.capitalize(),
                    'downloads': 0,
                    'releases': 0,
                    'latestTag': tag,
                    'latestVersion': tag.replace('release-', '').lstrip('v'),
                    'latestReleaseUrl': html_url,
                    'latestAssetDownloads': dl,
                })
                entry['downloads'] += dl
                if slug not in seen_in_release:
                    entry['releases'] += 1
                    seen_in_release.add(slug)

    top_apps = sorted(per_app.values(), key=lambda x: (-x['downloads'], x['name']))
    return {
        'totalReleases': len(releases),
        'totalReleaseAssets': total_assets,
        'totalDownloads': total_downloads,
        'latestRelease': latest_release,
        'perApp': per_app,
        'topApps': top_apps,
    }


def generate_stats(repo_name=DEFAULT_REPO):
    """Generate data/stats.json from catalog + GitHub Releases."""
    if not os.path.exists(APPS_JSON_PATH):
        raise FileNotFoundError(f'Catalog file not found: {APPS_JSON_PATH}')

    with open(APPS_JSON_PATH, 'r', encoding='utf-8') as f:
        catalog = json.load(f)

    catalog_metrics = compute_catalog_metrics(catalog)
    catalog_apps = catalog.get('apps', [])

    try:
        releases = fetch_all_releases(repo_name)
        release_metrics = aggregate_release_stats(releases, catalog_apps)
        source_status = 'github_api'
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, Exception) as exc:
        print(f'Notice: Could not fetch live GitHub releases ({exc}); using cached release stats if available.')
        existing = load_existing_stats()
        release_metrics = {
            'totalReleases': existing.get('totalReleases', 0),
            'totalReleaseAssets': existing.get('totalReleaseAssets', 0),
            'totalDownloads': existing.get('totalDownloads', 0),
            'latestRelease': existing.get('latestRelease'),
            'perApp': existing.get('perApp', {}),
            'topApps': existing.get('topApps', []),
        }
        source_status = 'fallback_cache'

    stats = {
        'repo': repo_name,
        'generatedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'source': source_status,
        **catalog_metrics,
        **release_metrics,
    }

    with open(STATS_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(stats, f, indent=2, ensure_ascii=False)

    print(
        f"Generated {STATS_JSON_PATH}: "
        f"{stats['totalDownloads']} downloads across {stats['totalReleases']} releases "
        f"({stats['totalReleaseAssets']} assets), {stats['catalogApps']} apps, "
        f"{stats['totalPatches']} patches."
    )
    return stats


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Generate SDA Store release and catalog stats JSON')
    parser.add_argument('--repo', default=DEFAULT_REPO, help="GitHub repository in 'owner/repo' format")
    args = parser.parse_args()
    generate_stats(args.repo)
