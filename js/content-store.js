(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PsbContentStore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORAGE_KEY = "psbnmb_cms_overrides_v1";

  function isSafeUrl(url) {
    if (typeof url !== "string") return false;
    var trimmed = url.trim();
    if (!trimmed) return true;
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
    if (/^(https?:\/\/|mailto:|tel:|#|\/|\.)/i.test(trimmed)) return true;
    return trimmed.indexOf(":") === -1;
  }

  function sanitizePayload(raw) {
    var out = {
      version: 1,
      updatedAt: typeof raw === "object" && raw && typeof raw.updatedAt === "string" ? raw.updatedAt : "",
      dirty: Boolean(raw && raw.dirty),
      items: {},
    };
    if (!raw || typeof raw !== "object" || !raw.items || typeof raw.items !== "object" || Array.isArray(raw.items)) {
      return out;
    }
    var keys = Object.keys(raw.items);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(key)) continue;
      var entry = raw.items[key];
      if (!entry || typeof entry !== "object") continue;
      var type = entry.type === "image" || entry.type === "link" ? entry.type : "text";
      var clean = { type: type };
      if (typeof entry.label === "string") clean.label = entry.label.slice(0, 120);
      if (type === "text" && typeof entry.text === "string") {
        clean.text = entry.text.slice(0, 10000);
      } else if (type === "image" && typeof entry.src === "string" && isSafeUrl(entry.src)) {
        clean.src = entry.src.trim().slice(0, 1000);
        if (typeof entry.alt === "string") clean.alt = entry.alt.slice(0, 300);
      } else if (type === "link") {
        if (typeof entry.href === "string") {
          if (!isSafeUrl(entry.href)) continue;
          clean.href = entry.href.trim().slice(0, 1000);
        }
        if (typeof entry.text === "string") {
          clean.text = entry.text.slice(0, 500);
        }
        if (typeof clean.href !== "string" && typeof clean.text !== "string") continue;
      } else {
        continue;
      }
      out.items[key] = clean;
    }
    return out;
  }

  function mergeOverrides(localPayload, remotePayload) {
    var local = sanitizePayload(localPayload);
    var remote = sanitizePayload(remotePayload);
    if (local.dirty && Object.keys(local.items).length > 0) {
      return local;
    }
    var localTime = Date.parse(local.updatedAt || "") || 0;
    var remoteTime = Date.parse(remote.updatedAt || "") || 0;
    if (remoteTime >= localTime && Object.keys(remote.items).length > 0) {
      return {
        version: 1,
        updatedAt: remote.updatedAt,
        dirty: false,
        items: remote.items,
      };
    }
    return local;
  }

  function extractBackgroundUrl(bgValue) {
    if (!bgValue || typeof bgValue !== "string") return "";
    var match = bgValue.match(/url\((['"]?)(.*?)\1\)/i);
    return match ? match[2] : "";
  }

  function formatBackgroundUrl(url) {
    return 'url("' + String(url).replace(/"/g, '\\"') + '")';
  }

  function getDirectTextLabel(el) {
    if (!el) return "";
    return String(el.textContent || "").replace(/\s+/g, " ").trim();
  }

  function findElementByKey(doc, key) {
    if (!doc || !key) return null;
    var escaped = String(key).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return doc.querySelector('[data-edit-key="' + escaped + '"]');
  }

  function rememberOriginal(el, type) {
    if (!el || el.getAttribute("data-orig-captured") === "1") return;
    el.setAttribute("data-orig-captured", "1");
    if (type === "text") {
      el.setAttribute("data-orig-text", el.textContent || "");
    } else if (type === "image") {
      if (el.tagName && el.tagName.toLowerCase() === "img") {
        el.setAttribute("data-orig-src", el.getAttribute("src") || "");
        el.setAttribute("data-orig-alt", el.getAttribute("alt") || "");
      } else {
        el.setAttribute("data-orig-bg", extractBackgroundUrl(el.style ? el.style.backgroundImage : ""));
      }
    } else if (type === "link") {
      el.setAttribute("data-orig-href", el.getAttribute("href") || "");
      if (el.querySelectorAll && el.querySelectorAll("img").length === 0 && el.children.length === 0) {
        el.setAttribute("data-orig-text", el.textContent || "");
      }
    }
  }

  function applySingleOverride(el, item) {
    if (!el || !item) return false;
    rememberOriginal(el, item.type);
    if (item.type === "text" && typeof item.text === "string") {
      el.textContent = item.text;
      return true;
    }
    if (item.type === "image" && typeof item.src === "string" && isSafeUrl(item.src)) {
      if (el.tagName && el.tagName.toLowerCase() === "img") {
        el.setAttribute("src", item.src);
        if (typeof item.alt === "string") el.setAttribute("alt", item.alt);
      } else if (el.style) {
        el.style.backgroundImage = formatBackgroundUrl(item.src);
      }
      return true;
    }
    if (item.type === "link") {
      if (typeof item.href === "string" && isSafeUrl(item.href)) {
        el.setAttribute("href", item.href);
      }
      if (typeof item.text === "string" && el.children.length === 0) {
        el.textContent = item.text;
      }
      return true;
    }
    return false;
  }

  function restoreElement(el) {
    if (!el || el.getAttribute("data-orig-captured") !== "1") return;
    if (el.hasAttribute("data-orig-text")) {
      el.textContent = el.getAttribute("data-orig-text") || "";
    }
    if (el.hasAttribute("data-orig-src")) {
      el.setAttribute("src", el.getAttribute("data-orig-src") || "");
    }
    if (el.hasAttribute("data-orig-alt")) {
      el.setAttribute("alt", el.getAttribute("data-orig-alt") || "");
    }
    if (el.hasAttribute("data-orig-bg") && el.style) {
      var origBg = el.getAttribute("data-orig-bg") || "";
      el.style.backgroundImage = origBg ? formatBackgroundUrl(origBg) : "";
    }
    if (el.hasAttribute("data-orig-href")) {
      el.setAttribute("href", el.getAttribute("data-orig-href") || "");
    }
  }

  function applyOverrides(doc, payload) {
    if (!doc) return 0;
    var clean = sanitizePayload(payload);
    var allTagged = doc.querySelectorAll("[data-edit-key]");
    for (var i = 0; i < allTagged.length; i++) {
      var node = allTagged[i];
      var key = node.getAttribute("data-edit-key");
      if (key && !clean.items[key]) {
        restoreElement(node);
      }
    }
    var count = 0;
    var keys = Object.keys(clean.items);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var el = findElementByKey(doc, k);
      if (el && applySingleOverride(el, clean.items[k])) {
        count++;
      }
    }
    return count;
  }

  function scanEditableCatalog(doc) {
    if (!doc) return [];
    var items = [];
    var nodes = doc.querySelectorAll("[data-edit-key]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute("data-edit-key") || "";
      if (!key) continue;
      var type = el.getAttribute("data-edit-type") || "text";
      var section = el.getAttribute("data-edit-section") || "Umum";
      var label = el.getAttribute("data-edit-label") || key;
      if (type === "image") {
        var src = el.tagName && el.tagName.toLowerCase() === "img"
          ? (el.getAttribute("src") || "")
          : extractBackgroundUrl(el.style ? el.style.backgroundImage : "");
        var alt = el.getAttribute("alt") || "";
        items.push({ key: key, type: "image", section: section, label: label, src: src, alt: alt });
      } else if (type === "link") {
        var href = el.getAttribute("href") || "";
        var hasOnlyText = el.children.length === 0;
        items.push({
          key: key,
          type: "link",
          section: section,
          label: label,
          href: href,
          text: hasOnlyText ? getDirectTextLabel(el) : null,
        });
      } else {
        items.push({
          key: key,
          type: "text",
          section: section,
          label: label,
          text: getDirectTextLabel(el),
        });
      }
    }
    return items;
  }

  function loadFromStorage(storage) {
    if (!storage) return sanitizePayload(null);
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return sanitizePayload(null);
      return sanitizePayload(JSON.parse(raw));
    } catch (_e) {
      return sanitizePayload(null);
    }
  }

  function saveToStorage(storage, payload) {
    if (!storage) return false;
    try {
      var clean = sanitizePayload(payload);
      storage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return true;
    } catch (_e) {
      return false;
    }
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    isSafeUrl: isSafeUrl,
    sanitizePayload: sanitizePayload,
    mergeOverrides: mergeOverrides,
    extractBackgroundUrl: extractBackgroundUrl,
    formatBackgroundUrl: formatBackgroundUrl,
    applySingleOverride: applySingleOverride,
    applyOverrides: applyOverrides,
    restoreElement: restoreElement,
    scanEditableCatalog: scanEditableCatalog,
    loadFromStorage: loadFromStorage,
    saveToStorage: saveToStorage,
  };
});
