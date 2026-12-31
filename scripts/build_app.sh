#!/usr/bin/env bash
set -e

# ==============================================================================
# SDA Store - Automated Headless APK Patcher
# Fetches base APKs from trusted sources, applies patches, and signs output APKs
# All builds and releases are hosted exclusively on sda-store/SDA-Store
# ==============================================================================

TARGET="${1:-moviebox}"
CUSTOM_URL="${2:-}"
BUILD_DIR="build_output"
WORKSPACE="workspace"
TOOLS_DIR="tools"

mkdir -p "$BUILD_DIR" "$WORKSPACE" "$TOOLS_DIR"

echo "========================================================"
echo "  SDA Store - Automated Headless APK Builder"
echo "  Target: $TARGET"
echo "========================================================"

# Setup ReVanced / RVX CLI & Patches
setup_tools() {
    echo "Checking RVX patcher tools..."

    if [ ! -f "$TOOLS_DIR/cli.jar" ]; then
        echo "Downloading inotia00/revanced-cli..."
        if command -v gh >/dev/null 2>&1; then
            gh release download --repo inotia00/revanced-cli --pattern "*all.jar" --output "$TOOLS_DIR/cli.jar" || true
        fi
        if [ ! -f "$TOOLS_DIR/cli.jar" ] || [ ! -s "$TOOLS_DIR/cli.jar" ]; then
            CLI_URL=$(curl -sL https://api.github.com/repos/inotia00/revanced-cli/releases/latest | grep -o 'https://[^"]*revanced-cli-[^"]*\.jar' | head -n 1)
            [ -z "$CLI_URL" ] && CLI_URL="https://github.com/inotia00/revanced-cli/releases/download/v5.0.2/revanced-cli-5.0.2-all.jar"
            curl -sL "$CLI_URL" -o "$TOOLS_DIR/cli.jar"
        fi
        echo "Downloaded CLI to $TOOLS_DIR/cli.jar"
    fi

    if [ ! -f "$TOOLS_DIR/patches.rvp" ]; then
        echo "Downloading inotia00/revanced-patches..."
        if command -v gh >/dev/null 2>&1; then
            gh release download --repo inotia00/revanced-patches --pattern "*.rvp" --output "$TOOLS_DIR/patches.rvp" || true
        fi
        if [ ! -f "$TOOLS_DIR/patches.rvp" ] || [ ! -s "$TOOLS_DIR/patches.rvp" ]; then
            PATCH_URL=$(curl -sL https://api.github.com/repos/inotia00/revanced-patches/releases/latest | grep -o 'https://[^"]*patches-[^"]*\.rvp' | head -n 1)
            [ -z "$PATCH_URL" ] && PATCH_URL="https://github.com/inotia00/revanced-patches/releases/download/v5.14.1/patches-5.14.1.rvp"
            curl -sL "$PATCH_URL" -o "$TOOLS_DIR/patches.rvp"
        fi
        echo "Downloaded Patches to $TOOLS_DIR/patches.rvp"
    fi
}

# Setup Morphe CLI & Morphe Patches (MorpheApp for YouTube/Music, hxreborn for MovieBox)
setup_morphe_tools() {
    local patch_source="${1:-morphe}"
    echo "Checking Morphe patcher tools ($patch_source)..."

    if [ ! -f "$TOOLS_DIR/morphe-cli.jar" ]; then
        echo "Downloading Morphe Desktop CLI..."
        if command -v gh >/dev/null 2>&1; then
            gh release download --repo MorpheApp/morphe-desktop --pattern "*all.jar" --output "$TOOLS_DIR/morphe-cli.jar" || true
        fi
        if [ ! -f "$TOOLS_DIR/morphe-cli.jar" ] || [ ! -s "$TOOLS_DIR/morphe-cli.jar" ]; then
            CLI_URL=$(curl -sL https://api.github.com/repos/MorpheApp/morphe-desktop/releases/latest | grep -o 'https://[^"]*all\.jar' | head -n 1)
            [ -z "$CLI_URL" ] && CLI_URL="https://github.com/MorpheApp/morphe-desktop/releases/download/v1.19.1/morphe-desktop-1.19.1-all.jar"
            curl -sL "$CLI_URL" -o "$TOOLS_DIR/morphe-cli.jar"
        fi
        echo "Downloaded Morphe CLI to $TOOLS_DIR/morphe-cli.jar"
    fi

    if [ "$patch_source" = "hxreborn" ]; then
        if [ ! -f "$TOOLS_DIR/hxreborn-patches.mpp" ]; then
            echo "Downloading hxreborn/morphe-patches bundle (MovieBox)..."
            if command -v gh >/dev/null 2>&1; then
                gh release download --repo hxreborn/morphe-patches --pattern "*.mpp" --output "$TOOLS_DIR/hxreborn-patches.mpp" || true
            fi
            if [ ! -f "$TOOLS_DIR/hxreborn-patches.mpp" ] || [ ! -s "$TOOLS_DIR/hxreborn-patches.mpp" ]; then
                PATCH_URL=$(curl -sL https://api.github.com/repos/hxreborn/morphe-patches/releases/latest | grep -o 'https://[^"]*patches-[^"]*\.mpp' | head -n 1)
                [ -z "$PATCH_URL" ] && PATCH_URL="https://github.com/hxreborn/morphe-patches/releases/download/v1.65.0/patches-1.65.0.mpp"
                curl -sL "$PATCH_URL" -o "$TOOLS_DIR/hxreborn-patches.mpp"
            fi
            echo "Downloaded hxreborn patches to $TOOLS_DIR/hxreborn-patches.mpp"
        fi
    elif [ "$patch_source" = "kveld9" ]; then
        if [ ! -f "$TOOLS_DIR/kveld9-patches.mpp" ]; then
            echo "Downloading kveld9/kveld-extra-morphe-patches bundle (CapCut)..."
            PATCH_URL=$(curl -sL https://codeberg.org/api/v1/repos/kveld9/kveld-extra-morphe-patches/releases/latest | grep -o 'https://[^"]*patches-[^"]*\.mpp' | head -n 1)
            [ -z "$PATCH_URL" ] && PATCH_URL="https://codeberg.org/kveld9/kveld-extra-morphe-patches/releases/download/v1.36.4/patches-1.36.4.mpp"
            curl -sL "$PATCH_URL" -o "$TOOLS_DIR/kveld9-patches.mpp"
            echo "Downloaded kveld9 patches to $TOOLS_DIR/kveld9-patches.mpp"
        fi
    else
        # Official MorpheApp/morphe-patches for YouTube & YouTube Music
        if [ ! -f "$TOOLS_DIR/morphe-patches.mpp" ]; then
            echo "Downloading MorpheApp/morphe-patches bundle (YouTube & YouTube Music)..."
            if command -v gh >/dev/null 2>&1; then
                gh release download --repo MorpheApp/morphe-patches --pattern "*.mpp" --output "$TOOLS_DIR/morphe-patches.mpp" || true
            fi
            if [ ! -f "$TOOLS_DIR/morphe-patches.mpp" ] || [ ! -s "$TOOLS_DIR/morphe-patches.mpp" ]; then
                PATCH_URL=$(curl -sL https://api.github.com/repos/MorpheApp/morphe-patches/releases/latest | grep -o 'https://[^"]*patches-[^"]*\.mpp' | head -n 1)
                [ -z "$PATCH_URL" ] && PATCH_URL="https://github.com/MorpheApp/morphe-patches/releases/download/v1.47.0/patches-1.47.0.mpp"
                curl -sL "$PATCH_URL" -o "$TOOLS_DIR/morphe-patches.mpp"
            fi
            echo "Downloaded Morphe patches to $TOOLS_DIR/morphe-patches.mpp"
        fi
    fi
}

# Merge split APK bundle (.apkm/.xapk/.apks) into standalone APK via REAndroid/APKEditor
merge_apk_bundle() {
    local bundle_file="$1"
    local out_apk="$2"
    if [ ! -f "$TOOLS_DIR/apkeditor.jar" ]; then
        echo "Downloading REAndroid/APKEditor..."
        if command -v gh >/dev/null 2>&1; then
            gh release download --repo REAndroid/APKEditor --pattern "*.jar" --output "$TOOLS_DIR/apkeditor.jar" || true
        fi
        if [ ! -f "$TOOLS_DIR/apkeditor.jar" ] || [ ! -s "$TOOLS_DIR/apkeditor.jar" ]; then
            local editor_url
            editor_url=$(curl -sL https://api.github.com/repos/REAndroid/APKEditor/releases/latest | grep -o 'https://[^"]*APKEditor-[^"]*\.jar' | head -n 1)
            [ -z "$editor_url" ] && editor_url="https://github.com/REAndroid/APKEditor/releases/download/V1.4.9/APKEditor-1.4.9.jar"
            curl -sL "$editor_url" -o "$TOOLS_DIR/apkeditor.jar"
        fi
    fi
    echo "Merging split bundle '$bundle_file' into standalone APK '$out_apk'..."
    java -jar "$TOOLS_DIR/apkeditor.jar" m -i "$bundle_file" -o "$out_apk" -clean-meta -f
    rm -f "$bundle_file"
}

# Fetch base APK from trusted source if not already in workspace
fetch_base_apk() {
    local app="$1"
    local base_path="$WORKSPACE/base-${app}.apk"

    if [ "$app" = "youtube-music" ] && [ -f "$WORKSPACE/base-youtubemusic.apk" ] && [ ! -f "$base_path" ]; then
        cp "$WORKSPACE/base-youtubemusic.apk" "$base_path"
    elif [ "$app" = "youtubemusic" ] && [ -f "$WORKSPACE/base-youtube-music.apk" ] && [ ! -f "$base_path" ]; then
        cp "$WORKSPACE/base-youtube-music.apk" "$base_path"
    fi

    # Check minimum APK size (corrupt/empty file check)
    if [ -f "$base_path" ]; then
        local sz=$(wc -c < "$base_path" 2>/dev/null || echo 0)
        if [ "$sz" -lt 10000000 ]; then
            echo "Notice: Existing base APK '$base_path' is too small ($sz bytes). Removing..."
            rm -f "$base_path"
        else
            echo "Base APK '$base_path' already exists in workspace."
            return 0
        fi
    fi

    if [ -n "$CUSTOM_URL" ]; then
        echo "Downloading base APK from provided custom URL: $CUSTOM_URL"
        curl -sL -A "Mozilla/5.0 (Android; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0" "$CUSTOM_URL" -o "$base_path"
        return 0
    fi

    echo "Fetching base APK for '$app'..."

    if [ "$app" = "moviebox" ]; then
        local mb_ver
        mb_ver=$(python3 -c '
import json, urllib.request
try:
    req = urllib.request.Request("https://raw.githubusercontent.com/hxreborn/morphe-patches/main/patches-list.json", headers={"User-Agent": "SDA-Store"})
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.load(r)
    patches = data.get("patches", data) if isinstance(data, dict) else data
    for p in patches:
        for pkg in (p.get("compatiblePackages") or []):
            if pkg.get("packageName") == "com.community.oneroom" and pkg.get("targets"):
                v = pkg["targets"][0].get("version", "")
                if v:
                    print(v)
                    raise SystemExit(0)
except Exception:
    pass
' 2>/dev/null || true)
        [ -z "$mb_ver" ] && mb_ver="4.0.03.1020.03"

        echo "Fetching verified Morphe-compatible MovieBox base APK (v${mb_ver} - com.community.oneroom) via Uptodown..."
        python3 scripts/uptodown.py download "https://com-community-oneroom.en.uptodown.com/android" "$mb_ver" "$base_path" "arm64-v8a" || true
        if [ ! -f "$base_path" ] && [ -f "$WORKSPACE/base-${app}.apkm" ]; then
            merge_apk_bundle "$WORKSPACE/base-${app}.apkm" "$base_path"
        fi

        if [ ! -f "$base_path" ] || [ ! -s "$base_path" ] || [ $(wc -c < "$base_path" 2>/dev/null || echo 0) -lt 10000000 ]; then
            echo "Fallback to direct archive URL for MovieBox v${mb_ver}..."
            curl -sL -f -A "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36" \
                "https://download.moviebox.gg/Files/moviebox-v-${mb_ver}.apk" -o "$base_path" || true
        fi
        return 0
    fi

    if [ "$app" = "capcut" ]; then
        local capcut_ver
        capcut_ver=$(python3 -c '
import json, urllib.request
try:
    req = urllib.request.Request("https://codeberg.org/kveld9/kveld-extra-morphe-patches/raw/branch/main/patches-list.json", headers={"User-Agent": "SDA-Store"})
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.load(r)
    patches = data.get("patches", data) if isinstance(data, dict) else data
    for p in patches:
        for pkg in (p.get("compatiblePackages") or []):
            if pkg.get("packageName") == "com.lemon.lvoverseas" and pkg.get("targets"):
                v = pkg["targets"][0].get("version", "")
                if v:
                    print(v)
                    raise SystemExit(0)
except Exception:
    pass
' 2>/dev/null || true)
        [ -z "$capcut_ver" ] && capcut_ver="20.5.0"

        echo "Fetching verified kveld9-compatible CapCut base APK (v${capcut_ver} - com.lemon.lvoverseas)..."
        python3 scripts/apkmirror_download.py \
            --app-url "https://www.apkmirror.com/apk/bytedance-pte-ltd/capcut" \
            --version "$capcut_ver" \
            --arch "arm64-v8a" \
            --output "$base_path" || true

        if [ ! -f "$base_path" ] || [ ! -s "$base_path" ] || [ $(wc -c < "$base_path" 2>/dev/null || echo 0) -lt 10000000 ]; then
            echo "Fallback to Uptodown release for CapCut v${capcut_ver}..."
            python3 scripts/uptodown.py download "https://viamaker.en.uptodown.com/android" "$capcut_ver" "$base_path" "arm64-v8a" || true
            if [ ! -f "$base_path" ] && [ -f "$WORKSPACE/base-${app}.apkm" ]; then
                merge_apk_bundle "$WORKSPACE/base-${app}.apkm" "$base_path"
            fi
        fi
        return 0
    fi

    # Lookup in data/patches/ TOML configs
    local toml_file="data/patches/${app}.toml"
    if [ ! -f "$toml_file" ]; then
        toml_file=$(ls data/patches/*${app}*.toml 2>/dev/null | head -n 1 || true)
    fi

    if [ -f "$toml_file" ]; then
        echo "Found patch configuration in $toml_file"
        local uptodown_url=$(grep -E '^\s*uptodown-dlurl\s*=' "$toml_file" | head -n 1 | cut -d'"' -f2 || true)
        local archive_url=$(grep -E '^\s*archive-dlurl\s*=' "$toml_file" | head -n 1 | cut -d'"' -f2 || true)

        local target_ver=""
        if [ "$app" = "youtube" ]; then
            target_ver="21.40.161"
        elif [ "$app" = "youtube-music" ] || [ "$app" = "youtubemusic" ]; then
            target_ver="9.40.51"
        fi

        if [ -n "$uptodown_url" ]; then
            if [ -n "$target_ver" ]; then
                echo "Attempting to resolve & download verified base APK v$target_ver via Uptodown..."
                if python3 scripts/uptodown.py download "$uptodown_url" "$target_ver" "$base_path" "arm64-v8a"; then
                    echo "Successfully downloaded verified base APK (v$target_ver) via Uptodown!"
                    return 0
                fi
            fi

            echo "Attempting latest release via Uptodown ($uptodown_url)..."
            if python3 scripts/uptodown.py download "$uptodown_url" "" "$base_path" "arm64-v8a"; then
                echo "Successfully downloaded base APK via Uptodown!"
                return 0
            fi
        fi

        if [ ! -f "$base_path" ] || [ ! -s "$base_path" ]; then
            if [ -n "$archive_url" ]; then
                echo "Attempting direct download from archive mirror ($archive_url)..."
                curl -sL -A "Mozilla/5.0" "$archive_url" -o "$base_path" || true
            fi
        fi
    fi

    if [ ! -f "$base_path" ] || [ ! -s "$base_path" ]; then
        echo "Notice: Base APK for '$app' could not be downloaded automatically."
        echo "Please place clean '$base_path' into workspace/ or specify custom_apk_url in workflow dispatch."
        return 1
    fi
}

# Patch and sign single app
patch_app() {
    local app="$1"
    local base_apk="$WORKSPACE/base-${app}.apk"
    local output_apk="$BUILD_DIR/${app}-patched-arm64-v8a.apk"

    fetch_base_apk "$app" || return 1

    echo "Applying patches to $base_apk..."
    if [ "$app" = "moviebox" ]; then
        setup_morphe_tools "hxreborn"
        echo "Patching MovieBox using Morphe CLI & hxreborn patches..."
        java -jar "$TOOLS_DIR/morphe-cli.jar" patch \
            -p "$TOOLS_DIR/hxreborn-patches.mpp" \
            -f \
            -o "$output_apk" \
            "$base_apk"
    elif [ "$app" = "capcut" ]; then
        setup_morphe_tools "kveld9"
        echo "Patching CapCut using Morphe CLI & kveld9 extra patches (com.lemon.lvoverseas)..."
        java -jar "$TOOLS_DIR/morphe-cli.jar" patch \
            -p "$TOOLS_DIR/kveld9-patches.mpp" \
            -f \
            -o "$output_apk" \
            "$base_apk"
    elif [ "$app" = "youtube" ]; then
        setup_morphe_tools "morphe"
        echo "Patching YouTube using official Morphe CLI & Morphe patches (com.google.android.youtube)..."
        java -jar "$TOOLS_DIR/morphe-cli.jar" patch \
            -p "$TOOLS_DIR/morphe-patches.mpp" \
            --continue-on-error \
            -f \
            -o "$output_apk" \
            "$base_apk"
    elif [ "$app" = "youtube-music" ] || [ "$app" = "youtubemusic" ]; then
        setup_morphe_tools "morphe"
        echo "Patching YouTube Music using official Morphe CLI & Morphe patches (com.google.android.apps.youtube.music)..."
        java -jar "$TOOLS_DIR/morphe-cli.jar" patch \
            -p "$TOOLS_DIR/morphe-patches.mpp" \
            --continue-on-error \
            -f \
            -o "$output_apk" \
            "$base_apk"
    else
        setup_tools
        echo "Patching $app using RVX CLI..."
        if [ -f "$TOOLS_DIR/cli.jar" ] && [ -f "$TOOLS_DIR/patches.rvp" ]; then
            java -jar "$TOOLS_DIR/cli.jar" patch \
                -p "$TOOLS_DIR/patches.rvp" \
                -f \
                --purge \
                --signer "SDA Store" \
                -o "$output_apk" \
                "$base_apk"
        else
            echo "Error: CLI ($TOOLS_DIR/cli.jar) or patches bundle ($TOOLS_DIR/patches.rvp) missing."
            return 1
        fi
    fi

    echo ">>> SUCCESS: Built and signed: $output_apk"
}

case "$TARGET" in
    moviebox)
        patch_app "moviebox"
        ;;
    capcut)
        patch_app "capcut"
        ;;
    youtube)
        patch_app "youtube"
        ;;
    youtubemusic|youtube-music)
        patch_app "youtube-music"
        ;;
    reddit)
        patch_app "reddit"
        ;;
    twitter)
        patch_app "twitter"
        ;;
    instagram)
        patch_app "instagram"
        ;;
    tiktok)
        patch_app "tiktok"
        ;;
    bravebrowser|brave)
        patch_app "brave"
        ;;
    duolingo)
        patch_app "duolingo"
        ;;
    discord)
        patch_app "discord"
        ;;
    photos)
        patch_app "photos"
        ;;
    all|all-flagships)
        echo "Building flagship apps suite..."
        for a in moviebox capcut youtube youtube-music reddit; do
            echo "--- Starting patch for $a ---"
            patch_app "$a" || true
        done
        ;;
    all-apps)
        echo "Building all configured apps in data/patches/..."
        for f in data/patches/*.toml; do
            app_slug=$(basename "$f" .toml)
            echo "--- Starting patch for $app_slug ---"
            patch_app "$app_slug" || true
        done
        ;;
    *)
        patch_app "$TARGET"
        ;;
esac

echo "========================================================"
echo "Build complete. Output files in $BUILD_DIR:"
ls -lh "$BUILD_DIR" || true
echo "========================================================"
