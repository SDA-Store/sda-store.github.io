/**
 * MASTER DESIGN SYSTEM SCRIPT
 * SDA Store - Application Logic & Interactive Micro-Physics
 */

(() => {
    'use strict';

    // State
    let appsData = [];
    let statsData = null;
    let currentCategory = 'all';
    let currentArch = 'all';
    let currentSort = 'name';
    let searchQuery = '';
    let activeModalApp = null;

    const STATS_REPO = 'SDA-Store/sda-store.github.io';
    const STATS_CACHE_KEY = 'sda_store_live_stats_v1';
    const STATS_CACHE_TTL_MS = 15 * 60 * 1000;

    // DOM Elements
    const DOM = {
        appsGrid: document.getElementById('appsGrid'),
        noResults: document.getElementById('noResults'),
        searchInput: document.getElementById('searchInput'),
        searchClearBtn: document.getElementById('searchClearBtn'),
        categoryPills: document.getElementById('categoryPills'),
        archFilter: document.getElementById('archFilter'),
        sortFilter: document.getElementById('sortFilter'),
        resetFiltersBtn: document.getElementById('resetFiltersBtn'),
        themeToggleBtn: document.getElementById('themeToggleBtn'),
        themeIcon: document.getElementById('themeIcon'),
        toast: document.getElementById('toast'),
        toastMsg: document.getElementById('toastMsg'),

        // Store Telemetry HUD
        statTotalDownloads: document.getElementById('statTotalDownloads'),
        statReleaseAssets: document.getElementById('statReleaseAssets'),
        statTotalApps: document.getElementById('statTotalApps'),
        statTotalPatches: document.getElementById('statTotalPatches'),
        statTotalReleases: document.getElementById('statTotalReleases'),
        statLatestBuild: document.getElementById('statLatestBuild'),
        statsTopBuilds: document.getElementById('statsTopBuilds'),
        statsSourceText: document.getElementById('statsSourceText'),
        statScopeNote: document.getElementById('statScopeNote'),
        statUpdatedAt: document.getElementById('statUpdatedAt'),

        // Patch Modal
        patchModal: document.getElementById('patchModal'),
        modalAppIcon: document.getElementById('modalAppIcon'),
        modalAppName: document.getElementById('modalAppName'),
        modalAppVersion: document.getElementById('modalAppVersion'),
        modalAppArch: document.getElementById('modalAppArch'),
        modalAppDownloads: document.getElementById('modalAppDownloads'),
        modalPatchCount: document.getElementById('modalPatchCount'),
        modalPatchesList: document.getElementById('modalPatchesList'),
        patchSearchInput: document.getElementById('patchSearchInput'),
        modalCloseBtn: document.getElementById('modalCloseBtn'),
        modalDirectDownloadBtn: document.getElementById('modalDirectDownloadBtn'),
        modalObtainiumBtn: document.getElementById('modalObtainiumBtn'),
        copyPatchesBtn: document.getElementById('copyPatchesBtn'),

        // Obtainium Guide Modal
        obtainiumGuideBtn: document.getElementById('obtainiumGuideBtn'),
        obtainiumGuideCardBtn: document.getElementById('obtainiumGuideCardBtn'),
        obtainiumModal: document.getElementById('obtainiumModal'),
        obtainiumModalCloseBtn: document.getElementById('obtainiumModalCloseBtn'),
        obtainiumGotItBtn: document.getElementById('obtainiumGotItBtn'),

        // Report Issue Modal
        reportModal: document.getElementById('reportModal'),
        reportIssueBtn: document.getElementById('reportIssueBtn'),
        footerReportLink: document.getElementById('footerReportLink'),
        reportModalCloseBtn: document.getElementById('reportModalCloseBtn'),
        reportAppSelect: document.getElementById('reportAppSelect'),
        reportCategorySelect: document.getElementById('reportCategorySelect'),
        reportDeviceInput: document.getElementById('reportDeviceInput'),
        reportDetailsInput: document.getElementById('reportDetailsInput'),
        reportSubmitGithubBtn: document.getElementById('reportSubmitGithubBtn'),
        reportCopyTemplateBtn: document.getElementById('reportCopyTemplateBtn'),

        // Request App Modal
        requestModal: document.getElementById('requestModal'),
        requestAppBtn: document.getElementById('requestAppBtn'),
        footerRequestLink: document.getElementById('footerRequestLink'),
        requestModalCloseBtn: document.getElementById('requestModalCloseBtn'),
        reqAppNameInput: document.getElementById('reqAppNameInput'),
        reqSourceLinkInput: document.getElementById('reqSourceLinkInput'),
        reqFeaturesInput: document.getElementById('reqFeaturesInput'),
        reqSubmitGithubBtn: document.getElementById('reqSubmitGithubBtn'),
        reqCopyTemplateBtn: document.getElementById('reqCopyTemplateBtn')
    };

    /**
     * Initialize Application
     */
    async function init() {
        setupTheme();
        setupEventListeners();
        await Promise.all([loadAppsData(), loadStatsData()]);
        renderStatsHUD();
        if (appsData.length > 0) {
            renderApps();
        }
        handleUrlParams();
        refreshLiveGitHubStats();
    }

    /**
     * Handle URL Deep Links (?app=..., ?search=..., ?category=...)
     * Enables direct search engine indexing and link-sharing into specific apps
     */
    function handleUrlParams() {
        try {
            const params = new URLSearchParams(window.location.search);
            const appId = params.get('app');
            const search = params.get('search');
            const category = params.get('category');

            if (category && DOM.categoryPills) {
                const targetPill = Array.from(DOM.categoryPills.querySelectorAll('.category-pill')).find(
                    p => (p.dataset.category || '').toLowerCase() === category.toLowerCase()
                );
                if (targetPill) {
                    DOM.categoryPills.querySelectorAll('.category-pill').forEach(p => p.classList.remove('active'));
                    targetPill.classList.add('active');
                    currentCategory = targetPill.dataset.category;
                    renderApps();
                }
            }

            if (search && DOM.searchInput) {
                DOM.searchInput.value = search;
                searchQuery = search;
                if (DOM.searchClearBtn) DOM.searchClearBtn.classList.remove('hidden');
                renderApps();
                const catalogEl = document.getElementById('catalog');
                if (catalogEl) {
                    catalogEl.scrollIntoView({ behavior: 'smooth' });
                }
            }

            if (appId) {
                const targetApp = appsData.find(a => (a.id || '').toLowerCase() === appId.toLowerCase());
                if (targetApp) {
                    setTimeout(() => {
                        openPatchModal(targetApp.id);
                    }, 200);
                }
            }
        } catch (e) {
            console.warn('URL params parsing failed:', e);
        }
    }

    /**
     * Theme Toggle System (Default: Light #fafafa Editorial Canvas)
     */
    function setupTheme() {
        const savedTheme = localStorage.getItem('sda_store_theme') || 'light';
        setTheme(savedTheme);

        if (DOM.themeToggleBtn) {
            DOM.themeToggleBtn.addEventListener('click', () => {
                const current = document.documentElement.getAttribute('data-theme') || 'light';
                const next = current === 'dark' ? 'light' : 'dark';
                setTheme(next);
            });
        }
    }

    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('sda_store_theme', theme);

        if (DOM.themeIcon) {
            if (theme === 'dark') {
                DOM.themeIcon.className = 'fa-solid fa-sun';
            } else {
                DOM.themeIcon.className = 'fa-solid fa-moon';
            }
        }
    }

    /**
     * Load Apps Data from local data/apps.json
     */
    async function loadAppsData() {
        try {
            const response = await fetch('data/apps.json?v=3.3', { cache: 'no-cache' });
            if (!response.ok) throw new Error('Network error');
            const data = await response.json();
            appsData = data.apps || [];
            populateReportAppOptions();
        } catch (err) {
            console.warn('Could not load data/apps.json via fetch:', err);
            if (DOM.appsGrid) {
                DOM.appsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; background: var(--bg-card); border-radius: 24px; border: 1px solid var(--border-subtle);">
                        <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; color: #f59e0b; margin-bottom: 1rem;"></i>
                        <h3 style="font-family: var(--font-sans); font-weight: 800; font-size: 1.25rem;">Data requires HTTP Server</h3>
                        <p style="color: var(--text-muted); font-size: 0.85rem; margin-top: 0.5rem;">To test locally, run <code>python -m http.server 8000</code> or access via GitHub Pages.</p>
                    </div>
                `;
            }
        }
    }

    /**
     * Load Pre-Aggregated Store Stats from data/stats.json
     */
    async function loadStatsData() {
        try {
            const response = await fetch('data/stats.json?v=3.3', { cache: 'no-cache' });
            if (!response.ok) throw new Error('Stats not found');
            statsData = await response.json();
        } catch (err) {
            console.warn('Could not load data/stats.json:', err);
            statsData = null;
        }
    }

    /**
     * Match a GitHub release APK filename back to its catalog app entry
     */
    function matchAppFromAsset(assetName, apps) {
        const lower = (assetName || '').toLowerCase();
        if (!lower.endsWith('.apk')) return null;
        const normalizedAsset = lower.replace(/-/g, '');
        let bestMatch = null;
        let bestLen = 0;
        for (const app of apps) {
            const appId = (app.id || '').toLowerCase();
            const appSlug = (app.name || '').toLowerCase().replace(/[\s-]+/g, '');
            for (const key of [appId, appSlug]) {
                if (key && normalizedAsset.includes(key) && key.length > bestLen) {
                    bestMatch = app;
                    bestLen = key.length;
                }
            }
        }
        return bestMatch;
    }

    /**
     * Aggregate GitHub Releases JSON into store stats
     */
    function aggregateReleases(releases) {
        let totalDownloads = 0;
        let totalReleaseAssets = 0;
        let latestRelease = null;
        const perApp = {};
        const validReleases = (releases || []).filter(r => !r.draft);

        for (const rel of validReleases) {
            const tag = rel.tag_name || '';
            const publishedAt = rel.published_at || '';
            const htmlUrl = rel.html_url || '';
            if (!latestRelease) {
                latestRelease = { tag, url: htmlUrl, publishedAt };
            }
            const seenInRelease = new Set();
            for (const asset of (rel.assets || [])) {
                const name = asset.name || '';
                if (!name.toLowerCase().endsWith('.apk')) continue;
                const dl = Number(asset.download_count || 0);
                totalDownloads += dl;
                totalReleaseAssets += 1;

                const matched = matchAppFromAsset(name, appsData);
                const appId = matched ? matched.id : name.split('-')[0].toLowerCase();
                const appName = matched ? matched.name : (appId.charAt(0).toUpperCase() + appId.slice(1));

                if (!perApp[appId]) {
                    perApp[appId] = {
                        id: appId,
                        name: appName,
                        downloads: 0,
                        releases: 0,
                        latestTag: tag,
                        latestVersion: tag.replace('release-', '').replace(/^v/i, ''),
                        latestReleaseUrl: htmlUrl,
                        latestAssetDownloads: dl
                    };
                }
                perApp[appId].downloads += dl;
                if (!seenInRelease.has(appId)) {
                    perApp[appId].releases += 1;
                    seenInRelease.add(appId);
                }
            }
        }

        const topApps = Object.values(perApp).sort((a, b) => (b.downloads - a.downloads) || a.name.localeCompare(b.name));
        return {
            totalReleases: validReleases.length,
            totalReleaseAssets,
            totalDownloads,
            latestRelease,
            perApp,
            topApps,
            generatedAt: new Date().toISOString(),
            source: 'live_github_api'
        };
    }

    /**
     * Refresh GitHub Release download stats live (cached for 15 minutes)
     */
    async function refreshLiveGitHubStats() {
        try {
            const cachedRaw = localStorage.getItem(STATS_CACHE_KEY);
            if (cachedRaw) {
                const cached = JSON.parse(cachedRaw);
                if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt < STATS_CACHE_TTL_MS)) {
                    const staticTime = statsData?.generatedAt ? new Date(statsData.generatedAt).getTime() : 0;
                    const cachedTime = cached.generatedAt ? new Date(cached.generatedAt).getTime() : 0;
                    if (!statsData || (Number(cached.totalDownloads || 0) >= Number(statsData.totalDownloads || 0) && cachedTime >= staticTime)) {
                        statsData = { ...(statsData || {}), ...cached };
                        renderStatsHUD();
                        if (appsData.length > 0) renderApps();
                    }
                    return;
                }
            }

            const allReleases = [];
            for (let page = 1; page <= 5; page += 1) {
                const res = await fetch(`https://api.github.com/repos/${STATS_REPO}/releases?per_page=100&page=${page}`, {
                    headers: { 'Accept': 'application/vnd.github.v3+json' }
                });
                if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
                const batch = await res.json();
                if (!Array.isArray(batch) || batch.length === 0) break;
                allReleases.push(...batch);
                if (batch.length < 100) break;
            }

            const liveStats = aggregateReleases(allReleases);
            liveStats.fetchedAt = Date.now();
            try {
                localStorage.setItem(STATS_CACHE_KEY, JSON.stringify(liveStats));
            } catch (_) {
                // Ignore storage quota errors
            }

            if (!statsData || liveStats.totalDownloads >= Number(statsData.totalDownloads || 0)) {
                statsData = { ...(statsData || {}), ...liveStats };
                renderStatsHUD();
                if (appsData.length > 0) renderApps();
            }
        } catch (err) {
            if (DOM.statsSourceText && statsData) {
                DOM.statsSourceText.textContent = 'SYNCED STATS';
            }
            console.info('Using pre-synced store stats:', err.message || err);
        }
    }

    /**
     * Format ISO timestamp into compact relative string
     */
    function formatRelativeSync(isoStr) {
        if (!isoStr) return 'Synced';
        const dt = new Date(isoStr);
        if (Number.isNaN(dt.getTime())) return 'Synced';
        const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
        if (diffSec < 60) return 'Synced just now';
        if (diffSec < 3600) return `Synced ${Math.floor(diffSec / 60)}m ago`;
        if (diffSec < 86400) return `Synced ${Math.floor(diffSec / 3600)}h ago`;
        return `Synced ${dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }

    /**
     * Render Store Telemetry & Download Stats HUD
     */
    function renderStatsHUD() {
        const totalApps = appsData.length || Number(statsData?.catalogApps || 0);
        const totalPatches = appsData.length
            ? appsData.reduce((sum, app) => sum + (app.patchCount || (app.patches ? app.patches.length : 0)), 0)
            : Number(statsData?.totalPatches || 0);

        const hostedCount = appsData.length
            ? appsData.filter(app => (app.assets || []).some(a => (a.downloadUrl || '').toLowerCase().includes('sda-store'))).length
            : Number(statsData?.hostedApps || 0);
        const mirrorCount = Math.max(0, totalApps - hostedCount);

        const totalDownloads = Number(statsData?.totalDownloads || 0);
        const totalAssets = Number(statsData?.totalReleaseAssets || 0);
        const totalReleases = Number(statsData?.totalReleases || 0);
        const latestTag = statsData?.latestRelease?.tag || 'vLatest';
        const latestUrl = statsData?.latestRelease?.url || `https://github.com/${STATS_REPO}/releases`;
        const topApps = Array.isArray(statsData?.topApps) ? statsData.topApps.slice(0, 4) : [];

        if (DOM.statTotalDownloads) {
            DOM.statTotalDownloads.textContent = statsData ? totalDownloads.toLocaleString() : '—';
        }
        if (DOM.statReleaseAssets) {
            DOM.statReleaseAssets.textContent = statsData ? `${totalAssets.toLocaleString()} APKS` : '— APKS';
        }
        if (DOM.statTotalApps) {
            DOM.statTotalApps.textContent = totalApps.toLocaleString();
        }
        if (DOM.statTotalPatches) {
            DOM.statTotalPatches.textContent = totalPatches.toLocaleString();
        }
        if (DOM.statTotalReleases) {
            DOM.statTotalReleases.textContent = statsData ? totalReleases.toLocaleString() : '—';
        }
        if (DOM.statLatestBuild) {
            DOM.statLatestBuild.textContent = latestTag;
            DOM.statLatestBuild.href = latestUrl;
        }
        if (DOM.statsSourceText) {
            DOM.statsSourceText.textContent = statsData?.source === 'live_github_api' ? 'LIVE RELEASES' : 'SYNCED RELEASES';
        }
        if (DOM.statScopeNote) {
            DOM.statScopeNote.textContent = `${hostedCount} CI-hosted • ${mirrorCount} upstream`;
        }
        if (DOM.statUpdatedAt) {
            DOM.statUpdatedAt.textContent = formatRelativeSync(statsData?.generatedAt);
        }

        if (DOM.statsTopBuilds) {
            if (topApps.length === 0) {
                DOM.statsTopBuilds.innerHTML = '<div class="hud-top-row-skeleton">No release metrics loaded yet.</div>';
            } else {
                DOM.statsTopBuilds.innerHTML = topApps.map((item, idx) => `
                    <button type="button" class="hud-top-row" data-app-id="${escapeHtml(item.id)}" data-release-url="${escapeHtml(item.latestReleaseUrl || latestUrl)}">
                        <span class="hud-top-row-left">
                            <span class="hud-top-rank">0${idx + 1}</span>
                            <span class="hud-top-name">${escapeHtml(item.name)}</span>
                            <span class="hud-top-ver">${escapeHtml(item.latestTag || '')}</span>
                        </span>
                        <span class="hud-top-count">${Number(item.downloads || 0).toLocaleString()} dl</span>
                    </button>
                `).join('');

                DOM.statsTopBuilds.querySelectorAll('.hud-top-row').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const targetId = btn.getAttribute('data-app-id');
                        const relUrl = btn.getAttribute('data-release-url');
                        if (targetId && appsData.some(a => a.id === targetId)) {
                            openPatchModal(targetId);
                        } else if (relUrl) {
                            window.open(relUrl, '_blank', 'noopener,noreferrer');
                        }
                    });
                });
            }
        }
    }

    /**
     * Generate elegant monogram SVG fallback data URI for any application
     */
    function getFallbackIconUri(name) {
        const clean = (name || 'App').trim();
        const initials = clean.split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'A';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#27272a"/><stop offset="100%" stop-color="#09090b"/></linearGradient></defs><rect width="100" height="100" rx="26" fill="url(#g)" stroke="#3f3f46" stroke-width="2"/><text x="50" y="60" text-anchor="middle" fill="#fafafa" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-weight="800" font-size="34" letter-spacing="-1">${initials}</text></svg>`;
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    /**
     * Render filtered and sorted apps grid with Master Cards
     */
    function renderApps() {
        const filtered = getFilteredApps();

        if (filtered.length === 0) {
            DOM.appsGrid.innerHTML = '';
            DOM.noResults.classList.remove('hidden');
            return;
        }

        DOM.noResults.classList.add('hidden');

        DOM.appsGrid.innerHTML = filtered.map(app => {
            const targetAsset = pickBestAsset(app, currentArch);
            const fileSizeMB = targetAsset && targetAsset.size 
                ? (targetAsset.size / (1024 * 1024)).toFixed(1) + ' MB' 
                : 'Direct APK';
            const archLabel = targetAsset && targetAsset.arch 
                ? (targetAsset.arch === 'arm64' ? 'ARM64-v8a' : (targetAsset.arch === 'arm' ? 'ARM-v7a' : (targetAsset.arch.toLowerCase() === 'universal' ? 'Universal' : targetAsset.arch.toUpperCase()))) 
                : 'ARM64-v8a';
            const versionStr = app.version ? (String(app.version).toLowerCase().startsWith('v') ? app.version : `v${app.version}`) : 'vLatest';

            const displayPatches = (app.patches || []).slice(0, 3);
            const remainingPatches = Math.max(0, (app.patchCount || app.patches.length) - displayPatches.length);
            const releasesUrl = getReleasesPageUrl(app);
            const obtainiumUrl = generateObtainiumUrl(app, targetAsset);

            // Flagship card accent (MovieBox gets emerald accent line)
            const isFlagship = app.id === 'moviebox';
            const topAccentClass = isFlagship ? 'card-top-accent-emerald' : 'card-top-accent';

            const fallbackSrc = getFallbackIconUri(app.name);
            const iconSrc = app.icon ? `${app.icon}?v=3.0` : fallbackSrc;
            const isSdaHosted = (app.assets || []).some(a => (a.downloadUrl || '').toLowerCase().includes('sda-store'));
            const appStat = isSdaHosted && statsData && statsData.perApp ? statsData.perApp[app.id] : null;
            const appDownloads = appStat ? Number(appStat.downloads || 0) : 0;
            const appReleases = appStat ? Number(appStat.releases || 0) : 0;

            return `
                <article class="app-card" data-app-id="${escapeHtml(app.id)}">
                    <div class="${topAccentClass}"></div>
                    <div>
                        <div class="app-card-top">
                            <div class="app-icon-box">
                                <img class="app-icon-img" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(app.name)}" onerror="this.onerror=null;this.src='${fallbackSrc}';">
                            </div>
                            <div class="app-meta-box">
                                <span class="app-category-text">${escapeHtml(app.category || 'App')}</span>
                                <h3 class="app-name-title" title="${escapeHtml(app.name)}">${escapeHtml(app.name)}</h3>
                                <div class="app-badges-flex">
                                    <span class="chip-version">${escapeHtml(versionStr)}</span>
                                    <span class="chip-arch">${escapeHtml(archLabel)}</span>
                                    ${appDownloads > 0 ? `<span class="chip-verified" title="${escapeHtml(`${appDownloads.toLocaleString()} GitHub Release downloads across ${appReleases} CI build(s)`)}"><i class="fa-solid fa-download"></i> ${escapeHtml(appDownloads.toLocaleString())}</span>` : ''}
                                </div>
                            </div>
                        </div>

                        <p class="app-description-p">${escapeHtml(app.description || '')}</p>

                        <!-- Highlights Preview -->
                        <div class="patches-preview-wrap">
                            ${displayPatches.map(p => `<span class="patch-chip">${escapeHtml(p)}</span>`).join('')}
                            ${remainingPatches > 0 ? `<span class="patch-chip patch-chip-more" onclick="window.sdaStore.openPatchModal('${escapeHtml(app.id)}')">+${remainingPatches} more</span>` : ''}
                        </div>
                    </div>

                    <!-- Actions -->
                    <div class="app-action-grid">
                        <div class="action-row-buttons">
                            <a href="${escapeHtml(targetAsset?.downloadUrl || '#')}" 
                               class="btn btn-primary btn-apk-download" 
                               download="${escapeHtml(targetAsset?.name || 'app.apk')}"
                               data-app-name="${escapeHtml(app.name)}"
                               rel="noopener">
                                <i class="fa-solid fa-download"></i>
                                <span>Download Latest APK</span>
                            </a>
                            <div class="action-row-secondary">
                                <a href="${escapeHtml(releasesUrl)}" 
                                   class="btn-releases-ghost" 
                                   title="View previous releases and version history on GitHub"
                                   target="_blank" rel="noopener">
                                    <i class="fa-solid fa-clock-rotate-left"></i>
                                    <span>Releases</span>
                                </a>
                                <a href="${escapeHtml(obtainiumUrl)}" 
                                   class="btn-obtainium-ghost" 
                                   title="Add to Obtainium for automatic updates"
                                   target="_blank" rel="noopener">
                                    <i class="fa-solid fa-arrows-rotate"></i>
                                    <span>Obtainium</span>
                                </a>
                            </div>
                        </div>
                        <div class="action-row-meta">
                            <button class="btn-text-patches" onclick="window.sdaStore.openPatchModal('${escapeHtml(app.id)}')">
                                <i class="fa-solid fa-list-check"></i>
                                <span>View all ${app.patchCount || app.patches.length} patches</span>
                            </button>
                            <span>${escapeHtml(fileSizeMB)}</span>
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    }

    /**
     * Choose best APK asset
     */
    function pickBestAsset(app, requestedArch) {
        if (!app.assets || app.assets.length === 0) return null;

        if (requestedArch !== 'all') {
            const exactMatch = app.assets.find(a => a.arch === requestedArch);
            if (exactMatch) return exactMatch;
        }

        return app.assets.find(a => a.arch === 'arm64') ||
               app.assets.find(a => a.arch === 'universal') ||
               app.assets.find(a => a.arch === 'arm') ||
               app.assets[0];
    }

    /**
     * Filter & Sort logic
     */
    function getFilteredApps() {
        return appsData.filter(app => {
            if (currentCategory !== 'all' && app.category !== currentCategory) {
                return false;
            }

            if (currentArch !== 'all') {
                const hasArch = (app.assets || []).some(a => a.arch === currentArch || a.arch === 'universal');
                if (!hasArch) return false;
            }

            if (searchQuery.trim() !== '') {
                const q = searchQuery.toLowerCase();
                const matchName = (app.name || '').toLowerCase().includes(q);
                const matchBrand = (app.brand || '').toLowerCase().includes(q);
                const matchCategory = (app.category || '').toLowerCase().includes(q);
                const matchDesc = (app.description || '').toLowerCase().includes(q);
                const matchPatch = (app.patches || []).some(p => p.toLowerCase().includes(q));

                if (!matchName && !matchBrand && !matchCategory && !matchDesc && !matchPatch) {
                    return false;
                }
            }

            return true;
        }).sort((a, b) => {
            if (currentSort === 'name') {
                return a.name.localeCompare(b.name);
            }
            if (currentSort === 'downloads') {
                const dlA = Number(statsData?.perApp?.[a.id]?.downloads || 0);
                const dlB = Number(statsData?.perApp?.[b.id]?.downloads || 0);
                if (dlB !== dlA) return dlB - dlA;
                return a.name.localeCompare(b.name);
            }
            if (currentSort === 'patches') {
                return (b.patchCount || 0) - (a.patchCount || 0);
            }
            if (currentSort === 'updated') {
                return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
            }
            return 0;
        });
    }

    /**
     * Get Releases Index Page for an application
     */
    function getReleasesPageUrl(app) {
        if (!app.releaseUrl) return 'https://github.com/SDA-Store/sda-store.github.io/releases';
        return app.releaseUrl.replace(/\/(tag\/[^/?#]+|latest)[/?#]?.*$/, '');
    }

    /**
     * Generate 1-Click Obtainium Deep Link Config URL
     */
    function generateObtainiumUrl(app, targetAsset) {
        const dlUrl = targetAsset?.downloadUrl || '';
        let repoUrl = 'https://github.com/SDA-Store/sda-store.github.io';
        const ghMatch = dlUrl.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)/i);
        if (ghMatch) {
            repoUrl = `https://github.com/${ghMatch[1]}`;
        } else if (app.releaseUrl) {
            repoUrl = app.releaseUrl.replace(/\/releases.*$/, '');
        }

        let filterRegex = `^${escapeRegex(app.id)}.*\\.apk$`;
        if (dlUrl) {
            const rawFilename = dlUrl.split('/').pop().split('?')[0];
            const escaped = escapeRegex(rawFilename);
            const wildcarded = escaped.replace(
                /(-v?)(\d[\s\S]*?)(?=-(?:arm64-v8a|arm-v7a|armeabi-v7a|all|universal)\\\.apk$)/i,
                '$1.*'
            );
            filterRegex = `^${wildcarded}$`;
        }

        const obtainiumConfig = {
            id: app.packageName || app.id,
            name: `${app.name} (${app.brand || 'SDA Store'})`,
            url: repoUrl,
            author: 'SDA Store',
            additionalSettings: JSON.stringify({
                apkFilterRegEx: filterRegex
            })
        };

        const uriScheme = `obtainium://app/${JSON.stringify(obtainiumConfig)}`;
        return `https://apps.obtainium.imranr.dev/redirect?r=${encodeURIComponent(uriScheme)}`;
    }

    /**
     * Open Patch Details Modal
     */
    function openPatchModal(appId) {
        const app = appsData.find(a => a.id === appId);
        if (!app) return;

        activeModalApp = app;
        const targetAsset = pickBestAsset(app, currentArch);
        const versionStr = app.version ? (String(app.version).toLowerCase().startsWith('v') ? app.version : `v${app.version}`) : 'vLatest';
        const archLabel = targetAsset && targetAsset.arch 
            ? (targetAsset.arch === 'arm64' ? 'ARM64-v8a' : (targetAsset.arch === 'arm' ? 'ARM-v7a' : (targetAsset.arch.toLowerCase() === 'universal' ? 'Universal' : targetAsset.arch.toUpperCase()))) 
            : 'ARM64-v8a';

        const fallbackSrc = getFallbackIconUri(app.name);
        DOM.modalAppIcon.src = app.icon ? `${app.icon}?v=3.0` : fallbackSrc;
        DOM.modalAppIcon.onerror = () => { DOM.modalAppIcon.src = fallbackSrc; };
        DOM.modalAppName.textContent = app.name;
        DOM.modalAppVersion.textContent = versionStr;
        if (DOM.modalAppArch) {
            DOM.modalAppArch.textContent = archLabel;
        }
        if (DOM.modalAppDownloads) {
            const isSdaHosted = (app.assets || []).some(a => (a.downloadUrl || '').toLowerCase().includes('sda-store'));
            const appStat = isSdaHosted ? statsData?.perApp?.[app.id] : null;
            const dl = Number(appStat?.downloads || 0);
            const rels = Number(appStat?.releases || 0);
            if (dl > 0) {
                DOM.modalAppDownloads.innerHTML = `<i class="fa-solid fa-download"></i> ${escapeHtml(dl.toLocaleString())} downloads`;
                DOM.modalAppDownloads.title = `Across ${rels} SDA Store CI release(s)`;
                DOM.modalAppDownloads.classList.remove('hidden');
            } else {
                DOM.modalAppDownloads.classList.add('hidden');
            }
        }
        DOM.modalPatchCount.textContent = `${app.patchCount || (app.patches || []).length} Patches Applied`;
        DOM.modalDirectDownloadBtn.href = targetAsset ? targetAsset.downloadUrl : '#';
        DOM.modalDirectDownloadBtn.setAttribute('download', targetAsset ? targetAsset.name : 'app.apk');
        DOM.modalDirectDownloadBtn.setAttribute('data-app-name', app.name);
        DOM.modalDirectDownloadBtn.removeAttribute('target');
        if (DOM.modalObtainiumBtn) {
            DOM.modalObtainiumBtn.href = generateObtainiumUrl(app, targetAsset);
        }

        DOM.patchSearchInput.value = '';
        renderModalPatchList(app.patches || []);

        DOM.patchModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';

        if (typeof window.gtag === 'function') {
            window.gtag('event', 'view_patches', {
                app_id: app.id,
                app_name: app.name
            });
        }
    }

    function closePatchModal() {
        DOM.patchModal.classList.add('hidden');
        document.body.style.overflow = '';
        activeModalApp = null;
    }

    function renderModalPatchList(patches) {
        const q = DOM.patchSearchInput.value.toLowerCase().trim();
        const filtered = q ? patches.filter(p => p.toLowerCase().includes(q)) : patches;

        if (filtered.length === 0) {
            DOM.modalPatchesList.innerHTML = `<li class="detailed-patch-item" style="color: var(--text-eyebrow); justify-content: center;">No patches matching "${escapeHtml(q)}"</li>`;
            return;
        }

        DOM.modalPatchesList.innerHTML = filtered.map(p => `
            <li class="detailed-patch-item">
                <i class="fa-solid fa-check"></i>
                <span>${escapeHtml(p)}</span>
            </li>
        `).join('');
    }

    /**
     * Copy Patches List to Clipboard
     */
    function copyPatchesToClipboard() {
        if (!activeModalApp || !activeModalApp.patches) return;
        const text = `${activeModalApp.name} (v${activeModalApp.version}) - Applied Patches:\n\n` + 
            activeModalApp.patches.map(p => `- ${p}`).join('\n');

        navigator.clipboard.writeText(text).then(() => {
            showToast('Patch list copied to clipboard!');
        }).catch(() => {
            showToast('Failed to copy');
        });
    }

    /**
     * Setup Event Listeners
     */
    function setupEventListeners() {
        // Search Input
        DOM.searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            DOM.searchClearBtn.classList.toggle('hidden', searchQuery.trim() === '');
            renderApps();
        });

        DOM.searchClearBtn.addEventListener('click', () => {
            DOM.searchInput.value = '';
            searchQuery = '';
            DOM.searchClearBtn.classList.add('hidden');
            DOM.searchInput.focus();
            renderApps();
        });

        // Keyboard Shortcut: '/' focuses search input
        window.addEventListener('keydown', (e) => {
            if (e.key === '/' && document.activeElement !== DOM.searchInput && document.activeElement.tagName !== 'INPUT') {
                e.preventDefault();
                DOM.searchInput.focus();
            }
            if (e.key === 'Escape') {
                closePatchModal();
                closeReportModal();
                closeRequestModal();
                DOM.obtainiumModal.classList.add('hidden');
                document.body.style.overflow = '';
            }
        });

        // Category Pills
        DOM.categoryPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.category-pill');
            if (!pill) return;

            DOM.categoryPills.querySelectorAll('.category-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');

            currentCategory = pill.dataset.category || 'all';
            renderApps();
        });

        // Architecture Filter
        DOM.archFilter.addEventListener('change', (e) => {
            currentArch = e.target.value;
            renderApps();
        });

        // Sort Filter
        DOM.sortFilter.addEventListener('change', (e) => {
            currentSort = e.target.value;
            renderApps();
        });

        // Reset Filters Button
        DOM.resetFiltersBtn.addEventListener('click', () => {
            DOM.searchInput.value = '';
            searchQuery = '';
            DOM.searchClearBtn.classList.add('hidden');
            currentCategory = 'all';
            currentArch = 'all';
            currentSort = 'name';

            DOM.categoryPills.querySelectorAll('.category-pill').forEach(p => {
                p.classList.toggle('active', p.dataset.category === 'all');
            });
            DOM.archFilter.value = 'all';
            DOM.sortFilter.value = 'name';

            renderApps();
        });

        // Modal Search
        DOM.patchSearchInput.addEventListener('input', () => {
            if (activeModalApp) {
                renderModalPatchList(activeModalApp.patches || []);
            }
        });

        // Modal Close Buttons
        DOM.modalCloseBtn.addEventListener('click', closePatchModal);
        DOM.patchModal.addEventListener('click', (e) => {
            if (e.target === DOM.patchModal) closePatchModal();
        });

        DOM.copyPatchesBtn.addEventListener('click', copyPatchesToClipboard);

        // Obtainium Guide Modals
        const openObtainium = () => {
            DOM.obtainiumModal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        };

        DOM.obtainiumGuideBtn.addEventListener('click', openObtainium);
        if (DOM.obtainiumGuideCardBtn) {
            DOM.obtainiumGuideCardBtn.addEventListener('click', openObtainium);
        }

        DOM.obtainiumModalCloseBtn.addEventListener('click', () => {
            DOM.obtainiumModal.classList.add('hidden');
            document.body.style.overflow = '';
        });

        DOM.obtainiumGotItBtn.addEventListener('click', () => {
            DOM.obtainiumModal.classList.add('hidden');
            document.body.style.overflow = '';
        });

        DOM.obtainiumModal.addEventListener('click', (e) => {
            if (e.target === DOM.obtainiumModal) {
                DOM.obtainiumModal.classList.add('hidden');
                document.body.style.overflow = '';
            }
        });

        // Report Issue Modal Listeners
        if (DOM.reportIssueBtn) {
            DOM.reportIssueBtn.addEventListener('click', () => openReportModal());
        }
        if (DOM.footerReportLink) {
            DOM.footerReportLink.addEventListener('click', (e) => {
                e.preventDefault();
                openReportModal();
            });
        }
        if (DOM.reportModalCloseBtn) {
            DOM.reportModalCloseBtn.addEventListener('click', closeReportModal);
        }
        if (DOM.reportModal) {
            DOM.reportModal.addEventListener('click', (e) => {
                if (e.target === DOM.reportModal) closeReportModal();
            });
        }
        if (DOM.reportSubmitGithubBtn) {
            DOM.reportSubmitGithubBtn.addEventListener('click', submitReportToGithub);
        }
        if (DOM.reportCopyTemplateBtn) {
            DOM.reportCopyTemplateBtn.addEventListener('click', copyReportTemplate);
        }

        // Direct Download Interception
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('.btn-apk-download');
            if (btn) {
                const appName = btn.getAttribute('data-app-name') || 'APK';
                const url = btn.getAttribute('href');
                if (url && url !== '#' && !url.startsWith('javascript:')) {
                    showToast(`Downloading ${appName}...`);
                    if (typeof window.gtag === 'function') {
                        window.gtag('event', 'apk_download', {
                            app_name: appName,
                            download_url: url
                        });
                    }
                }
            }
        });

        // Request App Modal Listeners
        if (DOM.requestAppBtn) {
            DOM.requestAppBtn.addEventListener('click', openRequestModal);
        }
        if (DOM.footerRequestLink) {
            DOM.footerRequestLink.addEventListener('click', (e) => {
                e.preventDefault();
                openRequestModal();
            });
        }
        if (DOM.requestModalCloseBtn) {
            DOM.requestModalCloseBtn.addEventListener('click', closeRequestModal);
        }
        if (DOM.requestModal) {
            DOM.requestModal.addEventListener('click', (e) => {
                if (e.target === DOM.requestModal) closeRequestModal();
            });
        }
        if (DOM.reqSubmitGithubBtn) {
            DOM.reqSubmitGithubBtn.addEventListener('click', submitRequestToGithub);
        }
        if (DOM.reqCopyTemplateBtn) {
            DOM.reqCopyTemplateBtn.addEventListener('click', copyRequestTemplate);
        }
    }

    /**
     * Populate Report Issue App Dropdown
     */
    function populateReportAppOptions() {
        if (!DOM.reportAppSelect) return;
        const currentVal = DOM.reportAppSelect.value;
        const options = ['<option value="General / Store Issue">General / Store Issue</option>'];
        
        appsData.forEach(app => {
            options.push(`<option value="${escapeHtml(app.name)}">${escapeHtml(app.name)}</option>`);
        });

        DOM.reportAppSelect.innerHTML = options.join('');
        if (currentVal) DOM.reportAppSelect.value = currentVal;
    }

    /**
     * Open & Close Report Modal
     */
    function openReportModal(preselectedApp = '') {
        if (!DOM.reportModal) return;
        if (preselectedApp && DOM.reportAppSelect) {
            DOM.reportAppSelect.value = preselectedApp;
        }
        DOM.reportModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closeReportModal() {
        if (!DOM.reportModal) return;
        DOM.reportModal.classList.add('hidden');
        document.body.style.overflow = '';
    }

    /**
     * Submit Report to GitHub Issues (Pre-populated)
     */
    function submitReportToGithub() {
        const app = DOM.reportAppSelect ? DOM.reportAppSelect.value : 'General';
        const category = DOM.reportCategorySelect ? DOM.reportCategorySelect.value : 'Bug';
        const device = (DOM.reportDeviceInput && DOM.reportDeviceInput.value.trim()) || 'Not specified';
        const details = (DOM.reportDetailsInput && DOM.reportDetailsInput.value.trim()) || 'No details provided.';

        const title = `[Bug]: ${app} - ${category}`;
        const body = `### Affected Application\n${app}\n\n### Issue Category\n${category}\n\n### Device & Android OS\n${device}\n\n### Problem Description\n${details}\n\n---\n*Reported via SDA Store Web Catalog*`;

        const issueUrl = `https://github.com/sda-store/SDA-Store/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
        window.open(issueUrl, '_blank', 'noopener,noreferrer');
    }

    /**
     * Copy Issue Report Template to Clipboard
     */
    function copyReportTemplate() {
        const app = DOM.reportAppSelect ? DOM.reportAppSelect.value : 'General';
        const category = DOM.reportCategorySelect ? DOM.reportCategorySelect.value : 'Bug';
        const device = (DOM.reportDeviceInput && DOM.reportDeviceInput.value.trim()) || 'Not specified';
        const details = (DOM.reportDetailsInput && DOM.reportDetailsInput.value.trim()) || 'No details provided.';

        const text = `**SDA Store Issue Report**\n• Application: ${app}\n• Category: ${category}\n• Device / OS: ${device}\n• Details:\n${details}`;

        navigator.clipboard.writeText(text).then(() => {
            showToast('Issue report copied to clipboard!');
        }).catch(() => {
            showToast('Failed to copy');
        });
    }

    /**
     * Open & Close Request Modal
     */
    function openRequestModal() {
        if (!DOM.requestModal) return;
        DOM.requestModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        setTimeout(() => {
            if (DOM.reqAppNameInput) DOM.reqAppNameInput.focus();
        }, 100);
    }

    function closeRequestModal() {
        if (!DOM.requestModal) return;
        DOM.requestModal.classList.add('hidden');
        document.body.style.overflow = '';
    }

    /**
     * Submit App Request to GitHub Issues
     */
    function submitRequestToGithub() {
        const appName = (DOM.reqAppNameInput && DOM.reqAppNameInput.value.trim()) || '';
        const sourceLink = (DOM.reqSourceLinkInput && DOM.reqSourceLinkInput.value.trim()) || '';
        const features = (DOM.reqFeaturesInput && DOM.reqFeaturesInput.value.trim()) || '';

        if (!appName) {
            showToast('Please enter an application name');
            if (DOM.reqAppNameInput) DOM.reqAppNameInput.focus();
            return;
        }

        const title = `[Request]: ${appName}`;
        const body = `### Requested Application\n${appName}\n\n### Play Store or APK Source Link\n${sourceLink || 'Not provided'}\n\n### Desired Features / Patches\n${features || 'Clean ad-free / unlocked build'}\n\n---\n*Requested via SDA Store Web Catalog*`;

        const issueUrl = `https://github.com/sda-store/SDA-Store/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
        window.open(issueUrl, '_blank', 'noopener,noreferrer');
    }

    /**
     * Copy App Request Template to Clipboard
     */
    function copyRequestTemplate() {
        const appName = (DOM.reqAppNameInput && DOM.reqAppNameInput.value.trim()) || '';
        const sourceLink = (DOM.reqSourceLinkInput && DOM.reqSourceLinkInput.value.trim()) || '';
        const features = (DOM.reqFeaturesInput && DOM.reqFeaturesInput.value.trim()) || '';

        if (!appName) {
            showToast('Please enter an application name');
            if (DOM.reqAppNameInput) DOM.reqAppNameInput.focus();
            return;
        }

        const text = `**SDA Store Application Request**\n• Application: ${appName}\n• Play Store / APK Link: ${sourceLink || 'Not provided'}\n• Desired Patches:\n${features || 'Clean ad-free / unlocked build'}`;

        navigator.clipboard.writeText(text).then(() => {
            showToast('App request copied to clipboard!');
        }).catch(() => {
            showToast('Failed to copy');
        });
    }

    /**
     * Show Toast Notification Pill
     */
    function showToast(message) {
        DOM.toastMsg.textContent = message;
        DOM.toast.classList.add('show');
        setTimeout(() => {
            DOM.toast.classList.remove('show');
        }, 2600);
    }

    /**
     * Helpers
     */
    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // Expose for inline handlers
    window.sdaStore = {
        openPatchModal,
        openReportModal,
        openRequestModal
    };

    // Auto-init on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
