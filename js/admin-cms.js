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
  var localUnlocked = false;

  var currentView = "content"; // "content" | "sync" | "security" | "cloudflare"
  var activeSection = "all";
  var filterType = "all";
  var searchQuery = "";
  var selectedKey = "";
  var inspectMode = false;

  var sidebarCollapsed = false;
  var mobileSidebarOpen = false;
  var openGroups = { web: true, system: true };
  var collapsedCards = { upload: false, display: false, other: false };

  var editorHistory = [];
  var editorHistoryIndex = -1;
  var editorFontSize = 14;
  var editorFontArabic = false;

  var state = store.loadFromStorage(safeStorage());

  function safeStorage() {
    try {
      return window.localStorage;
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
        var res = await fetch(base + "?action=status", { method: "GET", headers: headers });
        var ctype = res.headers.get("content-type") || "";
        if (ctype.indexOf("application/json") === -1) continue;
        var json = await res.json();
        if (res.status === 503 && json && json.d1Bound === false) {
          activeApiBase = base;
          backendAvailable = false;
          backendD1Missing = true;
          backendType = "local";
          return { ok: false, hasPassword: false, authenticated: false, d1Missing: true };
        }
        if (res.ok && json && json.ok) {
          activeApiBase = base;
          backendAvailable = true;
          backendType = json.backend || (base === "api.php" ? "php" : "cloudflare-d1");
          backendHasPassword = Boolean(json.hasPassword);
          if (!json.authenticated) adminToken = "";
          return json;
        }
      } catch (_e) {
        // try next candidate
      }
    }
    backendAvailable = false;
    backendType = "local";
    return { ok: false, hasPassword: false, authenticated: false };
  }

  async function apiRequest(action, options) {
    var opts = options || {};
    var headers = Object.assign({}, opts.headers || {});
    if (adminToken) {
      headers["Authorization"] = "Bearer " + adminToken;
      headers["X-Admin-Token"] = adminToken;
    }
    var url = activeApiBase + "?action=" + encodeURIComponent(action);
    return fetchJsonSafely(url, {
      method: opts.method || "GET",
      headers: headers,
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
    if (!adminToken) {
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
      var target = ev.target && ev.target.closest ? ev.target.closest("[data-edit-key]") : null;
      if (!target) return;
      if (ev.target.closest("#psb-inspect-banner") || ev.target.closest("#psb-admin-backdrop")) return;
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

  function updateStatusBadge() {
    var badge = document.getElementById("psb-adm-status-badge");
    if (!badge) return;
    var count = Object.keys(state.items || {}).length;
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

  function isUnlocked() {
    return Boolean(adminToken || localUnlocked);
  }

  async function openDashboard() {
    ensureDashboardDom();
    enableInspectMode(false);
    var backdrop = document.getElementById("psb-admin-backdrop");
    backdrop.classList.add("open");
    applySidebarClasses();
    await probeEndpoint();
    renderDashboard();
  }

  function closeDashboard() {
    var backdrop = document.getElementById("psb-admin-backdrop");
    if (backdrop) backdrop.classList.remove("open");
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
    var webItemsHtml =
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

    var main = document.getElementById("psb-adm-main");
    var inspectBtn = document.getElementById("psb-adm-inspect-btn");
    var syncBtn = document.getElementById("psb-adm-sync-top-btn");
    if (!main) return;

    if (!isUnlocked()) {
      inspectBtn.style.display = "none";
      syncBtn.style.display = "none";
      renderAuthView(main);
      return;
    }

    inspectBtn.style.display = "inline-flex";
    syncBtn.style.display = backendAvailable && adminToken ? "inline-flex" : "none";

    var viewTitle = "Form Sunting Konten";
    var crumbTail = activeSection === "all" ? "Semua Konten" : activeSection;
    if (currentView === "sync") {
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
    if (currentView === "content") renderContentWorkspace(ws, catalog);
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

    if (!backendAvailable) {
      main.innerHTML =
        '<div class="adm-page-head"><h3 id="psb-admin-heading" class="adm-page-title">Masuk Admin Web</h3></div>' +
        '<div class="adm-auth-card">' +
        modeHint +
        '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
        '  <h4>Mode Lokal Browser (LocalStorage)</h4>' +
        '  <p>Server API / Cloudflare D1 belum terhubung di sesi ini. Anda tetap bisa menyunting teks, gambar, dan tautan; semua perubahan tersimpan otomatis di <strong>LocalStorage</strong> browser Anda.</p>' +
        '  <button type="button" class="adm-btn cyan" id="psb-adm-local-unlock" style="width:100%;"><i class="fas fa-unlock"></i> Buka Admin Dashboard</button>' +
        '</div>';
      document.getElementById("psb-adm-local-unlock").addEventListener("click", function () {
        localUnlocked = true;
        renderDashboard();
      });
      return;
    }

    if (!backendHasPassword) {
      main.innerHTML =
        '<div class="adm-page-head"><h3 id="psb-admin-heading" class="adm-page-title">Pengaturan Awal Admin</h3></div>' +
        '<form class="adm-auth-card" id="psb-adm-setup-form">' +
        '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
        '  <h4>Atur Sandi Admin Pertama (' + escapeHtml(getBackendLabel()) + ')</h4>' +
        '  <p>Belum ada sandi admin di database ' + escapeHtml(getBackendLabel()) + '. Buat sandi minimal 6 karakter untuk mengamankan dashboard.</p>' +
        '  <div class="adm-field"><label for="psb-setup-pass">Sandi Admin Baru</label><input id="psb-setup-pass" type="password" class="adm-input" minlength="6" required autocomplete="new-password" /></div>' +
        '  <div class="adm-field"><label for="psb-setup-confirm">Konfirmasi Sandi</label><input id="psb-setup-confirm" type="password" class="adm-input" minlength="6" required autocomplete="new-password" /></div>' +
        '  <button type="submit" class="adm-btn green" style="width:100%;"><i class="fas fa-check"></i> Simpan & Masuk Dashboard</button>' +
        '</form>';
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
          adminToken = res.token;
          backendHasPassword = true;
          renderDashboard();
        } catch (err) {
          showMessage(err.message || "Gagal menyimpan sandi admin.", true);
        }
      });
      return;
    }

    main.innerHTML =
      '<div class="adm-page-head"><h3 id="psb-admin-heading" class="adm-page-title">Masuk Admin Web</h3></div>' +
      '<form class="adm-auth-card" id="psb-adm-login-form">' +
      '  <div id="psb-adm-msg" class="psb-adm-msg"></div>' +
      '  <h4>Login Administrator (' + escapeHtml(getBackendLabel()) + ')</h4>' +
      '  <p>Masukkan sandi admin untuk menyunting konten dan menyinkronkan perubahan ke ' + escapeHtml(getBackendLabel()) + '.</p>' +
      '  <div class="adm-field"><label for="psb-login-pass">Sandi Admin</label><input id="psb-login-pass" type="password" class="adm-input" required autocomplete="current-password" /></div>' +
      '  <button type="submit" class="adm-btn cyan" style="width:100%;"><i class="fas fa-sign-in-alt"></i> Masuk Dashboard</button>' +
      '</form>';
    document.getElementById("psb-adm-login-form").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var pass = document.getElementById("psb-login-pass").value;
      try {
        var res = await apiRequest("login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: pass }),
        });
        adminToken = res.token;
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
    var editedCount = Object.keys(state.items || {}).length;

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
        if (!backendAvailable || !adminToken) {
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
      if (backendAvailable && adminToken) {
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
        if (backendAvailable && adminToken) {
          await syncToServer();
        } else {
          showMessage("Dikembalikan ke konten asli di LocalStorage.", false);
        }
      }
      resetEditorHistoryForItem(item.key);
      renderContentWorkspace(ws, store.scanEditableCatalog(document));
    };
  }

  function renderSyncWorkspace(ws) {
    var count = Object.keys(state.items || {}).length;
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
          if (backendAvailable && adminToken) await syncToServer();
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
      if (backendAvailable && adminToken) {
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
      (backendAvailable && adminToken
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
    document.getElementById("psb-logout-btn").addEventListener("click", function () {
      adminToken = "";
      localUnlocked = false;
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
