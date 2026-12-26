(function () {
  "use strict";

  var store = window.PsbContentStore;
  if (!store) return;

  var activeApiBase = "api/cms";
  var backendType = "local"; // "cloudflare-d1" | "node-express-compat" | "php" | "local"
  var backendD1Missing = false;
  var adminToken = "";
  var backendAvailable = false;
  var backendHasPassword = false;
  var backendAuthenticated = false;
  var LOCAL_UNLOCK_KEY = "psbnmb_local_unlocked";
  var localUnlocked = (function () {
    try {
      return window.sessionStorage.getItem(LOCAL_UNLOCK_KEY) === "1";
    } catch (_e) {
      return false;
    }
  })();

  var currentView = "articles"; // "articles" | "gallery" | "rapot" | "colors" | "pages" | "content" | "sync" | "security" | "cloudflare"
  var activeSection = "all";
  var filterType = "all";
  var searchQuery = "";
  var selectedKey = "";
  var inspectMode = false;

  var selectedArticleId = "";
  var articleSearchQuery = "";
  var articleCatFilter = "all";
  var artEditorHistory = [];
  var artEditorHistoryIndex = -1;

  var selectedGalleryId = "";
  var gallerySearchQuery = "";
  var galleryCatFilter = "all";

  var selectedHtmlPageId = "";
  var pageSearchQuery = "";
  var pageGroupFilter = "all";

  var rapotSubTab = "links"; // "links" | "puteri" | "putera"
  var rapotLinksDraft = null;
  var rapotPageDrafts = { puteri: null, putera: null };
  var colorsDraft = null;

  var sidebarCollapsed = false;
  var mobileSidebarOpen = false;
  var openGroups = { web: true, system: true };
  var collapsedCards = { upload: false, display: false, other: false };

  var editorHistory = [];
  var editorHistoryIndex = -1;
  var editorFontSize = 14;
  var editorFontArabic = false;

  var state = store.loadFromStorage(safeStorage());
  if (!state.collections) {
    state.collections = { articles: [], gallery: [], rapotHeading: "", rapotLinks: [], rapotPages: {}, themeColors: {}, htmlPages: [] };
  }

  function safeStorage() {
    try {
      return window.localStorage;
    } catch (_e) {
      return null;
    }
  }

  function safeSessionStorage() {
    try {
      return window.sessionStorage;
    } catch (_e) {
      return null;
    }
  }

  function applyCurrentState() {
    store.applyOverrides(document, state);
  }

  function getBackendLabel() {
    if (backendType === "cloudflare-d1") return "Cloudflare D1";
    if (backendType === "node-express-compat") return "Server Dev";
    if (backendType === "php") return "Server PHP";
    if (backendD1Missing) return "D1 Belum Binding";
    return "LocalStorage";
  }

  async function fetchJsonSafely(url, fetchOpts) {
    var res = await fetch(url, fetchOpts);
    var ctype = res.headers.get("content-type") || "";
    if (ctype.indexOf("application/json") === -1) {
      var nonJsonErr = new Error("Respon server bukan JSON.");
      nonJsonErr.status = res.status;
      throw nonJsonErr;
    }
    var data = await res.json();
    if (!res.ok || !data.ok) {
      var err = new Error(data.error || "Permintaan gagal");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function probeEndpoint() {
    var candidates = ["api/cms", "api.php"];
    backendD1Missing = false;
    for (var i = 0; i < candidates.length; i++) {
      var base = candidates[i];
      var headers = {};
      if (adminToken) {
        headers["Authorization"] = "Bearer " + adminToken;
        headers["X-Admin-Token"] = adminToken;
      }
      try {
        var res = await fetch(base + "?action=status", {
          method: "GET",
          headers: headers,
          credentials: "same-origin",
        });
        var ctype = res.headers.get("content-type") || "";
        if (ctype.indexOf("application/json") === -1) continue;
        var json = await res.json();
        if (res.status === 503 && json && json.d1Bound === false) {
          activeApiBase = base;
          backendAvailable = false;
          backendD1Missing = true;
          backendAuthenticated = false;
          backendType = "local";
          return { ok: false, hasPassword: false, authenticated: false, d1Missing: true };
        }
        if (res.ok && json && json.ok) {
          activeApiBase = base;
          backendAvailable = true;
          backendType = json.backend || (base === "api.php" ? "php" : "cloudflare-d1");
          backendHasPassword = Boolean(json.hasPassword);
          backendAuthenticated = Boolean(json.authenticated);
          if (!json.authenticated) adminToken = "";
          return json;
        }
      } catch (_e) {
        // try next candidate
      }
    }
    backendAvailable = false;
    backendAuthenticated = false;
    backendType = "local";
    return { ok: false, hasPassword: false, authenticated: false };
  }

  async function apiRequest(action, options) {
    var opts = options || {};
    var headers = Object.assign({ "X-Requested-With": "XMLHttpRequest" }, opts.headers || {});
    if (adminToken) {
      headers["Authorization"] = "Bearer " + adminToken;
      headers["X-Admin-Token"] = adminToken;
    }
    var url = activeApiBase + "?action=" + encodeURIComponent(action);
    return fetchJsonSafely(url, {
      method: opts.method || "GET",
      headers: headers,
      credentials: "same-origin",
      body: opts.body,
    });
  }

  async function syncFromServerOnLoad() {
    try {
      await probeEndpoint();
      if (!backendAvailable) return;
      var res = await apiRequest("content_get");
      state = store.mergeOverrides(state, res.data);
      store.saveToStorage(safeStorage(), state);
      applyCurrentState();
    } catch (_e) {
      // keep localStorage state active
    }
  }

  function persistLocal(dirtyFlag) {
    state.updatedAt = new Date().toISOString();
    state.dirty = Boolean(dirtyFlag);
    store.saveToStorage(safeStorage(), state);
    applyCurrentState();
    updateStatusBadge();
  }

  async function syncToServer() {
    if (!backendAvailable) {
      showMessage("Backend server/D1 tidak aktif. Perubahan tersimpan di LocalStorage browser.", true);
      return false;
    }
    if (!isServerAuthenticated()) {
      showMessage("Masuk dengan sandi admin terlebih dahulu untuk menyinkronkan ke " + getBackendLabel() + ".", true);
      return false;
    }
    try {
      var res = await apiRequest("content_save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });
      state = store.sanitizePayload(res.data);
      state.dirty = false;
      store.saveToStorage(safeStorage(), state);
      applyCurrentState();
      updateStatusBadge();
      showMessage("Perubahan tersimpan di LocalStorage dan tersinkron ke " + getBackendLabel() + ".", false);
      return true;
    } catch (err) {
      showMessage(err.message || "Gagal menyinkronkan ke server.", true);
      return false;
    }
  }

  // Compress images in browser so uploads stay comfortably under Cloudflare D1 1MB Free Tier row limit
  function compressImageIfNeeded(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        reject(new Error("Berkas harus berupa gambar (JPG, PNG, WEBP, GIF)."));
        return;
      }
      if (file.type === "image/gif" || file.size <= 550 * 1024) {
        resolve(file);
        return;
      }
      var img = new Image();
      var objectUrl = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(objectUrl);
        var maxDim = 1400;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        var targetType = file.type === "image/png" ? "image/webp" : "image/jpeg";
        canvas.toBlob(
          function (blob) {
            if (!blob) {
              resolve(file);
              return;
            }
            var ext = targetType === "image/webp" ? ".webp" : ".jpg";
            var outFile = new File([blob], "upload" + ext, { type: targetType });
            resolve(outFile);
          },
          targetType,
          0.84
        );
      };
      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
  }

  function ensureDashboardDom() {
    if (document.getElementById("psb-admin-backdrop")) return;

    var backdrop = document.createElement("div");
    backdrop.id = "psb-admin-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "psb-admin-heading");
    backdrop.innerHTML =
      '<div class="adm-topbar">' +
      '  <div class="adm-brand">' +
      '    <span class="adm-brand-text">PSB NMB</span>' +
      '    <span class="adm-brand-badge">Admin</span>' +
      '  </div>' +
      '  <div class="adm-topbar-rest">' +
      '    <div class="adm-topbar-left">' +
      '      <button type="button" class="adm-burger" id="adm-burger-btn" aria-label="Buka atau tutup menu samping" title="Menu Samping"><i class="fas fa-bars"></i></button>' +
      '      <span id="psb-adm-status-badge" class="adm-status-pill">Siap</span>' +
      '    </div>' +
      '    <div class="adm-topbar-right">' +
      '      <button type="button" class="adm-top-icon-btn" id="psb-adm-inspect-btn" style="display:none;" title="Pilih elemen langsung di halaman" aria-label="Pilih di Halaman"><i class="fas fa-crosshairs"></i><span class="adm-hide-sm">Pilih di Halaman</span></button>' +
      '      <button type="button" class="adm-top-icon-btn" id="psb-adm-sync-top-btn" style="display:none;" title="Sinkronkan ke Server / D1" aria-label="Sinkronkan"><i class="fas fa-cloud-upload-alt"></i><span class="adm-hide-sm">Sinkron</span></button>' +
      '      <div class="adm-user-pill"><span class="adm-user-avatar"><i class="fas fa-user"></i></span><span>Administrator</span></div>' +
      '      <button type="button" class="adm-top-close" id="psb-adm-close-btn" aria-label="Tutup Admin Dashboard"><i class="fas fa-times"></i><span>Tutup</span></button>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<div class="adm-shell">' +
      '  <aside class="adm-sidebar" id="adm-sidebar" aria-label="Navigasi Admin"></aside>' +
      '  <main class="adm-main" id="psb-adm-main"></main>' +
      '</div>';

    document.body.appendChild(backdrop);

    var inspectBanner = document.createElement("div");
    inspectBanner.id = "psb-inspect-banner";
    inspectBanner.className = "psb-inspect-banner";
    inspectBanner.innerHTML =
      '<span>Mode Pilih Aktif: Klik teks, gambar, atau tautan di halaman untuk menyuntingnya.</span>' +
      '<button type="button" class="psb-inspect-done-btn" id="psb-inspect-done-btn">Kembali ke Admin</button>';
    document.body.appendChild(inspectBanner);

    document.getElementById("psb-adm-close-btn").addEventListener("click", closeDashboard);
    backdrop.addEventListener("click", function (ev) {
      if (backdrop.classList.contains("auth-popup-mode") && ev.target === backdrop) {
        closeDashboard();
      }
    });
    document.getElementById("adm-burger-btn").addEventListener("click", function () {
      if (window.innerWidth <= 768) {
        mobileSidebarOpen = !mobileSidebarOpen;
      } else {
        sidebarCollapsed = !sidebarCollapsed;
      }
      applySidebarClasses();
    });
    document.getElementById("psb-adm-inspect-btn").addEventListener("click", function () {
      enableInspectMode(true);
    });
    document.getElementById("psb-inspect-done-btn").addEventListener("click", function () {
      enableInspectMode(false);
      openDashboard();
    });
    document.getElementById("psb-adm-sync-top-btn").addEventListener("click", function () {
      syncToServer();
    });

    document.addEventListener("click", function (ev) {
      if (!inspectMode) return;
      if (!ev.target || !ev.target.closest) return;
      if (ev.target.closest("#psb-inspect-banner") || ev.target.closest("#psb-admin-backdrop")) return;

      var rapotBlock = ev.target.closest("#pengisian-rapot-block");
      if (rapotBlock) {
        ev.preventDefault();
        ev.stopPropagation();
        currentView = "rapot";
        rapotSubTab = "links";
        rapotLinksDraft = null;
        enableInspectMode(false);
        openDashboard();
        return;
      }

      var artCard = ev.target.closest(".blog-masonry .item[data-article-id]");
      if (artCard) {
        ev.preventDefault();
        ev.stopPropagation();
        selectedArticleId = artCard.getAttribute("data-article-id") || "";
        currentView = "articles";
        artEditorHistory = [];
        artEditorHistoryIndex = -1;
        enableInspectMode(false);
        openDashboard();
        return;
      }

      var galCard = ev.target.closest(".portfolio-grid figure[data-gallery-id]");
      if (galCard) {
        ev.preventDefault();
        ev.stopPropagation();
        selectedGalleryId = galCard.getAttribute("data-gallery-id") || "";
        currentView = "gallery";
        enableInspectMode(false);
        openDashboard();
        return;
      }

      var target = ev.target.closest("[data-edit-key]");
      if (!target) return;
      ev.preventDefault();
      ev.stopPropagation();
      selectedKey = target.getAttribute("data-edit-key") || "";
      activeSection = target.getAttribute("data-edit-section") || "all";
      currentView = "content";
      resetEditorHistoryForItem(selectedKey);
      enableInspectMode(false);
      openDashboard();
    }, true);
  }

  function applySidebarClasses() {
    var backdrop = document.getElementById("psb-admin-backdrop");
    if (!backdrop) return;
    backdrop.classList.toggle("sidebar-collapsed", Boolean(sidebarCollapsed));
    backdrop.classList.toggle("mobile-sidebar-open", Boolean(mobileSidebarOpen));
  }

  function enableInspectMode(on) {
    inspectMode = Boolean(on);
    var banner = document.getElementById("psb-inspect-banner");
    var backdrop = document.getElementById("psb-admin-backdrop");
    if (inspectMode) {
      document.body.classList.add("psb-inspect-mode");
      if (banner) banner.classList.add("active");
      if (backdrop) backdrop.classList.remove("open");
    } else {
      document.body.classList.remove("psb-inspect-mode");
      if (banner) banner.classList.remove("active");
    }
  }

  function ensureCollectionsState() {
    if (!state.collections || typeof state.collections !== "object") {
      state.collections = { articles: [], gallery: [], rapotHeading: "", rapotLinks: [], rapotPages: {}, themeColors: {}, htmlPages: [] };
    }
    if (!Array.isArray(state.collections.articles)) state.collections.articles = [];
    if (!Array.isArray(state.collections.gallery)) state.collections.gallery = [];
    if (typeof state.collections.rapotHeading !== "string") state.collections.rapotHeading = "";
    if (!Array.isArray(state.collections.rapotLinks)) state.collections.rapotLinks = [];
    if (!state.collections.rapotPages || typeof state.collections.rapotPages !== "object") state.collections.rapotPages = {};
    if (!state.collections.themeColors || typeof state.collections.themeColors !== "object") state.collections.themeColors = {};
    if (!Array.isArray(state.collections.htmlPages)) state.collections.htmlPages = [];
  }

  function getTotalChangeCount() {
    ensureCollectionsState();
    var c = state.collections;
    var count = Object.keys(state.items || {}).length;
    count += c.articles.length;
    count += c.gallery.length;
    count += c.rapotLinks.length;
    count += c.htmlPages.length;
    if (c.rapotHeading) count += 1;
    if (c.rapotPages.puteri) count += 1;
    if (c.rapotPages.putera) count += 1;
    if (store.hasThemeColorsData(c.themeColors)) {
      count += Object.keys(store.sanitizeThemeColors(c.themeColors)).length;
    }
    return count;
  }

  function updateStatusBadge() {
    var badge = document.getElementById("psb-adm-status-badge");
    if (!badge) return;
    var count = getTotalChangeCount();
    var targetLabel = getBackendLabel();
    if (state.dirty) {
      badge.className = "adm-status-pill dirty";
      badge.textContent = backendAvailable
        ? count + " ubahan Lokal (belum sinkron ke " + targetLabel + ")"
        : count + " ubahan tersimpan di LocalStorage";
    } else if (backendAvailable && count > 0) {
      badge.className = "adm-status-pill synced";
      badge.textContent = count + " ubahan tersinkron (" + targetLabel + ")";
    } else {
      badge.className = "adm-status-pill";
      badge.textContent = targetLabel + " · " + (count > 0 ? count + " ubahan" : "Konten bawaan");
    }
  }

  function showMessage(text, isError) {
    var box = document.getElementById("psb-adm-msg");
    if (!box) return;
    box.textContent = text;
    box.className = "psb-adm-msg show " + (isError ? "err" : "ok");
  }

  function isServerAuthenticated() {
    return Boolean(backendAvailable && (adminToken || backendAuthenticated));
  }

  function isUnlocked() {
    return backendAvailable ? isServerAuthenticated() : Boolean(localUnlocked);
  }

  async function openDashboard() {
    ensureDashboardDom();
    enableInspectMode(false);
    var backdrop = document.getElementById("psb-admin-backdrop");
    applySidebarClasses();
    await probeEndpoint();
    renderDashboard();
    backdrop.classList.add("open");
    if (!isUnlocked()) {
      var passInput = document.getElementById("psb-login-pass") || document.getElementById("psb-setup-pass");
      if (passInput && typeof passInput.focus === "function") {
        setTimeout(function () { passInput.focus(); }, 60);
      }
    }
  }

  function closeDashboard() {
    var backdrop = document.getElementById("psb-admin-backdrop");
    if (backdrop) {
      backdrop.classList.remove("open");
      backdrop.classList.remove("auth-popup-mode");
    }
    colorsDraft = null;
    applyCurrentState();
  }

  function getSectionsFromCatalog(catalog) {
    var map = {};
    var order = [];
    for (var i = 0; i < catalog.length; i++) {
      var sec = catalog[i].section || "Umum";
      if (!map[sec]) {
        map[sec] = 0;
        order.push(sec);
      }
      map[sec]++;
    }
    return { order: order, counts: map };
  }

  function sectionIcon(sec) {
    var s = String(sec || "").toLowerCase();
    if (s.indexOf("galeri") !== -1) return "fas fa-images";
    if (s.indexOf("artikel") !== -1) return "fas fa-newspaper";
    if (s.indexOf("profil") !== -1) return "fas fa-home";
    if (s.indexOf("sidebar") !== -1) return "fas fa-columns";
    if (s.indexOf("kontak") !== -1) return "fas fa-address-book";
    if (s.indexOf("sejarah") !== -1) return "fas fa-book-open";
    if (s.indexOf("program") !== -1 || s.indexOf("kurikulum") !== -1) return "fas fa-graduation-cap";
    return "fas fa-file-alt";
  }

  function renderSidebar(catalog) {
    var sidebar = document.getElementById("adm-sidebar");
    if (!sidebar) return;

    if (!isUnlocked()) {
      sidebar.innerHTML =
        '<div class="adm-sidebar-panel">' +
        '  <img class="adm-sidebar-logo" src="50P.png" alt="Logo NMB" />' +
        '  <div class="adm-sidebar-meta">' +
        '    <div class="adm-sidebar-name">Admin PSB NMB</div>' +
        '    <div class="adm-sidebar-online"><span class="adm-dot-online"></span> ' + escapeHtml(getBackendLabel()) + '</div>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-nav-label">AKSES ADMIN</div>' +
        '<div class="adm-nav-sublist">' +
        '  <button type="button" class="adm-nav-item active"><span class="adm-nav-item-left"><i class="fas fa-lock"></i><span>Masuk Dashboard</span></span></button>' +
        '</div>';
      return;
    }

    var secData = getSectionsFromCatalog(catalog);
    var activeArticlesCount = store.getEffectiveArticles(document, state).filter(function (a) { return !a.deleted; }).length;
    var activeGalleryCount = store.getEffectiveGallery(document, state).filter(function (g) { return !g.deleted; }).length;
    var activeRapotCount = store.getEffectiveRapotLinks(document, state).links.filter(function (r) { return !r.deleted; }).length;
    var activeColorsCount = store.hasThemeColorsData(state.collections && state.collections.themeColors)
      ? Object.keys(store.sanitizeThemeColors(state.collections.themeColors)).length
      : 0;
    var activePagesCount = typeof store.getEffectiveHtmlPages === "function"
      ? store.getEffectiveHtmlPages(state).filter(function (p) { return !p.deleted; }).length
      : 0;

    var webItemsHtml =
      '<button type="button" class="adm-nav-item ' + (currentView === "articles" ? "active" : "") + '" data-nav-view="articles">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-newspaper"></i><span>Kelola Artikel</span></span>' +
      '  <span class="adm-nav-count">' + activeArticlesCount + '</span>' +
      '</button>' +
      '<button type="button" class="adm-nav-item ' + (currentView === "gallery" ? "active" : "") + '" data-nav-view="gallery">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-images"></i><span>Kelola Galeri</span></span>' +
      '  <span class="adm-nav-count">' + activeGalleryCount + '</span>' +
      '</button>' +
      '<button type="button" class="adm-nav-item ' + (currentView === "rapot" ? "active" : "") + '" data-nav-view="rapot">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-file-signature"></i><span>Pengisian Rapot</span></span>' +
      '  <span class="adm-nav-count">' + activeRapotCount + '</span>' +
      '</button>' +
      '<button type="button" class="adm-nav-item ' + (currentView === "pages" ? "active" : "") + '" data-nav-view="pages">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-file-code"></i><span>Halaman HTML &amp; SEO</span></span>' +
      '  <span class="adm-nav-count">' + activePagesCount + '</span>' +
      '</button>' +
      '<button type="button" class="adm-nav-item ' + (currentView === "colors" ? "active" : "") + '" data-nav-view="colors">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-palette"></i><span>Warna & Tema</span></span>' +
      '  <span class="adm-nav-count">' + (activeColorsCount || "Default") + '</span>' +
      '</button>' +
      '<button type="button" class="adm-nav-item ' + (currentView === "content" && activeSection === "all" ? "active" : "") + '" data-nav-view="content" data-nav-section="all">' +
      '  <span class="adm-nav-item-left"><i class="fas fa-layer-group"></i><span>Semua Konten</span></span>' +
      '  <span class="adm-nav-count">' + catalog.length + '</span>' +
      '</button>';

    for (var i = 0; i < secData.order.length; i++) {
      var sec = secData.order[i];
      var isAct = currentView === "content" && activeSection === sec;
      webItemsHtml +=
        '<button type="button" class="adm-nav-item ' + (isAct ? "active" : "") + '" data-nav-view="content" data-nav-section="' + escapeAttr(sec) + '">' +
        '  <span class="adm-nav-item-left"><i class="' + sectionIcon(sec) + '"></i><span>' + escapeHtml(sec) + '</span></span>' +
        '  <span class="adm-nav-count">' + secData.counts[sec] + '</span>' +
        '</button>';
    }

    sidebar.innerHTML =
      '<div class="adm-sidebar-panel">' +
      '  <img class="adm-sidebar-logo" src="50P.png" alt="Logo NMB" />' +
      '  <div class="adm-sidebar-meta">' +
      '    <div class="adm-sidebar-name">Nurul Muhibbin</div>' +
      '    <div class="adm-sidebar-online"><span class="adm-dot-online"></span> ' + escapeHtml(getBackendLabel()) + '</div>' +
      '  </div>' +
      '</div>' +
      '<div class="adm-nav-label">MENU UTAMA</div>' +
      '<button type="button" class="adm-nav-group-btn" data-group="web">' +
      '  <span class="adm-nav-group-title"><i class="fas fa-desktop"></i><span>Admin Web</span></span>' +
      '  <i class="fas ' + (openGroups.web ? "fa-chevron-down" : "fa-chevron-left") + '"></i>' +
      '</button>' +
      '<div class="adm-nav-sublist ' + (openGroups.web ? "" : "collapsed") + '">' +
      webItemsHtml +
      '</div>' +
      '<button type="button" class="adm-nav-group-btn" data-group="system">' +
      '  <span class="adm-nav-group-title"><i class="fas fa-cogs"></i><span>Pengaturan & Cloud</span></span>' +
      '  <i class="fas ' + (openGroups.system ? "fa-chevron-down" : "fa-chevron-left") + '"></i>' +
      '</button>' +
      '<div class="adm-nav-sublist ' + (openGroups.system ? "" : "collapsed") + '">' +
      '  <button type="button" class="adm-nav-item ' + (currentView === "sync" ? "active" : "") + '" data-nav-view="sync"><span class="adm-nav-item-left"><i class="fas fa-sync-alt"></i><span>Sinkronisasi & JSON</span></span></button>' +
      '  <button type="button" class="adm-nav-item ' + (currentView === "security" ? "active" : "") + '" data-nav-view="security"><span class="adm-nav-item-left"><i class="fas fa-key"></i><span>Keamanan & Sandi</span></span></button>' +
      '  <button type="button" class="adm-nav-item ' + (currentView === "cloudflare" ? "active" : "") + '" data-nav-view="cloudflare"><span class="adm-nav-item-left"><i class="fas fa-cloud"></i><span>Deploy Cloudflare D1</span></span></button>' +
      '</div>';

    var groupBtns = sidebar.querySelectorAll("[data-group]");
    for (var g = 0; g < groupBtns.length; g++) {
      groupBtns[g].addEventListener("click", function () {
        var key = this.getAttribute("data-group");
        openGroups[key] = !openGroups[key];
        renderSidebar(catalog);
      });
    }

    var navBtns = sidebar.querySelectorAll("[data-nav-view]");
    for (var n = 0; n < navBtns.length; n++) {
      navBtns[n].addEventListener("click", function () {
        currentView = this.getAttribute("data-nav-view") || "content";
        var secAttr = this.getAttribute("data-nav-section");
        if (secAttr) {
          activeSection = secAttr;
          selectedKey = "";
        }
        mobileSidebarOpen = false;
        applySidebarClasses();
        renderDashboard();
      });
    }
  }

  function renderDashboard() {
    updateStatusBadge();
    var catalog = store.scanEditableCatalog(document);
    renderSidebar(catalog);

    var backdrop = document.getElementById("psb-admin-backdrop");
    var main = document.getElementById("psb-adm-main");
    var inspectBtn = document.getElementById("psb-adm-inspect-btn");
    var syncBtn = document.getElementById("psb-adm-sync-top-btn");
    if (!main) return;

    if (!isUnlocked()) {
      if (backdrop) backdrop.classList.add("auth-popup-mode");
      inspectBtn.style.display = "none";
      syncBtn.style.display = "none";
      renderAuthView(main);
      return;
    }

    if (backdrop) backdrop.classList.remove("auth-popup-mode");
    inspectBtn.style.display = "inline-flex";
    syncBtn.style.display = isServerAuthenticated() ? "inline-flex" : "none";

    var viewTitle = "Form Sunting Konten";
    var crumbTail = activeSection === "all" ? "Semua Konten" : activeSection;
    if (currentView === "articles") {
      viewTitle = "Kelola Artikel Website";
      crumbTail = "Artikel";
    } else if (currentView === "gallery") {
      viewTitle = "Kelola Galeri Foto & Media";
      crumbTail = "Galeri";
    } else if (currentView === "rapot") {
      viewTitle = "Kelola Pengisian Rapot";
      crumbTail = "Pengisian Rapot";
    } else if (currentView === "pages") {
      viewTitle = "Kelola File HTML & Metadata SEO";
      crumbTail = "Halaman HTML & SEO";
    } else if (currentView === "colors") {
      viewTitle = "Pengaturan Warna & Tema";
      crumbTail = "Warna & Tema";
    } else if (currentView === "sync") {
      viewTitle = "Sinkronisasi & Cadangan";
      crumbTail = "Sinkronisasi";
    } else if (currentView === "security") {
      viewTitle = "Keamanan & Sandi Admin";
      crumbTail = "Keamanan";
    } else if (currentView === "cloudflare") {
      viewTitle = "Deploy Cloudflare Pages + D1";
      crumbTail = "Cloudflare D1";
    }

    main.innerHTML =
      '<div class="adm-page-head">' +
      '  <h3 id="psb-admin-heading" class="adm-page-title">' + escapeHtml(viewTitle) + '</h3>' +
      '  <div class="adm-breadcrumb"><i class="fas fa-home"></i><span>Beranda</span><span>&rsaquo;</span><span>Admin Web</span><span>&rsaquo;</span><strong>' + escapeHtml(crumbTail) + '</strong></div>' +
      '</div>' +
      '<div id="psb-adm-msg" class="psb-adm-msg"></div>' +
      '<div id="psb-adm-workspace"></div>';

    var ws = document.getElementById("psb-adm-workspace");
    if (currentView !== "colors" && colorsDraft) {
      colorsDraft = null;
      applyCurrentState();
    }
    if (currentView === "articles") renderArticlesWorkspace(ws);
    else if (currentView === "gallery") renderGalleryWorkspace(ws);
    else if (currentView === "rapot") renderRapotWorkspace(ws);
    else if (currentView === "pages") renderPagesWorkspace(ws);
    else if (currentView === "colors") renderColorsWorkspace(ws);
    else if (currentView === "content") renderContentWorkspace(ws, catalog);
    else if (currentView === "sync") renderSyncWorkspace(ws);
    else if (currentView === "security") renderSecurityWorkspace(ws);
    else renderCloudflareWorkspace(ws);
  }

  function renderAuthView(main) {
    var modeHint = "";
    if (backendD1Missing) {
      modeHint =
        '<div class="psb-adm-msg show err" style="margin-bottom:14px;">' +
        '  Binding Cloudflare D1 (<code>DB</code>) belum terpasang di Cloudflare Pages. Anda tetap bisa menyunting secara lokal di LocalStorage atau ikuti langkah binding D1 setelah masuk.' +
        '</div>';
    }

    var closeBtnHtml =
      '<button type="button" class="adm-auth-close" id="psb-auth-close-btn" aria-label="Tutup popup login" title="Tutup">' +
      '  <i class="fas fa-times" aria-hidden="true"></i>' +
      '</button>';

    function bindAuthCloseButton() {
      var btn = document.getElementById("psb-auth-close-btn");
      if (btn) btn.addEventListener("click", closeDashboard);
    }

    if (!backendAvailable) {
      main.innerHTML =
        '<div class="adm-auth-card">' +
        closeBtnHtml +
        modeHint +
        '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
        '  <h4 id="psb-admin-heading">Login Administrator</h4>' +
        '  <p>Server belum terhubung di sesi ini. Anda tetap bisa menyunting konten dan menyimpannya secara lokal di browser Anda.</p>' +
        '  <button type="button" class="adm-btn cyan" id="psb-adm-local-unlock" style="width:100%;"><i class="fas fa-unlock"></i> Buka Admin Dashboard</button>' +
        '</div>';
      bindAuthCloseButton();
      document.getElementById("psb-adm-local-unlock").addEventListener("click", function () {
        localUnlocked = true;
        var ss = safeSessionStorage();
        if (ss) {
          try { ss.setItem(LOCAL_UNLOCK_KEY, "1"); } catch (_e) {}
        }
        renderDashboard();
      });
      return;
    }

    if (!backendHasPassword) {
      main.innerHTML =
        '<form class="adm-auth-card" id="psb-adm-setup-form">' +
        closeBtnHtml +
        '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
        '  <h4 id="psb-admin-heading">Atur Sandi Admin Pertama</h4>' +
        '  <p>Belum ada sandi admin yang diatur. Buat sandi minimal 6 karakter untuk mengamankan dashboard.</p>' +
        '  <div class="adm-field"><label for="psb-setup-pass">Sandi Admin Baru</label><input id="psb-setup-pass" type="password" class="adm-input" minlength="6" required autocomplete="new-password" /></div>' +
        '  <div class="adm-field"><label for="psb-setup-confirm">Konfirmasi Sandi</label><input id="psb-setup-confirm" type="password" class="adm-input" minlength="6" required autocomplete="new-password" /></div>' +
        '  <button type="submit" class="adm-btn green" style="width:100%;"><i class="fas fa-check"></i> Simpan & Masuk Dashboard</button>' +
        '</form>';
      bindAuthCloseButton();
      document.getElementById("psb-adm-setup-form").addEventListener("submit", async function (ev) {
        ev.preventDefault();
        var pass = document.getElementById("psb-setup-pass").value.trim();
        var confirm = document.getElementById("psb-setup-confirm").value.trim();
        if (pass.length < 6) {
          showMessage("Sandi minimal 6 karakter.", true);
          return;
        }
        if (pass !== confirm) {
          showMessage("Konfirmasi sandi tidak cocok.", true);
          return;
        }
        try {
          var res = await apiRequest("setup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password: pass }),
          });
          adminToken = res.token || "";
          backendHasPassword = true;
          backendAuthenticated = true;
          renderDashboard();
        } catch (err) {
          showMessage(err.message || "Gagal menyimpan sandi admin.", true);
        }
      });
      return;
    }

    main.innerHTML =
      '<form class="adm-auth-card" id="psb-adm-login-form">' +
      closeBtnHtml +
      '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
      '  <h4 id="psb-admin-heading">Login Administrator</h4>' +
      '  <p>Masukkan sandi admin untuk menyunting konten dan menyinkronkan perubahan website.</p>' +
      '  <div class="adm-field"><label for="psb-login-pass">Sandi Admin</label><input id="psb-login-pass" type="password" class="adm-input" required autocomplete="current-password" /></div>' +
      '  <button type="submit" class="adm-btn cyan" style="width:100%;"><i class="fas fa-sign-in-alt"></i> Masuk Dashboard</button>' +
      '</form>';
    bindAuthCloseButton();
    document.getElementById("psb-adm-login-form").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var pass = document.getElementById("psb-login-pass").value;
      try {
        var res = await apiRequest("login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: pass }),
        });
        adminToken = res.token || "";
        backendAuthenticated = true;
        renderDashboard();
        if (state.dirty) {
          showMessage("Berhasil masuk. Ada ubahan LocalStorage yang siap disinkronkan.", false);
        }
      } catch (err) {
        showMessage(err.message || "Sandi admin salah.", true);
      }
    });
  }

  function filterCatalogItems(catalog) {
    return catalog.filter(function (item) {
      if (activeSection !== "all" && item.section !== activeSection) return false;
      if (filterType !== "all" && item.type !== filterType) return false;
      if (searchQuery) {
        var q = searchQuery.toLowerCase();
        var hay = (item.label + " " + item.section + " " + item.key + " " + (item.text || item.src || item.href || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function resetEditorHistoryForItem(key) {
    editorHistory = [];
    editorHistoryIndex = -1;
    selectedKey = key;
  }

  function renderContentWorkspace(ws, catalog) {
    var filtered = filterCatalogItems(catalog);
    if (!selectedKey || !filtered.some(function (it) { return it.key === selectedKey; })) {
      selectedKey = filtered.length > 0 ? filtered[0].key : "";
      editorHistory = [];
      editorHistoryIndex = -1;
    }

    var selectedItem = null;
    for (var i = 0; i < catalog.length; i++) {
      if (catalog[i].key === selectedKey) {
        selectedItem = catalog[i];
        break;
      }
    }

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head">' +
      '      <button type="button" class="adm-btn cyan sm" id="adm-inline-pick-btn"><i class="fas fa-arrow-circle-left"></i> Pilih Langsung di Halaman</button>' +
      '      <div class="adm-filter-group">' +
      '        <button type="button" class="adm-btn sm ' + (filterType === "all" ? "active" : "") + '" data-ftype="all">Semua (' + filtered.length + ')</button>' +
      '        <button type="button" class="adm-btn sm ' + (filterType === "text" ? "active" : "") + '" data-ftype="text">Teks</button>' +
      '        <button type="button" class="adm-btn sm ' + (filterType === "image" ? "active" : "") + '" data-ftype="image">Gambar</button>' +
      '        <button type="button" class="adm-btn sm ' + (filterType === "link" ? "active" : "") + '" data-ftype="link">Tautan</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-toolbar">' +
      '        <div class="adm-search-wrap"><input id="psb-adm-search" type="search" class="adm-input" placeholder="Cari judul, bagian, atau isi konten..." value="' + escapeAttr(searchQuery) + '" /></div>' +
      '      </div>' +
      '      <div class="adm-item-picker" id="psb-adm-list"></div>' +
      '      <div id="psb-adm-main-form"></div>' +
      '    </div>' +
      '    <div class="adm-card-footer">' +
      '      <button type="button" class="adm-btn red" id="psb-edit-reset-btn"><i class="fas fa-times"></i> <span>' + (selectedItem && state.items[selectedItem.key] ? "Kembalikan Asli" : "Batal") + '</span></button>' +
      '      <button type="button" class="adm-btn cyan" id="psb-edit-save-btn"><i class="fas fa-check"></i> <span>Simpan</span></button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-side-stack" id="psb-adm-side-cards"></div>' +
      '</div>';

    document.getElementById("adm-inline-pick-btn").addEventListener("click", function () {
      enableInspectMode(true);
    });

    var fbtns = ws.querySelectorAll("[data-ftype]");
    for (var b = 0; b < fbtns.length; b++) {
      fbtns[b].addEventListener("click", function () {
        filterType = this.getAttribute("data-ftype") || "all";
        renderContentWorkspace(ws, catalog);
      });
    }

    document.getElementById("psb-adm-search").addEventListener("input", function () {
      searchQuery = this.value;
      renderPickerList(filterCatalogItems(catalog), ws, catalog);
    });

    renderPickerList(filtered, ws, catalog);
    renderMainFormAndSideCards(selectedItem, ws, catalog);
  }

  function renderPickerList(list, ws, catalog) {
    var listEl = document.getElementById("psb-adm-list");
    if (!listEl) return;
    if (list.length === 0) {
      listEl.innerHTML = '<div class="adm-picker-row"><div class="adm-picker-sub">Tidak ada item yang cocok pada kategori ini.</div></div>';
      return;
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var isEdited = Boolean(state.items && state.items[item.key]);
      var preview = item.type === "image" ? item.src : (item.type === "link" ? item.href : item.text);
      if (preview && preview.length > 65) preview = preview.slice(0, 65) + "...";
      html +=
        '<div class="adm-picker-row ' + (item.key === selectedKey ? "selected" : "") + '" data-select-key="' + escapeAttr(item.key) + '">' +
        '  <div>' +
        '    <div class="adm-picker-title">' + escapeHtml(item.label) + '</div>' +
        '    <div class="adm-picker-sub">' + escapeHtml(item.section) + ' &middot; ' + escapeHtml(preview || "-") + '</div>' +
        '  </div>' +
        '  <span class="adm-tag ' + (isEdited ? "edited" : "") + '">' + (isEdited ? "Diubah" : item.type) + '</span>' +
        '</div>';
    }
    listEl.innerHTML = html;

    var rows = listEl.querySelectorAll("[data-select-key]");
    for (var j = 0; j < rows.length; j++) {
      rows[j].addEventListener("click", function () {
        var nextKey = this.getAttribute("data-select-key") || "";
        resetEditorHistoryForItem(nextKey);
        renderContentWorkspace(ws, catalog);
      });
    }
  }

  function pushTextHistory(val) {
    if (editorHistory[editorHistoryIndex] === val) return;
    editorHistory = editorHistory.slice(0, editorHistoryIndex + 1);
    editorHistory.push(val);
    editorHistoryIndex = editorHistory.length - 1;
  }

  function renderMainFormAndSideCards(item, ws, catalog) {
    var formWrap = document.getElementById("psb-adm-main-form");
    var sideWrap = document.getElementById("psb-adm-side-cards");
    var saveBtn = document.getElementById("psb-edit-save-btn");
    var resetBtn = document.getElementById("psb-edit-reset-btn");
    if (!formWrap || !sideWrap) return;

    if (!item) {
      formWrap.innerHTML = '<p>Pilih salah satu konten di atas atau klik <strong>Pilih Langsung di Halaman</strong>.</p>';
      sideWrap.innerHTML = "";
      saveBtn.disabled = true;
      resetBtn.disabled = true;
      return;
    }
    saveBtn.disabled = false;
    resetBtn.disabled = false;

    // 1. Left Main Form (OpenSID Form Artikel style)
    var headerHtml =
      '<div class="adm-field">' +
      '  <label>Nama Elemen Konten</label>' +
      '  <input type="text" class="adm-input" value="' + escapeAttr(item.label) + '" readonly />' +
      '  <div class="adm-hint-danger">Bagian: ' + escapeHtml(item.section) + ' &bull; Kunci: ' + escapeHtml(item.key) + ' &bull; Tipe: ' + escapeHtml(item.type) + '</div>' +
      '</div>';

    if (item.type === "text") {
      if (editorHistory.length === 0) {
        pushTextHistory(item.text || "");
      }
      var currentText = item.text || "";
      formWrap.innerHTML =
        headerHtml +
        '<div class="adm-field">' +
        '  <label for="psb-edit-text">Isi Teks</label>' +
        '  <div class="adm-editor-box">' +
        '    <div class="adm-editor-menubar">' +
        '      <span>Alat Sunting Teks</span>' +
        '      <span>Gunakan <strong>Simpan</strong> untuk menerapkan ke website</span>' +
        '    </div>' +
        '    <div class="adm-editor-tools">' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-undo" title="Undo"><i class="fas fa-undo"></i></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-redo" title="Redo"><i class="fas fa-redo"></i></button>' +
        '      <span class="adm-tool-sep"></span>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-upper" title="Huruf Kapital">AA</button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-title" title="Huruf Judul">Aa</button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-clean" title="Rapikan Spasi"><i class="fas fa-broom"></i> Rapikan</button>' +
        '      <span class="adm-tool-sep"></span>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-font" title="Pratinjau Font Arab / Sans">' + (editorFontArabic ? "Arab Kufi" : "Sans") + '</button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-fdec" title="Perkecil Teks Pratinjau">&minus;</button>' +
        '      <span id="adm-font-size-lbl" style="font-size:12px;padding:0 4px;">' + editorFontSize + 'px</span>' +
        '      <button type="button" class="adm-tool-btn" id="adm-tool-finc" title="Perbesar Teks Pratinjau">&plus;</button>' +
        '    </div>' +
        '    <textarea id="psb-edit-text" class="adm-textarea" style="font-size:' + editorFontSize + 'px;' + (editorFontArabic ? "font-family:'Noto Kufi Arabic',serif;direction:rtl;" : "") + '">' + escapeHtml(currentText) + '</textarea>' +
        '    <div class="adm-editor-footer">' +
        '      <span id="adm-char-count">' + currentText.length + ' karakter</span>' +
        '      <span>Maks 10.000 karakter</span>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      var textarea = document.getElementById("psb-edit-text");
      var countLbl = document.getElementById("adm-char-count");
      textarea.addEventListener("input", function () {
        pushTextHistory(this.value);
        countLbl.textContent = this.value.length + " karakter";
      });
      document.getElementById("adm-tool-undo").addEventListener("click", function () {
        if (editorHistoryIndex > 0) {
          editorHistoryIndex--;
          textarea.value = editorHistory[editorHistoryIndex];
          countLbl.textContent = textarea.value.length + " karakter";
        }
      });
      document.getElementById("adm-tool-redo").addEventListener("click", function () {
        if (editorHistoryIndex < editorHistory.length - 1) {
          editorHistoryIndex++;
          textarea.value = editorHistory[editorHistoryIndex];
          countLbl.textContent = textarea.value.length + " karakter";
        }
      });
      document.getElementById("adm-tool-upper").addEventListener("click", function () {
        textarea.value = textarea.value.toUpperCase();
        pushTextHistory(textarea.value);
        countLbl.textContent = textarea.value.length + " karakter";
      });
      document.getElementById("adm-tool-title").addEventListener("click", function () {
        textarea.value = textarea.value.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        pushTextHistory(textarea.value);
        countLbl.textContent = textarea.value.length + " karakter";
      });
      document.getElementById("adm-tool-clean").addEventListener("click", function () {
        textarea.value = textarea.value.replace(/[ \t]+/g, " ").trim();
        pushTextHistory(textarea.value);
        countLbl.textContent = textarea.value.length + " karakter";
      });
      document.getElementById("adm-tool-font").addEventListener("click", function () {
        editorFontArabic = !editorFontArabic;
        this.textContent = editorFontArabic ? "Arab Kufi" : "Sans";
        textarea.style.fontFamily = editorFontArabic ? "'Noto Kufi Arabic', serif" : "";
        textarea.style.direction = editorFontArabic ? "rtl" : "ltr";
      });
      document.getElementById("adm-tool-fdec").addEventListener("click", function () {
        editorFontSize = Math.max(12, editorFontSize - 2);
        textarea.style.fontSize = editorFontSize + "px";
        document.getElementById("adm-font-size-lbl").textContent = editorFontSize + "px";
      });
      document.getElementById("adm-tool-finc").addEventListener("click", function () {
        editorFontSize = Math.min(26, editorFontSize + 2);
        textarea.style.fontSize = editorFontSize + "px";
        document.getElementById("adm-font-size-lbl").textContent = editorFontSize + "px";
      });
    } else if (item.type === "image") {
      formWrap.innerHTML =
        headerHtml +
        '<div class="adm-field">' +
        '  <label for="psb-edit-img-src">URL atau Path Gambar</label>' +
        '  <input id="psb-edit-img-src" type="text" class="adm-input" value="' + escapeAttr(item.src || "") + '" />' +
        '  <div class="adm-hint-muted">Contoh: <code>img/main_photo_1.jpg</code> atau unggah berkas baru di kartu <strong>Unggah Gambar</strong> di kanan.</div>' +
        '</div>' +
        '<div class="adm-field">' +
        '  <label for="psb-edit-img-alt">Teks Alternatif (Alt / Keterangan Gambar)</label>' +
        '  <input id="psb-edit-img-alt" type="text" class="adm-input" value="' + escapeAttr(item.alt || "") + '" />' +
        '</div>';
    } else {
      formWrap.innerHTML =
        headerHtml +
        '<div class="adm-field">' +
        '  <label for="psb-edit-link-href">URL Tujuan Tautan</label>' +
        '  <input id="psb-edit-link-href" type="text" class="adm-input" value="' + escapeAttr(item.href || "") + '" />' +
        '  <div class="adm-hint-muted">Mendukung tautan HTTPS, halaman internal (<code>RapotNMPutera.html</code>), jangkar (<code>#contact</code>), dan <code>mailto:</code>.</div>' +
        '</div>' +
        (item.text !== null
          ? '<div class="adm-field"><label for="psb-edit-link-text">Label Teks Tautan</label><input id="psb-edit-link-text" type="text" class="adm-input" value="' + escapeAttr(item.text || "") + '" /></div>'
          : '<div class="adm-hint-muted">Tautan ini membungkus ikon/gambar, sehingga hanya URL tujuan yang perlu disunting.</div>');
    }

    // 2. Right Sidebar Collapsible Cards (OpenSID reference: Unggah Gambar, Pengaturan Tampilan, Pengaturan Lainnya)
    var showUploadOpen = item.type === "image" ? false : collapsedCards.upload;
    var editedCount = getTotalChangeCount();

    var uploadCardHtml =
      '<div class="adm-card ' + (showUploadOpen ? "collapsed" : "") + '" data-card-id="upload">' +
      '  <div class="adm-card-head">' +
      '    <h4 class="adm-card-title">Unggah Gambar</h4>' +
      '    <button type="button" class="adm-collapse-btn" data-toggle-card="upload" aria-label="Buka atau tutup Unggah Gambar"><i class="fas ' + (showUploadOpen ? "fa-plus" : "fa-minus") + '"></i></button>' +
      '  </div>' +
      '  <div class="adm-card-body">' +
      (item.type === "image"
        ? '    <div class="adm-img-preview-wrap"><img id="psb-edit-img-preview" class="adm-img-preview" src="' + escapeAttr(item.src || "") + '" alt="Pratinjau Gambar" /></div>' +
          '    <label class="adm-upload-btn-label" for="psb-edit-img-file"><i class="fas fa-upload"></i><span>Pilih & Unggah Gambar</span></label>' +
          '    <input id="psb-edit-img-file" type="file" accept="image/*" style="display:none;" />' +
          '    <div class="adm-hint-muted" id="psb-upload-note">Gambar otomatis dikompresi agar optimal untuk Cloudflare D1 Free Tier (&le; 650 KB).</div>'
        : '    <div class="adm-hint-muted">Pilih item bertipe <strong>Gambar</strong> (misal Galeri, Foto Utama, atau Artikel) untuk mengunggah gambar baru.</div>') +
      '  </div>' +
      '</div>';

    var displayCardHtml =
      '<div class="adm-card ' + (collapsedCards.display ? "collapsed" : "") + '" data-card-id="display">' +
      '  <div class="adm-card-head">' +
      '    <h4 class="adm-card-title">Pengaturan Tampilan</h4>' +
      '    <button type="button" class="adm-collapse-btn" data-toggle-card="display" aria-label="Buka atau tutup Pengaturan Tampilan"><i class="fas ' + (collapsedCards.display ? "fa-plus" : "fa-minus") + '"></i></button>' +
      '  </div>' +
      '  <div class="adm-card-body">' +
      '    <div class="adm-kv-list">' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Bagian Halaman</span><span class="adm-kv-val">' + escapeHtml(item.section) + '</span></div>' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Jenis Konten</span><span class="adm-kv-val">' + escapeHtml(item.type.toUpperCase()) + '</span></div>' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Status Elemen</span><span class="adm-kv-val">' + (state.items[item.key] ? "Sudah Disunting" : "Asli Bawaan") + '</span></div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    var otherCardHtml =
      '<div class="adm-card ' + (collapsedCards.other ? "collapsed" : "") + '" data-card-id="other">' +
      '  <div class="adm-card-head">' +
      '    <h4 class="adm-card-title">Pengaturan Lainnya</h4>' +
      '    <button type="button" class="adm-collapse-btn" data-toggle-card="other" aria-label="Buka atau tutup Pengaturan Lainnya"><i class="fas ' + (collapsedCards.other ? "fa-plus" : "fa-minus") + '"></i></button>' +
      '  </div>' +
      '  <div class="adm-card-body">' +
      '    <div class="adm-kv-list" style="margin-bottom:10px;">' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Penyimpanan Aktif</span><span class="adm-kv-val">' + (backendAvailable ? escapeHtml(getBackendLabel()) + " + LocalStorage" : "LocalStorage Browser") + '</span></div>' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Total Ubahan</span><span class="adm-kv-val">' + editedCount + ' item</span></div>' +
      '      <div class="adm-kv-row"><span class="adm-kv-key">Terakhir Disimpan</span><span class="adm-kv-val">' + escapeHtml(state.updatedAt ? state.updatedAt.slice(0, 19).replace("T", " ") : "-") + '</span></div>' +
      '    </div>' +
      '    <button type="button" class="adm-btn sm" id="adm-side-goto-cloud" style="width:100%;"><i class="fas fa-cloud"></i> Kelola Sinkronisasi & Cloudflare D1</button>' +
      '  </div>' +
      '</div>';

    sideWrap.innerHTML = uploadCardHtml + displayCardHtml + otherCardHtml;

    var toggleBtns = sideWrap.querySelectorAll("[data-toggle-card]");
    for (var t = 0; t < toggleBtns.length; t++) {
      toggleBtns[t].addEventListener("click", function () {
        var cid = this.getAttribute("data-toggle-card");
        var cardEl = sideWrap.querySelector('[data-card-id="' + cid + '"]');
        if (!cardEl) return;
        var willCollapse = !cardEl.classList.contains("collapsed");
        cardEl.classList.toggle("collapsed", willCollapse);
        collapsedCards[cid] = willCollapse;
        var icon = this.querySelector("i");
        if (icon) icon.className = "fas " + (willCollapse ? "fa-plus" : "fa-minus");
      });
    }

    var gotoCloudBtn = document.getElementById("adm-side-goto-cloud");
    if (gotoCloudBtn) {
      gotoCloudBtn.addEventListener("click", function () {
        currentView = "cloudflare";
        renderDashboard();
      });
    }

    if (item.type === "image") {
      var srcInput = document.getElementById("psb-edit-img-src");
      var previewImg = document.getElementById("psb-edit-img-preview");
      var fileInput = document.getElementById("psb-edit-img-file");
      var noteEl = document.getElementById("psb-upload-note");

      srcInput.addEventListener("input", function () {
        if (store.isSafeUrl(this.value)) previewImg.src = this.value;
      });

      fileInput.addEventListener("change", async function () {
        if (!this.files || !this.files[0]) return;
        if (!isServerAuthenticated()) {
          showMessage("Unggah berkas langsung memerlukan koneksi backend (" + getBackendLabel() + "). Masuk ke backend atau isi Path/URL gambar.", true);
          return;
        }
        try {
          noteEl.textContent = "Mengompresi & mengunggah gambar...";
          var prepared = await compressImageIfNeeded(this.files[0]);
          var fd = new FormData();
          fd.append("image", prepared);
          var up = await apiRequest("upload", { method: "POST", body: fd });
          srcInput.value = up.url;
          previewImg.src = up.url;
          noteEl.textContent = "Berhasil diunggah (" + Math.round(prepared.size / 1024) + " KB). Klik Simpan di bawah untuk menerapkan.";
          showMessage("Gambar berhasil diunggah ke " + getBackendLabel() + " (" + up.url + ").", false);
        } catch (err) {
          noteEl.textContent = "Gagal mengunggah gambar.";
          showMessage(err.message || "Gagal mengunggah gambar.", true);
        }
      });
    }

    saveBtn.onclick = async function () {
      var entry;
      if (item.type === "text") {
        entry = {
          type: "text",
          label: item.label,
          text: document.getElementById("psb-edit-text").value,
        };
      } else if (item.type === "image") {
        var newSrc = document.getElementById("psb-edit-img-src").value.trim();
        if (!store.isSafeUrl(newSrc)) {
          showMessage("URL gambar tidak aman atau tidak valid.", true);
          return;
        }
        entry = {
          type: "image",
          label: item.label,
          src: newSrc,
          alt: document.getElementById("psb-edit-img-alt").value.trim(),
        };
      } else {
        var newHref = document.getElementById("psb-edit-link-href").value.trim();
        if (!store.isSafeUrl(newHref)) {
          showMessage("URL tautan tidak aman atau tidak valid.", true);
          return;
        }
        entry = {
          type: "link",
          label: item.label,
          href: newHref,
        };
        var linkTextEl = document.getElementById("psb-edit-link-text");
        if (linkTextEl) entry.text = linkTextEl.value;
      }

      state.items[item.key] = entry;
      persistLocal(true);
      if (isServerAuthenticated()) {
        await syncToServer();
      } else {
        showMessage("Disimpan di LocalStorage browser.", false);
      }
      renderContentWorkspace(ws, store.scanEditableCatalog(document));
    };

    resetBtn.onclick = async function () {
      if (state.items && state.items[item.key]) {
        delete state.items[item.key];
        persistLocal(true);
        if (isServerAuthenticated()) {
          await syncToServer();
        } else {
          showMessage("Dikembalikan ke konten asli di LocalStorage.", false);
        }
      }
      resetEditorHistoryForItem(item.key);
      renderContentWorkspace(ws, store.scanEditableCatalog(document));
    };
  }

  function todayIndonesianDate() {
    var months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    var d = new Date();
    return String(d.getDate()).padStart(2, "0") + " " + months[d.getMonth()] + " " + d.getFullYear();
  }

  function pushArtHistory(val) {
    if (artEditorHistory[artEditorHistoryIndex] === val) return;
    artEditorHistory = artEditorHistory.slice(0, artEditorHistoryIndex + 1);
    artEditorHistory.push(val);
    artEditorHistoryIndex = artEditorHistory.length - 1;
  }

  function insertTextareaSnippet(textarea, openTag, closeTag, fallbackInner) {
    if (!textarea) return;
    var start = textarea.selectionStart || 0;
    var end = textarea.selectionEnd || 0;
    var val = textarea.value || "";
    var selected = val.slice(start, end) || fallbackInner || "";
    var replacement = openTag + selected + closeTag;
    textarea.value = val.slice(0, start) + replacement + val.slice(end);
    textarea.focus();
    textarea.selectionStart = start + openTag.length;
    textarea.selectionEnd = start + openTag.length + selected.length;
    pushArtHistory(textarea.value);
  }

  function bindImageUploadControls(srcInputId, previewImgId, fileInputId, noteId, presetSelector) {
    var srcInput = document.getElementById(srcInputId);
    var previewImg = document.getElementById(previewImgId);
    var fileInput = document.getElementById(fileInputId);
    var noteEl = document.getElementById(noteId);

    if (srcInput && previewImg) {
      srcInput.addEventListener("input", function () {
        if (store.isSafeUrl(this.value)) previewImg.src = this.value;
      });
    }

    if (presetSelector) {
      var presets = document.querySelectorAll(presetSelector);
      for (var p = 0; p < presets.length; p++) {
        presets[p].addEventListener("click", function () {
          var url = this.getAttribute("data-preset-src") || "";
          if (srcInput) srcInput.value = url;
          if (previewImg) previewImg.src = url;
        });
      }
    }

    if (fileInput) {
      fileInput.addEventListener("change", async function () {
        if (!this.files || !this.files[0]) return;
        if (!isServerAuthenticated()) {
          showMessage("Unggah berkas langsung memerlukan koneksi backend (" + getBackendLabel() + "). Masuk ke backend atau gunakan Path/Preset gambar.", true);
          return;
        }
        try {
          if (noteEl) noteEl.textContent = "Mengompresi & mengunggah gambar...";
          var prepared = await compressImageIfNeeded(this.files[0]);
          var fd = new FormData();
          fd.append("image", prepared);
          var up = await apiRequest("upload", { method: "POST", body: fd });
          if (srcInput) srcInput.value = up.url;
          if (previewImg) previewImg.src = up.url;
          if (noteEl) noteEl.textContent = "Berhasil diunggah (" + Math.round(prepared.size / 1024) + " KB). Klik Simpan di bawah.";
          showMessage("Gambar berhasil diunggah (" + up.url + ").", false);
        } catch (err) {
          if (noteEl) noteEl.textContent = "Gagal mengunggah gambar.";
          showMessage(err.message || "Gagal mengunggah gambar.", true);
        }
      });
    }
  }

  function renderArticlesWorkspace(ws) {
    ensureCollectionsState();
    var allArticles = store.getEffectiveArticles(document, state);
    var filtered = allArticles.filter(function (art) {
      if (articleCatFilter !== "all" && art.categoryKey !== articleCatFilter) return false;
      if (articleSearchQuery) {
        var q = articleSearchQuery.toLowerCase();
        var hay = (art.title + " " + art.categoryLabel + " " + art.date + " " + art.author).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!selectedArticleId || !filtered.some(function (a) { return a.id === selectedArticleId; })) {
      selectedArticleId = filtered.length > 0 ? filtered[0].id : "";
      artEditorHistory = [];
      artEditorHistoryIndex = -1;
    }

    var selectedArt = null;
    for (var i = 0; i < allArticles.length; i++) {
      if (allArticles[i].id === selectedArticleId) {
        selectedArt = allArticles[i];
        break;
      }
    }

    var listHtml = "";
    if (filtered.length === 0) {
      listHtml = '<div class="adm-picker-row"><div class="adm-picker-sub">Belum ada artikel pada halaman ini atau tidak cocok dengan pencarian. Klik <strong>+ Tambah Artikel</strong> untuk membuat artikel baru.</div></div>';
    } else {
      for (var j = 0; j < filtered.length; j++) {
        var a = filtered[j];
        var tagCls = a.deleted ? "deleted" : (!a.isDefault ? "new" : (a.overridden ? "edited" : ""));
        var tagTxt = a.deleted ? "Dihapus" : (!a.isDefault ? "Baru" : (a.overridden ? "Diubah" : "Bawaan"));
        listHtml +=
          '<div class="adm-picker-row ' + (a.id === selectedArticleId ? "selected" : "") + '" data-select-art="' + escapeAttr(a.id) + '">' +
          '  <div class="adm-picker-row-left">' +
          '    <img class="adm-picker-thumb" src="' + escapeAttr(a.image || "img/blog/blog_post_1.jpg") + '" alt="" />' +
          '    <div>' +
          '      <div class="adm-picker-title">' + escapeHtml(a.title || "(Tanpa Judul)") + '</div>' +
          '      <div class="adm-picker-sub">' + escapeHtml(a.categoryLabel) + ' &middot; ' + escapeHtml(a.date || "-") + ' &middot; ' + escapeHtml(a.author || "Admin") + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <span class="adm-tag ' + tagCls + '">' + tagTxt + '</span>' +
          '</div>';
      }
    }

    var catOptions = Object.keys(store.VALID_ARTICLE_CATEGORIES).map(function (k) {
      var sel = selectedArt && selectedArt.categoryKey === k ? " selected" : "";
      return '<option value="' + escapeAttr(k) + '"' + sel + '>' + escapeHtml(store.VALID_ARTICLE_CATEGORIES[k]) + '</option>';
    }).join("");

    var currentBody = selectedArt ? (selectedArt.bodyHtml || "") : "";
    if (selectedArt && artEditorHistory.length === 0) {
      pushArtHistory(currentBody);
    }

    var formHtml = "";
    var sideHtml = "";
    if (!selectedArt) {
      formHtml = '<p>Klik tombol <strong>+ Tambah Artikel</strong> di atas untuk membuat artikel baru.</p>';
    } else {
      var publicLink = selectedArt.href || (selectedArt.sourceFile ? selectedArt.sourceFile : "artikel.html?id=" + encodeURIComponent(selectedArt.id));
      formHtml =
        '<div class="adm-field">' +
        '  <label for="adm-art-title">Judul Artikel</label>' +
        '  <input id="adm-art-title" type="text" class="adm-input" value="' + escapeAttr(selectedArt.title || "") + '" placeholder="Tulis judul artikel..." />' +
        '  <div class="adm-hint-danger">ID: ' + escapeHtml(selectedArt.id) + ' &bull; Halaman baca: <code>' + escapeHtml(publicLink) + '</code></div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-cat">Kategori</label>' +
        '    <select id="adm-art-cat" class="adm-select">' + catOptions + '</select>' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-date">Tanggal Posting</label>' +
        '    <input id="adm-art-date" type="text" class="adm-input" value="' + escapeAttr(selectedArt.date || "") + '" placeholder="Misal: 10 Desember 2026" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-author">Penulis</label>' +
        '    <input id="adm-art-author" type="text" class="adm-input" value="' + escapeAttr(selectedArt.author || "Abdussalam") + '" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-tags">Tag Artikel (pisahkan dengan koma)</label>' +
        '    <input id="adm-art-tags" type="text" class="adm-input" value="' + escapeAttr((selectedArt.tags || []).join(", ")) + '" placeholder="berita, kajian, pesantren" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-img">URL / Path Gambar Sampul</label>' +
        '    <input id="adm-art-img" type="text" class="adm-input" value="' + escapeAttr(selectedArt.image || "img/blog/blog_post_1.jpg") + '" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-art-alt">Teks Alternatif Gambar (Alt)</label>' +
        '    <input id="adm-art-alt" type="text" class="adm-input" value="' + escapeAttr(selectedArt.alt || "") + '" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-field">' +
        '  <label for="adm-art-href">URL Tautan Tujuan (Opsional)</label>' +
        '  <input id="adm-art-href" type="text" class="adm-input" value="' + escapeAttr(selectedArt.href || "") + '" placeholder="Kosongkan untuk memakai pembaca dinamis: artikel.html?id=..." />' +
        '</div>' +
        '<div class="adm-field">' +
        '  <label for="adm-art-body">Isi Artikel Lengkap (HTML Aman)</label>' +
        '  <div class="adm-editor-box">' +
        '    <div class="adm-editor-menubar">' +
        '      <span>Editor Isi Artikel</span>' +
        (selectedArt.sourceFile ? '<button type="button" class="adm-btn sm cyan" id="adm-art-load-source"><i class="fas fa-download"></i> Muat Isi Bawaan</button>' : '<span>Mendukung paragraf, tebal, miring, subjudul, daftar & kutipan</span>') +
        '    </div>' +
        '    <div class="adm-editor-tools">' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-undo" title="Undo"><i class="fas fa-undo"></i></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-redo" title="Redo"><i class="fas fa-redo"></i></button>' +
        '      <span class="adm-tool-sep"></span>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-b"><strong>B</strong></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-i"><em>I</em></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-p">P</button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-h3">H3</button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-ul"><i class="fas fa-list-ul"></i></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-ol"><i class="fas fa-list-ol"></i></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-quote"><i class="fas fa-quote-left"></i></button>' +
        '      <button type="button" class="adm-tool-btn" id="adm-art-link"><i class="fas fa-link"></i> Link</button>' +
        '    </div>' +
        '    <textarea id="adm-art-body" class="adm-textarea" style="min-height:190px !important;" placeholder="<p>Tulis isi berita atau artikel pesantren di sini...</p>">' + escapeHtml(currentBody) + '</textarea>' +
        '    <div class="adm-editor-footer">' +
        '      <span id="adm-art-char">' + currentBody.length + ' karakter</span>' +
        '      <span>Tag aman disaring otomatis saat disimpan</span>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      var artPresets = ["img/blog/blog_post_1.jpg", "img/blog/blog_post_2.jpg", "img/blog/blog_post_3.jpg", "img/blog/blog_post_4.jpg"];
      var presetHtml = artPresets.map(function (src) {
        return '<button type="button" class="adm-preset-btn" data-art-preset="' + escapeAttr(src) + '" title="' + escapeAttr(src) + '"><img src="' + escapeAttr(src) + '" alt="Preset" /></button>';
      }).join("");

      sideHtml =
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Unggah Gambar Sampul</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-img-preview-wrap"><img id="adm-art-preview" class="adm-img-preview" src="' + escapeAttr(selectedArt.image || "img/blog/blog_post_1.jpg") + '" alt="Pratinjau Artikel" /></div>' +
        '    <label class="adm-upload-btn-label" for="adm-art-file"><i class="fas fa-upload"></i><span>Pilih & Unggah Sampul</span></label>' +
        '    <input id="adm-art-file" type="file" accept="image/*" style="display:none;" />' +
        '    <div class="adm-hint-muted" id="adm-art-upload-note">Atau pilih cepat dari gambar bawaan:</div>' +
        '    <div class="adm-preset-grid">' + presetHtml + '</div>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Info Artikel</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-kv-list">' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Asal Data</span><span class="adm-kv-val">' + (selectedArt.isDefault ? "Artikel Bawaan" : "Artikel Tambahan") + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Status</span><span class="adm-kv-val">' + (selectedArt.deleted ? "Disembunyikan" : (selectedArt.overridden ? "Tersimpan / Diubah" : "Asli")) + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Pratinjau Publik</span><span class="adm-kv-val"><a href="' + escapeAttr(publicLink) + '" target="_blank" rel="noopener noreferrer">Buka Halaman</a></span></div>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    var delBtnLabel = selectedArt && selectedArt.deleted ? "Pulihkan Artikel" : (selectedArt && selectedArt.isDefault ? "Sembunyikan Artikel" : "Hapus Artikel");

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head">' +
      '      <div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '        <button type="button" class="adm-btn green sm" id="adm-art-add-btn"><i class="fas fa-plus"></i> Tambah Artikel</button>' +
      '        <button type="button" class="adm-btn cyan sm" id="adm-art-pick-btn"><i class="fas fa-crosshairs"></i> Pilih di Halaman</button>' +
      '      </div>' +
      '      <div class="adm-filter-group">' +
      '        <button type="button" class="adm-btn sm ' + (articleCatFilter === "all" ? "active" : "") + '" data-acat="all">Semua</button>' +
      '        <button type="button" class="adm-btn sm ' + (articleCatFilter === "category_ui" ? "active" : "") + '" data-acat="category_ui">Berita</button>' +
      '        <button type="button" class="adm-btn sm ' + (articleCatFilter === "category_design" ? "active" : "") + '" data-acat="category_design">Kegiatan</button>' +
      '        <button type="button" class="adm-btn sm ' + (articleCatFilter === "category_ecommerce" ? "active" : "") + '" data-acat="category_ecommerce">Catatan</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-toolbar">' +
      '        <div class="adm-search-wrap"><input id="adm-art-search" type="search" class="adm-input" placeholder="Cari artikel..." value="' + escapeAttr(articleSearchQuery) + '" /></div>' +
      '      </div>' +
      '      <div class="adm-item-picker" id="adm-art-list">' + listHtml + '</div>' +
      '      <div id="adm-art-form-wrap">' + formHtml + '</div>' +
      '    </div>' +
      '    <div class="adm-card-footer">' +
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '        <button type="button" class="adm-btn red" id="adm-art-del-btn" ' + (!selectedArt ? "disabled" : "") + '><i class="fas fa-trash-alt"></i> <span>' + delBtnLabel + '</span></button>' +
      (selectedArt && selectedArt.isDefault && selectedArt.overridden ? '<button type="button" class="adm-btn" id="adm-art-revert-btn"><i class="fas fa-undo"></i> Kembalikan Asli</button>' : '') +
      '      </div>' +
      '      <button type="button" class="adm-btn cyan" id="adm-art-save-btn" ' + (!selectedArt ? "disabled" : "") + '><i class="fas fa-save"></i> <span>Simpan Artikel</span></button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-side-stack">' + sideHtml + '</div>' +
      '</div>';

    document.getElementById("adm-art-add-btn").addEventListener("click", async function () {
      var newId = "art-" + Date.now();
      var newArt = {
        id: newId,
        sourceFile: "",
        deleted: false,
        title: "Artikel Pesantren Baru",
        categoryKey: "category_ui",
        categoryLabel: "Berita",
        date: todayIndonesianDate(),
        author: "Admin NMB",
        image: "img/blog/blog_post_1.jpg",
        alt: "Artikel Pesantren Baru",
        href: "",
        bodyHtml: "<p>Tulis isi berita atau pengumuman pondok pesantren di sini.</p>",
        tags: ["berita", "pesantren"],
      };
      state.collections.articles.unshift(newArt);
      selectedArticleId = newId;
      articleCatFilter = "all";
      articleSearchQuery = "";
      artEditorHistory = [];
      artEditorHistoryIndex = -1;
      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Artikel baru ditambahkan. Silakan lengkapi judul & isi lalu klik Simpan Artikel.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderArticlesWorkspace(ws);
    });

    document.getElementById("adm-art-pick-btn").addEventListener("click", function () {
      enableInspectMode(true);
    });

    var catBtns = ws.querySelectorAll("[data-acat]");
    for (var b = 0; b < catBtns.length; b++) {
      catBtns[b].addEventListener("click", function () {
        articleCatFilter = this.getAttribute("data-acat") || "all";
        renderArticlesWorkspace(ws);
      });
    }

    document.getElementById("adm-art-search").addEventListener("input", function () {
      articleSearchQuery = this.value;
      renderArticlesWorkspace(ws);
    });

    var rows = ws.querySelectorAll("[data-select-art]");
    for (var r = 0; r < rows.length; r++) {
      rows[r].addEventListener("click", function () {
        selectedArticleId = this.getAttribute("data-select-art") || "";
        artEditorHistory = [];
        artEditorHistoryIndex = -1;
        renderArticlesWorkspace(ws);
      });
    }

    if (!selectedArt) return;

    bindImageUploadControls("adm-art-img", "adm-art-preview", "adm-art-file", "adm-art-upload-note");
    var presetBtns = ws.querySelectorAll("[data-art-preset]");
    for (var pb = 0; pb < presetBtns.length; pb++) {
      presetBtns[pb].addEventListener("click", function () {
        var u = this.getAttribute("data-art-preset") || "";
        document.getElementById("adm-art-img").value = u;
        document.getElementById("adm-art-preview").src = u;
      });
    }

    var bodyTa = document.getElementById("adm-art-body");
    var charLbl = document.getElementById("adm-art-char");
    bodyTa.addEventListener("input", function () {
      pushArtHistory(this.value);
      charLbl.textContent = this.value.length + " karakter";
    });
    document.getElementById("adm-art-undo").addEventListener("click", function () {
      if (artEditorHistoryIndex > 0) {
        artEditorHistoryIndex--;
        bodyTa.value = artEditorHistory[artEditorHistoryIndex];
        charLbl.textContent = bodyTa.value.length + " karakter";
      }
    });
    document.getElementById("adm-art-redo").addEventListener("click", function () {
      if (artEditorHistoryIndex < artEditorHistory.length - 1) {
        artEditorHistoryIndex++;
        bodyTa.value = artEditorHistory[artEditorHistoryIndex];
        charLbl.textContent = bodyTa.value.length + " karakter";
      }
    });
    document.getElementById("adm-art-b").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<strong>", "</strong>", "teks tebal");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-i").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<em>", "</em>", "teks miring");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-p").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<p>", "</p>\n", "Paragraf baru");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-h3").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<h3>", "</h3>\n", "Subjudul");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-ul").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<ul>\n  <li>", "</li>\n</ul>\n", "Poin daftar");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-ol").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<ol>\n  <li>", "</li>\n</ol>\n", "Poin bernomor");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-quote").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, "<blockquote>", "</blockquote>\n", "Kutipan");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });
    document.getElementById("adm-art-link").addEventListener("click", function () {
      insertTextareaSnippet(bodyTa, '<a href="https://">', "</a>", "Teks Tautan");
      charLbl.textContent = bodyTa.value.length + " karakter";
    });

    var loadSourceBtn = document.getElementById("adm-art-load-source");
    if (loadSourceBtn) {
      loadSourceBtn.addEventListener("click", async function () {
        try {
          var res = await fetch(selectedArt.sourceFile);
          if (!res.ok) throw new Error("Gagal membaca halaman artikel bawaan.");
          var htmlText = await res.text();
          var parser = new DOMParser();
          var parsedDoc = parser.parseFromString(htmlText, "text/html");
          var contentEl = parsedDoc.querySelector(".entry-content .Teks_Sejarah");
          var extracted = contentEl ? store.sanitizeSafeHtml(contentEl.innerHTML.trim()) : "";
          if (!extracted) {
            showMessage("Isi bawaan pada file artikel tidak ditemukan.", true);
            return;
          }
          bodyTa.value = extracted;
          pushArtHistory(extracted);
          charLbl.textContent = extracted.length + " karakter";
          showMessage("Isi artikel bawaan dimuat ke editor. Silakan sunting lalu klik Simpan Artikel.", false);
        } catch (err) {
          showMessage(err.message || "Gagal memuat isi artikel bawaan.", true);
        }
      });
    }

    document.getElementById("adm-art-save-btn").addEventListener("click", async function () {
      var titleVal = document.getElementById("adm-art-title").value.trim();
      var imgVal = document.getElementById("adm-art-img").value.trim();
      var hrefVal = document.getElementById("adm-art-href").value.trim();
      if (!titleVal) {
        showMessage("Judul artikel tidak boleh kosong.", true);
        return;
      }
      if (!store.isSafeUrl(imgVal) || !store.isSafeUrl(hrefVal)) {
        showMessage("URL gambar atau tautan tidak aman / tidak valid.", true);
        return;
      }
      var catKey = document.getElementById("adm-art-cat").value;
      var tagsRaw = document.getElementById("adm-art-tags").value || "";
      var tagsList = tagsRaw.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      var updated = {
        id: selectedArt.id,
        sourceFile: selectedArt.sourceFile || "",
        deleted: false,
        title: titleVal,
        categoryKey: catKey,
        categoryLabel: store.VALID_ARTICLE_CATEGORIES[catKey] || "Berita",
        date: document.getElementById("adm-art-date").value.trim() || todayIndonesianDate(),
        author: document.getElementById("adm-art-author").value.trim() || "Abdussalam",
        image: imgVal || "img/blog/blog_post_1.jpg",
        alt: document.getElementById("adm-art-alt").value.trim() || titleVal,
        href: hrefVal,
        bodyHtml: store.sanitizeSafeHtml(bodyTa.value),
        tags: tagsList,
      };

      var idx = state.collections.articles.findIndex(function (x) { return x.id === selectedArt.id; });
      if (idx >= 0) state.collections.articles[idx] = updated;
      else state.collections.articles.unshift(updated);

      if (selectedArt.cardIndex && state.items) {
        delete state.items["artikel.card." + selectedArt.cardIndex + ".img"];
        delete state.items["artikel.card." + selectedArt.cardIndex + ".link"];
        delete state.items["artikel.card." + selectedArt.cardIndex + ".date"];
        delete state.items["artikel.card." + selectedArt.cardIndex + ".title"];
      }

      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Artikel berhasil disimpan di LocalStorage browser.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderArticlesWorkspace(ws);
    });

    document.getElementById("adm-art-del-btn").addEventListener("click", async function () {
      if (selectedArt.isDefault) {
        var nextDeleted = !selectedArt.deleted;
        var idx = state.collections.articles.findIndex(function (x) { return x.id === selectedArt.id; });
        var rec = Object.assign({}, selectedArt, { deleted: nextDeleted });
        if (idx >= 0) state.collections.articles[idx] = rec;
        else state.collections.articles.push(rec);
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage(nextDeleted ? "Artikel bawaan disembunyikan." : "Artikel bawaan dipulihkan.", false);
      } else {
        state.collections.articles = state.collections.articles.filter(function (x) { return x.id !== selectedArt.id; });
        selectedArticleId = "";
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Artikel tambahan dihapus.", false);
      }
      renderSidebar(store.scanEditableCatalog(document));
      renderArticlesWorkspace(ws);
    });

    var revertBtn = document.getElementById("adm-art-revert-btn");
    if (revertBtn) {
      revertBtn.addEventListener("click", async function () {
        state.collections.articles = state.collections.articles.filter(function (x) { return x.id !== selectedArt.id; });
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Artikel dikembalikan ke versi bawaan asli.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderArticlesWorkspace(ws);
      });
    }
  }

  function renderGalleryWorkspace(ws) {
    ensureCollectionsState();
    var allGal = store.getEffectiveGallery(document, state);
    var filtered = allGal.filter(function (g) {
      if (galleryCatFilter !== "all" && g.categoryKey !== galleryCatFilter) return false;
      if (gallerySearchQuery) {
        var q = gallerySearchQuery.toLowerCase();
        var hay = ((g.titlePrefix || "") + " " + (g.titleRest || "") + " " + g.categoryLabel + " " + g.mediaMode).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!selectedGalleryId || !filtered.some(function (g) { return g.id === selectedGalleryId; })) {
      selectedGalleryId = filtered.length > 0 ? filtered[0].id : "";
    }

    var selectedGal = null;
    for (var i = 0; i < allGal.length; i++) {
      if (allGal[i].id === selectedGalleryId) {
        selectedGal = allGal[i];
        break;
      }
    }

    var listHtml = "";
    if (filtered.length === 0) {
      listHtml = '<div class="adm-picker-row"><div class="adm-picker-sub">Belum ada item galeri atau tidak cocok dengan filter.</div></div>';
    } else {
      for (var j = 0; j < filtered.length; j++) {
        var g = filtered[j];
        var fullTitle = ((g.titlePrefix ? g.titlePrefix + " " : "") + (g.titleRest || "")).trim() || "(Tanpa Judul)";
        var tagCls = g.deleted ? "deleted" : (!g.isDefault ? "new" : (g.overridden ? "edited" : ""));
        var tagTxt = g.deleted ? "Dihapus" : (!g.isDefault ? "Baru" : (g.overridden ? "Diubah" : "Bawaan"));
        listHtml +=
          '<div class="adm-picker-row ' + (g.id === selectedGalleryId ? "selected" : "") + '" data-select-gal="' + escapeAttr(g.id) + '">' +
          '  <div class="adm-picker-row-left">' +
          '    <img class="adm-picker-thumb" src="' + escapeAttr(g.image || "img/portfolio/1.jpg") + '" alt="" />' +
          '    <div>' +
          '      <div class="adm-picker-title">' + escapeHtml(fullTitle) + '</div>' +
          '      <div class="adm-picker-sub">' + escapeHtml(g.categoryLabel) + ' &middot; ' + escapeHtml(g.mediaMode) + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <span class="adm-tag ' + tagCls + '">' + tagTxt + '</span>' +
          '</div>';
      }
    }

    var catOptions = Object.keys(store.VALID_GALLERY_CATEGORIES).map(function (k) {
      var sel = selectedGal && selectedGal.categoryKey === k ? " selected" : "";
      return '<option value="' + escapeAttr(k) + '"' + sel + '>' + escapeHtml(store.VALID_GALLERY_CATEGORIES[k]) + '</option>';
    }).join("");

    var mediaModes = [
      { value: "lightbox-image", label: "Popup Foto (Lightbox)" },
      { value: "lightbox-iframe", label: "Popup Video / Audio (Iframe)" },
      { value: "ajax", label: "Halaman Detail Ajax" },
      { value: "link", label: "Tautan Tab Baru" },
    ];
    var modeOptions = mediaModes.map(function (m) {
      var sel = selectedGal && selectedGal.mediaMode === m.value ? " selected" : "";
      return '<option value="' + m.value + '"' + sel + '>' + escapeHtml(m.label) + '</option>';
    }).join("");

    var formHtml = "";
    var sideHtml = "";
    if (!selectedGal) {
      formHtml = '<p>Klik tombol <strong>+ Tambah Galeri</strong> untuk menambahkan foto atau media baru.</p>';
    } else {
      formHtml =
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-prefix">Teks Tebal Awal (Opsional)</label>' +
        '    <input id="adm-gal-prefix" type="text" class="adm-input" value="' + escapeAttr(selectedGal.titlePrefix || "") + '" placeholder="Misal: Bangunan / Acara" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-rest">Judul Galeri</label>' +
        '    <input id="adm-gal-rest" type="text" class="adm-input" value="' + escapeAttr(selectedGal.titleRest || "") + '" placeholder="Misal: Mushalla Santri Putera" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-cat">Kategori</label>' +
        '    <select id="adm-gal-cat" class="adm-select">' + catOptions + '</select>' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-mode">Tipe Media / Interaksi Klik</label>' +
        '    <select id="adm-gal-mode" class="adm-select">' + modeOptions + '</select>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-img">URL / Path Gambar Thumbnail</label>' +
        '    <input id="adm-gal-img" type="text" class="adm-input" value="' + escapeAttr(selectedGal.image || "img/portfolio/1.jpg") + '" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-alt">Teks Alternatif (Alt)</label>' +
        '    <input id="adm-gal-alt" type="text" class="adm-input" value="' + escapeAttr(selectedGal.alt || "") + '" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-href">URL Foto Besar / Video / Halaman Detail</label>' +
        '    <input id="adm-gal-href" type="text" class="adm-input" value="' + escapeAttr(selectedGal.href || "") + '" placeholder="Kosongkan untuk memakai URL thumbnail saat popup" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-gal-popup">Keterangan Popup</label>' +
        '    <input id="adm-gal-popup" type="text" class="adm-input" value="' + escapeAttr(selectedGal.popupTitle || "") + '" placeholder="Teks judul pada lightbox popup" />' +
        '  </div>' +
        '</div>';

      var galPresets = [
        "img/portfolio/1.jpg", "img/portfolio/2.jpg", "img/portfolio/3.jpg", "img/portfolio/4.jpg",
        "img/portfolio/5.jpg", "img/portfolio/6.jpg", "img/portfolio/7.jpg", "img/portfolio/8.jpg"
      ];
      var galPresetHtml = galPresets.map(function (src) {
        return '<button type="button" class="adm-preset-btn" data-gal-preset="' + escapeAttr(src) + '" title="' + escapeAttr(src) + '"><img src="' + escapeAttr(src) + '" alt="Preset" /></button>';
      }).join("");

      sideHtml =
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Unggah Foto Galeri</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-img-preview-wrap"><img id="adm-gal-preview" class="adm-img-preview" src="' + escapeAttr(selectedGal.image || "img/portfolio/1.jpg") + '" alt="Pratinjau Galeri" /></div>' +
        '    <label class="adm-upload-btn-label" for="adm-gal-file"><i class="fas fa-upload"></i><span>Pilih & Unggah Foto</span></label>' +
        '    <input id="adm-gal-file" type="file" accept="image/*" style="display:none;" />' +
        '    <div class="adm-hint-muted" id="adm-gal-upload-note">Atau pilih cepat gambar bawaan:</div>' +
        '    <div class="adm-preset-grid">' + galPresetHtml + '</div>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Info Item Galeri</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-kv-list">' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">ID Item</span><span class="adm-kv-val">' + escapeHtml(selectedGal.id) + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Asal Data</span><span class="adm-kv-val">' + (selectedGal.isDefault ? "Galeri Bawaan" : "Galeri Tambahan") + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Status</span><span class="adm-kv-val">' + (selectedGal.deleted ? "Disembunyikan" : (selectedGal.overridden ? "Tersimpan / Diubah" : "Asli")) + '</span></div>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    var delBtnLabel = selectedGal && selectedGal.deleted ? "Pulihkan Item" : (selectedGal && selectedGal.isDefault ? "Sembunyikan Item" : "Hapus Item");

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head">' +
      '      <div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '        <button type="button" class="adm-btn green sm" id="adm-gal-add-btn"><i class="fas fa-plus"></i> Tambah Galeri</button>' +
      '        <button type="button" class="adm-btn cyan sm" id="adm-gal-pick-btn"><i class="fas fa-crosshairs"></i> Pilih di Halaman</button>' +
      '      </div>' +
      '      <div class="adm-filter-group">' +
      '        <button type="button" class="adm-btn sm ' + (galleryCatFilter === "all" ? "active" : "") + '" data-gcat="all">Semua</button>' +
      '        <button type="button" class="adm-btn sm ' + (galleryCatFilter === "category_mockups" ? "active" : "") + '" data-gcat="category_mockups">Bangunan</button>' +
      '        <button type="button" class="adm-btn sm ' + (galleryCatFilter === "category_vimeo-videos" ? "active" : "") + '" data-gcat="category_vimeo-videos">Kegiatan</button>' +
      '        <button type="button" class="adm-btn sm ' + (galleryCatFilter === "category_detailed" ? "active" : "") + '" data-gcat="category_detailed">Biografi</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-toolbar">' +
      '        <div class="adm-search-wrap"><input id="adm-gal-search" type="search" class="adm-input" placeholder="Cari foto atau video galeri..." value="' + escapeAttr(gallerySearchQuery) + '" /></div>' +
      '      </div>' +
      '      <div class="adm-item-picker" id="adm-gal-list">' + listHtml + '</div>' +
      '      <div id="adm-gal-form-wrap">' + formHtml + '</div>' +
      '    </div>' +
      '    <div class="adm-card-footer">' +
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '        <button type="button" class="adm-btn red" id="adm-gal-del-btn" ' + (!selectedGal ? "disabled" : "") + '><i class="fas fa-trash-alt"></i> <span>' + delBtnLabel + '</span></button>' +
      (selectedGal && selectedGal.isDefault && selectedGal.overridden ? '<button type="button" class="adm-btn" id="adm-gal-revert-btn"><i class="fas fa-undo"></i> Kembalikan Asli</button>' : '') +
      '      </div>' +
      '      <button type="button" class="adm-btn cyan" id="adm-gal-save-btn" ' + (!selectedGal ? "disabled" : "") + '><i class="fas fa-save"></i> <span>Simpan Galeri</span></button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-side-stack">' + sideHtml + '</div>' +
      '</div>';

    document.getElementById("adm-gal-add-btn").addEventListener("click", async function () {
      var newId = "gal-" + Date.now();
      var newGal = {
        id: newId,
        deleted: false,
        titlePrefix: "Kegiatan",
        titleRest: "Dokumentasi Pondok Baru",
        categoryKey: "category_mockups",
        categoryLabel: "Bangunan",
        mediaMode: "lightbox-image",
        image: "img/portfolio/1.jpg",
        alt: "Dokumentasi Pondok Baru",
        href: "img/portfolio/1.jpg",
        popupTitle: "Kegiatan Dokumentasi Pondok Baru",
      };
      state.collections.gallery.unshift(newGal);
      selectedGalleryId = newId;
      galleryCatFilter = "all";
      gallerySearchQuery = "";
      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Item galeri baru ditambahkan. Silakan ubah detail lalu klik Simpan Galeri.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderGalleryWorkspace(ws);
    });

    document.getElementById("adm-gal-pick-btn").addEventListener("click", function () {
      enableInspectMode(true);
    });

    var gCatBtns = ws.querySelectorAll("[data-gcat]");
    for (var b = 0; b < gCatBtns.length; b++) {
      gCatBtns[b].addEventListener("click", function () {
        galleryCatFilter = this.getAttribute("data-gcat") || "all";
        renderGalleryWorkspace(ws);
      });
    }

    document.getElementById("adm-gal-search").addEventListener("input", function () {
      gallerySearchQuery = this.value;
      renderGalleryWorkspace(ws);
    });

    var rows = ws.querySelectorAll("[data-select-gal]");
    for (var r = 0; r < rows.length; r++) {
      rows[r].addEventListener("click", function () {
        selectedGalleryId = this.getAttribute("data-select-gal") || "";
        renderGalleryWorkspace(ws);
      });
    }

    if (!selectedGal) return;

    bindImageUploadControls("adm-gal-img", "adm-gal-preview", "adm-gal-file", "adm-gal-upload-note");
    var galPresetBtns = ws.querySelectorAll("[data-gal-preset]");
    for (var gp = 0; gp < galPresetBtns.length; gp++) {
      galPresetBtns[gp].addEventListener("click", function () {
        var u = this.getAttribute("data-gal-preset") || "";
        document.getElementById("adm-gal-img").value = u;
        document.getElementById("adm-gal-preview").src = u;
        var hrefEl = document.getElementById("adm-gal-href");
        if (document.getElementById("adm-gal-mode").value === "lightbox-image" && hrefEl && (!hrefEl.value || hrefEl.value.indexOf("img/portfolio/") === 0)) {
          hrefEl.value = u;
        }
      });
    }

    document.getElementById("adm-gal-save-btn").addEventListener("click", async function () {
      var prefixVal = document.getElementById("adm-gal-prefix").value.trim();
      var restVal = document.getElementById("adm-gal-rest").value.trim();
      var imgVal = document.getElementById("adm-gal-img").value.trim() || "img/portfolio/1.jpg";
      var hrefVal = document.getElementById("adm-gal-href").value.trim();
      if (!prefixVal && !restVal) {
        showMessage("Judul galeri tidak boleh kosong.", true);
        return;
      }
      if (!store.isSafeUrl(imgVal) || !store.isSafeUrl(hrefVal)) {
        showMessage("URL gambar atau tautan target tidak aman / tidak valid.", true);
        return;
      }
      var catKey = document.getElementById("adm-gal-cat").value;
      var updated = {
        id: selectedGal.id,
        deleted: false,
        titlePrefix: prefixVal,
        titleRest: restVal,
        categoryKey: catKey,
        categoryLabel: store.VALID_GALLERY_CATEGORIES[catKey] || "Bangunan",
        mediaMode: document.getElementById("adm-gal-mode").value || "lightbox-image",
        image: imgVal,
        alt: document.getElementById("adm-gal-alt").value.trim() || ((prefixVal ? prefixVal + " " : "") + restVal),
        href: hrefVal,
        popupTitle: document.getElementById("adm-gal-popup").value.trim() || ((prefixVal ? prefixVal + " " : "") + restVal),
      };

      var idx = state.collections.gallery.findIndex(function (x) { return x.id === selectedGal.id; });
      if (idx >= 0) state.collections.gallery[idx] = updated;
      else state.collections.gallery.unshift(updated);

      if (selectedGal.cardIndex && state.items) {
        delete state.items["galeri.item." + selectedGal.cardIndex + ".img"];
        delete state.items["galeri.item." + selectedGal.cardIndex + ".link"];
        delete state.items["galeri.item." + selectedGal.cardIndex + ".title"];
      }

      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Item galeri berhasil disimpan di LocalStorage browser.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderGalleryWorkspace(ws);
    });

    document.getElementById("adm-gal-del-btn").addEventListener("click", async function () {
      if (selectedGal.isDefault) {
        var nextDeleted = !selectedGal.deleted;
        var idx = state.collections.gallery.findIndex(function (x) { return x.id === selectedGal.id; });
        var rec = Object.assign({}, selectedGal, { deleted: nextDeleted });
        if (idx >= 0) state.collections.gallery[idx] = rec;
        else state.collections.gallery.push(rec);
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage(nextDeleted ? "Item galeri disembunyikan." : "Item galeri dipulihkan.", false);
      } else {
        state.collections.gallery = state.collections.gallery.filter(function (x) { return x.id !== selectedGal.id; });
        selectedGalleryId = "";
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Item galeri dihapus.", false);
      }
      renderSidebar(store.scanEditableCatalog(document));
      renderGalleryWorkspace(ws);
    });

    var revertBtn = document.getElementById("adm-gal-revert-btn");
    if (revertBtn) {
      revertBtn.addEventListener("click", async function () {
        state.collections.gallery = state.collections.gallery.filter(function (x) { return x.id !== selectedGal.id; });
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Item galeri dikembalikan ke versi bawaan asli.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderGalleryWorkspace(ws);
      });
    }
  }

  function renderRapotWorkspace(ws) {
    ensureCollectionsState();

    var subTabsHtml =
      '<div class="adm-subtabs">' +
      '  <button type="button" class="adm-btn sm ' + (rapotSubTab === "links" ? "cyan active" : "") + '" data-rapot-tab="links"><i class="fas fa-link"></i> Tautan Halaman Kontak</button>' +
      '  <button type="button" class="adm-btn sm ' + (rapotSubTab === "puteri" ? "cyan active" : "") + '" data-rapot-tab="puteri"><i class="fas fa-female"></i> Halaman Rapot Puteri</button>' +
      '  <button type="button" class="adm-btn sm ' + (rapotSubTab === "putera" ? "cyan active" : "") + '" data-rapot-tab="putera"><i class="fas fa-male"></i> Halaman Rapot Putera</button>' +
      '</div>';

    if (rapotSubTab === "links") {
      if (!rapotLinksDraft) {
        var eff = store.getEffectiveRapotLinks(document, state);
        rapotLinksDraft = {
          heading: eff.heading || "Pengisian rapot:",
          links: eff.links.filter(function (x) { return !x.deleted; }).map(function (x) {
            return { id: x.id, unitName: x.unitName, linkText: x.linkText, href: x.href };
          }),
        };
      }

      var rowsHtml = "";
      for (var i = 0; i < rapotLinksDraft.links.length; i++) {
        var rl = rapotLinksDraft.links[i];
        rowsHtml +=
          '<div class="adm-rapot-contact-row" data-rlink-idx="' + i + '">' +
          '  <input type="text" class="adm-input" data-rl-field="unitName" value="' + escapeAttr(rl.unitName) + '" placeholder="Nama Unit (misal: Nurul Muhibbin Puteri)" />' +
          '  <input type="text" class="adm-input" data-rl-field="linkText" value="' + escapeAttr(rl.linkText) + '" placeholder="Teks tautan (di sini.)" />' +
          '  <input type="text" class="adm-input" data-rl-field="href" value="' + escapeAttr(rl.href) + '" placeholder="RapotNMPuteri.html atau URL" />' +
          '  <button type="button" class="adm-btn red sm" data-rl-del="' + i + '" title="Hapus baris"><i class="fas fa-trash"></i></button>' +
          '</div>';
      }

      ws.innerHTML =
        '<div class="adm-workspace-grid">' +
        '  <div class="adm-card accent-green">' +
        '    <div class="adm-card-head">' +
        '      <h4 class="adm-card-title">Pengisian Rapot di Halaman Kontak</h4>' +
        '      <button type="button" class="adm-btn green sm" id="adm-rl-add"><i class="fas fa-plus"></i> Tambah Tautan Rapot</button>' +
        '    </div>' +
        '    <div class="adm-card-body">' +
        subTabsHtml +
        '      <div class="adm-field">' +
        '        <label for="adm-rapot-heading">Judul Bagian Pengisian Rapot</label>' +
        '        <input id="adm-rapot-heading" type="text" class="adm-input" value="' + escapeAttr(rapotLinksDraft.heading) + '" />' +
        '      </div>' +
        '      <div class="adm-field">' +
        '        <label>Daftar Tautan Unit</label>' +
        (rowsHtml || '<div class="adm-hint-muted">Belum ada tautan unit rapot. Klik <strong>+ Tambah Tautan Rapot</strong>.</div>') +
        '      </div>' +
        '    </div>' +
        '    <div class="adm-card-footer">' +
        '      <button type="button" class="adm-btn red" id="adm-rl-reset"><i class="fas fa-undo"></i> Kembalikan Default</button>' +
        '      <button type="button" class="adm-btn cyan" id="adm-rl-save"><i class="fas fa-save"></i> Simpan Pengisian Rapot</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="adm-side-stack">' +
        '    <div class="adm-card">' +
        '      <div class="adm-card-head"><h4 class="adm-card-title">Pratinjau Tampilan Kontak</h4></div>' +
        '      <div class="adm-card-body" id="adm-rl-preview"></div>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      function refreshRapotPreview() {
        var pv = document.getElementById("adm-rl-preview");
        if (!pv) return;
        var out = "<strong>" + escapeHtml(rapotLinksDraft.heading || "Pengisian rapot:") + "</strong>";
        for (var p = 0; p < rapotLinksDraft.links.length; p++) {
          var item = rapotLinksDraft.links[p];
          out += '<br>' + escapeHtml(item.unitName) + ' <a href="' + escapeAttr(item.href || "#") + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.linkText || "di sini.") + '</a>';
        }
        pv.innerHTML = out;
      }
      refreshRapotPreview();

      document.getElementById("adm-rapot-heading").addEventListener("input", function () {
        rapotLinksDraft.heading = this.value;
        refreshRapotPreview();
      });

      var inputs = ws.querySelectorAll("[data-rl-field]");
      for (var k = 0; k < inputs.length; k++) {
        inputs[k].addEventListener("input", function () {
          var row = this.closest("[data-rlink-idx]");
          var idx = Number(row.getAttribute("data-rlink-idx"));
          var f = this.getAttribute("data-rl-field");
          if (rapotLinksDraft.links[idx]) {
            rapotLinksDraft.links[idx][f] = this.value;
            refreshRapotPreview();
          }
        });
      }

      var delBtns = ws.querySelectorAll("[data-rl-del]");
      for (var d = 0; d < delBtns.length; d++) {
        delBtns[d].addEventListener("click", function () {
          var idx = Number(this.getAttribute("data-rl-del"));
          rapotLinksDraft.links.splice(idx, 1);
          renderRapotWorkspace(ws);
        });
      }

      document.getElementById("adm-rl-add").addEventListener("click", function () {
        rapotLinksDraft.links.push({
          id: "rapot-" + Date.now(),
          unitName: "Nurul Muhibbin Unit Baru",
          linkText: "di sini.",
          href: "RapotNMPuteri.html",
        });
        renderRapotWorkspace(ws);
      });

      document.getElementById("adm-rl-reset").addEventListener("click", async function () {
        state.collections.rapotHeading = "";
        state.collections.rapotLinks = [];
        rapotLinksDraft = null;
        if (state.items) {
          delete state.items["kontak.rapot.puteri"];
          delete state.items["kontak.rapot.putera"];
        }
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Tautan Pengisian Rapot dikembalikan ke bawaan.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderRapotWorkspace(ws);
      });

      document.getElementById("adm-rl-save").addEventListener("click", async function () {
        var cleanLinks = [];
        for (var x = 0; x < rapotLinksDraft.links.length; x++) {
          var l = rapotLinksDraft.links[x];
          if (!l.unitName.trim()) {
            showMessage("Nama unit tidak boleh kosong.", true);
            return;
          }
          if (!store.isSafeUrl(l.href || "#")) {
            showMessage("URL tautan pada baris " + (x + 1) + " tidak aman / tidak valid.", true);
            return;
          }
          cleanLinks.push({
            id: l.id,
            deleted: false,
            unitName: l.unitName.trim(),
            linkText: (l.linkText || "di sini.").trim(),
            href: (l.href || "#").trim(),
          });
        }
        state.collections.rapotHeading = rapotLinksDraft.heading.trim() || "Pengisian rapot:";
        state.collections.rapotLinks = cleanLinks;
        if (state.items) {
          delete state.items["kontak.rapot.puteri"];
          delete state.items["kontak.rapot.putera"];
        }
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Pengisian Rapot berhasil disimpan ke LocalStorage.", false);
        rapotLinksDraft = null;
        renderSidebar(store.scanEditableCatalog(document));
        renderRapotWorkspace(ws);
      });
    } else {
      var unitKey = rapotSubTab === "putera" ? "putera" : "puteri";
      if (!rapotPageDrafts[unitKey]) {
        rapotPageDrafts[unitKey] = store.getEffectiveRapotPage(state, unitKey);
      }
      var pageDraft = rapotPageDrafts[unitKey];

      var classesHtml = "";
      for (var c = 0; c < pageDraft.classes.length; c++) {
        var cls = pageDraft.classes[c];
        var rombelHtml = "";
        for (var l = 0; l < cls.links.length; l++) {
          var lnk = cls.links[l];
          rombelHtml +=
            '<div class="adm-link-row" data-cls-idx="' + c + '" data-lnk-idx="' + l + '">' +
            '  <input type="text" class="adm-input" data-rpage-lnk="label" value="' + escapeAttr(lnk.label) + '" placeholder="Label (misal: 1 A)" />' +
            '  <input type="text" class="adm-input" data-rpage-lnk="href" value="' + escapeAttr(lnk.href) + '" placeholder="https://docs.google.com/spreadsheets/..." />' +
            '  <button type="button" class="adm-btn red sm" data-del-lnk="' + c + ':' + l + '" title="Hapus rombel"><i class="fas fa-times"></i></button>' +
            '</div>';
        }
        classesHtml +=
          '<div class="adm-repeater-box" data-cls-box="' + c + '">' +
          '  <div class="adm-repeater-head">' +
          '    <input type="text" class="adm-input" style="max-width:240px;" data-rpage-cls-name="' + c + '" value="' + escapeAttr(cls.name) + '" placeholder="Nama Kelas (misal: Kelas 1)" />' +
          '    <div style="display:flex;gap:6px;">' +
          '      <button type="button" class="adm-btn green sm" data-add-lnk="' + c + '"><i class="fas fa-plus"></i> Tambah Rombel</button>' +
          '      <button type="button" class="adm-btn red sm" data-del-cls="' + c + '"><i class="fas fa-trash"></i> Hapus Kelas</button>' +
          '    </div>' +
          '  </div>' +
          (rombelHtml || '<div class="adm-hint-muted">Belum ada rombel pada kelas ini. Klik <strong>+ Tambah Rombel</strong>.</div>') +
          '</div>';
      }

      var targetPageFile = unitKey === "putera" ? "RapotNMPutera.html" : "RapotNMPuteri.html";
      ws.innerHTML =
        '<div class="adm-workspace-grid">' +
        '  <div class="adm-card accent-green">' +
        '    <div class="adm-card-head">' +
        '      <h4 class="adm-card-title">Halaman ' + escapeHtml(targetPageFile) + '</h4>' +
        '      <button type="button" class="adm-btn green sm" id="adm-rpage-add-cls"><i class="fas fa-plus"></i> Tambah Kelas</button>' +
        '    </div>' +
        '    <div class="adm-card-body">' +
        subTabsHtml +
        '      <div class="adm-form-row">' +
        '        <div class="adm-field"><label for="adm-rp-title">Judul Halaman</label><input id="adm-rp-title" type="text" class="adm-input" value="' + escapeAttr(pageDraft.title) + '" /></div>' +
        '        <div class="adm-field"><label for="adm-rp-unit">Subjudul Unit</label><input id="adm-rp-unit" type="text" class="adm-input" value="' + escapeAttr(pageDraft.unitLabel) + '" /></div>' +
        '      </div>' +
        '      <div class="adm-form-row">' +
        '        <div class="adm-field"><label for="adm-rp-year">Tahun Ajaran</label><input id="adm-rp-year" type="text" class="adm-input" value="' + escapeAttr(pageDraft.yearLabel) + '" /></div>' +
        '        <div class="adm-field"><label for="adm-rp-date">Tanggal Pembaruan</label><input id="adm-rp-date" type="text" class="adm-input" value="' + escapeAttr(pageDraft.date) + '" /></div>' +
        '      </div>' +
        '      <div class="adm-form-row">' +
        '        <div class="adm-field"><label for="adm-rp-author">Penanggung Jawab</label><input id="adm-rp-author" type="text" class="adm-input" value="' + escapeAttr(pageDraft.author) + '" /></div>' +
        '        <div class="adm-field"><label for="adm-rp-banner">Gambar Banner Halaman</label><input id="adm-rp-banner" type="text" class="adm-input" value="' + escapeAttr(pageDraft.bannerImg) + '" /></div>' +
        '      </div>' +
        '      <div class="adm-field"><label>Daftar Kelas &amp; Tautan Spreadsheet Rombel</label>' + classesHtml + '</div>' +
        '    </div>' +
        '    <div class="adm-card-footer">' +
        '      <button type="button" class="adm-btn red" id="adm-rpage-reset"><i class="fas fa-undo"></i> Kembalikan Default Unit Ini</button>' +
        '      <button type="button" class="adm-btn cyan" id="adm-rpage-save"><i class="fas fa-save"></i> Simpan Halaman Rapot</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="adm-side-stack">' +
        '    <div class="adm-card">' +
        '      <div class="adm-card-head"><h4 class="adm-card-title">Banner &amp; Akses Halaman</h4></div>' +
        '      <div class="adm-card-body">' +
        '        <div class="adm-img-preview-wrap"><img id="adm-rp-preview" class="adm-img-preview" src="' + escapeAttr(pageDraft.bannerImg || "img/blog/blog_post_1a.jpg") + '" alt="Banner Rapot" /></div>' +
        '        <label class="adm-upload-btn-label" for="adm-rp-file"><i class="fas fa-upload"></i><span>Unggah Banner Baru</span></label>' +
        '        <input id="adm-rp-file" type="file" accept="image/*" style="display:none;" />' +
        '        <div class="adm-hint-muted" id="adm-rp-upload-note">Atau buka langsung halaman unit:</div>' +
        '        <a class="adm-btn sm cyan" href="' + escapeAttr(targetPageFile) + '" target="_blank" rel="noopener noreferrer" style="width:100%;margin-top:8px;"><i class="fas fa-external-link-alt"></i> Buka ' + escapeHtml(targetPageFile) + '</a>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      bindImageUploadControls("adm-rp-banner", "adm-rp-preview", "adm-rp-file", "adm-rp-upload-note");

      function syncDraftHeaderFromInputs() {
        pageDraft.title = document.getElementById("adm-rp-title").value;
        pageDraft.unitLabel = document.getElementById("adm-rp-unit").value;
        pageDraft.yearLabel = document.getElementById("adm-rp-year").value;
        pageDraft.date = document.getElementById("adm-rp-date").value;
        pageDraft.author = document.getElementById("adm-rp-author").value;
        pageDraft.bannerImg = document.getElementById("adm-rp-banner").value;
      }

      document.getElementById("adm-rp-title").addEventListener("input", syncDraftHeaderFromInputs);
      document.getElementById("adm-rp-unit").addEventListener("input", syncDraftHeaderFromInputs);
      document.getElementById("adm-rp-year").addEventListener("input", syncDraftHeaderFromInputs);
      document.getElementById("adm-rp-date").addEventListener("input", syncDraftHeaderFromInputs);
      document.getElementById("adm-rp-author").addEventListener("input", syncDraftHeaderFromInputs);
      document.getElementById("adm-rp-banner").addEventListener("input", syncDraftHeaderFromInputs);

      var clsNameInputs = ws.querySelectorAll("[data-rpage-cls-name]");
      for (var cn = 0; cn < clsNameInputs.length; cn++) {
        clsNameInputs[cn].addEventListener("input", function () {
          var ci = Number(this.getAttribute("data-rpage-cls-name"));
          if (pageDraft.classes[ci]) pageDraft.classes[ci].name = this.value;
        });
      }

      var lnkInputs = ws.querySelectorAll("[data-rpage-lnk]");
      for (var li = 0; li < lnkInputs.length; li++) {
        lnkInputs[li].addEventListener("input", function () {
          var row = this.closest("[data-cls-idx]");
          var ci = Number(row.getAttribute("data-cls-idx"));
          var ri = Number(row.getAttribute("data-lnk-idx"));
          var fld = this.getAttribute("data-rpage-lnk");
          if (pageDraft.classes[ci] && pageDraft.classes[ci].links[ri]) {
            pageDraft.classes[ci].links[ri][fld] = this.value;
          }
        });
      }

      document.getElementById("adm-rpage-add-cls").addEventListener("click", function () {
        syncDraftHeaderFromInputs();
        var nextNum = pageDraft.classes.length + 1;
        pageDraft.classes.push({
          id: "kelas_" + Date.now(),
          name: "Kelas " + nextNum,
          links: [{ id: "rombel_" + Date.now(), label: nextNum + " A", href: "https://docs.google.com/spreadsheets/" }],
        });
        renderRapotWorkspace(ws);
      });

      var addLnkBtns = ws.querySelectorAll("[data-add-lnk]");
      for (var al = 0; al < addLnkBtns.length; al++) {
        addLnkBtns[al].addEventListener("click", function () {
          syncDraftHeaderFromInputs();
          var ci = Number(this.getAttribute("data-add-lnk"));
          if (pageDraft.classes[ci]) {
            pageDraft.classes[ci].links.push({
              id: "rombel_" + Date.now(),
              label: "Rombel Baru",
              href: "https://docs.google.com/spreadsheets/",
            });
            renderRapotWorkspace(ws);
          }
        });
      }

      var delClsBtns = ws.querySelectorAll("[data-del-cls]");
      for (var dc = 0; dc < delClsBtns.length; dc++) {
        delClsBtns[dc].addEventListener("click", function () {
          syncDraftHeaderFromInputs();
          var ci = Number(this.getAttribute("data-del-cls"));
          pageDraft.classes.splice(ci, 1);
          renderRapotWorkspace(ws);
        });
      }

      var delLnkBtns = ws.querySelectorAll("[data-del-lnk]");
      for (var dl = 0; dl < delLnkBtns.length; dl++) {
        delLnkBtns[dl].addEventListener("click", function () {
          syncDraftHeaderFromInputs();
          var parts = (this.getAttribute("data-del-lnk") || "").split(":");
          var ci = Number(parts[0]);
          var ri = Number(parts[1]);
          if (pageDraft.classes[ci]) {
            pageDraft.classes[ci].links.splice(ri, 1);
            renderRapotWorkspace(ws);
          }
        });
      }

      document.getElementById("adm-rpage-reset").addEventListener("click", async function () {
        delete state.collections.rapotPages[unitKey];
        rapotPageDrafts[unitKey] = null;
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Halaman rapot " + unitKey + " dikembalikan ke bawaan asli.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderRapotWorkspace(ws);
      });

      document.getElementById("adm-rpage-save").addEventListener("click", async function () {
        syncDraftHeaderFromInputs();
        if (!store.isSafeUrl(pageDraft.bannerImg || "")) {
          showMessage("URL gambar banner tidak valid / tidak aman.", true);
          return;
        }
        for (var ci = 0; ci < pageDraft.classes.length; ci++) {
          var cl = pageDraft.classes[ci];
          if (!cl.name.trim()) {
            showMessage("Nama kelas ke-" + (ci + 1) + " tidak boleh kosong.", true);
            return;
          }
          for (var ri = 0; ri < cl.links.length; ri++) {
            if (!cl.links[ri].label.trim() || !store.isSafeUrl(cl.links[ri].href || "")) {
              showMessage("Rombel pada " + cl.name + " wajib memiliki label & URL yang valid.", true);
              return;
            }
          }
        }
        state.collections.rapotPages[unitKey] = JSON.parse(JSON.stringify(pageDraft));
        rapotPageDrafts[unitKey] = null;
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Halaman " + targetPageFile + " berhasil disimpan di LocalStorage.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderRapotWorkspace(ws);
      });
    }

    var subTabBtns = ws.querySelectorAll("[data-rapot-tab]");
    for (var st = 0; st < subTabBtns.length; st++) {
      subTabBtns[st].addEventListener("click", function () {
        rapotSubTab = this.getAttribute("data-rapot-tab") || "links";
        renderRapotWorkspace(ws);
      });
    }
  }

  function hexToRgb(hex) {
    var clean = store.normalizeHexColor(hex);
    if (!clean) return { r: 0, g: 0, b: 0 };
    return {
      r: parseInt(clean.slice(1, 3), 16),
      g: parseInt(clean.slice(3, 5), 16),
      b: parseInt(clean.slice(5, 7), 16),
    };
  }

  function relativeLuminance(hex) {
    var rgb = hexToRgb(hex);
    var ch = [rgb.r, rgb.g, rgb.b].map(function (v) {
      var s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function computeContrastRatio(fgHex, bgHex) {
    var l1 = relativeLuminance(fgHex);
    var l2 = relativeLuminance(bgHex);
    var lighter = Math.max(l1, l2);
    var darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function renderColorsWorkspace(ws) {
    ensureCollectionsState();
    var defaults = store.DEFAULT_THEME_COLORS || {
      accentColor: "#009a4c",
      darkBgColor: "#222222",
      darkCardColor: "#252525",
      darkHeadingColor: "#eeeeee",
      darkTextColor: "#d5d5d5",
      darkLinkColor: "#009a4c",
      lightBgColor: "#faf9f5",
      lightCardColor: "#ffffff",
      lightHeadingColor: "#1c1917",
      lightTextColor: "#292524",
      lightLinkColor: "#007a3d",
    };
    if (!colorsDraft) {
      colorsDraft = store.sanitizeThemeColors(state.collections.themeColors);
    }

    var presets = [
      {
        id: "default",
        name: "Hijau Pesantren (Default)",
        swatches: ["#009a4c", "#222222", "#faf9f5", "#292524"],
        values: {},
      },
      {
        id: "emerald-cream",
        name: "Krem Klasik & Zamrud",
        swatches: ["#047857", "#16201c", "#fbf8f1", "#1f2937"],
        values: {
          accentColor: "#047857",
          lightBgColor: "#fbf8f1",
          lightCardColor: "#ffffff",
          lightHeadingColor: "#14532d",
          lightTextColor: "#1f2937",
          lightLinkColor: "#047857",
          darkBgColor: "#16201c",
          darkCardColor: "#1e2b25",
          darkHeadingColor: "#ecfdf5",
          darkTextColor: "#d1fae5",
          darkLinkColor: "#34d399",
        },
      },
      {
        id: "sapphire",
        name: "Biru Safir Elegan",
        swatches: ["#0284c7", "#161b26", "#f4f7fb", "#1e293b"],
        values: {
          accentColor: "#0284c7",
          lightBgColor: "#f4f7fb",
          lightCardColor: "#ffffff",
          lightHeadingColor: "#0f172a",
          lightTextColor: "#1e293b",
          lightLinkColor: "#0369a1",
          darkBgColor: "#161b26",
          darkCardColor: "#1f2636",
          darkHeadingColor: "#f8fafc",
          darkTextColor: "#cbd5e1",
          darkLinkColor: "#38bdf8",
        },
      },
      {
        id: "amber-gold",
        name: "Emas Hangat Nusantara",
        swatches: ["#b45309", "#1f1a17", "#fcfaf5", "#292524"],
        values: {
          accentColor: "#b45309",
          lightBgColor: "#fcfaf5",
          lightCardColor: "#ffffff",
          lightHeadingColor: "#451a03",
          lightTextColor: "#292524",
          lightLinkColor: "#b45309",
          darkBgColor: "#1f1a17",
          darkCardColor: "#29231f",
          darkHeadingColor: "#fef3c7",
          darkTextColor: "#e7e5e4",
          darkLinkColor: "#f59e0b",
        },
      },
    ];

    var fieldGroups = [
      {
        title: "Warna Utama / Aksen",
        icon: "fas fa-fill-drip",
        fields: [
          { key: "accentColor", label: "Aksen Hijau / Tombol & Ikon" },
        ],
      },
      {
        title: "Warna Mode Terang (Light Mode)",
        icon: "fas fa-sun",
        fields: [
          { key: "lightBgColor", label: "Latar Halaman (Light)" },
          { key: "lightCardColor", label: "Latar Kartu / Artikel (Light)" },
          { key: "lightHeadingColor", label: "Judul & Heading (Light)" },
          { key: "lightTextColor", label: "Teks Paragraf & Isi <p> (Light)" },
          { key: "lightLinkColor", label: "Teks Tautan / Link (Light)" },
        ],
      },
      {
        title: "Warna Mode Gelap (Dark Mode)",
        icon: "fas fa-moon",
        fields: [
          { key: "darkBgColor", label: "Latar Halaman (Dark)" },
          { key: "darkCardColor", label: "Latar Kartu / Artikel (Dark)" },
          { key: "darkHeadingColor", label: "Judul & Heading (Dark)" },
          { key: "darkTextColor", label: "Teks Paragraf & Isi <p> (Dark)" },
          { key: "darkLinkColor", label: "Teks Tautan / Link (Dark)" },
        ],
      },
    ];

    function getEffectiveVal(key) {
      return colorsDraft[key] || defaults[key] || "#009a4c";
    }

    var presetCardsHtml = presets.map(function (p) {
      var dots = p.swatches.map(function (sw) {
        return '<span class="adm-swatch-dot" style="background:' + escapeAttr(sw) + ';"></span>';
      }).join("");
      return (
        '<button type="button" class="adm-color-preset-card" data-color-preset="' + escapeAttr(p.id) + '">' +
        '  <span class="adm-color-preset-name">' + escapeHtml(p.name) + '</span>' +
        '  <span class="adm-color-preset-swatches">' + dots + '</span>' +
        '</button>'
      );
    }).join("");

    var groupsHtml = fieldGroups.map(function (grp) {
      var controls = grp.fields.map(function (f) {
        var val = getEffectiveVal(f.key);
        return (
          '<div class="adm-color-control">' +
          '  <label for="adm-col-pick-' + escapeAttr(f.key) + '">' + escapeHtml(f.label) + '</label>' +
          '  <div class="adm-color-inputs">' +
          '    <input type="color" class="adm-color-picker" id="adm-col-pick-' + escapeAttr(f.key) + '" data-col-key="' + escapeAttr(f.key) + '" value="' + escapeAttr(val) + '" />' +
          '    <input type="text" class="adm-input adm-color-hex" id="adm-col-hex-' + escapeAttr(f.key) + '" data-col-hex="' + escapeAttr(f.key) + '" value="' + escapeAttr(val) + '" maxlength="7" placeholder="' + escapeAttr(defaults[f.key]) + '" />' +
          '    <button type="button" class="adm-btn sm" data-col-reset-one="' + escapeAttr(f.key) + '" title="Reset warna ini ke default"><i class="fas fa-undo"></i></button>' +
          '  </div>' +
          '</div>'
        );
      }).join("");
      return (
        '<div class="adm-color-group">' +
        '  <h5 class="adm-color-group-title"><i class="' + escapeAttr(grp.icon) + '"></i><span>' + escapeHtml(grp.title) + '</span></h5>' +
        '  <div class="adm-color-grid">' + controls + '</div>' +
        '</div>'
      );
    }).join("");

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head">' +
      '      <h4 class="adm-card-title">Sesuaikan Warna Website (Terang & Gelap)</h4>' +
      '    </div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-field">' +
      '        <label>Palet Warna Cepat (Preset)</label>' +
      '        <div class="adm-color-presets">' + presetCardsHtml + '</div>' +
      '      </div>' +
      groupsHtml +
      '    </div>' +
      '    <div class="adm-card-footer">' +
      '      <button type="button" class="adm-btn red" id="adm-col-reset-all"><i class="fas fa-undo"></i> Kembalikan Warna Default</button>' +
      '      <button type="button" class="adm-btn cyan" id="adm-col-save"><i class="fas fa-save"></i> Simpan Pengaturan Warna</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-side-stack">' +
      '    <div class="adm-card">' +
      '      <div class="adm-card-head"><h4 class="adm-card-title">Pratinjau Kontras & Teks &lt;p&gt;</h4></div>' +
      '      <div class="adm-card-body">' +
      '        <div id="adm-col-preview-light" class="adm-color-preview-box"></div>' +
      '        <div id="adm-col-preview-dark" class="adm-color-preview-box"></div>' +
      '        <button type="button" class="adm-btn sm cyan" id="adm-col-toggle-site-theme" style="width:100%;margin-top:4px;"><i class="fas fa-adjust"></i> Beralih Mode Terang / Gelap di Halaman</button>' +
      '        <div class="adm-hint-muted" style="margin-top:8px;">Perubahan warna otomatis berlaku ke seluruh halaman profil, sejarah, artikel, galeri, dan halaman rapot.</div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    function refreshLiveColorPreview() {
      store.applyThemeColors(document, colorsDraft);

      var lightCard = getEffectiveVal("lightCardColor");
      var lightHead = getEffectiveVal("lightHeadingColor");
      var lightText = getEffectiveVal("lightTextColor");
      var lightLink = getEffectiveVal("lightLinkColor");
      var accent = getEffectiveVal("accentColor");
      var lightRatio = computeContrastRatio(lightText, lightCard);

      var darkCard = getEffectiveVal("darkCardColor");
      var darkHead = getEffectiveVal("darkHeadingColor");
      var darkText = getEffectiveVal("darkTextColor");
      var darkLink = getEffectiveVal("darkLinkColor");
      var darkRatio = computeContrastRatio(darkText, darkCard);

      var pvLight = document.getElementById("adm-col-preview-light");
      if (pvLight) {
        pvLight.style.backgroundColor = lightCard;
        pvLight.innerHTML =
          '<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + escapeAttr(accent) + ';margin-bottom:4px;">Mode Terang</div>' +
          '<h5 style="color:' + escapeAttr(lightHead) + ';">PENGISIAN NILAI RAPOT</h5>' +
          '<p style="color:' + escapeAttr(lightText) + ';">Contoh paragraf &lt;p&gt; Nurul Muhibbin Barabai di mode terang. <a href="#" onclick="return false;" style="color:' + escapeAttr(lightLink) + ';text-decoration:underline;display:inline;">Tautan Contoh</a></p>' +
          '<span class="adm-contrast-badge ' + (lightRatio >= 4.5 ? "pass" : "warn") + '">Kontras Teks: ' + lightRatio.toFixed(1) + ':1 (' + (lightRatio >= 4.5 ? "Jelas / AA" : "Terlalu Rendah") + ')</span>';
      }

      var pvDark = document.getElementById("adm-col-preview-dark");
      if (pvDark) {
        pvDark.style.backgroundColor = darkCard;
        pvDark.style.borderColor = "#374151";
        pvDark.innerHTML =
          '<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + escapeAttr(accent) + ';margin-bottom:4px;">Mode Gelap</div>' +
          '<h5 style="color:' + escapeAttr(darkHead) + ';">PENGISIAN NILAI RAPOT</h5>' +
          '<p style="color:' + escapeAttr(darkText) + ';">Contoh paragraf &lt;p&gt; Nurul Muhibbin Barabai di mode gelap. <a href="#" onclick="return false;" style="color:' + escapeAttr(darkLink) + ';text-decoration:underline;display:inline;">Tautan Contoh</a></p>' +
          '<span class="adm-contrast-badge ' + (darkRatio >= 4.5 ? "pass" : "warn") + '">Kontras Teks: ' + darkRatio.toFixed(1) + ':1 (' + (darkRatio >= 4.5 ? "Jelas / AA" : "Terlalu Rendah") + ')</span>';
      }
    }

    refreshLiveColorPreview();

    var pickers = ws.querySelectorAll("[data-col-key]");
    for (var pi = 0; pi < pickers.length; pi++) {
      pickers[pi].addEventListener("input", function () {
        var key = this.getAttribute("data-col-key");
        var clean = store.normalizeHexColor(this.value);
        if (!clean) return;
        colorsDraft[key] = clean;
        var hexEl = document.getElementById("adm-col-hex-" + key);
        if (hexEl) hexEl.value = clean;
        refreshLiveColorPreview();
      });
    }

    var hexInputs = ws.querySelectorAll("[data-col-hex]");
    for (var hi = 0; hi < hexInputs.length; hi++) {
      hexInputs[hi].addEventListener("input", function () {
        var key = this.getAttribute("data-col-hex");
        var clean = store.normalizeHexColor(this.value);
        if (!clean) return;
        colorsDraft[key] = clean;
        var pickEl = document.getElementById("adm-col-pick-" + key);
        if (pickEl) pickEl.value = clean;
        refreshLiveColorPreview();
      });
    }

    var oneResets = ws.querySelectorAll("[data-col-reset-one]");
    for (var ri = 0; ri < oneResets.length; ri++) {
      oneResets[ri].addEventListener("click", function () {
        var key = this.getAttribute("data-col-reset-one");
        delete colorsDraft[key];
        var defVal = defaults[key] || "#009a4c";
        var pickEl = document.getElementById("adm-col-pick-" + key);
        var hexEl = document.getElementById("adm-col-hex-" + key);
        if (pickEl) pickEl.value = defVal;
        if (hexEl) hexEl.value = defVal;
        refreshLiveColorPreview();
      });
    }

    var presetBtns = ws.querySelectorAll("[data-color-preset]");
    for (var pbi = 0; pbi < presetBtns.length; pbi++) {
      presetBtns[pbi].addEventListener("click", function () {
        var pid = this.getAttribute("data-color-preset");
        var chosen = presets.find(function (x) { return x.id === pid; });
        if (!chosen) return;
        colorsDraft = store.sanitizeThemeColors(chosen.values);
        renderColorsWorkspace(ws);
      });
    }

    var siteThemeBtn = document.getElementById("adm-col-toggle-site-theme");
    if (siteThemeBtn) {
      siteThemeBtn.addEventListener("click", function () {
        var pageToggle = document.getElementById("theme-toggle-btn");
        if (pageToggle) {
          pageToggle.click();
        } else {
          document.documentElement.classList.toggle("theme-light");
        }
      });
    }

    document.getElementById("adm-col-reset-all").addEventListener("click", async function () {
      colorsDraft = {};
      state.collections.themeColors = {};
      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Semua warna dikembalikan ke warna standar pesantren.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderColorsWorkspace(ws);
    });

    document.getElementById("adm-col-save").addEventListener("click", async function () {
      var sanitized = store.sanitizeThemeColors(colorsDraft);
      state.collections.themeColors = sanitized;
      colorsDraft = store.sanitizeThemeColors(sanitized);
      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Pengaturan warna & tema disimpan di LocalStorage.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderColorsWorkspace(ws);
    });
  }

  function buildStandaloneHtmlForDownload(baseHtml, pageRec) {
    var docTitle = escapeHtml(pageRec.title || pageRec.label || "PSB NMB 232");
    var htmlLang = escapeAttr(pageRec.htmlLang || "en");
    var html = String(baseHtml || "");
    if (/<html[^>]*>/i.test(html)) {
      html = html.replace(/<html([^>]*)>/i, function (_m, attrs) {
        if (/\blang\s*=/i.test(attrs)) {
          return "<html" + attrs.replace(/\blang\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, 'lang="' + htmlLang + '"') + ">";
        }
        return '<html lang="' + htmlLang + '"' + attrs + ">";
      });
    }
    if (/<title>[\s\S]*?<\/title>/i.test(html)) {
      html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + docTitle + "</title>");
    }
    function replaceOrAppendMeta(attrName, attrVal, contentVal) {
      var re = new RegExp('<meta\\s+[^>]*' + attrName + '=["\']' + attrVal + '["\'][^>]*>', "i");
      if (!contentVal) return;
      var tag = '<meta ' + attrName + '="' + attrVal + '" content="' + escapeAttr(contentVal) + '" />';
      if (re.test(html)) html = html.replace(re, tag);
      else html = html.replace(/<\/head>/i, "    " + tag + "\n  </head>");
    }
    replaceOrAppendMeta("name", "description", pageRec.description || "");
    replaceOrAppendMeta("name", "keywords", pageRec.keywords || "");
    replaceOrAppendMeta("name", "author", pageRec.author || "");
    replaceOrAppendMeta("property", "og:title", pageRec.ogTitle || "");
    replaceOrAppendMeta("property", "og:description", pageRec.ogDescription || "");
    replaceOrAppendMeta("property", "og:image", pageRec.ogImage || "");
    if (pageRec.favicon && store.isSafeUrl(pageRec.favicon)) {
      html = html.replace(/<link\s+rel=["'](?:shortcut\s+)?icon["'][^>]*>/i, '<link rel="shortcut icon" href="' + escapeAttr(pageRec.favicon) + '">');
    }
    if (!pageRec.isDefault) {
      if (pageRec.customHeading) {
        html = html.replace(/(<h2[^>]*class=["'][^"']*entry-title[^"']*["'][^>]*>)[\s\S]*?(<\/h2>)/i, "$1" + escapeHtml(pageRec.customHeading) + "$2");
      }
      if (pageRec.customBodyHtml) {
        html = html.replace(/(<div[^>]*class=["'][^"']*Teks_Sejarah[^"']*["'][^>]*>)[\s\S]*?(<\/div>)/i, "$1\n" + store.sanitizeSafeHtml(pageRec.customBodyHtml) + "\n$2");
      }
    }
    return html;
  }

  function renderPagesWorkspace(ws) {
    ensureCollectionsState();
    var allPages = store.getEffectiveHtmlPages(state).filter(function (p) { return !p.deleted; });
    var filtered = allPages.filter(function (pg) {
      if (pageGroupFilter !== "all" && pg.group !== pageGroupFilter) return false;
      if (pageSearchQuery) {
        var q = pageSearchQuery.toLowerCase();
        var hay = [pg.fileName, pg.sourceFile || "", pg.label, pg.title, pg.description].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!selectedHtmlPageId || !filtered.some(function (p) { return p.id === selectedHtmlPageId; })) {
      selectedHtmlPageId = filtered.length > 0 ? filtered[0].id : "";
    }

    var selectedPage = null;
    for (var i = 0; i < allPages.length; i++) {
      if (allPages[i].id === selectedHtmlPageId) {
        selectedPage = allPages[i];
        break;
      }
    }

    var listHtml = "";
    if (filtered.length === 0) {
      listHtml = '<div class="adm-picker-row"><div class="adm-picker-sub">Tidak ada halaman HTML yang cocok dengan filter.</div></div>';
    } else {
      for (var j = 0; j < filtered.length; j++) {
        var pg = filtered[j];
        var isRenamed = Boolean(pg.isDefault && pg.sourceFile && pg.fileName.toLowerCase() !== pg.sourceFile.toLowerCase());
        var tagCls = !pg.isDefault ? "new" : (pg.overridden ? "edited" : "");
        var tagTxt = !pg.isDefault ? "Halaman Baru" : (isRenamed ? "Diubah Nama" : (pg.overridden ? "Diubah SEO" : "Bawaan"));
        var subLine = pg.fileName + (isRenamed ? " (asal: " + pg.sourceFile + ")" : "") + " · " + (pg.title || "PSB NMB 232");
        listHtml +=
          '<div class="adm-picker-row ' + (pg.id === selectedHtmlPageId ? "selected" : "") + '" data-select-page="' + escapeAttr(pg.id) + '">' +
          '  <div>' +
          '    <div class="adm-picker-title">' + escapeHtml(pg.label || pg.fileName) + '</div>' +
          '    <div class="adm-picker-sub">' + escapeHtml(subLine) + '</div>' +
          '  </div>' +
          '  <span class="adm-tag ' + tagCls + '">' + tagTxt + '</span>' +
          '</div>';
      }
    }

    var formHtml = "";
    var sideHtml = "";
    if (!selectedPage) {
      formHtml = '<p>Pilih halaman HTML di daftar atau klik <strong>+ Buat Halaman HTML</strong>.</p>';
    } else {
      var isIndexFile = selectedPage.sourceFile === "index.html";
      var langOpts = [
        { val: "id", lbl: "Indonesia (id)" },
        { val: "en", lbl: "Inggris (en)" },
        { val: "ar", lbl: "Arab (ar)" },
      ].map(function (o) {
        var sel = (selectedPage.htmlLang || "en") === o.val ? " selected" : "";
        return '<option value="' + o.val + '"' + sel + '>' + escapeHtml(o.lbl) + '</option>';
      }).join("");

      formHtml =
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-filename">Nama File HTML (.html)</label>' +
        '    <input id="adm-pg-filename" type="text" class="adm-input" value="' + escapeAttr(selectedPage.fileName) + '" ' + (isIndexFile ? "disabled" : "") + ' placeholder="contoh: info-pendaftaran.html" />' +
        '    <div class="adm-hint-muted" id="adm-pg-filename-hint">' +
        (isIndexFile
          ? 'Beranda utama <code>index.html</code> tetap dipertahankan agar domain utama selalu dapat diakses.'
          : 'URL aktif: <code id="adm-pg-url-preview">/' + escapeHtml(selectedPage.fileName) + '</code> (huruf, angka, <code>-</code>, atau <code>_</code>)') +
        '    </div>' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-label">Label Halaman di Admin</label>' +
        '    <input id="adm-pg-label" type="text" class="adm-input" value="' + escapeAttr(selectedPage.label || "") + '" placeholder="Misal: Pengisian Rapot Putera" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-title">Judul Tab Browser (&lt;title&gt;)</label>' +
        '    <input id="adm-pg-title" type="text" class="adm-input" value="' + escapeAttr(selectedPage.title || "") + '" placeholder="Misal: Pengisian Rapot Putera — PSB NMB 232" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-lang">Bahasa Dokumen (&lt;html lang&gt;)</label>' +
        '    <select id="adm-pg-lang" class="adm-select">' + langOpts + '</select>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-field">' +
        '  <label for="adm-pg-desc">Deskripsi Meta SEO (&lt;meta name="description"&gt;)</label>' +
        '  <textarea id="adm-pg-desc" class="adm-textarea" style="min-height:72px;">' + escapeHtml(selectedPage.description || "") + '</textarea>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-keywords">Kata Kunci SEO (&lt;meta name="keywords"&gt;)</label>' +
        '    <input id="adm-pg-keywords" type="text" class="adm-input" value="' + escapeAttr(selectedPage.keywords || "") + '" placeholder="pesantren, barabai, nurul muhibbin" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-author">Pengelola / Penulis (&lt;meta name="author"&gt;)</label>' +
        '    <input id="adm-pg-author" type="text" class="adm-input" value="' + escapeAttr(selectedPage.author || "") + '" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-og-title">Judul Share Sosial (og:title, opsional)</label>' +
        '    <input id="adm-pg-og-title" type="text" class="adm-input" value="' + escapeAttr(selectedPage.ogTitle || "") + '" placeholder="Kosongkan untuk mengikuti judul tab" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-favicon">Ikon Tab / Favicon URL</label>' +
        '    <input id="adm-pg-favicon" type="text" class="adm-input" value="' + escapeAttr(selectedPage.favicon || "50P.png") + '" placeholder="50P.png" />' +
        '  </div>' +
        '</div>' +
        '<div class="adm-form-row">' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-og-desc">Deskripsi Share Sosial (og:description)</label>' +
        '    <input id="adm-pg-og-desc" type="text" class="adm-input" value="' + escapeAttr(selectedPage.ogDescription || "") + '" />' +
        '  </div>' +
        '  <div class="adm-field">' +
        '    <label for="adm-pg-og-img">Gambar Share / Banner (og:image URL)</label>' +
        '    <input id="adm-pg-og-img" type="text" class="adm-input" value="' + escapeAttr(selectedPage.ogImage || "") + '" placeholder="img/blog/blog_post_1.jpg" />' +
        '  </div>' +
        '</div>' +
        (!selectedPage.isDefault
          ? '<div class="adm-field">' +
            '  <label for="adm-pg-heading">Judul Konten Halaman (H2)</label>' +
            '  <input id="adm-pg-heading" type="text" class="adm-input" value="' + escapeAttr(selectedPage.customHeading || "") + '" placeholder="Judul utama di dalam halaman baru" />' +
            '</div>' +
            '<div class="adm-field">' +
            '  <label for="adm-pg-body">Isi Halaman HTML Kustom</label>' +
            '  <div class="adm-editor-box">' +
            '    <div class="adm-editor-tools">' +
            '      <button type="button" class="adm-tool-btn" data-pg-tag="p">&lt;p&gt;</button>' +
            '      <button type="button" class="adm-tool-btn" data-pg-tag="h3">&lt;h3&gt;</button>' +
            '      <button type="button" class="adm-tool-btn" data-pg-tag="strong">Tebal</button>' +
            '      <button type="button" class="adm-tool-btn" data-pg-tag="ul">Daftar</button>' +
            '      <button type="button" class="adm-tool-btn" data-pg-tag="a">Tautan</button>' +
            '    </div>' +
            '    <textarea id="adm-pg-body" class="adm-textarea" style="min-height:160px;">' + escapeHtml(selectedPage.customBodyHtml || "") + '</textarea>' +
            '  </div>' +
            '</div>'
          : "");

      sideHtml =
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Pratinjau Tab &amp; Pencarian</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-seo-tab-preview">' +
        '      <img id="adm-pg-tab-icon" src="' + escapeAttr(selectedPage.favicon || "50P.png") + '" alt="" />' +
        '      <span id="adm-pg-tab-title">' + escapeHtml(selectedPage.title || "PSB NMB 232") + '</span>' +
        '    </div>' +
        '    <div class="adm-seo-snippet" id="adm-pg-seo-snippet">' +
        '      <div class="adm-seo-url" id="adm-pg-seo-url">https://psb-nmb-232.pages.dev/' + escapeHtml(selectedPage.fileName) + '</div>' +
        '      <div class="adm-seo-title" id="adm-pg-seo-title">' + escapeHtml(selectedPage.title || "PSB NMB 232") + '</div>' +
        '      <div class="adm-seo-desc" id="adm-pg-seo-desc">' + escapeHtml(selectedPage.description || "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai") + '</div>' +
        '    </div>' +
        '    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">' +
        '      <a id="adm-pg-open-link" class="adm-btn sm cyan" href="' + escapeAttr(selectedPage.fileName) + '" target="_blank" rel="noopener noreferrer" style="flex:1;"><i class="fas fa-external-link-alt"></i> Buka Halaman</a>' +
        '      <button type="button" class="adm-btn sm green" id="adm-pg-download-btn" style="flex:1;"><i class="fas fa-download"></i> Unduh .html</button>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Gambar Share / Banner</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-img-preview-wrap"><img id="adm-pg-preview" class="adm-img-preview" src="' + escapeAttr(selectedPage.ogImage || "img/blog/blog_post_1.jpg") + '" alt="Pratinjau OG" /></div>' +
        '    <label class="adm-upload-btn-label" for="adm-pg-file"><i class="fas fa-upload"></i><span>Unggah Gambar Share</span></label>' +
        '    <input id="adm-pg-file" type="file" accept="image/*" style="display:none;" />' +
        '    <div class="adm-hint-muted" id="adm-pg-upload-note">Gambar tampil saat tautan halaman dibagikan.</div>' +
        '  </div>' +
        '</div>' +
        '<div class="adm-card">' +
        '  <div class="adm-card-head"><h4 class="adm-card-title">Informasi File HTML</h4></div>' +
        '  <div class="adm-card-body">' +
        '    <div class="adm-kv-list">' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">File Aktif</span><span class="adm-kv-val">' + escapeHtml(selectedPage.fileName) + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">File / Templat Asal</span><span class="adm-kv-val">' + escapeHtml(selectedPage.sourceFile || "artikel.html") + '</span></div>' +
        '      <div class="adm-kv-row"><span class="adm-kv-key">Status</span><span class="adm-kv-val">' + (!selectedPage.isDefault ? "Halaman Kustom" : (selectedPage.overridden ? "Sudah Dimodifikasi" : "Bawaan Asli")) + '</span></div>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    var groupFilters = [
      { key: "all", label: "Semua" },
      { key: "utama", label: "Utama" },
      { key: "rapot", label: "Rapot" },
      { key: "artikel", label: "Artikel" },
      { key: "galeri", label: "Galeri" },
      { key: "kustom", label: "Kustom" },
    ].map(function (gf) {
      return '<button type="button" class="adm-btn sm ' + (pageGroupFilter === gf.key ? "active" : "") + '" data-pg-group="' + gf.key + '">' + gf.label + '</button>';
    }).join("");

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head">' +
      '      <button type="button" class="adm-btn green sm" id="adm-pg-add-btn"><i class="fas fa-plus"></i> Buat Halaman HTML</button>' +
      '      <div class="adm-filter-group">' + groupFilters + '</div>' +
      '    </div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-toolbar">' +
      '        <div class="adm-search-wrap"><input id="adm-pg-search" type="search" class="adm-input" placeholder="Cari nama file .html, label, atau judul halaman..." value="' + escapeAttr(pageSearchQuery) + '" /></div>' +
      '      </div>' +
      '      <div class="adm-item-picker" id="adm-pg-list">' + listHtml + '</div>' +
      '      <div id="adm-pg-form-wrap">' + formHtml + '</div>' +
      '    </div>' +
      '    <div class="adm-card-footer">' +
      '      <div>' +
      (selectedPage && !selectedPage.isDefault
        ? '<button type="button" class="adm-btn red" id="adm-pg-del-btn"><i class="fas fa-trash-alt"></i> Hapus Halaman</button>'
        : (selectedPage && selectedPage.overridden
          ? '<button type="button" class="adm-btn" id="adm-pg-revert-btn"><i class="fas fa-undo"></i> Kembalikan Asli</button>'
          : "")) +
      '      </div>' +
      '      <button type="button" class="adm-btn cyan" id="adm-pg-save-btn" ' + (!selectedPage ? "disabled" : "") + '><i class="fas fa-save"></i> <span>Simpan Halaman HTML</span></button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-side-stack">' + sideHtml + '</div>' +
      '</div>';

    document.getElementById("adm-pg-add-btn").addEventListener("click", async function () {
      var suffix = String(Date.now()).slice(-5);
      var newId = "page-custom-" + suffix;
      var newFile = "halaman-" + suffix + ".html";
      var newRec = {
        id: newId,
        sourceFile: "artikel.html",
        fileName: newFile,
        group: "kustom",
        deleted: false,
        label: "Halaman Baru " + suffix,
        title: "Halaman Informasi — PSB NMB 232",
        description: "Informasi resmi Pondok Pesantren Nurul Muhibbin Barabai",
        keywords: "pesantren, nurul muhibbin, informasi",
        author: "Pondok Pesantren Nurul Muhibbin Barabai",
        favicon: "50P.png",
        htmlLang: "id",
        ogTitle: "",
        ogDescription: "",
        ogImage: "img/blog/blog_post_1.jpg",
        customHeading: "Judul Halaman Informasi Baru",
        customBodyHtml: "<p>Tulis isi halaman HTML kustom di sini.</p>",
      };
      state.collections.htmlPages.unshift(newRec);
      selectedHtmlPageId = newId;
      pageGroupFilter = "all";
      pageSearchQuery = "";
      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Halaman HTML baru ditambahkan (" + newFile + "). Silakan sesuaikan lalu klik Simpan Halaman HTML.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderPagesWorkspace(ws);
    });

    var gBtns = ws.querySelectorAll("[data-pg-group]");
    for (var gb = 0; gb < gBtns.length; gb++) {
      gBtns[gb].addEventListener("click", function () {
        pageGroupFilter = this.getAttribute("data-pg-group") || "all";
        renderPagesWorkspace(ws);
      });
    }

    document.getElementById("adm-pg-search").addEventListener("input", function () {
      pageSearchQuery = this.value;
      renderPagesWorkspace(ws);
    });

    var rowEls = ws.querySelectorAll("[data-select-page]");
    for (var rp = 0; rp < rowEls.length; rp++) {
      rowEls[rp].addEventListener("click", function () {
        selectedHtmlPageId = this.getAttribute("data-select-page") || "";
        renderPagesWorkspace(ws);
      });
    }

    if (!selectedPage) return;

    bindImageUploadControls("adm-pg-og-img", "adm-pg-preview", "adm-pg-file", "adm-pg-upload-note");

    function updateLiveSeoPreview() {
      var fnInput = document.getElementById("adm-pg-filename");
      var normalizedFn = store.normalizeHtmlFileName(fnInput ? fnInput.value : selectedPage.fileName) || selectedPage.fileName;
      var urlPrev = document.getElementById("adm-pg-url-preview");
      if (urlPrev) {
        var validNorm = store.normalizeHtmlFileName(fnInput ? fnInput.value : "");
        urlPrev.textContent = validNorm ? ("/" + validNorm) : "(nama file belum valid)";
      }
      var titleVal = (document.getElementById("adm-pg-title").value || "").trim() || "PSB NMB 232";
      var descVal = (document.getElementById("adm-pg-desc").value || "").trim() || "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai";
      var favVal = (document.getElementById("adm-pg-favicon").value || "").trim() || "50P.png";

      var tabTitle = document.getElementById("adm-pg-tab-title");
      if (tabTitle) tabTitle.textContent = titleVal;
      var tabIcon = document.getElementById("adm-pg-tab-icon");
      if (tabIcon && store.isSafeUrl(favVal)) tabIcon.src = favVal;
      var seoUrl = document.getElementById("adm-pg-seo-url");
      if (seoUrl) seoUrl.textContent = window.location.origin + "/" + normalizedFn;
      var seoTitle = document.getElementById("adm-pg-seo-title");
      if (seoTitle) seoTitle.textContent = titleVal;
      var seoDesc = document.getElementById("adm-pg-seo-desc");
      if (seoDesc) seoDesc.textContent = descVal;
    }

    ["adm-pg-filename", "adm-pg-title", "adm-pg-desc", "adm-pg-favicon"].forEach(function (fid) {
      var el = document.getElementById(fid);
      if (el) el.addEventListener("input", updateLiveSeoPreview);
    });
    updateLiveSeoPreview();

    var bodyTa = document.getElementById("adm-pg-body");
    if (bodyTa) {
      var tagBtns = ws.querySelectorAll("[data-pg-tag]");
      for (var tb = 0; tb < tagBtns.length; tb++) {
        tagBtns[tb].addEventListener("click", function () {
          var t = this.getAttribute("data-pg-tag");
          if (t === "p") insertTextareaSnippet(bodyTa, "<p>", "</p>\n", "Paragraf baru");
          else if (t === "h3") insertTextareaSnippet(bodyTa, "<h3>", "</h3>\n", "Subjudul");
          else if (t === "strong") insertTextareaSnippet(bodyTa, "<strong>", "</strong>", "teks tebal");
          else if (t === "ul") insertTextareaSnippet(bodyTa, "<ul>\n  <li>", "</li>\n</ul>\n", "Item daftar");
          else if (t === "a") insertTextareaSnippet(bodyTa, '<a href="https://">', "</a>", "Teks tautan");
        });
      }
    }

    document.getElementById("adm-pg-download-btn").addEventListener("click", async function () {
      var fnVal = selectedPage.sourceFile === "index.html"
        ? "index.html"
        : store.normalizeHtmlFileName(document.getElementById("adm-pg-filename").value);
      if (!fnVal) {
        showMessage("Nama file HTML tidak valid sebelum diunduh.", true);
        return;
      }
      try {
        var tplName = selectedPage.sourceFile || "artikel.html";
        var resp = await fetch(tplName);
        if (!resp.ok) throw new Error("Gagal mengambil templat HTML.");
        var baseHtml = await resp.text();
        var draftRec = {
          isDefault: selectedPage.isDefault,
          fileName: fnVal,
          label: document.getElementById("adm-pg-label").value.trim(),
          title: document.getElementById("adm-pg-title").value.trim(),
          htmlLang: document.getElementById("adm-pg-lang").value,
          description: document.getElementById("adm-pg-desc").value.trim(),
          keywords: document.getElementById("adm-pg-keywords").value.trim(),
          author: document.getElementById("adm-pg-author").value.trim(),
          ogTitle: document.getElementById("adm-pg-og-title").value.trim(),
          ogDescription: document.getElementById("adm-pg-og-desc").value.trim(),
          ogImage: document.getElementById("adm-pg-og-img").value.trim(),
          favicon: document.getElementById("adm-pg-favicon").value.trim() || "50P.png",
          customHeading: document.getElementById("adm-pg-heading") ? document.getElementById("adm-pg-heading").value.trim() : "",
          customBodyHtml: bodyTa ? bodyTa.value : "",
        };
        var outHtml = buildStandaloneHtmlForDownload(baseHtml, draftRec);
        var blob = new Blob([outHtml], { type: "text/html;charset=utf-8" });
        var dlUrl = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = dlUrl;
        link.download = fnVal;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(dlUrl);
        showMessage("File " + fnVal + " berhasil diunduh.", false);
      } catch (err) {
        showMessage(err.message || "Gagal mengunduh file HTML.", true);
      }
    });

    document.getElementById("adm-pg-save-btn").addEventListener("click", async function () {
      var rawFn = document.getElementById("adm-pg-filename").value;
      var normalizedFn = selectedPage.sourceFile === "index.html" ? "index.html" : store.normalizeHtmlFileName(rawFn);
      if (!normalizedFn) {
        showMessage("Nama file HTML tidak valid. Gunakan huruf, angka, '-' atau '_' (tanpa spasi/garis miring), akhiri dengan .html.", true);
        return;
      }
      var dup = allPages.find(function (other) {
        return other.id !== selectedPage.id && !other.deleted && other.fileName.toLowerCase() === normalizedFn.toLowerCase();
      });
      if (dup) {
        showMessage('Nama file "' + normalizedFn + '" sudah dipakai oleh "' + (dup.label || dup.fileName) + '".', true);
        return;
      }
      var favVal = document.getElementById("adm-pg-favicon").value.trim() || "50P.png";
      var ogImgVal = document.getElementById("adm-pg-og-img").value.trim();
      if (!store.isSafeUrl(favVal) || !store.isSafeUrl(ogImgVal)) {
        showMessage("URL favicon atau gambar share tidak valid / tidak aman.", true);
        return;
      }

      var updated = {
        id: selectedPage.id,
        sourceFile: selectedPage.sourceFile || "artikel.html",
        fileName: normalizedFn,
        group: selectedPage.group || "kustom",
        deleted: false,
        label: document.getElementById("adm-pg-label").value.trim() || normalizedFn,
        title: document.getElementById("adm-pg-title").value.trim() || "PSB NMB 232",
        description: document.getElementById("adm-pg-desc").value.trim(),
        keywords: document.getElementById("adm-pg-keywords").value.trim(),
        author: document.getElementById("adm-pg-author").value.trim(),
        favicon: favVal,
        htmlLang: document.getElementById("adm-pg-lang").value || "en",
        ogTitle: document.getElementById("adm-pg-og-title").value.trim(),
        ogDescription: document.getElementById("adm-pg-og-desc").value.trim(),
        ogImage: ogImgVal,
        customHeading: document.getElementById("adm-pg-heading") ? document.getElementById("adm-pg-heading").value.trim() : "",
        customBodyHtml: bodyTa ? store.sanitizeSafeHtml(bodyTa.value) : "",
      };

      var idx = state.collections.htmlPages.findIndex(function (x) { return x.id === selectedPage.id; });
      if (idx >= 0) state.collections.htmlPages[idx] = updated;
      else state.collections.htmlPages.unshift(updated);

      persistLocal(true);
      if (isServerAuthenticated()) await syncToServer();
      else showMessage("Pengaturan file HTML (" + normalizedFn + ") disimpan di LocalStorage.", false);
      renderSidebar(store.scanEditableCatalog(document));
      renderPagesWorkspace(ws);
    });

    var delPgBtn = document.getElementById("adm-pg-del-btn");
    if (delPgBtn) {
      delPgBtn.addEventListener("click", async function () {
        state.collections.htmlPages = state.collections.htmlPages.filter(function (x) { return x.id !== selectedPage.id; });
        selectedHtmlPageId = "";
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("Halaman HTML kustom dihapus.", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderPagesWorkspace(ws);
      });
    }

    var revPgBtn = document.getElementById("adm-pg-revert-btn");
    if (revPgBtn) {
      revPgBtn.addEventListener("click", async function () {
        state.collections.htmlPages = state.collections.htmlPages.filter(function (x) { return x.id !== selectedPage.id; });
        persistLocal(true);
        if (isServerAuthenticated()) await syncToServer();
        else showMessage("File HTML dikembalikan ke nama dan metadata asli (" + (selectedPage.sourceFile || selectedPage.fileName) + ").", false);
        renderSidebar(store.scanEditableCatalog(document));
        renderPagesWorkspace(ws);
      });
    }
  }

  function renderSyncWorkspace(ws) {
    var count = getTotalChangeCount();
    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head"><h4 class="adm-card-title">Sinkronisasi Data & Cadangan JSON</h4></div>' +
      '    <div class="adm-card-body">' +
      '      <p>Semua perubahan disunting langsung dan disimpan ke <strong>LocalStorage</strong> (<code>' + store.STORAGE_KEY + '</code>), lalu disinkronkan ke backend <strong>' + escapeHtml(getBackendLabel()) + '</strong>.</p>' +
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">' +
      '        <button type="button" class="adm-btn cyan" id="psb-sync-push-btn"><i class="fas fa-cloud-upload-alt"></i> Sinkronkan ke ' + escapeHtml(getBackendLabel()) + '</button>' +
      '        <button type="button" class="adm-btn" id="psb-sync-pull-btn"><i class="fas fa-cloud-download-alt"></i> Muat Ulang dari Server</button>' +
      '        <button type="button" class="adm-btn" id="psb-export-json-btn"><i class="fas fa-file-export"></i> Ekspor JSON</button>' +
      '        <label class="adm-btn" style="cursor:pointer;"><i class="fas fa-file-import"></i> Impor JSON<input type="file" id="psb-import-json-input" accept="application/json" style="display:none;" /></label>' +
      '        <button type="button" class="adm-btn red" id="psb-reset-all-btn"><i class="fas fa-trash-restore"></i> Reset Semua ke Asli</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-card">' +
      '    <div class="adm-card-head"><h4 class="adm-card-title">Ringkasan Penyimpanan</h4></div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-kv-list">' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Backend Aktif</span><span class="adm-kv-val">' + escapeHtml(getBackendLabel()) + '</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Item Diubah</span><span class="adm-kv-val">' + count + ' item</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Status Lokal</span><span class="adm-kv-val">' + (state.dirty ? "Belum Sinkron" : "Tersinkron") + '</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Terakhir Diubah</span><span class="adm-kv-val">' + escapeHtml(state.updatedAt || "-") + '</span></div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    document.getElementById("psb-sync-push-btn").addEventListener("click", syncToServer);
    document.getElementById("psb-sync-pull-btn").addEventListener("click", async function () {
      try {
        var res = await apiRequest("content_get");
        state = store.sanitizePayload(res.data);
        state.dirty = false;
        store.saveToStorage(safeStorage(), state);
        applyCurrentState();
        updateStatusBadge();
        showMessage("Data terbaru berhasil dimuat dari " + getBackendLabel() + ".", false);
        renderSyncWorkspace(ws);
      } catch (err) {
        showMessage(err.message || "Gagal memuat dari server.", true);
      }
    });
    document.getElementById("psb-export-json-btn").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "psbnmb-konten-cadangan.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
    document.getElementById("psb-import-json-input").addEventListener("change", function () {
      if (!this.files || !this.files[0]) return;
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          var parsed = JSON.parse(String(reader.result || "{}"));
          state = store.sanitizePayload(parsed);
          persistLocal(true);
          if (isServerAuthenticated()) await syncToServer();
          else showMessage("Cadangan JSON berhasil diterapkan ke LocalStorage.", false);
          renderSyncWorkspace(ws);
        } catch (_e) {
          showMessage("File JSON tidak valid.", true);
        }
      };
      reader.readAsText(this.files[0]);
    });
    document.getElementById("psb-reset-all-btn").addEventListener("click", async function () {
      state = store.sanitizePayload(null);
      persistLocal(true);
      if (isServerAuthenticated()) {
        await syncToServer();
      } else {
        showMessage("Semua konten dikembalikan ke bawaan.", false);
      }
      renderSyncWorkspace(ws);
    });
  }

  function renderSecurityWorkspace(ws) {
    ws.innerHTML =
      '<div class="adm-card accent-green" style="max-width:520px;">' +
      '  <div class="adm-card-head"><h4 class="adm-card-title">Pengaturan Sandi Administrator</h4></div>' +
      '  <div class="adm-card-body">' +
      (isServerAuthenticated()
        ? '<form id="psb-chg-pass-form">' +
          '  <div class="adm-field"><label for="psb-old-pass">Sandi Lama</label><input id="psb-old-pass" type="password" class="adm-input" required autocomplete="current-password" /></div>' +
          '  <div class="adm-field"><label for="psb-new-pass">Sandi Baru (minimal 6 karakter)</label><input id="psb-new-pass" type="password" class="adm-input" minlength="6" required autocomplete="new-password" /></div>' +
          '  <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '    <button type="submit" class="adm-btn green"><i class="fas fa-save"></i> Simpan Sandi Baru</button>' +
          '    <button type="button" class="adm-btn red" id="psb-logout-btn"><i class="fas fa-sign-out-alt"></i> Keluar Admin</button>' +
          '  </div>' +
          '</form>'
        : '<p>Hubungkan ke backend Cloudflare D1 / PHP dan masuk terlebih dahulu untuk mengganti sandi server.</p>' +
          '<button type="button" class="adm-btn red" id="psb-logout-btn"><i class="fas fa-lock"></i> Kunci Dashboard</button>') +
      '  </div>' +
      '</div>';

    var form = document.getElementById("psb-chg-pass-form");
    if (form) {
      form.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        var oldPass = document.getElementById("psb-old-pass").value;
        var newPass = document.getElementById("psb-new-pass").value.trim();
        try {
          await apiRequest("change_password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentPassword: oldPass, newPassword: newPass }),
          });
          form.reset();
          showMessage("Sandi admin berhasil diperbarui di " + getBackendLabel() + ".", false);
        } catch (err) {
          showMessage(err.message || "Gagal memperbarui sandi admin.", true);
        }
      });
    }
    document.getElementById("psb-logout-btn").addEventListener("click", async function () {
      if (backendAvailable) {
        try {
          await apiRequest("logout", { method: "POST" });
        } catch (_e) {
          // clear local UI session regardless
        }
      }
      adminToken = "";
      backendAuthenticated = false;
      localUnlocked = false;
      var ss = safeSessionStorage();
      if (ss) {
        try { ss.removeItem(LOCAL_UNLOCK_KEY); } catch (_e) {}
      }
      renderDashboard();
    });
  }

  function renderCloudflareWorkspace(ws) {
    var statusText = backendType === "cloudflare-d1"
      ? "Terhubung ke Cloudflare D1 (Binding DB aktif)"
      : backendD1Missing
      ? "Di Cloudflare Pages, namun Binding D1 bernama 'DB' belum dipasang"
      : backendAvailable
      ? "Sedang berjalan di " + getBackendLabel() + " (siap dideploy ke Cloudflare D1)"
      : "Mode Lokal Browser";

    ws.innerHTML =
      '<div class="adm-workspace-grid">' +
      '  <div class="adm-card accent-green">' +
      '    <div class="adm-card-head"><h4 class="adm-card-title">Panduan Deploy Cloudflare Pages + D1 (Free Tier)</h4></div>' +
      '    <div class="adm-card-body">' +
      '      <p>Proyek ini sudah dilengkapi <code>wrangler.toml</code>, skema SQL <code>migrations/0001_init.sql</code>, API Cloudflare Pages Function di <code>functions/api/[[path]].ts</code>, dan script build <code>npm run build:cloudflare</code>.</p>' +
      '      <div class="adm-field"><label>1. Buat Database Cloudflare D1 Gratis</label>' +
      '      <pre class="adm-code-block">npx wrangler login\nnpx wrangler d1 create psb_nmb_db</pre></div>' +
      '      <div class="adm-field"><label>2. Masukkan database_id ke wrangler.toml &amp; Migrasi Tabel</label>' +
      '      <pre class="adm-code-block">npx wrangler d1 migrations apply psb_nmb_db --remote</pre></div>' +
      '      <div class="adm-field"><label>3. Build Output &amp; Deploy ke Cloudflare Pages</label>' +
      '      <pre class="adm-code-block">npm run build:cloudflare\nnpx wrangler pages deploy dist-cloudflare --project-name=psb-nmb-232</pre></div>' +
      '      <div class="adm-field"><label>4. Binding D1 di Cloudflare Dashboard</label>' +
      '      <p style="font-size:13px;">Buka <strong>Cloudflare Dashboard &rarr; Workers &amp; Pages &rarr; psb-nmb-232 &rarr; Settings &rarr; Bindings &rarr; Add &rarr; D1 Database</strong>, lalu isi Variable name: <strong><code>DB</code></strong> dan pilih database <strong><code>psb_nmb_db</code></strong>.</p></div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="adm-card">' +
      '    <div class="adm-card-head"><h4 class="adm-card-title">Status Binding Saat Ini</h4></div>' +
      '    <div class="adm-card-body">' +
      '      <div class="adm-kv-list" style="margin-bottom:12px;">' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Kondisi</span><span class="adm-kv-val">' + escapeHtml(statusText) + '</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Endpoint API</span><span class="adm-kv-val">/' + escapeHtml(activeApiBase) + '</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Nama Binding D1</span><span class="adm-kv-val">DB</span></div>' +
      '        <div class="adm-kv-row"><span class="adm-kv-key">Output Build</span><span class="adm-kv-val">dist-cloudflare</span></div>' +
      '      </div>' +
      '      <button type="button" class="adm-btn cyan" id="adm-reprobe-btn" style="width:100%;"><i class="fas fa-sync"></i> Cek Ulang Koneksi D1</button>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    document.getElementById("adm-reprobe-btn").addEventListener("click", async function () {
      await probeEndpoint();
      renderDashboard();
      showMessage("Status koneksi diperbarui: " + getBackendLabel(), false);
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyCurrentState();
    syncFromServerOnLoad();

    var toggles = document.querySelectorAll('[data-admin-toggle="true"]');
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].addEventListener("click", function (ev) {
        ev.preventDefault();
        openDashboard();
      });
    }

    document.addEventListener("keydown", function (ev) {
      if (ev.ctrlKey && ev.shiftKey && (ev.key === "A" || ev.key === "a")) {
        ev.preventDefault();
        openDashboard();
      } else if (ev.key === "Escape") {
        if (inspectMode) enableInspectMode(false);
        else closeDashboard();
      }
    });
  });
})();
