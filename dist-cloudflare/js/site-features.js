(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PsbSiteFeatures = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var THEME_STORAGE_KEY = "psbnmb_theme";

  function normalizeTheme(value) {
    return value === "light" ? "light" : "dark";
  }

  function resolveNextTheme(currentTheme) {
    return normalizeTheme(currentTheme) === "light" ? "dark" : "light";
  }

  function normalizeSearchText(text) {
    if (text === null || typeof text === "undefined") return "";
    return String(text)
      .toLowerCase()
      .replace(/[\u2018\u2019\u02BC`]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenizeQuery(query) {
    var normalized = normalizeSearchText(query);
    if (!normalized) return [];
    return normalized.split(" ").filter(Boolean);
  }

  function matchesSearchText(haystack, query) {
    var tokens = tokenizeQuery(query);
    if (tokens.length === 0) return true;
    var normalizedHaystack = normalizeSearchText(haystack);
    if (!normalizedHaystack) return false;
    for (var i = 0; i < tokens.length; i++) {
      if (normalizedHaystack.indexOf(tokens[i]) === -1) {
        return false;
      }
    }
    return true;
  }

  function matchesCategoryClass(classList, activeFilter) {
    if (!activeFilter || activeFilter === "*" || activeFilter === ".category_all") {
      return true;
    }
    var targetClass = activeFilter.charAt(0) === "." ? activeFilter.slice(1) : activeFilter;
    if (!targetClass) return true;
    if (!Array.isArray(classList)) {
      classList = String(classList || "").split(/\s+/);
    }
    return classList.indexOf(targetClass) !== -1;
  }

  function evaluateArticleMatch(articleMeta, activeFilter, query) {
    var meta = articleMeta || {};
    if (!matchesCategoryClass(meta.classes || [], activeFilter)) {
      return false;
    }
    var combined = [meta.title || "", meta.category || "", meta.date || ""].join(" ");
    return matchesSearchText(combined, query);
  }

  function evaluateSejarahSectionMatch(sectionDescriptor, activeCategory, query) {
    var sec = sectionDescriptor || {};
    var categoryMatch = !activeCategory || activeCategory === "all" || sec.category === activeCategory;
    var hasQuery = tokenizeQuery(query).length > 0;
    if (!hasQuery) {
      return {
        visible: categoryMatch,
        matchesQuery: true,
        matchedItemIds: (sec.items || []).map(function (it) { return it.id; }),
      };
    }

    var matchedItemIds = [];
    var items = sec.items || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var combined = [sec.heading || "", item.groupHeading || "", item.text || ""].join(" ");
      if (matchesSearchText(combined, query)) {
        matchedItemIds.push(item.id);
      }
    }

    var matchesQuery = matchedItemIds.length > 0 || (items.length === 0 && matchesSearchText(sec.text || "", query));
    return {
      visible: categoryMatch && matchesQuery,
      matchesQuery: matchesQuery,
      matchedItemIds: matchedItemIds,
    };
  }

  return {
    THEME_STORAGE_KEY: THEME_STORAGE_KEY,
    normalizeTheme: normalizeTheme,
    resolveNextTheme: resolveNextTheme,
    normalizeSearchText: normalizeSearchText,
    tokenizeQuery: tokenizeQuery,
    matchesSearchText: matchesSearchText,
    matchesCategoryClass: matchesCategoryClass,
    evaluateArticleMatch: evaluateArticleMatch,
    evaluateSejarahSectionMatch: evaluateSejarahSectionMatch,
  };
});
