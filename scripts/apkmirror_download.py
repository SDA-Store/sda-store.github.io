#!/usr/bin/env python3
"""
SDA Store - APKMirror Standalone APK Downloader
Uses curl_cffi + scripts/apkmirror_search.py to resolve and download a standalone
APK variant for a pinned app version from APKMirror.
"""

import argparse
import os
import re
import sys

try:
    from curl_cffi import requests as cffi_requests
except ImportError:
    cffi_requests = None

import urllib.request

from apkmirror_search import apkmirror_search

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"


def http_get_text(url: str, timeout: int = 25) -> str:
    """Fetch HTML text from APKMirror using Chrome TLS fingerprint when available."""
    if cffi_requests:
        resp = cffi_requests.get(url, impersonate="chrome", headers={"User-Agent": USER_AGENT}, timeout=timeout)
        resp.raise_for_status()
        return resp.text
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def find_release_url(app_url: str, version: str) -> str | None:
    """Locate the APKMirror release page URL matching the requested version."""
    base = app_url.rstrip("/")
    html = http_get_text(f"{base}/")
    slug_ver = version.strip().replace(".", "-")
    prefix = base.replace("https://www.apkmirror.com", "")

    pattern = re.compile(rf'href="({re.escape(prefix)}/[^"]*{re.escape(slug_ver)}-release/?)"', re.IGNORECASE)
    m = pattern.search(html)
    if m:
        path = m.group(1).rstrip("/") + "/"
        return f"https://www.apkmirror.com{path}"

    # Fallback: scan versioned search path
    search_url = f"https://www.apkmirror.com/?post_type=app_release&searchtype=apk&s={version}"
    try:
        s_html = http_get_text(search_url)
        m2 = pattern.search(s_html)
        if m2:
            path = m2.group(1).rstrip("/") + "/"
            return f"https://www.apkmirror.com{path}"
    except Exception:
        pass
    return None


def download_apk(app_url: str, version: str, output_path: str, arch: str = "arm64-v8a", dpi: str = "nodpi anydpi auto", target_vc: str = "") -> bool:
    """Resolve standalone APK variant and download it to output_path."""
    release_url = find_release_url(app_url, version)
    if not release_url:
        print(f"Error: Could not find APKMirror release page for {app_url} v{version}", file=sys.stderr)
        return False

    print(f"Found APKMirror release page: {release_url}")
    rel_html = http_get_text(release_url)
    clean_ver = version.strip().replace(".", "-")
    variant_url = apkmirror_search(rel_html, dpi, arch, "APK", clean_ver, version, target_vc)
    if not variant_url:
        print(f"Error: No standalone APK variant found on {release_url} for arch={arch}", file=sys.stderr)
        return False

    print(f"Resolved APK variant page: {variant_url}")
    var_html = http_get_text(variant_url)
    m_key = re.search(r'href="([^"]*download/\?key=[^"]+)"', var_html)
    if not m_key:
        print("Error: Could not locate download key link on variant page", file=sys.stderr)
        return False

    dl_page_url = m_key.group(1).replace("&amp;", "&")
    if dl_page_url.startswith("/"):
        dl_page_url = f"https://www.apkmirror.com{dl_page_url}"

    dl_html = http_get_text(dl_page_url)
    m_php = re.search(r'href="([^"]*wp-content/themes/APKMirror/download\.php\?id=[^"]+)"', dl_html)
    if not m_php:
        print("Error: Could not locate final APK download.php link", file=sys.stderr)
        return False

    final_url = m_php.group(1).replace("&amp;", "&")
    if final_url.startswith("/"):
        final_url = f"https://www.apkmirror.com{final_url}"

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    temp_path = f"{output_path}.part"
    print(f"Downloading standalone APK to {output_path}...")

    if cffi_requests:
        resp = cffi_requests.get(final_url, impersonate="chrome", headers={"User-Agent": USER_AGENT}, stream=True, timeout=300)
        resp.raise_for_status()
        with open(temp_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1048576):
                if chunk:
                    f.write(chunk)
    else:
        req = urllib.request.Request(final_url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=300) as resp, open(temp_path, "wb") as f:
            while True:
                chunk = resp.read(1048576)
                if not chunk:
                    break
                f.write(chunk)

    size = os.path.getsize(temp_path) if os.path.isfile(temp_path) else 0
    if size < 10_000_000:
        print(f"Error: Downloaded file too small ({size} bytes)", file=sys.stderr)
        if os.path.isfile(temp_path):
            os.remove(temp_path)
        return False

    if os.path.isfile(output_path):
        os.remove(output_path)
    os.rename(temp_path, output_path)
    print(f"Downloaded APKMirror standalone APK ({size} bytes) to {output_path}")
    return True


def main():
    parser = argparse.ArgumentParser(description="Download standalone APK from APKMirror")
    parser.add_argument("--app-url", required=True, help="APKMirror app page URL")
    parser.add_argument("--version", required=True, help="Target version string")
    parser.add_argument("--output", required=True, help="Output APK file path")
    parser.add_argument("--arch", default="arm64-v8a", help="Target ABI")
    parser.add_argument("--dpi", default="nodpi anydpi auto", help="Accepted DPIs")
    parser.add_argument("--vc", default="", help="Optional target versionCode")
    args = parser.parse_args()

    ok = download_apk(args.app_url, args.version, args.output, args.arch, args.dpi, args.vc)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
