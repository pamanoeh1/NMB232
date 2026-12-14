!function(e){"use strict";var currentLang="id";var currentTheme="dark";var currentBlogFilter=".category_all";var currentPortfolioFilter=".category_all";var blogMasonryReady=false;var portfolioGridReady=false;function getSF(){return window.PsbSiteFeatures||{normalizeTheme:function(v){return v==="light"?"light":"dark"},resolveNextTheme:function(v){return v==="light"?"dark":"light"},matchesSearchText:function(h,q){var nq=String(q||"").toLowerCase().trim();if(!nq)return true;return String(h||"").toLowerCase().indexOf(nq)!==-1},evaluateArticleMatch:function(meta,f,q){var ok=!f||f===".category_all"||(meta.classes||[]).indexOf(f.slice(1))!==-1;if(!ok)return false;return this.matchesSearchText([meta.title,meta.category,meta.date].join(" "),q)}}}function getI18n(){return window.PsbI18nContent||{translatePlainText:function(t){return null},translateRichHtml:function(t){return null},translateBookListHtml:function(h){return h}}}function updateThemeButtons(){var sf=getSF();var isLight=sf.normalizeTheme(currentTheme)==="light";var label=currentLang==="en"?(isLight?"Dark Mode":"Light Mode"):(isLight?"Mode Gelap":"Mode Terang");var aria=currentLang==="en"?(isLight?"Switch to dark mode":"Switch to light mode"):(isLight?"Aktifkan mode gelap":"Aktifkan mode terang");var iconClass=isLight?"fas fa-moon":"fas fa-sun";["#theme-toggle-btn"].forEach(function(sel){var btn=document.querySelector(sel);if(!btn)return;btn.setAttribute("aria-pressed",isLight?"true":"false");btn.setAttribute("aria-label",aria);btn.setAttribute("title",aria);var icon=btn.querySelector("i");if(icon)icon.className=iconClass;var lbl=btn.querySelector(".theme-toggle-label");if(lbl)lbl.textContent=label})}function applyTheme(theme,persist){var sf=getSF();currentTheme=sf.normalizeTheme(theme);if(currentTheme==="light"){document.documentElement.classList.add("theme-light")}else{document.documentElement.classList.remove("theme-light")}updateThemeButtons();if(persist){try{localStorage.setItem(sf.THEME_STORAGE_KEY||"psbnmb_theme",currentTheme)}catch(_err){}}}function updateSearchUiStrings(lang){var resumeInput=document.getElementById("resume-search");var blogInput=document.getElementById("blog-search");if(resumeInput){resumeInput.placeholder=lang==="en"?"Search books, subjects, or history...":"Cari kitab, materi, atau sejarah..."}if(blogInput){blogInput.placeholder=lang==="en"?"Search article title, category, or date...":"Cari judul, kategori, atau tanggal artikel..."}}function getArticleMeta(el){var titleEl=el.querySelector(".blog-item-title");var catEl=el.querySelector(".category");var dateEl=el.querySelector(".post-date");return{classes:(el.className||"").split(/\s+/),title:titleEl?titleEl.textContent:"",category:catEl?catEl.textContent:"",date:dateEl?dateEl.textContent:""}}function applyBlogFilterAndSearch(){var sf=getSF();var input=document.getElementById("blog-search");var clearBtn=document.getElementById("blog-search-clear");var statusEl=document.getElementById("blog-search-status");var emptyEl=document.getElementById("blog-search-empty");var showAllBtn=document.getElementById("blog-search-show-all");var query=input?input.value:"";var hasQuery=String(query||"").trim().length>0;if(clearBtn)clearBtn.hidden=!hasQuery;var items=document.querySelectorAll(".blog-masonry .item");var activeMatches=0;var allCategoryMatches=0;for(var i=0;i<items.length;i++){var meta=getArticleMeta(items[i]);if(sf.evaluateArticleMatch(meta,currentBlogFilter,query))activeMatches++;if(sf.evaluateArticleMatch(meta,".category_all",query))allCategoryMatches++}var m=e(".blog-masonry");if(m.length&&blogMasonryReady&&typeof m.isotope==="function"){m.isotope({filter:function(){return sf.evaluateArticleMatch(getArticleMeta(this),currentBlogFilter,query)}})}else{for(var j=0;j<items.length;j++){items[j].style.display=sf.evaluateArticleMatch(getArticleMeta(items[j]),currentBlogFilter,query)?"":"none"}}if(statusEl){if(hasQuery){statusEl.textContent=currentLang==="en"?("Showing "+activeMatches+" article(s)"):("Menampilkan "+activeMatches+" artikel untuk \""+query.trim()+"\"")}else{statusEl.textContent=""}}if(emptyEl){var noMatch=hasQuery&&activeMatches===0;emptyEl.hidden=!noMatch;if(showAllBtn){showAllBtn.hidden=!(noMatch&&currentBlogFilter!==".category_all"&&allCategoryMatches>0)}}}function a(){var a=e(".portfolio-grid");if(a.length){a.isotope({layoutMode:"masonry",itemSelector:"figure"});portfolioGridReady=true;var t=e('section[data-id="portfolio"] .portfolio-filters');if(!t.length)t=e(".portfolio-content .portfolio-filters");var o=t.find("a.filter");o.on("click",function(ev){ev.preventDefault();var t=e(this);if(t.parent().hasClass("active"))return!1;o.parent().removeClass("active"),t.parent().addClass("active");var i=t.attr("data-filter")||".category_all";currentPortfolioFilter=i;return a.isotope({filter:i}),!1})}}function t(){var a=e(window).width(),t=e("#site_header");1025>a?(t.addClass("mobile-menu-hide"),e(".menu-toggle").removeClass("open"),setTimeout(function(){t.addClass("animate")},500)):t.removeClass("animate")}function applyPlainTranslation(selectors,lang,i18n){var els=e(selectors);els.each(function(){var el=e(this);if(el.attr("data-cms-overridden")==="1")return;if(typeof el.attr("data-orig-id-text")==="undefined"){el.attr("data-orig-id-text",el.text())}var orig=el.attr("data-orig-id-text");if(lang==="en"){var tr=i18n.translatePlainText(orig);if(tr)el.text(tr)}else{el.text(orig)}})}function applyRichTranslation(selectors,lang,i18n,isBookList){var els=e(selectors);els.each(function(){var el=e(this);if(el.attr("data-cms-overridden")==="1")return;if(typeof el.attr("data-orig-id-html")==="undefined"){el.attr("data-orig-id-html",el.html())}var origHtml=el.attr("data-orig-id-html");if(lang==="en"){if(isBookList){el.html(i18n.translateBookListHtml(origHtml))}else{var trHtml=i18n.translateRichHtml(el.text());if(trHtml)el.html(trHtml)}}else{el.html(origHtml)}})}function applyLanguage(lang){currentLang=lang==="en"?"en":"id";var i18n=getI18n();applyPlainTranslation(".main-menu .link-text, .header-titles h4, .header-buttons .btn, .home-text .owl-carousel h4, .home-text > p, .home-buttons .btn, .fun-fact h4, .fun-fact .fun-fact-block-value, .block-title h3, .info-block-w-icon .ci-text h4, .testimonials .testimonial .company, .page-title h2, .page-title h4, .grid-filters a.filter, section[data-id='resume'] .Sejarah03 .item-period, section[data-id='resume'] .Sejarah04 ol > li > strong, .site-search-empty-text, .site-search-empty .btn-search-reset, .single-page-content .entry-meta-top a, .single-page-content h1.entry-title, .single-page-content h2.entry-title, .single-page-content .post-tags .tags a, .single-page-content .spoiler",currentLang,i18n);applyRichTranslation("section[data-id='about-me'] .info-block-w-icon .ci-text p, section[data-id='about-me'] .info-block-w-icon .ci-text ol li, section[data-id='resume'] .Sejarah01 p, section[data-id='resume'] .Sejarah02 p, section[data-id='resume'] .Sejarah02 ul li, section[data-id='resume'] .Sejarah04 ul li",currentLang,i18n,false);applyRichTranslation("section[data-id='resume'] .Sejarah03 .right-part p",currentLang,i18n,true);e(".header-lng a").removeClass("active");e(".header-lng a").each(function(){if(e(this).text().trim().toLowerCase()===currentLang){e(this).addClass("active")}});try{localStorage.setItem("psbnmb_lang",currentLang)}catch(_err){}updateThemeButtons();updateSearchUiStrings(currentLang);applyBlogFilterAndSearch();if(typeof window.applyResumeFilterAndSearch==="function"){window.applyResumeFilterAndSearch()}var tc=e(".testimonials.owl-carousel");if(tc.length&&tc.data("owl.carousel")){try{tc.trigger("refresh.owl.carousel")}catch(_err){}}}window.PsbSiteUi={reloadBlogGrid:function(){var m=e(".blog-masonry");if(!m.length)return;var run=function(){if(blogMasonryReady&&typeof m.isotope==="function"){m.isotope("reloadItems");applyBlogFilterAndSearch()}else if(typeof m.isotope==="function"){m.isotope({layoutMode:"masonry",itemSelector:".item"});blogMasonryReady=true;applyBlogFilterAndSearch()}};if(typeof m.imagesLoaded==="function"){m.imagesLoaded(run)}else{run()}},reloadGalleryGrid:function(){var g=e(".portfolio-grid");if(!g.length)return;var run=function(){if(portfolioGridReady&&typeof g.isotope==="function"){g.isotope("reloadItems").isotope({filter:currentPortfolioFilter||".category_all"})}else if(typeof g.isotope==="function"){g.isotope({layoutMode:"masonry",itemSelector:"figure"});portfolioGridReady=true;g.isotope({filter:currentPortfolioFilter||".category_all"})}};if(typeof g.imagesLoaded==="function"){g.imagesLoaded(run)}else{run()}},relayoutSection:function(sectionId){if(sectionId==="portfolio"){var g=e(".portfolio-grid");if(g.length&&portfolioGridReady&&typeof g.isotope==="function"){g.isotope("layout")}}else if(sectionId==="blog"){var m=e(".blog-masonry");if(m.length&&blogMasonryReady&&typeof m.isotope==="function"){m.isotope("layout")}}},reapplyLanguage:function(){applyLanguage(currentLang)}};e(function(){var f=e("#contact_form");if(f.length&&typeof f.validator==="function"){f.validator(),f.on("submit",function(a){if(!a.isDefaultPrevented()){var t="contact_form/contact_form.php";return e.ajax({type:"POST",url:t,data:e(this).serialize(),success:function(a){var t="alert-"+a.type,o=a.message,i='<div class="alert '+t+' alert-dismissable"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>'+o+"</div>";t&&o&&(e("#contact_form").find(".messages").html(i),e("#contact_form")[0].reset())}}),!1}})}}),e(window).on("load",function(){e(".preloader").fadeOut(800,"linear");var a=e(".animated-sections");a[0]&&typeof PageTransitions!=="undefined"&&PageTransitions.init({menu:"ul.main-menu"})}).on("resize",function(){t()}),e(document).ready(function(){var o=20,i=o/e(document).height(),n=o/e(document).width();e("body").on("mousemove",function(a){var t=a.pageX-e(document).width()/2,o=a.pageY-e(document).height()/2,s=n*t*-1,m=i*o*-1,c=e(".lm-animated-bg");c.addClass("transition"),c.css({"background-position":"calc( 50% + "+s+"px ) calc( 50% + "+m+"px )"}),setTimeout(function(){c.removeClass("transition")},300)}),e(".menu-toggle").on("click",function(){e("#site_header").addClass("animate"),e("#site_header").toggleClass("mobile-menu-hide"),e(".menu-toggle").toggleClass("open")}),e(".main-menu").on("click","a",function(){t()}),e(".sidebar-toggle").on("click",function(){e("#blog-sidebar").toggleClass("open")});var s=e(".portfolio-grid");s.length&&s.imagesLoaded(function(){a(this)});var m=e(".blog-masonry");if(m.length&&m.imagesLoaded(function(){m.isotope({layoutMode:"masonry",itemSelector:".item"});blogMasonryReady=true;var a=e(".blog-filters"),t=a.find("a.filter");t.on("click",function(ev){ev.preventDefault();var a=e(this);if(a.parent().hasClass("active"))return!1;t.parent().removeClass("active"),a.parent().addClass("active");currentBlogFilter=a.attr("data-filter")||".category_all";applyBlogFilterAndSearch();return!1});applyBlogFilterAndSearch()}),e(".text-rotation").length&&e(".text-rotation").owlCarousel({loop:!0,dots:!1,nav:!1,margin:0,items:1,autoplay:!0,autoplayHoverPause:!1,autoplayTimeout:3000,animateOut:"animated-section-scaleDown",animateIn:"animated-section-scaleUp"}),e(".testimonials.owl-carousel").length&&e(".testimonials.owl-carousel").owlCarousel({nav:!0,items:3,loop:!0,navText:!1,autoHeight:!0,margin:25,responsive:{0:{items:1},480:{items:1},768:{items:2},1200:{items:2}}}),e(".clients.owl-carousel").length&&e(".clients.owl-carousel").imagesLoaded(function(){e(".clients.owl-carousel").owlCarousel({loop:!0,dots:!1,nav:!1,margin:0,items:2,autoplay:!0,autoplayHoverPause:!1,autoplayTimeout:3800,animateOut:"animated-section-scaleDown",animateIn:"animated-section-scaleUp"})}),e(".form-control").val("").on("focusin",function(){e(this).parent(".form-group").addClass("form-group-focus")}).on("focusout",function(){0===e(this).val().length&&e(this).parent(".form-group").removeClass("form-group-focus")}),e("body").magnificPopup({delegate:"a.lightbox",type:"image",removalDelay:300,mainClass:"mfp-fade",image:{titleSrc:"title",gallery:{enabled:!0}},iframe:{markup:'<div class="mfp-iframe-scaler"><div class="mfp-close"></div><iframe class="mfp-iframe" frameborder="0" allowfullscreen></iframe><div class="mfp-title mfp-bottom-iframe-title"></div></div>',patterns:{youtube:{index:"youtube.com/",id:function(url){var match=url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?#]+)/);if(match&&url.indexOf("/embed/")===-1){return"https://www.youtube.com/embed/"+match[1]+"?autoplay=1"}return url.indexOf("?")>-1?url+"&autoplay=1":url+"?autoplay=1"},src:"%id%"},vimeo:{index:"vimeo.com/",id:"/",src:"//player.vimeo.com/video/%id%?autoplay=1"},gmaps:{index:"//maps.google.",src:"%id%&output=embed"}},srcAction:"iframe_src"},callbacks:{markupParse:function(e,a,t){a.title=t.el.attr("title")}}}),e(".lmpixels-map")[0]){var c="Pondok Pesantren Nurul Muhibbin Jl. M. Ramli",q=encodeURIComponent(c),r="https://maps.google.com/maps?q="+q+"&t=m&z=16&iwloc=near&output=embed";e(".lmpixels-map iframe").attr("src",r)}e(".messages").on("click",".close",function(){e(this).parent().remove()});e('section[data-id="resume"] .portfolio-filters a.filter').on("click",function(ev){ev.preventDefault();var li=e(this).parent("li");e('section[data-id="resume"] .portfolio-filters li').removeClass("active"),li.addClass("active")});e(".header-lng a").on("click",function(ev){ev.preventDefault();var lang=e(this).text().trim().toLowerCase();applyLanguage(lang==="en"?"en":"id")});e("#theme-toggle-btn").on("click",function(ev){ev.preventDefault();var sf=getSF();applyTheme(sf.resolveNextTheme(currentTheme),true)});var resumeSearchInput=document.getElementById("resume-search");if(resumeSearchInput){resumeSearchInput.addEventListener("input",function(){applyResumeFilterAndSearch()});resumeSearchInput.addEventListener("search",function(){applyResumeFilterAndSearch()})}var resumeClearBtn=document.getElementById("resume-search-clear");if(resumeClearBtn){resumeClearBtn.addEventListener("click",function(){if(resumeSearchInput){resumeSearchInput.value="";resumeSearchInput.focus()}applyResumeFilterAndSearch()})}var resumeResetBtn=document.getElementById("resume-search-reset");if(resumeResetBtn){resumeResetBtn.addEventListener("click",function(){if(resumeSearchInput)resumeSearchInput.value="";filterSelection("all")})}var resumeShowAllBtn=document.getElementById("resume-search-show-all");if(resumeShowAllBtn){resumeShowAllBtn.addEventListener("click",function(){filterSelection("all")})}var blogSearchInput=document.getElementById("blog-search");if(blogSearchInput){blogSearchInput.addEventListener("input",function(){applyBlogFilterAndSearch()});blogSearchInput.addEventListener("search",function(){applyBlogFilterAndSearch()})}var blogClearBtn=document.getElementById("blog-search-clear");if(blogClearBtn){blogClearBtn.addEventListener("click",function(){if(blogSearchInput){blogSearchInput.value="";blogSearchInput.focus()}applyBlogFilterAndSearch()})}var blogResetBtn=document.getElementById("blog-search-reset");if(blogResetBtn){blogResetBtn.addEventListener("click",function(){if(blogSearchInput)blogSearchInput.value="";currentBlogFilter=".category_all";e(".blog-filters li").removeClass("active");e('.blog-filters a[data-filter=".category_all"]').parent().addClass("active");applyBlogFilterAndSearch()})}var blogShowAllBtn=document.getElementById("blog-search-show-all");if(blogShowAllBtn){blogShowAllBtn.addEventListener("click",function(){currentBlogFilter=".category_all";e(".blog-filters li").removeClass("active");e('.blog-filters a[data-filter=".category_all"]').parent().addClass("active");applyBlogFilterAndSearch()})}try{var savedTheme=localStorage.getItem("psbnmb_theme");applyTheme(savedTheme==="light"?"light":"dark",false)}catch(_err){applyTheme("dark",false)}try{var savedLang=localStorage.getItem("psbnmb_lang");if(savedLang==="en"){applyLanguage("en")}}catch(_err){}filterSelection("all")})}(jQuery);

var currentResumeFilter = "all";

function filterResumeTextSection(sectionEl, query, sf) {
  var hasQuery = String(query || "").trim().length > 0;
  var blocks = sectionEl.querySelectorAll("p, ul");
  var headings = sectionEl.querySelectorAll(".block-title");
  var sectionTitleMatch = false;
  for (var ht = 0; ht < headings.length; ht++) {
    if (hasQuery && sf.matchesSearchText(headings[ht].textContent, query)) {
      sectionTitleMatch = true;
      break;
    }
  }
  var matchCount = 0;

  if (sectionEl.className.indexOf("Sejarah04") > -1) {
    var ol = sectionEl.querySelector("ol");
    var children = ol ? ol.children : [];
    for (var idx = 0; idx < children.length; idx++) {
      var node = children[idx];
      if (node.tagName !== "LI") continue;
      var siblingUl = children[idx + 1] && children[idx + 1].tagName === "UL" ? children[idx + 1] : null;
      var combinedText = node.textContent + (siblingUl ? " " + siblingUl.textContent : "");
      var isMatch = !hasQuery || sectionTitleMatch || sf.matchesSearchText(combinedText, query);
      node.style.display = isMatch ? "" : "none";
      if (siblingUl) siblingUl.style.display = isMatch ? "" : "none";
      if (isMatch) matchCount++;
    }
    return matchCount;
  }

  for (var i = 0; i < blocks.length; i++) {
    var block = blocks[i];
    if (block.closest && block.closest("ol")) continue;
    if (block.tagName === "UL") {
      var listItems = block.querySelectorAll("li");
      var listMatches = 0;
      for (var liIdx = 0; liIdx < listItems.length; liIdx++) {
        var liOk = !hasQuery || sectionTitleMatch || sf.matchesSearchText(listItems[liIdx].textContent, query);
        listItems[liIdx].style.display = liOk ? "" : "none";
        if (liOk) {
          listMatches++;
          matchCount++;
        }
      }
      block.style.display = !hasQuery || listMatches > 0 ? "" : "none";
      continue;
    }
    var ok = !hasQuery || sectionTitleMatch || sf.matchesSearchText(block.textContent, query);
    block.style.display = ok ? "" : "none";
    if (ok) matchCount++;
  }

  for (var h = 0; h < headings.length; h++) {
    headings[h].style.display = !hasQuery || matchCount > 0 ? "" : "none";
  }
  return matchCount;
}

function filterResumeKitabSection(sectionEl, query, sf) {
  var hasQuery = String(query || "").trim().length > 0;
  var cols = sectionEl.querySelectorAll(".col-xs-12");
  var totalMatchCount = 0;

  for (var c = 0; c < cols.length; c++) {
    var col = cols[c];
    var colHasMatch = false;
    var titles = col.querySelectorAll(".block-title");
    for (var t = 0; t < titles.length; t++) {
      var titleBox = titles[t];
      var nextEl = titleBox.nextElementSibling;
      while (nextEl && !nextEl.classList.contains("timeline")) {
        nextEl = nextEl.nextElementSibling;
      }
      if (!nextEl) continue;

      var classHeadingText = titleBox.textContent || "";
      var classMatched = hasQuery && sf.matchesSearchText(classHeadingText, query);
      var timelineItems = nextEl.querySelectorAll(".timeline-item");
      var classItemMatches = 0;

      for (var k = 0; k < timelineItems.length; k++) {
        var item = timelineItems[k];
        var combined = classHeadingText + " " + (item.textContent || "");
        var itemMatch = !hasQuery || classMatched || sf.matchesSearchText(combined, query);
        item.style.display = itemMatch ? "" : "none";
        if (itemMatch) {
          classItemMatches++;
          totalMatchCount++;
        }
      }

      var showGroup = !hasQuery || classItemMatches > 0;
      titleBox.style.display = showGroup ? "" : "none";
      nextEl.style.display = showGroup ? "" : "none";
      if (showGroup) colHasMatch = true;
    }
    col.style.display = !hasQuery || colHasMatch ? "" : "none";
  }

  return totalMatchCount;
}

function applyResumeFilterAndSearch() {
  var sf = window.PsbSiteFeatures || {
    matchesSearchText: function (h, q) {
      var nq = String(q || "").toLowerCase().trim();
      if (!nq) return true;
      return String(h || "").toLowerCase().indexOf(nq) !== -1;
    }
  };
  var input = document.getElementById("resume-search");
  var clearBtn = document.getElementById("resume-search-clear");
  var statusEl = document.getElementById("resume-search-status");
  var emptyEl = document.getElementById("resume-search-empty");
  var showAllBtn = document.getElementById("resume-search-show-all");
  var query = input ? input.value : "";
  var hasQuery = String(query || "").trim().length > 0;
  if (clearBtn) clearBtn.hidden = !hasQuery;

  var sections = document.getElementsByClassName("filterDiv");
  var visibleMatches = 0;
  var totalAllCategoryMatches = 0;

  for (var i = 0; i < sections.length; i++) {
    var sec = sections[i];
    var isKitab = sec.className.indexOf("Sejarah03") > -1;
    var secMatchCount = isKitab
      ? filterResumeKitabSection(sec, query, sf)
      : filterResumeTextSection(sec, query, sf);

    if (secMatchCount > 0) totalAllCategoryMatches += secMatchCount;

    var categoryMatch = currentResumeFilter === "all" || sec.className.indexOf(currentResumeFilter) > -1;
    w3RemoveClass(sec, "show");
    if (categoryMatch && (!hasQuery || secMatchCount > 0)) {
      w3AddClass(sec, "show");
      visibleMatches += secMatchCount;
    }
  }

  var isEn = false;
  try {
    isEn = localStorage.getItem("psbnmb_lang") === "en";
  } catch (_err) {
    isEn = false;
  }
  if (statusEl) {
    if (hasQuery) {
      statusEl.textContent = isEn
        ? ("Found " + visibleMatches + " matching item(s)")
        : ("Ditemukan " + visibleMatches + " bagian yang cocok untuk \"" + query.trim() + "\"");
    } else {
      statusEl.textContent = "";
    }
  }

  if (emptyEl) {
    var isEmpty = hasQuery && visibleMatches === 0;
    emptyEl.hidden = !isEmpty;
    if (showAllBtn) {
      showAllBtn.hidden = !(isEmpty && currentResumeFilter !== "all" && totalAllCategoryMatches > 0);
    }
  }
}

function filterSelection(c, triggerEl) {
  currentResumeFilter = c || "all";
  applyResumeFilterAndSearch();

  var resumeFilters = document.querySelectorAll('section[data-id="resume"] .portfolio-filters li');
  if (resumeFilters.length) {
    for (var j = 0; j < resumeFilters.length; j++) {
      var anchor = resumeFilters[j].querySelector("a");
      var onclickAttr = anchor ? (anchor.getAttribute("onclick") || "") : "";
      if ((triggerEl && anchor === triggerEl) || (!triggerEl && onclickAttr.indexOf("'" + currentResumeFilter + "'") > -1)) {
        resumeFilters[j].classList.add("active");
      } else if (triggerEl || onclickAttr) {
        resumeFilters[j].classList.remove("active");
      }
    }
  }
}

function w3AddClass(element, name) {
  var arr1 = element.className.split(" ");
  var arr2 = name.split(" ");
  for (var i = 0; i < arr2.length; i++) {
    if (arr1.indexOf(arr2[i]) == -1) {
      element.className += " " + arr2[i];
    }
  }
}

function w3RemoveClass(element, name) {
  var arr1 = element.className.split(" ");
  var arr2 = name.split(" ");
  for (var i = 0; i < arr2.length; i++) {
    while (arr1.indexOf(arr2[i]) > -1) {
      arr1.splice(arr1.indexOf(arr2[i]), 1);
    }
  }
  element.className = arr1.join(" ");
}

var btnContainer = document.getElementById("myBtnContainer");
if (btnContainer) {
  var btns = btnContainer.getElementsByClassName("btn");
  for (var i = 0; i < btns.length; i++) {
    btns[i].addEventListener("click", function() {
      var current = btnContainer.getElementsByClassName("active");
      if (current[0]) {
        current[0].className = current[0].className.replace(" active", "");
      }
      this.className += " active";
    });
  }
}
