(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PsbContentStore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORAGE_KEY = "psbnmb_cms_overrides_v1";

  var VALID_ARTICLE_CATEGORIES = {
    category_ui: "Berita",
    category_design: "Kegiatan",
    category_ecommerce: "Catatan",
  };

  var VALID_GALLERY_CATEGORIES = {
    category_detailed: "Biografi",
    "category_vimeo-videos": "Kegiatan",
    category_mockups: "Bangunan",
    category_soundcloud: "SoundCloud",
    "category_youtube-videos": "YouTube Videos",
  };

  var VALID_GALLERY_MODES = {
    "lightbox-image": true,
    "lightbox-iframe": true,
    ajax: true,
    link: true,
  };

  var DEFAULT_RAPOT_LINKS = [
    {
      id: "rapot-puteri",
      deleted: false,
      unitName: "Nurul Muhibbin Puteri",
      linkText: "di sini.",
      href: "RapotNMPuteri.html",
    },
    {
      id: "rapot-putera",
      deleted: false,
      unitName: "Nurul Muhibbin Putera",
      linkText: "di sini.",
      href: "RapotNMPutera.html",
    },
  ];

  var DEFAULT_RAPOT_PAGES = {
    puteri: {
      title: "PENGISIAN NILAI RAPOT",
      unitLabel: "Nurul Muhibbin Puteri",
      yearLabel: "Tahun 2025 - 2026",
      date: "24 November 2025",
      author: "Abdussalam",
      authorHref: "https://docs.google.com/spreadsheets/d/1XykJ1TGofdctTYVME2za9GesoPxOzuX0ZB1qo7s8MKo/edit?usp=sharing",
      bannerImg: "img/blog/blog_post_1a.jpg",
      category: "Kegiatan",
      classes: [
        {
          id: "kelas1",
          name: "Kelas 1",
          links: [
            { id: "p-1a", label: "1 A", href: "https://docs.google.com/spreadsheets/d/1awM8vIdj98rElE5be8yt-2zTy5fPXreNIm_SyVlPSwE/edit?usp=sharing" },
            { id: "p-1b", label: "1 B", href: "https://docs.google.com/spreadsheets/d/1Hy7n5Zvw9DYAhW8a-BQctIcZFfwHeQLq0okHgVlMXe4/edit?usp=sharing" },
            { id: "p-1c", label: "1 C", href: "https://docs.google.com/spreadsheets/d/1UYtI37ZVN7qtSvgz03U1_KfyyLkDrEmJllui4y_irps/edit?usp=sharing" },
            { id: "p-1d", label: "1 D", href: "https://docs.google.com/spreadsheets/d/1Z9_CNf-mEKJ8pIlx9Lqk1dF4I4nFf3TLoEs-uik5NOY/edit?usp=sharing" },
            { id: "p-1e", label: "1 E", href: "https://docs.google.com/spreadsheets/d/1eABdpN7onnjtGVveRimnc4N4QBKxY9NuR6CNzrRt8Mc/edit?usp=sharing" },
            { id: "p-1f", label: "1 F", href: "https://docs.google.com/spreadsheets/d/1gETyDfFtP7dEQnFX2bZfX3cmdj2dkW4L1lfXjYKL8wA/edit?usp=sharing" },
            { id: "p-1g", label: "1 G", href: "https://docs.google.com/spreadsheets/d/1oJjI31EAWKXoWIedTnyxmwjmupU7lS80Ma7-o6pN3i0/edit?usp=sharing" },
            { id: "p-1h", label: "1 H", href: "https://docs.google.com/spreadsheets/d/1sPxQLksQbaNWM2u4wEJCa7f9E2T9EazZ7yDFLlM7nyo/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas2",
          name: "Kelas 2",
          links: [
            { id: "p-2a", label: "2 A", href: "https://docs.google.com/spreadsheets/d/1b4gn0C9NOTdSaX0T1e0O5kp_4rWdosuMBamU4xKvLHM/edit?usp=sharing" },
            { id: "p-2b", label: "2 B", href: "https://docs.google.com/spreadsheets/d/1EtgiLRMndG1J7oeSUqdOXHCUI2zVpVWgzgb1qumkzz8/edit?usp=sharing" },
            { id: "p-2c", label: "2 C", href: "https://docs.google.com/spreadsheets/d/1MUCqsAxss_mgjPXapS-7NBzVL6S-pvpuzks_RynkgQ8/edit?usp=sharing" },
            { id: "p-2d", label: "2 D", href: "https://docs.google.com/spreadsheets/d/1XUtK1xLIoaJmv626Ty3Rr67X555z-9f53L7Rp1lfy04/edit?usp=sharing" },
            { id: "p-2e", label: "2 E", href: "https://docs.google.com/spreadsheets/d/1Yp5jHWBNG_tvkbvtVLANGk_MVIOeEN_jMXD7hB1rRvE/edit?usp=sharing" },
            { id: "p-2f", label: "2 F", href: "https://docs.google.com/spreadsheets/d/1kh9EzN4o0D81uLetZU_5Sb6H6K72Ac0q18nMddCkDR4/edit?usp=sharing" },
            { id: "p-2g", label: "2 G", href: "https://docs.google.com/spreadsheets/d/1teEKy9vDvEBVQjZr0bpVzuflDXpMRLkd9L2avngB08U/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas3",
          name: "Kelas 3",
          links: [
            { id: "p-3a", label: "3 A", href: "https://docs.google.com/spreadsheets/d/1trmL4zAEhgXM0vTqRQXullylQWC0xj1mHNCbGAgaN_A/edit?usp=sharing" },
            { id: "p-3b", label: "3 B", href: "https://docs.google.com/spreadsheets/d/1CNbdExRxZYSfWk6i2N2WIAd88-9vvjyl4_ts8mlI0lk/edit?usp=sharing" },
            { id: "p-3c", label: "3 C", href: "https://docs.google.com/spreadsheets/d/1cQmhpwcj1WJVMlNNgCrLquwbpfwjOyR250a1rABCTXs/edit?usp=sharing" },
            { id: "p-3d", label: "3 D", href: "https://docs.google.com/spreadsheets/d/1yL7DUq7TJ7DyftVcw3q07XuI7bW5m1J552rQ22O5Sts/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas4",
          name: "Kelas 4",
          links: [
            { id: "p-4a", label: "4 A", href: "https://docs.google.com/spreadsheets/d/1VSKPoS3VUUsB6omPO-YlxLQhvqLee6-vEM26anqTX8E/edit?usp=sharing" },
            { id: "p-4b", label: "4 B", href: "https://docs.google.com/spreadsheets/d/1qhH-TUXJzloCsNpK1WauBUUjvWC9IYH4DIvqaNiy12A/edit?usp=sharing" },
            { id: "p-4c", label: "4 C", href: "https://docs.google.com/spreadsheets/d/1y-r1i26EZkTMUE6QMkdmTLCnPVfHj24KkXlLme_1lcM/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas5",
          name: "Kelas 5",
          links: [
            { id: "p-5", label: "5", href: "https://docs.google.com/spreadsheets/d/1LJA-bsnnTCnXjClp1uvZCHM5pGQ95dHYfoveXq7Osls/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas6",
          name: "Kelas 6",
          links: [
            { id: "p-6", label: "6", href: "https://docs.google.com/spreadsheets/d/19T5hRj8j7zVQg2nNSIUUEXQEm98jUlozzHfCW2UvVPE/edit?usp=sharing" },
          ],
        },
      ],
    },
    putera: {
      title: "PENGISIAN NILAI RAPOT",
      unitLabel: "Nurul Muhibbin Putera",
      yearLabel: "Tahun 2025 - 2026",
      date: "01 Desember 2025",
      author: "Abdussalam",
      authorHref: "https://docs.google.com/spreadsheets/d/1XykJ1TGofdctTYVME2za9GesoPxOzuX0ZB1qo7s8MKo/edit?usp=sharing",
      bannerImg: "img/blog/blog_post_1b.jpg",
      category: "Kegiatan",
      classes: [
        {
          id: "kelas1",
          name: "Kelas 1",
          links: [
            { id: "l-1a", label: "1 A", href: "https://docs.google.com/spreadsheets/d/11kXFby7y75YQ6UshiDLzjFFsKrlRxoHXeRgdPMphOJA/edit?usp=sharing" },
            { id: "l-1b", label: "1 B", href: "https://docs.google.com/spreadsheets/d/1Xd3gIn9JMPVqFaHzGznYOLuuheoxMd3eNZf1P0mKtiY/edit?usp=sharing" },
            { id: "l-1c", label: "1 C", href: "https://docs.google.com/spreadsheets/d/1GRpnvqmG4MfRHXeOCKMDF6ZIfLZILFZHg3CxnXETfAE/edit?usp=sharing" },
            { id: "l-1d", label: "1 D", href: "https://docs.google.com/spreadsheets/d/1P1q4XadRrd0ntLo_vYma6cn18kEzlNVWrUPsEKbepVI/edit?usp=sharing" },
            { id: "l-1e", label: "1 E", href: "https://docs.google.com/spreadsheets/d/1UnuLKWKks-B8kPMJSalFhKRwDJtPBFiRR0mScknmo6U/edit?usp=sharing" },
            { id: "l-1f", label: "1 F", href: "https://docs.google.com/spreadsheets/d/1Ww5jhQGMSvRZ2zLUy9U8mQDovZ5jRl7Y4mMPcdu7tTo/edit?usp=sharing" },
            { id: "l-1g", label: "1 G", href: "https://docs.google.com/spreadsheets/d/1fzHweqiS5DXk9vOxz-0SW_OrvE7p3ojPUZBxls84Tpg/edit?usp=sharing" },
            { id: "l-1h", label: "1 H", href: "https://docs.google.com/spreadsheets/d/1lr41kHywtB1vYrucJoE04BWZdI8ZEtIgC-hnSkYoi68/edit?usp=sharing" },
            { id: "l-1y", label: "YATAMA", href: "https://docs.google.com/spreadsheets/d/1xnUlYif7p-VEYWzzDBXLTiFnBDRRp_LstEKb6Fq2ltk/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas2",
          name: "Kelas 2",
          links: [
            { id: "l-2a", label: "2 A", href: "https://docs.google.com/spreadsheets/d/1uTZ0ChlY9HvUV7tQ6BOzwNOm8UVIH1pai0E7q5S_sNk/edit?usp=sharing" },
            { id: "l-2b", label: "2 B", href: "https://docs.google.com/spreadsheets/d/10nedH6OcHwQkn2BzxcvQqeVub2nAELq7sqd7OQxd83c/edit?usp=sharing" },
            { id: "l-2c", label: "2 C", href: "https://docs.google.com/spreadsheets/d/1BIanOe-Sv9KvL8vMLBdb1r75AtY8Matqy3VOev4D5d4/edit?usp=sharing" },
            { id: "l-2d", label: "2 D", href: "https://docs.google.com/spreadsheets/d/1KMrG63p6VhHKWq2H69LyexP30m9b1rSSTlsiVkgSsZ4/edit?usp=sharing" },
            { id: "l-2e", label: "2 E", href: "https://docs.google.com/spreadsheets/d/1V0A_I1i0x9u2yW-BMvmzgrDbkCfvMObJHcOcFpdBciw/edit?usp=sharing" },
            { id: "l-2f", label: "2 F", href: "https://docs.google.com/spreadsheets/d/1XplvRK1VsD5XxXiZjCuRPD2q2iazY3dPi7yym9XImqE/edit?usp=sharing" },
            { id: "l-2g", label: "2 G", href: "https://docs.google.com/spreadsheets/d/1YXpOyiDHEuSeZYma0fqjeU9A0USOAnuLEvsOMpRgkHw/edit?usp=sharing" },
            { id: "l-2y", label: "YATAMA", href: "https://docs.google.com/spreadsheets/d/1k1M6ZxJenZGgpfrc5eU_xqAh936NVl1WvP0qTpb9DXs/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas3",
          name: "Kelas 3",
          links: [
            { id: "l-3a", label: "3 A", href: "https://docs.google.com/spreadsheets/d/1Nv0gJVyAGhqT4OpB8Aug5L4gRQoTXNqrwrjeSI7rDUI/edit?usp=sharing" },
            { id: "l-3b", label: "3 B", href: "https://docs.google.com/spreadsheets/d/11evLwdI-dudavfw8rJN4aXkZrdOniIHGaaqEYiztVAo/edit?usp=sharing" },
            { id: "l-3c", label: "3 C", href: "https://docs.google.com/spreadsheets/d/1XGrjKc5YYXCbRgtBIw-YX2KWOdo6vd_WDrfWmrB6aF0/edit?usp=sharing" },
            { id: "l-3d", label: "3 D", href: "https://docs.google.com/spreadsheets/d/1ZoKVp0SB6MOeEJ_1cPX1MSO8q9P9_ST2fVL0r8R3OnI/edit?usp=sharing" },
            { id: "l-3e", label: "3 E", href: "https://docs.google.com/spreadsheets/d/1uXtigimEPPICni76eM6cr6o9rLoBnDgKZRyYn32LwvY/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas4",
          name: "Kelas 4",
          links: [
            { id: "l-4a", label: "4 A", href: "https://docs.google.com/spreadsheets/d/1ZQWR8HwxBBiOk_IkCAB22bvRwHrDDvn2uTNWFbFO8rg/edit?usp=sharing" },
            { id: "l-4b", label: "4 B", href: "https://docs.google.com/spreadsheets/d/1dzABi-j4azjcLw2OUIL9WdYRf3z0h9zCSWSWJQUzUJk/edit?usp=sharing" },
            { id: "l-4c", label: "4 C", href: "https://docs.google.com/spreadsheets/d/1nrQH2SMgVU0gfwi23XxjgAPyDbbKArnUuR8v9pe3MG4/edit?usp=sharing" },
            { id: "l-4d", label: "4 D", href: "https://docs.google.com/spreadsheets/d/1p8b-zwFeMq8nN-eTIadE-sQH_7tayvKCzPmiBV1z4So/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas5",
          name: "Kelas 5",
          links: [
            { id: "l-5a", label: "5 A", href: "https://docs.google.com/spreadsheets/d/1PWBniWILc61YK-TADSiQ-Z-f7pvWlIcAYGpBOtVi4UI/edit?usp=sharing" },
            { id: "l-5b", label: "5 B", href: "https://docs.google.com/spreadsheets/d/14HTnVtRjprZejcWBiPJP1Uh69JcfTrQOEealI4SiIh0/edit?usp=sharing" },
            { id: "l-5c", label: "5 C", href: "https://docs.google.com/spreadsheets/d/1gvFHakd75yiHWNPto73SpkBZ_ga4EPAyw7627XexnYM/edit?usp=sharing" },
          ],
        },
        {
          id: "kelas6",
          name: "Kelas 6",
          links: [
            { id: "l-6", label: "6", href: "https://docs.google.com/spreadsheets/d/1N-ipXfNZKWbfjVOlUpZPwuCZOjct2YPz2ZXV2cvIzr0/edit?usp=sharing" },
          ],
        },
      ],
    },
  };

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isSafeUrl(url) {
    if (typeof url !== "string") return false;
    var trimmed = url.trim();
    if (!trimmed) return true;
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
    if (/^(https?:\/\/|mailto:|tel:|#|\/|\.)/i.test(trimmed)) return true;
    return trimmed.indexOf(":") === -1;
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

  // Strip dangerous tags/events while preserving basic formatting tags for article content
  function sanitizeSafeHtml(html) {
    if (typeof html !== "string") return "";
    var cleaned = html
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
      .replace(/<(object|embed|svg|form|meta|link)[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<(script|style|iframe|object|embed|svg|form|meta|link)[^>]*\/?>/gi, "");

    var allowed = {
      p: true,
      br: true,
      strong: true,
      b: true,
      em: true,
      i: true,
      u: true,
      ul: true,
      ol: true,
      li: true,
      h3: true,
      h4: true,
      blockquote: true,
      a: true,
    };

    cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, function (_full, rawTag, rawAttrs) {
      var tag = String(rawTag || "").toLowerCase();
      var isClose = _full.charAt(1) === "/";
      if (!allowed[tag]) return "";
      if (isClose) {
        if (tag === "br") return "";
        return "</" + tag + ">";
      }
      if (tag === "br") return "<br>";
      if (tag === "a") {
        var hrefMatch = String(rawAttrs || "").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        var href = hrefMatch ? (hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || "").trim() : "";
        if (!href || !isSafeUrl(href)) href = "#";
        return '<a href="' + escapeAttr(href) + '" target="_blank" rel="noopener noreferrer">';
      }
      return "<" + tag + ">";
    });

    return cleaned.slice(0, 30000);
  }

  var DEFAULT_THEME_COLORS = {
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

  var THEME_COLOR_KEYS = Object.keys(DEFAULT_THEME_COLORS);

  function normalizeHexColor(val) {
    if (typeof val !== "string") return "";
    var trimmed = val.trim();
    var m3 = trimmed.match(/^#([0-9a-fA-F]{3})$/);
    if (m3) {
      var h = m3[1].toLowerCase();
      return "#" + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    return "";
  }

  function sanitizeThemeColors(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (var i = 0; i < THEME_COLOR_KEYS.length; i++) {
      var key = THEME_COLOR_KEYS[i];
      var cleanHex = normalizeHexColor(raw[key]);
      if (cleanHex) out[key] = cleanHex;
    }
    return out;
  }

  function hasThemeColorsData(colors) {
    return Boolean(colors && typeof colors === "object" && Object.keys(sanitizeThemeColors(colors)).length > 0);
  }

  var DEFAULT_HTML_PAGES = [
    { id: "page-index", sourceFile: "index.html", fileName: "index.html", group: "utama", label: "Beranda Utama (index.html)", title: "PSB NMB 232", description: "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai", keywords: "pesantren, nurul muhibbin, barabai, psb, santri", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-artikel", sourceFile: "artikel.html", fileName: "artikel.html", group: "artikel", label: "Templat Artikel Dinamis (artikel.html)", title: "PSB NMB 232", description: "Artikel dan informasi Pondok Pesantren Nurul Muhibbin Barabai", keywords: "artikel, pesantren, nurul muhibbin, barabai", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-rapot-putera", sourceFile: "RapotNMPutera.html", fileName: "RapotNMPutera.html", group: "rapot", label: "Pengisian Rapot Putera", title: "PSB NMB 232", description: "Pengisian nilai rapot santri Pondok Pesantren Nurul Muhibbin Putera Barabai", keywords: "rapot, nilai, santri putera, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-rapot-puteri", sourceFile: "RapotNMPuteri.html", fileName: "RapotNMPuteri.html", group: "rapot", label: "Pengisian Rapot Puteri", title: "PSB NMB 232", description: "Pengisian nilai rapot santri Pondok Pesantren Nurul Muhibbin Puteri Barabai", keywords: "rapot, nilai, santri puteri, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-blog-1", sourceFile: "blog-post-1.html", fileName: "blog-post-1.html", group: "artikel", label: "Artikel 1 — Persiapan ANBK", title: "PSB NMB 232", description: "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai", keywords: "anbk, artikel, pesantren, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-blog-2", sourceFile: "blog-post-2.html", fileName: "blog-post-2.html", group: "artikel", label: "Artikel 2 — Blog Post 2", title: "PSB NMB 232", description: "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai", keywords: "artikel, pesantren, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-blog-3", sourceFile: "blog-post-3.html", fileName: "blog-post-3.html", group: "artikel", label: "Artikel 3 — Blog Post 3", title: "PSB NMB 232", description: "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai", keywords: "artikel, pesantren, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-blog-4", sourceFile: "blog-post-4.html", fileName: "blog-post-4.html", group: "artikel", label: "Artikel 4 — Blog Post 4", title: "PSB NMB 232", description: "Pendaftaran santri baru Pondok Pesantren Nurul Muhibbin Barabai", keywords: "artikel, pesantren, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-asrama", sourceFile: "Galeri-asrama.html", fileName: "Galeri-asrama.html", group: "galeri", label: "Galeri — Asrama", title: "PSB NMB 232", description: "Galeri Asrama Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, asrama, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-dapur", sourceFile: "Galeri-dapur.html", fileName: "Galeri-dapur.html", group: "galeri", label: "Galeri — Dapur", title: "PSB NMB 232", description: "Galeri Dapur Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, dapur, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-gerbang", sourceFile: "Galeri-gerbang.html", fileName: "Galeri-gerbang.html", group: "galeri", label: "Galeri — Gerbang", title: "PSB NMB 232", description: "Galeri Gerbang Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, gerbang, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-kantin", sourceFile: "Galeri-kantin.html", fileName: "Galeri-kantin.html", group: "galeri", label: "Galeri — Kantin", title: "PSB NMB 232", description: "Galeri Kantin Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, kantin, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-lokal", sourceFile: "Galeri-lokal.html", fileName: "Galeri-lokal.html", group: "galeri", label: "Galeri — Lokal Belajar", title: "PSB NMB 232", description: "Galeri Lokal Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, lokal, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-mck", sourceFile: "Galeri-mck.html", fileName: "Galeri-mck.html", group: "galeri", label: "Galeri — MCK", title: "PSB NMB 232", description: "Galeri MCK Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, mck, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-mushalla", sourceFile: "Galeri-mushalla.html", fileName: "Galeri-mushalla.html", group: "galeri", label: "Galeri — Mushalla", title: "PSB NMB 232", description: "Galeri Mushalla Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, mushalla, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-rumah", sourceFile: "Galeri-rumah.html", fileName: "Galeri-rumah.html", group: "galeri", label: "Galeri — Rumah Pengasuh", title: "PSB NMB 232", description: "Galeri Rumah Pengasuh Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, rumah, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-galeri-taman", sourceFile: "Galeri-taman.html", fileName: "Galeri-taman.html", group: "galeri", label: "Galeri — Taman", title: "PSB NMB 232", description: "Galeri Taman Pondok Pesantren Nurul Muhibbin Barabai", keywords: "galeri, taman, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-kegiatan-01", sourceFile: "Kegiatan-01.html", fileName: "Kegiatan-01.html", group: "galeri", label: "Galeri Kegiatan 01", title: "PSB NMB 232", description: "Kegiatan Santri Pondok Pesantren Nurul Muhibbin Barabai", keywords: "kegiatan, santri, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-kegiatan-02", sourceFile: "Kegiatan-02.html", fileName: "Kegiatan-02.html", group: "galeri", label: "Galeri Kegiatan 02", title: "PSB NMB 232", description: "Kegiatan Santri Pondok Pesantren Nurul Muhibbin Barabai", keywords: "kegiatan, santri, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-kegiatan-03", sourceFile: "Kegiatan-03.html", fileName: "Kegiatan-03.html", group: "galeri", label: "Galeri Kegiatan 03", title: "PSB NMB 232", description: "Kegiatan Santri Pondok Pesantren Nurul Muhibbin Barabai", keywords: "kegiatan, santri, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-kegiatan-04", sourceFile: "Kegiatan-04.html", fileName: "Kegiatan-04.html", group: "galeri", label: "Galeri Kegiatan 04", title: "PSB NMB 232", description: "Kegiatan Santri Pondok Pesantren Nurul Muhibbin Barabai", keywords: "kegiatan, santri, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-portfolio-1", sourceFile: "portfolio-1.html", fileName: "portfolio-1.html", group: "galeri", label: "Biografi — Abah Guru Barabai", title: "PSB NMB 232", description: "Biografi Pendiri Pondok Pesantren Nurul Muhibbin Barabai", keywords: "biografi, nurul muhibbin, barabai", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-portfolio-2", sourceFile: "portfolio-2.html", fileName: "portfolio-2.html", group: "galeri", label: "Portofolio Detail 2", title: "PSB NMB 232", description: "Galeri Detail Pondok Pesantren Nurul Muhibbin Barabai", keywords: "portofolio, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
    { id: "page-portfolio-3", sourceFile: "portfolio-3.html", fileName: "portfolio-3.html", group: "galeri", label: "Portofolio Detail 3", title: "PSB NMB 232", description: "Galeri Detail Pondok Pesantren Nurul Muhibbin Barabai", keywords: "portofolio, nurul muhibbin", author: "Pondok Pesantren Nurul Muhibbin Barabai", favicon: "50P.png", htmlLang: "en" },
  ];

  var DEFAULT_PAGE_GROUPS = {
    utama: "Utama",
    rapot: "Pengisian Rapot",
    artikel: "Artikel",
    galeri: "Galeri & Biografi",
    kustom: "Halaman Kustom",
  };

  function normalizeHtmlFileName(raw) {
    if (typeof raw !== "string") return "";
    var trimmed = raw.trim();
    if (!trimmed) return "";
    if (trimmed.indexOf("/") !== -1 || trimmed.indexOf("\\") !== -1 || trimmed.indexOf("..") !== -1) return "";
    if (/[?#:\s]/.test(trimmed)) return "";
    if (!/^[a-zA-Z0-9_-]{1,80}(\.html)?$/i.test(trimmed)) return "";
    var base = trimmed.replace(/\.html$/i, "");
    if (!base || base.length > 80) return "";
    return base + ".html";
  }

  function sanitizeHtmlPageRecord(entry) {
    if (!entry || typeof entry !== "object") return null;
    var id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id)) return null;
    var sourceFile = normalizeHtmlFileName(entry.sourceFile || "");
    var fileName = normalizeHtmlFileName(entry.fileName || sourceFile);
    if (!fileName) return null;
    if (sourceFile === "index.html") {
      fileName = "index.html";
    }
    var favicon = typeof entry.favicon === "string" ? entry.favicon.trim() : "";
    if (favicon && !isSafeUrl(favicon)) favicon = "";
    var ogImage = typeof entry.ogImage === "string" ? entry.ogImage.trim() : "";
    if (ogImage && !isSafeUrl(ogImage)) ogImage = "";
    var rawLang = typeof entry.htmlLang === "string" ? entry.htmlLang.trim() : "";
    var htmlLang = /^[a-zA-Z]{2,5}(?:-[a-zA-Z0-9]{2,8})?$/.test(rawLang) ? rawLang : "en";
    var group = DEFAULT_PAGE_GROUPS[entry.group] ? entry.group : (sourceFile ? "utama" : "kustom");

    return {
      id: id,
      sourceFile: sourceFile,
      fileName: fileName,
      group: group,
      deleted: Boolean(entry.deleted),
      label: typeof entry.label === "string" ? entry.label.trim().slice(0, 120) : fileName,
      title: typeof entry.title === "string" ? entry.title.trim().slice(0, 180) : "",
      description: typeof entry.description === "string" ? entry.description.trim().slice(0, 400) : "",
      keywords: typeof entry.keywords === "string" ? entry.keywords.trim().slice(0, 300) : "",
      author: typeof entry.author === "string" ? entry.author.trim().slice(0, 150) : "",
      favicon: favicon.slice(0, 1000),
      htmlLang: htmlLang,
      ogTitle: typeof entry.ogTitle === "string" ? entry.ogTitle.trim().slice(0, 180) : "",
      ogDescription: typeof entry.ogDescription === "string" ? entry.ogDescription.trim().slice(0, 400) : "",
      ogImage: ogImage.slice(0, 1000),
      customHeading: typeof entry.customHeading === "string" ? entry.customHeading.trim().slice(0, 200) : "",
      customBodyHtml: typeof entry.customBodyHtml === "string" ? sanitizeSafeHtml(entry.customBodyHtml) : "",
    };
  }

  function createEmptyCollections() {
    return {
      articles: [],
      gallery: [],
      rapotHeading: "",
      rapotLinks: [],
      rapotPages: {},
      themeColors: {},
      htmlPages: [],
    };
  }

  function sanitizeArticleRecord(entry) {
    if (!entry || typeof entry !== "object") return null;
    var id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id)) return null;
    var catKey = VALID_ARTICLE_CATEGORIES[entry.categoryKey] ? entry.categoryKey : "category_ui";
    var catLabel =
      typeof entry.categoryLabel === "string" && entry.categoryLabel.trim()
        ? entry.categoryLabel.trim().slice(0, 40)
        : VALID_ARTICLE_CATEGORIES[catKey];
    var image = typeof entry.image === "string" ? entry.image.trim() : "";
    if (image && !isSafeUrl(image)) image = "";
    var href = typeof entry.href === "string" ? entry.href.trim() : "";
    if (href && !isSafeUrl(href)) href = "";
    var sourceFile = typeof entry.sourceFile === "string" ? entry.sourceFile.trim() : "";
    if (sourceFile && !isSafeUrl(sourceFile)) sourceFile = "";

    var tags = [];
    if (Array.isArray(entry.tags)) {
      for (var t = 0; t < entry.tags.length && tags.length < 15; t++) {
        var tagStr = typeof entry.tags[t] === "string" ? entry.tags[t].trim().slice(0, 40) : "";
        if (tagStr) tags.push(tagStr);
      }
    }

    return {
      id: id,
      sourceFile: sourceFile.slice(0, 120),
      deleted: Boolean(entry.deleted),
      title: typeof entry.title === "string" ? entry.title.trim().slice(0, 250) : "",
      categoryKey: catKey,
      categoryLabel: catLabel,
      date: typeof entry.date === "string" ? entry.date.trim().slice(0, 80) : "",
      author: typeof entry.author === "string" ? entry.author.trim().slice(0, 80) : "",
      image: image.slice(0, 1000),
      alt: typeof entry.alt === "string" ? entry.alt.trim().slice(0, 250) : "",
      href: href.slice(0, 1000),
      bodyHtml: typeof entry.bodyHtml === "string" ? sanitizeSafeHtml(entry.bodyHtml) : "",
      tags: tags,
    };
  }

  function sanitizeGalleryRecord(entry) {
    if (!entry || typeof entry !== "object") return null;
    var id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id)) return null;
    var catKey = VALID_GALLERY_CATEGORIES[entry.categoryKey] ? entry.categoryKey : "category_mockups";
    var catLabel =
      typeof entry.categoryLabel === "string" && entry.categoryLabel.trim()
        ? entry.categoryLabel.trim().slice(0, 40)
        : VALID_GALLERY_CATEGORIES[catKey];
    var mediaMode = VALID_GALLERY_MODES[entry.mediaMode] ? entry.mediaMode : "lightbox-image";
    var image = typeof entry.image === "string" ? entry.image.trim() : "";
    if (image && !isSafeUrl(image)) image = "";
    var href = typeof entry.href === "string" ? entry.href.trim() : "";
    if (href && !isSafeUrl(href)) href = "";

    return {
      id: id,
      deleted: Boolean(entry.deleted),
      titlePrefix: typeof entry.titlePrefix === "string" ? entry.titlePrefix.trim().slice(0, 80) : "",
      titleRest: typeof entry.titleRest === "string" ? entry.titleRest.trim().slice(0, 180) : "",
      categoryKey: catKey,
      categoryLabel: catLabel,
      mediaMode: mediaMode,
      image: image.slice(0, 1000),
      alt: typeof entry.alt === "string" ? entry.alt.trim().slice(0, 200) : "",
      href: href.slice(0, 1000),
      popupTitle: typeof entry.popupTitle === "string" ? entry.popupTitle.trim().slice(0, 250) : "",
    };
  }

  function sanitizeRapotLinkRecord(entry) {
    if (!entry || typeof entry !== "object") return null;
    var id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id)) return null;
    var href = typeof entry.href === "string" ? entry.href.trim() : "";
    if (href && !isSafeUrl(href)) return null;
    return {
      id: id,
      deleted: Boolean(entry.deleted),
      unitName: typeof entry.unitName === "string" ? entry.unitName.trim().slice(0, 120) : "",
      linkText: typeof entry.linkText === "string" ? entry.linkText.trim().slice(0, 80) : "di sini.",
      href: href.slice(0, 1000),
    };
  }

  function sanitizeRapotPageRecord(entry) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    var bannerImg = typeof entry.bannerImg === "string" ? entry.bannerImg.trim() : "";
    if (bannerImg && !isSafeUrl(bannerImg)) bannerImg = "";
    var authorHref = typeof entry.authorHref === "string" ? entry.authorHref.trim() : "";
    if (authorHref && !isSafeUrl(authorHref)) authorHref = "";

    var cleanClasses = [];
    if (Array.isArray(entry.classes)) {
      for (var i = 0; i < entry.classes.length && cleanClasses.length < 30; i++) {
        var cls = entry.classes[i];
        if (!cls || typeof cls !== "object") continue;
        var cid = typeof cls.id === "string" && /^[a-zA-Z0-9_-]{1,60}$/.test(cls.id.trim())
          ? cls.id.trim()
          : "kelas_" + (i + 1);
        var cname = typeof cls.name === "string" ? cls.name.trim().slice(0, 80) : "";
        if (!cname) continue;
        var cleanLinks = [];
        if (Array.isArray(cls.links)) {
          for (var j = 0; j < cls.links.length && cleanLinks.length < 40; j++) {
            var lnk = cls.links[j];
            if (!lnk || typeof lnk !== "object") continue;
            var lid = typeof lnk.id === "string" && /^[a-zA-Z0-9_-]{1,60}$/.test(lnk.id.trim())
              ? lnk.id.trim()
              : cid + "_" + (j + 1);
            var label = typeof lnk.label === "string" ? lnk.label.trim().slice(0, 60) : "";
            var href = typeof lnk.href === "string" ? lnk.href.trim() : "";
            if (!label || (href && !isSafeUrl(href))) continue;
            cleanLinks.push({ id: lid, label: label, href: href.slice(0, 1000) });
          }
        }
        cleanClasses.push({ id: cid, name: cname, links: cleanLinks });
      }
    }

    return {
      title: typeof entry.title === "string" ? entry.title.trim().slice(0, 150) : "PENGISIAN NILAI RAPOT",
      unitLabel: typeof entry.unitLabel === "string" ? entry.unitLabel.trim().slice(0, 150) : "",
      yearLabel: typeof entry.yearLabel === "string" ? entry.yearLabel.trim().slice(0, 80) : "",
      date: typeof entry.date === "string" ? entry.date.trim().slice(0, 80) : "",
      author: typeof entry.author === "string" ? entry.author.trim().slice(0, 80) : "",
      authorHref: authorHref.slice(0, 1000),
      bannerImg: bannerImg.slice(0, 1000),
      category: typeof entry.category === "string" ? entry.category.trim().slice(0, 60) : "Kegiatan",
      classes: cleanClasses,
    };
  }

  function sanitizeCollections(raw) {
    var col = createEmptyCollections();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return col;

    if (Array.isArray(raw.articles)) {
      var seenArt = {};
      for (var i = 0; i < raw.articles.length && col.articles.length < 100; i++) {
        var art = sanitizeArticleRecord(raw.articles[i]);
        if (art && !seenArt[art.id]) {
          seenArt[art.id] = true;
          col.articles.push(art);
        }
      }
    }

    if (Array.isArray(raw.gallery)) {
      var seenGal = {};
      for (var g = 0; g < raw.gallery.length && col.gallery.length < 150; g++) {
        var gal = sanitizeGalleryRecord(raw.gallery[g]);
        if (gal && !seenGal[gal.id]) {
          seenGal[gal.id] = true;
          col.gallery.push(gal);
        }
      }
    }

    if (typeof raw.rapotHeading === "string") {
      col.rapotHeading = raw.rapotHeading.trim().slice(0, 120);
    }

    if (Array.isArray(raw.rapotLinks)) {
      var seenRapot = {};
      for (var r = 0; r < raw.rapotLinks.length && col.rapotLinks.length < 40; r++) {
        var rl = sanitizeRapotLinkRecord(raw.rapotLinks[r]);
        if (rl && !seenRapot[rl.id]) {
          seenRapot[rl.id] = true;
          col.rapotLinks.push(rl);
        }
      }
    }

    if (raw.rapotPages && typeof raw.rapotPages === "object" && !Array.isArray(raw.rapotPages)) {
      if (raw.rapotPages.puteri) {
        var cleanPuteri = sanitizeRapotPageRecord(raw.rapotPages.puteri);
        if (cleanPuteri) col.rapotPages.puteri = cleanPuteri;
      }
      if (raw.rapotPages.putera) {
        var cleanPutera = sanitizeRapotPageRecord(raw.rapotPages.putera);
        if (cleanPutera) col.rapotPages.putera = cleanPutera;
      }
    }

    if (raw.themeColors && typeof raw.themeColors === "object" && !Array.isArray(raw.themeColors)) {
      col.themeColors = sanitizeThemeColors(raw.themeColors);
    }

    if (Array.isArray(raw.htmlPages)) {
      var seenPageIds = {};
      var seenPageFiles = {};
      for (var p = 0; p < raw.htmlPages.length && col.htmlPages.length < 120; p++) {
        var pg = sanitizeHtmlPageRecord(raw.htmlPages[p]);
        if (!pg || seenPageIds[pg.id]) continue;
        var fnLower = pg.fileName.toLowerCase();
        if (!pg.deleted && seenPageFiles[fnLower]) continue;
        seenPageIds[pg.id] = true;
        if (!pg.deleted) seenPageFiles[fnLower] = true;
        col.htmlPages.push(pg);
      }
    }

    return col;
  }

  function hasCollectionsData(collections) {
    if (!collections || typeof collections !== "object") return false;
    if (Array.isArray(collections.articles) && collections.articles.length > 0) return true;
    if (Array.isArray(collections.gallery) && collections.gallery.length > 0) return true;
    if (typeof collections.rapotHeading === "string" && collections.rapotHeading.length > 0) return true;
    if (Array.isArray(collections.rapotLinks) && collections.rapotLinks.length > 0) return true;
    if (collections.rapotPages && (collections.rapotPages.puteri || collections.rapotPages.putera)) return true;
    if (hasThemeColorsData(collections.themeColors)) return true;
    if (Array.isArray(collections.htmlPages) && collections.htmlPages.length > 0) return true;
    return false;
  }

  function sanitizePayload(raw) {
    var out = {
      version: 1,
      updatedAt: typeof raw === "object" && raw && typeof raw.updatedAt === "string" ? raw.updatedAt : "",
      dirty: Boolean(raw && raw.dirty),
      items: {},
      collections: sanitizeCollections(raw && raw.collections),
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

  function hasAnyOverrides(payload) {
    if (!payload) return false;
    return Object.keys(payload.items || {}).length > 0 || hasCollectionsData(payload.collections);
  }

  function mergeOverrides(localPayload, remotePayload) {
    var local = sanitizePayload(localPayload);
    var remote = sanitizePayload(remotePayload);
    if (local.dirty && hasAnyOverrides(local)) {
      return local;
    }
    var localTime = Date.parse(local.updatedAt || "") || 0;
    var remoteTime = Date.parse(remote.updatedAt || "") || 0;
    if (remoteTime >= localTime && hasAnyOverrides(remote)) {
      return {
        version: 1,
        updatedAt: remote.updatedAt,
        dirty: false,
        items: remote.items,
        collections: remote.collections,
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
    el.setAttribute("data-cms-overridden", "1");
    if (item.type === "text" && typeof item.text === "string") {
      el.textContent = item.text;
      el.setAttribute("data-orig-id-text", item.text);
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
        el.removeAttribute("data-orig-page-href");
      }
      if (typeof item.text === "string" && el.children.length === 0) {
        el.textContent = item.text;
        el.setAttribute("data-orig-id-text", item.text);
      }
      return true;
    }
    return false;
  }

  function restoreElement(el) {
    if (!el || el.getAttribute("data-orig-captured") !== "1") return;
    el.removeAttribute("data-cms-overridden");
    if (el.hasAttribute("data-orig-text")) {
      var origText = el.getAttribute("data-orig-text") || "";
      el.textContent = origText;
      el.setAttribute("data-orig-id-text", origText);
    }
    if (el.hasAttribute("data-orig-src")) {
      el.setAttribute("src", el.getAttribute("src") !== null ? el.getAttribute("data-orig-src") || "" : "");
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

  // =========================================================================
  // Collections Capture & DOM Rendering (Artikel, Galeri, Pengisian Rapot)
  // =========================================================================

  var cachedDefaultArticles = null;
  var cachedDefaultGallery = null;
  var cachedDefaultRapotLinks = null;

  function detectArticleCategoryFromClasses(className) {
    var s = String(className || "");
    if (s.indexOf("category_ecommerce") !== -1) return "category_ecommerce";
    if (s.indexOf("category_design") !== -1) return "category_design";
    return "category_ui";
  }

  function detectGalleryCategoryFromClasses(className) {
    var keys = Object.keys(VALID_GALLERY_CATEGORIES);
    var s = String(className || "");
    for (var i = 0; i < keys.length; i++) {
      if (s.indexOf(keys[i]) !== -1) return keys[i];
    }
    return "category_mockups";
  }

  function captureDefaultArticles(doc) {
    if (cachedDefaultArticles) return cloneJson(cachedDefaultArticles);
    var grid = doc.querySelector(".blog-masonry");
    if (!grid) return [];
    var items = grid.querySelectorAll(".item");
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var idx = i + 1;
      var catKey = detectArticleCategoryFromClasses(el.className);
      var catEl = el.querySelector(".category a");
      var linkEl = el.querySelector(".media-block > a");
      var imgEl = el.querySelector(".media-block img");
      var dateEl = el.querySelector(".post-date");
      var titleEl = el.querySelector(".blog-item-title");
      var href = linkEl ? linkEl.getAttribute("href") || "" : "";
      out.push({
        id: "default-" + idx,
        cardIndex: idx,
        sourceFile: href,
        isDefault: true,
        deleted: false,
        title: titleEl ? getDirectTextLabel(titleEl) : "",
        categoryKey: catKey,
        categoryLabel: catEl ? getDirectTextLabel(catEl) : VALID_ARTICLE_CATEGORIES[catKey],
        date: dateEl ? getDirectTextLabel(dateEl) : "",
        author: "Abdussalam",
        image: imgEl ? imgEl.getAttribute("src") || "" : "",
        alt: imgEl ? imgEl.getAttribute("alt") || "" : "",
        href: href,
        bodyHtml: "",
        tags: [],
      });
    }
    cachedDefaultArticles = cloneJson(out);
    return out;
  }

  function captureDefaultGallery(doc) {
    if (cachedDefaultGallery) return cloneJson(cachedDefaultGallery);
    var grid = doc.querySelector(".portfolio-grid");
    if (!grid) return [];
    var figs = grid.querySelectorAll("figure.item");
    var out = [];
    for (var i = 0; i < figs.length; i++) {
      var fig = figs[i];
      var idx = i + 1;
      var catKey = detectGalleryCategoryFromClasses(fig.className);
      var imgEl = fig.querySelector(".portfolio-item-img img");
      var linkEl = fig.querySelector(".portfolio-item-img a");
      var nameEl = fig.querySelector("h4.name");
      var catBadge = fig.querySelector("span.category");
      var prefixEl = nameEl ? nameEl.querySelector("span") : null;
      var prefix = prefixEl ? getDirectTextLabel(prefixEl) : "";
      var fullTitle = nameEl ? getDirectTextLabel(nameEl) : "";
      var rest = prefix && fullTitle.indexOf(prefix) === 0 ? fullTitle.slice(prefix.length).trim() : fullTitle;

      var mediaMode = "lightbox-image";
      if (linkEl) {
        if (linkEl.classList.contains("ajax-page-load")) mediaMode = "ajax";
        else if (linkEl.classList.contains("mfp-iframe")) mediaMode = "lightbox-iframe";
        else if (linkEl.classList.contains("lightbox")) mediaMode = "lightbox-image";
        else mediaMode = "link";
      }

      out.push({
        id: "default-" + idx,
        cardIndex: idx,
        isDefault: true,
        deleted: false,
        titlePrefix: prefix,
        titleRest: rest,
        categoryKey: catKey,
        categoryLabel: catBadge ? getDirectTextLabel(catBadge) : VALID_GALLERY_CATEGORIES[catKey],
        mediaMode: mediaMode,
        image: imgEl ? imgEl.getAttribute("src") || "" : "",
        alt: imgEl ? imgEl.getAttribute("alt") || "" : "",
        href: linkEl ? linkEl.getAttribute("href") || "" : "",
        popupTitle: linkEl ? linkEl.getAttribute("title") || "" : "",
      });
    }
    cachedDefaultGallery = cloneJson(out);
    return out;
  }

  function captureDefaultRapotLinks(doc) {
    if (cachedDefaultRapotLinks) return cloneJson(cachedDefaultRapotLinks);
    var block = doc.getElementById("pengisian-rapot-block");
    if (!block) return cloneJson(DEFAULT_RAPOT_LINKS);
    var links = block.querySelectorAll("a");
    if (!links.length) return cloneJson(DEFAULT_RAPOT_LINKS);
    var out = [];
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var key = a.getAttribute("data-edit-key") || "";
      var id = key === "kontak.rapot.putera" ? "rapot-putera" : key === "kontak.rapot.puteri" ? "rapot-puteri" : "rapot-" + (i + 1);
      var prevText = a.previousSibling && a.previousSibling.nodeType === 3 ? String(a.previousSibling.nodeValue || "").trim() : "";
      out.push({
        id: id,
        isDefault: true,
        deleted: false,
        unitName: prevText || (id === "rapot-putera" ? "Nurul Muhibbin Putera" : "Nurul Muhibbin Puteri"),
        linkText: getDirectTextLabel(a) || "di sini.",
        href: a.getAttribute("href") || "#",
      });
    }
    cachedDefaultRapotLinks = cloneJson(out);
    return out;
  }

  function getEffectiveArticles(doc, payload) {
    var clean = sanitizePayload(payload);
    var defaults = doc ? captureDefaultArticles(doc) : [];
    var overrides = (clean.collections && clean.collections.articles) || [];
    var map = {};
    var custom = [];
    for (var i = 0; i < overrides.length; i++) {
      map[overrides[i].id] = overrides[i];
    }

    var mergedDefaults = [];
    for (var j = 0; j < defaults.length; j++) {
      var def = defaults[j];
      var ov = map[def.id];
      if (ov) {
        mergedDefaults.push({
          id: def.id,
          cardIndex: def.cardIndex,
          sourceFile: ov.sourceFile || def.sourceFile,
          isDefault: true,
          deleted: Boolean(ov.deleted),
          title: ov.title || def.title,
          categoryKey: ov.categoryKey || def.categoryKey,
          categoryLabel: ov.categoryLabel || def.categoryLabel,
          date: ov.date || def.date,
          author: ov.author || def.author,
          image: ov.image || def.image,
          alt: ov.alt || def.alt,
          href: ov.href || def.href,
          bodyHtml: ov.bodyHtml || def.bodyHtml,
          tags: Array.isArray(ov.tags) && ov.tags.length ? ov.tags : def.tags,
          overridden: true,
        });
        delete map[def.id];
      } else {
        mergedDefaults.push(def);
      }
    }

    for (var k = 0; k < overrides.length; k++) {
      if (map[overrides[k].id]) {
        custom.push(Object.assign({ isDefault: false, overridden: true }, overrides[k]));
      }
    }

    // Newly added articles appear first so administrators and visitors see latest posts right away
    return custom.concat(mergedDefaults);
  }

  function getEffectiveGallery(doc, payload) {
    var clean = sanitizePayload(payload);
    var defaults = doc ? captureDefaultGallery(doc) : [];
    var overrides = (clean.collections && clean.collections.gallery) || [];
    var map = {};
    var custom = [];
    for (var i = 0; i < overrides.length; i++) {
      map[overrides[i].id] = overrides[i];
    }

    var mergedDefaults = [];
    for (var j = 0; j < defaults.length; j++) {
      var def = defaults[j];
      var ov = map[def.id];
      if (ov) {
        mergedDefaults.push({
          id: def.id,
          cardIndex: def.cardIndex,
          isDefault: true,
          deleted: Boolean(ov.deleted),
          titlePrefix: typeof ov.titlePrefix === "string" && ov.titlePrefix !== "" ? ov.titlePrefix : def.titlePrefix,
          titleRest: typeof ov.titleRest === "string" && ov.titleRest !== "" ? ov.titleRest : def.titleRest,
          categoryKey: ov.categoryKey || def.categoryKey,
          categoryLabel: ov.categoryLabel || def.categoryLabel,
          mediaMode: ov.mediaMode || def.mediaMode,
          image: ov.image || def.image,
          alt: ov.alt || def.alt,
          href: ov.href || def.href,
          popupTitle: ov.popupTitle || def.popupTitle,
          overridden: true,
        });
        delete map[def.id];
      } else {
        mergedDefaults.push(def);
      }
    }

    for (var k = 0; k < overrides.length; k++) {
      if (map[overrides[k].id]) {
        custom.push(Object.assign({ isDefault: false, overridden: true }, overrides[k]));
      }
    }

    return custom.concat(mergedDefaults);
  }

  function getEffectiveRapotLinks(doc, payload) {
    var clean = sanitizePayload(payload);
    var defaults = doc ? captureDefaultRapotLinks(doc) : cloneJson(DEFAULT_RAPOT_LINKS);
    var overrides = (clean.collections && clean.collections.rapotLinks) || [];
    var heading = (clean.collections && clean.collections.rapotHeading) || "Pengisian rapot:";
    if (overrides.length === 0) {
      return { heading: heading, links: defaults };
    }
    var map = {};
    var custom = [];
    for (var i = 0; i < overrides.length; i++) {
      map[overrides[i].id] = overrides[i];
    }
    var merged = [];
    for (var j = 0; j < defaults.length; j++) {
      var def = defaults[j];
      var ov = map[def.id];
      if (ov) {
        merged.push(Object.assign({}, def, ov, { isDefault: true, overridden: true }));
        delete map[def.id];
      } else {
        merged.push(def);
      }
    }
    for (var k = 0; k < overrides.length; k++) {
      if (map[overrides[k].id]) {
        custom.push(Object.assign({ isDefault: false, overridden: true }, overrides[k]));
      }
    }
    return { heading: heading, links: merged.concat(custom) };
  }

  function getDefaultRapotPage(unitKey) {
    return cloneJson(unitKey === "putera" ? DEFAULT_RAPOT_PAGES.putera : DEFAULT_RAPOT_PAGES.puteri);
  }

  function getEffectiveRapotPage(payload, unitKey) {
    var key = unitKey === "putera" ? "putera" : "puteri";
    var clean = sanitizePayload(payload);
    var override = clean.collections && clean.collections.rapotPages && clean.collections.rapotPages[key];
    var def = getDefaultRapotPage(key);
    if (!override) return def;
    return {
      title: override.title || def.title,
      unitLabel: override.unitLabel || def.unitLabel,
      yearLabel: override.yearLabel || def.yearLabel,
      date: override.date || def.date,
      author: override.author || def.author,
      authorHref: override.authorHref || def.authorHref,
      bannerImg: override.bannerImg || def.bannerImg,
      category: override.category || def.category,
      classes: Array.isArray(override.classes) ? cloneJson(override.classes) : def.classes,
      overridden: true,
    };
  }

  function getDefaultHtmlPages() {
    return cloneJson(DEFAULT_HTML_PAGES).map(function (item) {
      return Object.assign({
        deleted: false,
        ogTitle: "",
        ogDescription: "",
        ogImage: "",
        customHeading: "",
        customBodyHtml: "",
        isDefault: true,
        overridden: false,
      }, item);
    });
  }

  function getEffectiveHtmlPages(payload) {
    var clean = sanitizePayload(payload);
    var defaults = getDefaultHtmlPages();
    var overrides = (clean.collections && clean.collections.htmlPages) || [];
    var map = {};
    var custom = [];
    for (var i = 0; i < overrides.length; i++) {
      map[overrides[i].id] = overrides[i];
    }

    var mergedDefaults = [];
    for (var j = 0; j < defaults.length; j++) {
      var def = defaults[j];
      var ov = map[def.id];
      if (ov) {
        mergedDefaults.push({
          id: def.id,
          sourceFile: def.sourceFile,
          fileName: def.sourceFile === "index.html" ? "index.html" : (ov.fileName || def.fileName),
          group: def.group,
          isDefault: true,
          overridden: true,
          deleted: false,
          label: ov.label || def.label,
          title: ov.title || def.title,
          description: ov.description || def.description,
          keywords: ov.keywords || def.keywords,
          author: ov.author || def.author,
          favicon: ov.favicon || def.favicon,
          htmlLang: ov.htmlLang || def.htmlLang,
          ogTitle: ov.ogTitle || "",
          ogDescription: ov.ogDescription || "",
          ogImage: ov.ogImage || "",
          customHeading: ov.customHeading || "",
          customBodyHtml: ov.customBodyHtml || "",
        });
        delete map[def.id];
      } else {
        mergedDefaults.push(def);
      }
    }

    for (var k = 0; k < overrides.length; k++) {
      if (map[overrides[k].id]) {
        custom.push(Object.assign({
          isDefault: false,
          overridden: true,
          group: "kustom",
        }, overrides[k]));
      }
    }

    return custom.concat(mergedDefaults);
  }

  function buildHtmlAliasMaps(payload) {
    var pages = getEffectiveHtmlPages(payload);
    var sourceToCurrent = {};
    var currentToPage = {};
    var idToPage = {};
    for (var i = 0; i < pages.length; i++) {
      var pg = pages[i];
      if (pg.deleted) continue;
      idToPage[pg.id] = pg;
      currentToPage[pg.fileName.toLowerCase()] = pg;
      if (pg.sourceFile) {
        sourceToCurrent[pg.sourceFile.toLowerCase()] = pg;
      }
    }
    return {
      pages: pages,
      sourceToCurrent: sourceToCurrent,
      currentToPage: currentToPage,
      idToPage: idToPage,
    };
  }

  function resolveLogicalSourceFile(fileName, payload) {
    var raw = String(fileName || "").split("/").pop().trim();
    if (!raw) return "index.html";
    var maps = buildHtmlAliasMaps(payload);
    var lower = raw.toLowerCase();
    if (maps.currentToPage[lower]) {
      return maps.currentToPage[lower].sourceFile || maps.currentToPage[lower].fileName;
    }
    if (maps.sourceToCurrent[lower]) {
      return maps.sourceToCurrent[lower].sourceFile || raw;
    }
    return raw;
  }

  function upsertMetaTag(doc, attrName, attrValue, contentVal, origAttrKey) {
    if (!doc || !doc.head) return;
    var selector = 'meta[' + attrName + '="' + String(attrValue).replace(/"/g, '\\"') + '"]';
    var el = doc.head.querySelector(selector);
    if (!el && !contentVal) return;
    if (!el) {
      el = doc.createElement("meta");
      el.setAttribute(attrName, attrValue);
      el.setAttribute("data-cms-created", "1");
      doc.head.appendChild(el);
    }
    if (!el.hasAttribute(origAttrKey)) {
      el.setAttribute(origAttrKey, el.getAttribute("content") || "");
    }
    if (contentVal) {
      el.setAttribute("content", contentVal);
    } else if (el.getAttribute("data-cms-created") === "1") {
      if (el.parentNode) el.parentNode.removeChild(el);
    } else {
      el.setAttribute("content", el.getAttribute(origAttrKey) || "");
    }
  }

  function applyHtmlPageOverrides(doc, clean) {
    if (!doc) return;
    var maps = buildHtmlAliasMaps(clean);

    // 1. Rewrite internal .html <a href="..."> links cleanly using original baseline
    var anchors = doc.querySelectorAll("a[href]");
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      if (a.closest && a.closest("#psb-admin-backdrop")) continue;
      var origHref = a.hasAttribute("data-orig-page-href")
        ? (a.getAttribute("data-orig-page-href") || "")
        : (a.getAttribute("href") || "");
      var trimmed = origHref.trim();
      if (!trimmed || /^(https?:\/\/|mailto:|tel:|javascript:|#|\/\/)/i.test(trimmed)) continue;
      var match = trimmed.match(/^(\.?\/?)([a-zA-Z0-9_-]+\.html)([?#].*)?$/i);
      if (!match) continue;
      if (!a.hasAttribute("data-orig-page-href")) {
        a.setAttribute("data-orig-page-href", origHref);
      }
      var prefix = match[1] || "";
      var baseFile = match[2];
      var suffix = match[3] || "";
      var mapped = maps.sourceToCurrent[baseFile.toLowerCase()] || maps.currentToPage[baseFile.toLowerCase()];
      if (mapped && mapped.fileName) {
        a.setAttribute("href", prefix + mapped.fileName + suffix);
      } else {
        a.setAttribute("href", origHref);
      }
    }

    // 2. Apply document-level head metadata & optional custom page content
    var loc = doc.defaultView && doc.defaultView.location ? doc.defaultView.location : null;
    if (!loc) return;
    var rawPath = String(loc.pathname || "");
    var currentFile = rawPath.split("/").pop() || "index.html";
    if (!currentFile || currentFile === "/") currentFile = "index.html";

    var params = new URLSearchParams(loc.search || "");
    var pageIdParam = params.get("page") || "";
    var activePage = null;
    if (pageIdParam && maps.idToPage[pageIdParam]) {
      activePage = maps.idToPage[pageIdParam];
    } else if (maps.currentToPage[currentFile.toLowerCase()]) {
      activePage = maps.currentToPage[currentFile.toLowerCase()];
    } else if (maps.sourceToCurrent[currentFile.toLowerCase()]) {
      activePage = maps.sourceToCurrent[currentFile.toLowerCase()];
    }
    if (!activePage) return;

    var rootEl = doc.documentElement;
    if (rootEl) {
      if (!rootEl.hasAttribute("data-orig-doc-title")) {
        rootEl.setAttribute("data-orig-doc-title", doc.title || "");
      }
      if (!rootEl.hasAttribute("data-orig-html-lang")) {
        rootEl.setAttribute("data-orig-html-lang", rootEl.getAttribute("lang") || "en");
      }
      if (activePage.overridden && activePage.title) {
        doc.title = activePage.title;
      } else {
        doc.title = rootEl.getAttribute("data-orig-doc-title") || doc.title;
      }
      if (activePage.overridden && activePage.htmlLang) {
        rootEl.setAttribute("lang", activePage.htmlLang);
      } else {
        rootEl.setAttribute("lang", rootEl.getAttribute("data-orig-html-lang") || "en");
      }
    }

    upsertMetaTag(doc, "name", "description", activePage.overridden ? activePage.description : "", "data-orig-meta-desc");
    upsertMetaTag(doc, "name", "keywords", activePage.overridden ? activePage.keywords : "", "data-orig-meta-kw");
    upsertMetaTag(doc, "name", "author", activePage.overridden ? activePage.author : "", "data-orig-meta-author");
    upsertMetaTag(doc, "property", "og:title", activePage.overridden ? activePage.ogTitle : "", "data-orig-og-title");
    upsertMetaTag(doc, "property", "og:description", activePage.overridden ? activePage.ogDescription : "", "data-orig-og-desc");
    upsertMetaTag(doc, "property", "og:image", activePage.overridden ? activePage.ogImage : "", "data-orig-og-image");

    var iconLink = doc.head ? doc.head.querySelector('link[rel="shortcut icon"], link[rel="icon"]') : null;
    if (iconLink) {
      if (!iconLink.hasAttribute("data-orig-icon-href")) {
        iconLink.setAttribute("data-orig-icon-href", iconLink.getAttribute("href") || "50P.png");
      }
      if (activePage.overridden && activePage.favicon && isSafeUrl(activePage.favicon)) {
        iconLink.setAttribute("href", activePage.favicon);
      } else {
        iconLink.setAttribute("href", iconLink.getAttribute("data-orig-icon-href") || "50P.png");
      }
    }

    // Populate custom standalone HTML pages cloned from artikel.html
    if (!activePage.isDefault) {
      var catEl = doc.querySelector(".entry-meta-top a");
      if (catEl) catEl.textContent = "Halaman";
      var h2El = doc.querySelector("h2.entry-title");
      if (h2El && (activePage.customHeading || activePage.title || activePage.label)) {
        h2El.textContent = activePage.customHeading || activePage.title || activePage.label;
      }
      var bodyEl = doc.querySelector(".entry-content .Teks_Sejarah");
      if (bodyEl && activePage.customBodyHtml) {
        bodyEl.innerHTML = sanitizeSafeHtml(activePage.customBodyHtml);
      }
      var thumbImg = doc.querySelector(".post-thumbnail img");
      if (thumbImg && activePage.ogImage && isSafeUrl(activePage.ogImage)) {
        thumbImg.setAttribute("src", activePage.ogImage);
      }
    }
  }

  function renderBlogCollectionDom(doc, clean) {
    var grid = doc.querySelector(".blog-masonry");
    if (!grid) return;
    var hasCollectionArticles = clean.collections && clean.collections.articles && clean.collections.articles.length > 0;
    if (!cachedDefaultArticles && !hasCollectionArticles) return;
    var list = getEffectiveArticles(doc, clean);
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var art = list[i];
      if (art.deleted) continue;
      var href = art.href || (art.sourceFile ? art.sourceFile : "artikel.html?id=" + encodeURIComponent(art.id));
      var cardIdxAttr = art.cardIndex ? art.cardIndex : "";
      var imgKeyAttr = cardIdxAttr ? ' data-edit-key="artikel.card.' + cardIdxAttr + '.img" data-edit-type="image" data-edit-section="Artikel" data-edit-label="Gambar Artikel ' + cardIdxAttr + '"' : "";
      var linkKeyAttr = cardIdxAttr ? ' data-edit-key="artikel.card.' + cardIdxAttr + '.link" data-edit-type="link" data-edit-section="Artikel" data-edit-label="Tautan Artikel ' + cardIdxAttr + '"' : "";
      var dateKeyAttr = cardIdxAttr ? ' data-edit-key="artikel.card.' + cardIdxAttr + '.date" data-edit-type="text" data-edit-section="Artikel" data-edit-label="Tanggal Artikel ' + cardIdxAttr + '"' : "";
      var titleKeyAttr = cardIdxAttr ? ' data-edit-key="artikel.card.' + cardIdxAttr + '.title" data-edit-type="text" data-edit-section="Artikel" data-edit-label="Judul Artikel ' + cardIdxAttr + '"' : "";

      html +=
        '<div class="item post-1 category_all ' + escapeAttr(art.categoryKey) + '" data-article-id="' + escapeAttr(art.id) + '">' +
        '  <div class="blog-card">' +
        '    <div class="media-block">' +
        '      <div class="category">' +
        '        <a href="#">' + escapeHtml(art.categoryLabel) + '</a>' +
        '      </div>' +
        '      <a' + linkKeyAttr + ' href="' + escapeAttr(href) + '">' +
        '        <img' + imgKeyAttr + ' src="' + escapeAttr(art.image || "img/blog/blog_post_1.jpg") + '" class="size-blog-masonry-image-two-c" alt="' + escapeAttr(art.alt || art.title) + '" title="" />' +
        '        <div class="mask"></div>' +
        '      </a>' +
        '    </div>' +
        '    <div class="post-info">' +
        '      <div class="post-date"' + dateKeyAttr + '>' + escapeHtml(art.date) + '</div>' +
        '      <a href="' + escapeAttr(href) + '">' +
        '        <h4 class="blog-item-title"' + titleKeyAttr + '>' + escapeHtml(art.title) + '</h4>' +
        '      </a>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }
    grid.innerHTML = html;
  }

  function galleryIconClass(catKey, mediaMode) {
    if (catKey === "category_soundcloud") return "fa fa-volume-up";
    if (catKey === "category_youtube-videos") return "fas fa-video";
    if (mediaMode === "ajax") return "far fa-file-alt";
    if (mediaMode === "link") return "fas fa-external-link-alt";
    return "far fa-image";
  }

  function galleryFigureClass(catKey, mediaMode) {
    var base = "standard";
    if (catKey === "category_soundcloud") base = "lbaudio";
    else if (catKey === "category_youtube-videos") base = "lbvideo";
    else if (mediaMode === "lightbox-image") base = "lbimage";
    else if (mediaMode === "lightbox-iframe") base = "lbvideo";
    return "item " + base + " category_all " + catKey;
  }

  function renderGalleryCollectionDom(doc, clean) {
    var grid = doc.querySelector(".portfolio-grid");
    if (!grid) return;
    var hasCollectionGallery = clean.collections && clean.collections.gallery && clean.collections.gallery.length > 0;
    if (!cachedDefaultGallery && !hasCollectionGallery) return;
    var list = getEffectiveGallery(doc, clean);
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var gal = list[i];
      if (gal.deleted) continue;
      var cardIdxAttr = gal.cardIndex ? gal.cardIndex : "";
      var imgKeyAttr = cardIdxAttr ? ' data-edit-key="galeri.item.' + cardIdxAttr + '.img" data-edit-type="image" data-edit-section="Galeri" data-edit-label="Foto Galeri ' + cardIdxAttr + '"' : "";
      var linkKeyAttr = cardIdxAttr ? ' data-edit-key="galeri.item.' + cardIdxAttr + '.link" data-edit-type="link" data-edit-section="Galeri" data-edit-label="Tautan Galeri ' + cardIdxAttr + '"' : "";
      var titleKeyAttr = cardIdxAttr ? ' data-edit-key="galeri.item.' + cardIdxAttr + '.title" data-edit-type="text" data-edit-section="Galeri" data-edit-label="Judul Galeri ' + cardIdxAttr + '"' : "";

      var linkHref = gal.href || (gal.mediaMode === "lightbox-image" ? (gal.image || "img/portfolio/1.jpg") : "#");
      var linkClass = "";
      var extraAttrs = "";
      if (gal.mediaMode === "ajax") {
        linkClass = ' class="ajax-page-load"';
      } else if (gal.mediaMode === "lightbox-iframe") {
        linkClass = ' class="lightbox mfp-iframe"';
      } else if (gal.mediaMode === "lightbox-image") {
        linkClass = ' class="lightbox"';
      } else {
        extraAttrs = ' target="_blank" rel="noopener noreferrer"';
      }
      var titlePopup = gal.popupTitle || ((gal.titlePrefix ? gal.titlePrefix + " " : "") + (gal.titleRest || ""));
      var titleHtml = (gal.titlePrefix ? "<span>" + escapeHtml(gal.titlePrefix) + "</span> " : "") + escapeHtml(gal.titleRest || "");

      html +=
        '<figure class="' + escapeAttr(galleryFigureClass(gal.categoryKey, gal.mediaMode)) + '" data-gallery-id="' + escapeAttr(gal.id) + '">' +
        '  <div class="portfolio-item-img">' +
        '    <img' + imgKeyAttr + ' src="' + escapeAttr(gal.image || "img/portfolio/1.jpg") + '" alt="' + escapeAttr(gal.alt || titlePopup) + '" title="" />' +
        '    <a' + linkKeyAttr + ' href="' + escapeAttr(linkHref) + '"' + linkClass + extraAttrs + (titlePopup ? ' title="' + escapeAttr(titlePopup) + '"' : "") + '></a>' +
        '  </div>' +
        '  <i class="' + escapeAttr(galleryIconClass(gal.categoryKey, gal.mediaMode)) + '"></i>' +
        '  <h4 class="name"' + titleKeyAttr + '>' + titleHtml + '</h4>' +
        '  <span class="category">' + escapeHtml(gal.categoryLabel) + '</span>' +
        '</figure>';
    }
    grid.innerHTML = html;
  }

  function renderRapotLinksDom(doc, clean) {
    var block = doc.getElementById("pengisian-rapot-block");
    if (!block) return;
    var hasCustom =
      clean.collections &&
      ((clean.collections.rapotLinks && clean.collections.rapotLinks.length > 0) || Boolean(clean.collections.rapotHeading));
    if (!cachedDefaultRapotLinks && !hasCustom) return;
    var data = getEffectiveRapotLinks(doc, clean);
    var html = '<strong style="font-size: medium;">' + escapeHtml(data.heading || "Pengisian rapot:") + "</strong>";
    for (var i = 0; i < data.links.length; i++) {
      var rl = data.links[i];
      if (rl.deleted) continue;
      var editKeyAttr = "";
      if (rl.id === "rapot-puteri") {
        editKeyAttr = ' data-edit-key="kontak.rapot.puteri" data-edit-type="link" data-edit-section="Kontak" data-edit-label="Tautan Rapot Puteri"';
      } else if (rl.id === "rapot-putera") {
        editKeyAttr = ' data-edit-key="kontak.rapot.putera" data-edit-type="link" data-edit-section="Kontak" data-edit-label="Tautan Rapot Putera"';
      }
      html +=
        "<br> " +
        escapeHtml(rl.unitName) +
        ' <a href="' +
        escapeAttr(rl.href || "#") +
        '" target="_blank" data-rapot-link-id="' +
        escapeAttr(rl.id) +
        '"' +
        editKeyAttr +
        ">" +
        escapeHtml(rl.linkText || "di sini.") +
        "</a>";
    }
    block.innerHTML = html;
  }

  function applySingleArticlePage(doc, clean) {
    var loc = doc.defaultView && doc.defaultView.location ? doc.defaultView.location : null;
    if (!loc) return;
    var path = String(loc.pathname || "");
    var rawFileName = path.split("/").pop() || "";
    var fileName = resolveLogicalSourceFile(rawFileName, clean);
    var isDynamicArticle = fileName === "artikel.html" || fileName === "artikel";
    var isBuiltInBlog = /^blog-post-[1-4]\.html?$/i.test(fileName);
    if (!isDynamicArticle && !isBuiltInBlog) return;

    var params = new URLSearchParams(loc.search || "");
    if (params.get("page")) return;
    var queryId = params.get("id") || "";
    var list = (clean.collections && clean.collections.articles) || [];
    var matched = null;

    for (var i = 0; i < list.length; i++) {
      var art = list[i];
      if (isDynamicArticle && queryId && art.id === queryId) {
        matched = art;
        break;
      }
      if (isBuiltInBlog && (art.sourceFile === fileName || art.href === fileName)) {
        matched = art;
        break;
      }
    }

    if (!matched) {
      if (isDynamicArticle) {
        var titleElNotFound = doc.querySelector("h2.entry-title");
        var bodyElNotFound = doc.querySelector(".entry-content .Teks_Sejarah");
        if (titleElNotFound && queryId) {
          titleElNotFound.textContent = "Artikel tidak ditemukan atau belum disinkronkan";
        }
        if (bodyElNotFound && queryId) {
          bodyElNotFound.innerHTML =
            '<p>Artikel yang Anda cari tidak tersedia di browser ini. Silakan kembali ke <a href="index.html#blog">daftar artikel</a>.</p>';
        }
      }
      return;
    }

    var imgEl = doc.querySelector(".post-thumbnail img");
    if (imgEl && matched.image) {
      imgEl.setAttribute("src", matched.image);
      if (matched.alt) imgEl.setAttribute("alt", matched.alt);
    }
    var catEl = doc.querySelector(".entry-meta-top a");
    if (catEl && matched.categoryLabel) catEl.textContent = matched.categoryLabel;
    var titleEl = doc.querySelector("h2.entry-title");
    if (titleEl && matched.title) titleEl.textContent = matched.title;
    var bodyEl = doc.querySelector(".entry-content .Teks_Sejarah");
    if (bodyEl && matched.bodyHtml) {
      bodyEl.innerHTML = sanitizeSafeHtml(matched.bodyHtml);
    }
    var dateSpan = doc.querySelector(".entry-meta-bottom .entry-date span.entry-date");
    if (dateSpan && matched.date) dateSpan.textContent = " " + matched.date;
    var authorLink = doc.querySelector(".entry-meta-bottom .author a");
    if (authorLink && matched.author) {
      authorLink.innerHTML = '<i class="fas fa-user"></i> ' + escapeHtml(matched.author);
    }
    var tagsWrap = doc.querySelector(".post-tags .tags");
    if (tagsWrap && Array.isArray(matched.tags) && matched.tags.length > 0) {
      tagsWrap.innerHTML = matched.tags
        .map(function (t) {
          return '<a href="#" rel="tag">' + escapeHtml(t) + "</a>";
        })
        .join(" ");
    }
  }

  function applyRapotPage(doc, clean) {
    var loc = doc.defaultView && doc.defaultView.location ? doc.defaultView.location : null;
    if (!loc) return;
    var rawFileName = String(loc.pathname || "").split("/").pop() || "";
    var fileName = resolveLogicalSourceFile(rawFileName, clean);
    var unitKey = "";
    if (/^RapotNMPuteri/i.test(fileName)) unitKey = "puteri";
    else if (/^RapotNMPutera/i.test(fileName)) unitKey = "putera";
    else return;

    var override = clean.collections && clean.collections.rapotPages && clean.collections.rapotPages[unitKey];
    if (!override && !doc.getElementById("rapot-classes-container")) return;

    var pageData = getEffectiveRapotPage(clean, unitKey);
    var thumbImg = doc.querySelector(".post-thumbnail img");
    if (thumbImg && pageData.bannerImg) thumbImg.setAttribute("src", pageData.bannerImg);

    var catLink = doc.querySelector(".entry-meta-top a");
    if (catLink && pageData.category) catLink.textContent = pageData.category;

    var h1 = doc.querySelector("header.entry-header h1.entry-title");
    if (h1 && pageData.title) h1.textContent = pageData.title;

    var subP = doc.querySelector("header.entry-header p");
    if (subP) {
      subP.innerHTML = escapeHtml(pageData.unitLabel) + "<br>" + escapeHtml(pageData.yearLabel);
    }

    var dateSpan = doc.querySelector(".entry-meta-bottom .entry-date span.entry-date");
    if (dateSpan && pageData.date) dateSpan.textContent = " " + pageData.date;

    var authorLink = doc.querySelector(".entry-meta-bottom .author, .entry-meta-bottom a[rel='author']");
    if (authorLink && pageData.author) {
      authorLink.innerHTML = '<i class="fas fa-user"></i> ' + escapeHtml(pageData.author);
      if (pageData.authorHref) authorLink.setAttribute("href", pageData.authorHref);
    }

    var container = doc.getElementById("rapot-classes-container");
    if (!container) {
      var postContent = doc.querySelector(".single-page-content .post-content");
      if (postContent) {
        var existingSpoilers = postContent.querySelectorAll(".spoiler, .hidden");
        var firstSpoiler = existingSpoilers[0];
        container = doc.createElement("div");
        container.id = "rapot-classes-container";
        if (firstSpoiler) {
          postContent.insertBefore(container, firstSpoiler);
          for (var s = 0; s < existingSpoilers.length; s++) {
            if (existingSpoilers[s].parentNode) existingSpoilers[s].parentNode.removeChild(existingSpoilers[s]);
          }
        }
      }
    }

    if (container && Array.isArray(pageData.classes)) {
      var html = "";
      for (var c = 0; c < pageData.classes.length; c++) {
        var cls = pageData.classes[c];
        var domId = "rapot_cls_" + String(cls.id || c + 1).replace(/[^a-zA-Z0-9_-]/g, "_");
        html +=
          '<div class="spoiler" onclick="toggleSpoiler(\'' + escapeAttr(domId) + '\')">' +
          escapeHtml(cls.name) +
          "</div>" +
          '<div id="' + escapeAttr(domId) + '" class="hidden">' +
          '  <div class="gallery">';
        var links = cls.links || [];
        for (var l = 0; l < links.length; l++) {
          var lnk = links[l];
          html +=
            '    <div class="gallery-item"><a href="' +
            escapeAttr(lnk.href || "#") +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(lnk.label) +
            "</a></div>";
        }
        html += "  </div></div>";
      }
      container.innerHTML = html;
      if (doc.defaultView && typeof doc.defaultView.syncRapotTriggers === "function") {
        doc.defaultView.syncRapotTriggers();
      }
    }
  }

  function buildThemeColorCss(rawColors) {
    var c = sanitizeThemeColors(rawColors);
    var rules = [];
    if (c.accentColor) {
      rules.push(
        ".menu-toggle,.knowledges li,.skills-second-style .skill-percentage,.single-page-content .post-content .spoiler,html.theme-light .section-content .btn-primary,html.theme-light .single-page-content .btn-primary,html:not(.theme-light) .page .btn-primary:hover,html:not(.theme-light) .page .btn-primary:focus,.testimonials.owl-carousel .owl-nav .owl-prev:hover,.testimonials.owl-carousel .owl-nav .owl-next:hover,.ajax-page-nav>div.nav-item a:hover,.share-buttons a:hover{background-color:" + c.accentColor + ";border-color:" + c.accentColor + ";}" +
        ".btn-primary,.lmpixels-arrows-nav,.timeline-second-style .divider::after,html.theme-light .timeline-second-style .divider::after{border-color:" + c.accentColor + ";}" +
        "ul.main-menu a.active,ul.main-menu a:hover,.lmpixels-arrows-nav div:hover,.info-block-w-icon i,.lm-info-block i,.Teks_Sejarah strong,.ci-text strong,.block-title h3 span,.grid-filters li.active a,html.theme-light .Teks_Sejarah strong,html.theme-light .ci-text strong,html.theme-light .block-title h3 span,html.theme-light .grid-filters li.active a,html.theme-light ul.main-menu a.active,html.theme-light ul.main-menu a:hover{color:" + c.accentColor + ";}"
      );
    }
    if (c.darkBgColor) {
      rules.push(
        "html:not(.theme-light) body,html:not(.theme-light) .section-content,html:not(.theme-light) .single-page-content,html:not(.theme-light) .ajax-page-content{background-color:" + c.darkBgColor + ";}"
      );
    }
    if (c.darkCardColor) {
      rules.push(
        "html:not(.theme-light) .single-page-content .post-content,html:not(.theme-light) .blog-card,html:not(.theme-light) .fun-fact,html:not(.theme-light) .lm-info-block,html:not(.theme-light) .testimonial{background-color:" + c.darkCardColor + ";}"
      );
    }
    if (c.darkHeadingColor) {
      rules.push(
        "html:not(.theme-light) .section-content h1,html:not(.theme-light) .section-content h2,html:not(.theme-light) .section-content h3,html:not(.theme-light) .section-content h4,html:not(.theme-light) .section-content h5,html:not(.theme-light) .section-content h6,html:not(.theme-light) .single-page-content h1,html:not(.theme-light) .single-page-content h2,html:not(.theme-light) .single-page-content h3,html:not(.theme-light) .single-page-content h4,html:not(.theme-light) .single-page-content .post-content h1,html:not(.theme-light) .single-page-content .post-content h2,html:not(.theme-light) .single-page-content .post-content h3,html:not(.theme-light) .single-page-content .post-content .entry-title,html:not(.theme-light) .ajax-page-content h1,html:not(.theme-light) .ajax-page-content h2,html:not(.theme-light) .ajax-page-content h3{color:" + c.darkHeadingColor + ";}"
      );
    }
    if (c.darkTextColor) {
      rules.push(
        "html:not(.theme-light) .section-content,html:not(.theme-light) .section-content p,html:not(.theme-light) .single-page-content,html:not(.theme-light) .single-page-content .post-content,html:not(.theme-light) .single-page-content .post-content p,html:not(.theme-light) .single-page-content .post-content li,html:not(.theme-light) .single-page-content p,html:not(.theme-light) .single-page-content header.entry-header p,html:not(.theme-light) .single-page-content .post-content header.entry-header p,html:not(.theme-light) .Teks_Sejarah p,html:not(.theme-light) .Teks_Sejarah li,html:not(.theme-light) .ajax-page-content p,html:not(.theme-light) .ajax-page-content li{color:" + c.darkTextColor + ";}"
      );
    }
    if (c.darkLinkColor) {
      rules.push(
        "html:not(.theme-light) .section-content a:not(.btn):not(.filter),html:not(.theme-light) .single-page-content a:not(.btn),html:not(.theme-light) .ajax-page-content a:not(.btn){color:" + c.darkLinkColor + ";}" +
        "html:not(.theme-light) .single-page-content .post-content .gallery-item a{color:#1b5e20;}"
      );
    }
    if (c.lightBgColor) {
      rules.push(
        "html.theme-light body,html.theme-light .section-content,html.theme-light .single-page-content,html.theme-light .ajax-page-content{background-color:" + c.lightBgColor + ";}"
      );
    }
    if (c.lightCardColor) {
      rules.push(
        "html.theme-light .single-page-content .post-content,html.theme-light .blog-card,html.theme-light .fun-fact,html.theme-light .lm-info-block,html.theme-light .testimonial{background-color:" + c.lightCardColor + ";}"
      );
    }
    if (c.lightHeadingColor) {
      rules.push(
        "html.theme-light .section-content h1,html.theme-light .section-content h2,html.theme-light .section-content h3,html.theme-light .section-content h4,html.theme-light .section-content h5,html.theme-light .section-content h6,html.theme-light .single-page-content h1,html.theme-light .single-page-content h2,html.theme-light .single-page-content h3,html.theme-light .single-page-content h4,html.theme-light .single-page-content .post-content h1,html.theme-light .single-page-content .post-content h2,html.theme-light .single-page-content .post-content h3,html.theme-light .single-page-content .post-content .entry-title,html.theme-light .ajax-page-content h1,html.theme-light .ajax-page-content h2,html.theme-light .ajax-page-content h3{color:" + c.lightHeadingColor + ";}"
      );
    }
    if (c.lightTextColor) {
      rules.push(
        "html.theme-light .section-content,html.theme-light .section-content p,html.theme-light .single-page-content,html.theme-light .single-page-content .post-content,html.theme-light .single-page-content .post-content p,html.theme-light .single-page-content .post-content li,html.theme-light .single-page-content p,html.theme-light .single-page-content header.entry-header p,html.theme-light .single-page-content .post-content header.entry-header p,html.theme-light .Teks_Sejarah p,html.theme-light .Teks_Sejarah li,html.theme-light .ajax-page-content p,html.theme-light .ajax-page-content li{color:" + c.lightTextColor + ";}"
      );
    }
    if (c.lightLinkColor) {
      rules.push(
        "html.theme-light .section-content a:not(.btn):not(.filter),html.theme-light .single-page-content a:not(.btn),html.theme-light .ajax-page-content a:not(.btn){color:" + c.lightLinkColor + ";}"
      );
    }
    return rules.join("\n");
  }

  function applyThemeColors(doc, payloadOrColors) {
    if (!doc) return;
    var rawColors = payloadOrColors && payloadOrColors.collections ? payloadOrColors.collections.themeColors : payloadOrColors;
    var cssText = buildThemeColorCss(rawColors);
    var styleId = "psb-custom-theme-colors";
    var existing = doc.getElementById(styleId);
    if (!cssText) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    if (!existing) {
      existing = doc.createElement("style");
      existing.id = styleId;
      existing.setAttribute("type", "text/css");
      var targetHead = doc.head || doc.getElementsByTagName("head")[0] || doc.documentElement;
      if (targetHead) targetHead.appendChild(existing);
    }
    existing.textContent = cssText;
  }

  function applyOverrides(doc, payload) {
    if (!doc) return 0;
    var clean = sanitizePayload(payload);
    applyThemeColors(doc, clean);

    // 1. Capture default collections before mutating DOM, then apply dynamic collections
    if (doc.querySelector(".blog-masonry")) captureDefaultArticles(doc);
    if (doc.querySelector(".portfolio-grid")) captureDefaultGallery(doc);
    if (doc.getElementById("pengisian-rapot-block")) captureDefaultRapotLinks(doc);

    renderBlogCollectionDom(doc, clean);
    renderGalleryCollectionDom(doc, clean);
    renderRapotLinksDom(doc, clean);
    applySingleArticlePage(doc, clean);
    applyRapotPage(doc, clean);

    // 2. Apply single-field data-edit-key overrides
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

    // 2b. Rewrite internal .html links and update <title>/<meta>/<html lang> after collections & item overrides
    applyHtmlPageOverrides(doc, clean);

    // 3. Refresh Isotope / Language UI when running in browser
    var win = doc.defaultView;
    if (win && win.PsbSiteUi) {
      if (typeof win.PsbSiteUi.reloadBlogGrid === "function" && doc.querySelector(".blog-masonry")) {
        win.PsbSiteUi.reloadBlogGrid();
      }
      if (typeof win.PsbSiteUi.reloadGalleryGrid === "function" && doc.querySelector(".portfolio-grid")) {
        win.PsbSiteUi.reloadGalleryGrid();
      }
      if (typeof win.PsbSiteUi.reapplyLanguage === "function") {
        win.PsbSiteUi.reapplyLanguage();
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
    VALID_ARTICLE_CATEGORIES: VALID_ARTICLE_CATEGORIES,
    VALID_GALLERY_CATEGORIES: VALID_GALLERY_CATEGORIES,
    DEFAULT_THEME_COLORS: DEFAULT_THEME_COLORS,
    THEME_COLOR_KEYS: THEME_COLOR_KEYS,
    DEFAULT_HTML_PAGES: DEFAULT_HTML_PAGES,
    DEFAULT_PAGE_GROUPS: DEFAULT_PAGE_GROUPS,
    isSafeUrl: isSafeUrl,
    normalizeHexColor: normalizeHexColor,
    normalizeHtmlFileName: normalizeHtmlFileName,
    sanitizeThemeColors: sanitizeThemeColors,
    hasThemeColorsData: hasThemeColorsData,
    buildThemeColorCss: buildThemeColorCss,
    applyThemeColors: applyThemeColors,
    sanitizeSafeHtml: sanitizeSafeHtml,
    sanitizeCollections: sanitizeCollections,
    hasCollectionsData: hasCollectionsData,
    sanitizePayload: sanitizePayload,
    mergeOverrides: mergeOverrides,
    extractBackgroundUrl: extractBackgroundUrl,
    formatBackgroundUrl: formatBackgroundUrl,
    applySingleOverride: applySingleOverride,
    applyOverrides: applyOverrides,
    restoreElement: restoreElement,
    scanEditableCatalog: scanEditableCatalog,
    getEffectiveArticles: getEffectiveArticles,
    getEffectiveGallery: getEffectiveGallery,
    getEffectiveRapotLinks: getEffectiveRapotLinks,
    getDefaultRapotPage: getDefaultRapotPage,
    getEffectiveRapotPage: getEffectiveRapotPage,
    getDefaultHtmlPages: getDefaultHtmlPages,
    getEffectiveHtmlPages: getEffectiveHtmlPages,
    buildHtmlAliasMaps: buildHtmlAliasMaps,
    resolveLogicalSourceFile: resolveLogicalSourceFile,
    applyHtmlPageOverrides: applyHtmlPageOverrides,
    loadFromStorage: loadFromStorage,
    saveToStorage: saveToStorage,
  };
});
