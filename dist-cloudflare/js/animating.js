var PageTransitions = (function ($) {
  "use strict";

  var $sectionsWrap = $(".animated-sections");
  var menuSelector = "ul.main-menu";
  var activeTransition = null;
  var ajaxEventsBound = false;
  var ANIM_EVENT = "animationend.psbTransition webkitAnimationEnd.psbTransition";

  function getSectionOrder() {
    var order = [];
    $sectionsWrap.find("section.animated-section[data-id]").each(function () {
      var id = $(this).attr("data-id");
      if (id) order.push(id);
    });
    return order;
  }

  function isReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function resolveTransitionPlan(fromId, toId) {
    var order = getSectionOrder();
    var reduced = isReducedMotion();
    if (
      window.PsbSiteFeatures &&
      typeof window.PsbSiteFeatures.resolveSectionTransitionClasses === "function"
    ) {
      return window.PsbSiteFeatures.resolveSectionTransitionClasses(fromId, toId, {
        sectionOrder: order,
        reducedMotion: reduced,
      });
    }
    if (!toId || fromId === toId) {
      return { active: false, direction: "none", inClass: "", outClass: "", durationMs: 0 };
    }
    if (reduced) {
      return {
        active: true,
        direction: "forward",
        inClass: "animated-section-smoothFadeIn animated-section-ontop",
        outClass: "animated-section-smoothFadeOut",
        durationMs: 140,
      };
    }
    var fromIdx = order.indexOf(fromId);
    var toIdx = order.indexOf(toId);
    var backward = fromIdx !== -1 && toIdx !== -1 && toIdx < fromIdx;
    return {
      active: true,
      direction: backward ? "backward" : "forward",
      inClass:
        (backward ? "animated-section-smoothPrevIn" : "animated-section-smoothNextIn") +
        " animated-section-ontop",
      outClass: backward ? "animated-section-smoothPrevOut" : "animated-section-smoothNextOut",
      durationMs: 320,
    };
  }

  function restoreBaseClass($sec, keepActive) {
    if (!$sec || !$sec.length) return;
    var base = $sec.data("originalClassList") || "animated-section";
    $sec.attr("class", keepActive ? base + " section-active" : base);
  }

  function setActiveNav($link) {
    if (!$link || !$link.length) return;
    var el = $link[0];
    if (!el) return;
    $(menuSelector + " a").removeClass("active");
    $(el).addClass("active");
  }

  function getDefaultSectionId() {
    return $sectionsWrap.find("section.animated-section").first().attr("data-id") || "about-me";
  }

  function parseHashTarget(rawHash) {
    var base = String(rawHash || "").split("/")[0];
    return base.replace(/^#/, "").trim();
  }

  function cancelActiveTransition(keepSectionId) {
    if (!activeTransition) return;
    clearTimeout(activeTransition.timerId);
    activeTransition.$in.off(ANIM_EVENT);
    activeTransition.$out.off(ANIM_EVENT);
    $sectionsWrap.find("section.animated-section").each(function () {
      var $sec = $(this);
      var id = $sec.attr("data-id");
      restoreBaseClass($sec, id === keepSectionId);
    });
    activeTransition = null;
  }

  function transitionTo(nextId) {
    if (!nextId) return;
    var $incoming = $sectionsWrap.find('section[data-id="' + nextId + '"]');
    if (!$incoming.length) return;

    var currentId = $sectionsWrap.data("current");
    if (currentId === nextId) return;

    if (activeTransition) {
      cancelActiveTransition(currentId);
    }

    var $outgoing = currentId
      ? $sectionsWrap.find('section[data-id="' + currentId + '"]')
      : $();

    $sectionsWrap.data("current", nextId);

    var plan = resolveTransitionPlan(currentId, nextId);
    if (!plan.active || !$outgoing.length || !Modernizr.cssanimations) {
      $sectionsWrap.find("section.animated-section").each(function () {
        var $sec = $(this);
        restoreBaseClass($sec, $sec.attr("data-id") === nextId);
      });
      $incoming.scrollTop(0);
      if (window.PsbSiteUi && typeof window.PsbSiteUi.relayoutSection === "function") {
        window.PsbSiteUi.relayoutSection(nextId);
      }
      return;
    }

    var outDone = false;
    var inDone = false;
    var finished = false;

    function finishTransition() {
      if (finished) return;
      finished = true;
      clearTimeout(timerId);
      $outgoing.off(ANIM_EVENT);
      $incoming.off(ANIM_EVENT);
      restoreBaseClass($outgoing, false);
      restoreBaseClass($incoming, true);
      if (activeTransition && activeTransition.id === transitionToken) {
        activeTransition = null;
      }
    }

    var timerId = setTimeout(finishTransition, (plan.durationMs || 320) + 80);
    var transitionToken = Date.now() + "-" + Math.random();
    activeTransition = {
      id: transitionToken,
      $in: $incoming,
      $out: $outgoing,
      timerId: timerId,
    };

    $incoming.addClass("section-active");
    $incoming.scrollTop(0);

    if (window.PsbSiteUi && typeof window.PsbSiteUi.relayoutSection === "function") {
      window.PsbSiteUi.relayoutSection(nextId);
    }

    $outgoing
      .addClass("animated-section-animating " + plan.outClass)
      .on(ANIM_EVENT, function (ev) {
        if (ev.target !== $outgoing[0]) return;
        $outgoing.off(ANIM_EVENT);
        outDone = true;
        if (inDone) finishTransition();
      });

    $incoming
      .addClass("animated-section-animating " + plan.inClass)
      .on(ANIM_EVENT, function (ev) {
        if (ev.target !== $incoming[0]) return;
        $incoming.off(ANIM_EVENT);
        inDone = true;
        if (outDone) finishTransition();
      });
  }

  var ajaxHideTimer = null;

  function syncAjaxOverlay() {
    var $overlay = $("#page-ajax-loaded");

    function showOverlay() {
      if (ajaxHideTimer) {
        clearTimeout(ajaxHideTimer);
        ajaxHideTimer = null;
      }
      $overlay.removeClass("animated-section-moveToRight animated-section-moveFromLeft closed");
      if ($overlay[0]) {
        void $overlay[0].offsetWidth;
      }
      if (!isReducedMotion()) {
        $overlay.addClass("animated-section-moveFromLeft");
      }
      $overlay.show();
      $("body").addClass("ajax-page-visible");
    }

    function hideOverlay() {
      if (ajaxHideTimer) {
        clearTimeout(ajaxHideTimer);
        ajaxHideTimer = null;
      }
      $overlay.removeClass("animated-section-moveFromLeft");
      if (!isReducedMotion()) {
        $overlay.addClass("animated-section-moveToRight");
      }
      $overlay.addClass("closed");
      $("body").removeClass("ajax-page-visible");
      ajaxHideTimer = setTimeout(function () {
        ajaxHideTimer = null;
        if ($overlay.hasClass("closed")) {
          $overlay.html("");
          $overlay.hide();
        }
      }, isReducedMotion() ? 60 : 340);
    }

    $(".ajax-page-load").each(function () {
      var href = $(this).attr("href") || "";
      var slug = href.substr(0, href.length - 5);
      if (slug && location.hash === location.hash.split("/")[0] + "/" + slug) {
        showOverlay();
        $overlay.load(href);
        return false;
      }
    });

    if (ajaxEventsBound) return;
    ajaxEventsBound = true;

    $(document)
      .on("click", ".main-menu, #ajax-page-close-button", function (ev) {
        ev.preventDefault();
        hideOverlay();
        location.hash = location.hash.split("/")[0];
      })
      .on("click", ".ajax-page-load", function () {
        var href = $(this).attr("href") || "";
        var targetHash = location.hash.split("/")[0] + "/" + href.substr(0, href.length - 5);
        location.hash = targetHash;
        showOverlay();
        return false;
      });
  }

  function init(options) {
    $sectionsWrap = $(".animated-sections");
    menuSelector = (options && options.menu) || "ul.main-menu";

    $sectionsWrap.find(".animated-section").each(function () {
      var $sec = $(this);
      var clean = String($sec.attr("class") || "animated-section")
        .replace(/\bsection-active\b/g, "")
        .replace(/\s+/g, " ")
        .trim();
      $sec.data("originalClassList", clean || "animated-section");
    });

    var defaultId = getDefaultSectionId();
    var initialId = parseHashTarget(location.hash);
    if (!initialId || !$sectionsWrap.find('section[data-id="' + initialId + '"]').length) {
      initialId = defaultId;
      location.hash = "#" + initialId;
    }

    $sectionsWrap.data("current", initialId);
    $sectionsWrap.find("section.animated-section").each(function () {
      var $sec = $(this);
      restoreBaseClass($sec, $sec.attr("data-id") === initialId);
    });

    var $initialNav = $(menuSelector + ' a[href*="#' + initialId + '"]');
    setActiveNav($initialNav);

    $(".nav-anim").on("click", function (ev) {
      ev.preventDefault();
      var $link = $(this);
      var targetId = parseHashTarget($link.attr("href"));
      setActiveNav($link);
      transitionTo(targetId);
      if (targetId) {
        location.hash = "#" + targetId;
      }
    });

    window.onhashchange = function () {
      if (!location.hash) return;
      var targetId = parseHashTarget(location.hash);
      if (targetId && $sectionsWrap.find('section[data-id="' + targetId + '"]').length) {
        var $nav = $(menuSelector + ' a[href*="#' + targetId + '"]');
        setActiveNav($nav);
        transitionTo(targetId);
      }
      syncAjaxOverlay();
    };

    if (!$("#page-ajax-loaded").length) {
      $("body").append(
        '<div id="page-ajax-loaded" class="page-ajax-loaded animated animated-section-moveFromLeft"></div>'
      );
    }
    syncAjaxOverlay();

    $(".lmpixels-arrow-right").on("click", function () {
      var $li = $(".main-menu a.active").parent("li");
      var $next = $li.next("li").children("a");
      if ($next.length) {
        $next.click();
      } else {
        $(".main-menu li:first-child").children("a").click();
      }
    });

    $(".lmpixels-arrow-left").on("click", function () {
      var $li = $(".main-menu a.active").parent("li");
      var $prev = $li.prev("li").children("a");
      if ($prev.length) {
        $prev.click();
      } else {
        $(".main-menu li:last-child").children("a").click();
      }
    });
  }

  return {
    init: init,
  };
})(jQuery);