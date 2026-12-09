!function(e){"use strict";function a(){var a=e(".portfolio-grid");if(a.length){a.isotope({layoutMode:"masonry",itemSelector:"figure"});var t=e('section[data-id="portfolio"] .portfolio-filters');if(!t.length)t=e(".portfolio-content .portfolio-filters");var o=t.find("a.filter");o.on("click",function(ev){ev.preventDefault();var t=e(this);if(t.parent().hasClass("active"))return!1;o.parent().removeClass("active"),t.parent().addClass("active");var i=t.attr("data-filter");return a.isotope({filter:i}),!1})}}function t(){var a=e(window).width(),t=e("#site_header");1025>a?(t.addClass("mobile-menu-hide"),e(".menu-toggle").removeClass("open"),setTimeout(function(){t.addClass("animate")},500)):t.removeClass("animate")}function applyLanguage(lang){var dict={
"Profil":"Profile","Sejarah":"History","Galeri":"Gallery","Artikel":"Articles","Kontak":"Contact",
"Menu Admin":"Admin Menu","Daftar Online":"Register Online",
"Pondok Pesantren":"Islamic Boarding School",
"Panti Yatim & Tahfizul Qur'an":"Orphanage & Qur'an Tahfidz Center",
"Tempat belajar, beribadah, dan mendalami ilmu agama dengan lingkungan yang mendukung pembentukan akhlak mulia dan keberkahan hidup.":"A place to learn, worship, and deepen Islamic knowledge in an environment that nurtures noble character and lifelong blessings.",
"Santri saat ini":"Current Students","Jumlah pengajar":"Teachers","Tahun berdiri":"Established",
"Profil singkat:":"Brief Profile:","Sejarah pendirian":"Founding History","Sistem pembelajaran":"Learning System",
"Visi & misi pesantren":"Vision & Mission","Hasil pembelajaran":"Learning Outcomes","Sebagian Alumni":"Selected Alumni",
"Sejarah dan program":"History & Programs","Sejarah Berdiri":"Founding History","Kegiatan Pendidikan":"Educational Activities",
"Nama Kitab":"Classical Books","Fasilitas":"Facilities","Kumpulan Foto & Video":"Photo & Video Collection",
"Biografi":"Biography","Kegiatan":"Activities","Bangunan":"Facilities",
"Seputar Pondok Pesantren":"Around the Pesantren","Berita":"News","Catatan":"Notes",
"yang bisa dihubungi":"Get in touch","All":"All"
};var targets=e(".main-menu .link-text, .header-titles h4, .header-buttons .btn, .home-text .owl-carousel h4, .home-text > p, .home-buttons .btn, .fun-fact h4, .block-title h3, .info-block-w-icon .ci-text h4, .page-title h2, .page-title h4, .grid-filters a.filter");targets.each(function(){var el=e(this);if(typeof el.attr("data-orig-id-text")==="undefined"){el.attr("data-orig-id-text",el.text())}var orig=el.attr("data-orig-id-text").trim();if(lang==="en"){var translated=dict[orig];if(translated){el.text(translated)}}else{el.text(el.attr("data-orig-id-text"))}});e(".header-lng a").removeClass("active");e(".header-lng a").each(function(){if(e(this).text().trim().toLowerCase()===lang){e(this).addClass("active")}});try{localStorage.setItem("psbnmb_lang",lang)}catch(_err){}}e(function(){var f=e("#contact_form");if(f.length&&typeof f.validator==="function"){f.validator(),f.on("submit",function(a){if(!a.isDefaultPrevented()){var t="contact_form/contact_form.php";return e.ajax({type:"POST",url:t,data:e(this).serialize(),success:function(a){var t="alert-"+a.type,o=a.message,i='<div class="alert '+t+' alert-dismissable"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>'+o+"</div>";t&&o&&(e("#contact_form").find(".messages").html(i),e("#contact_form")[0].reset())}}),!1}})}}),e(window).on("load",function(){e(".preloader").fadeOut(800,"linear");var a=e(".animated-sections");a[0]&&typeof PageTransitions!=="undefined"&&PageTransitions.init({menu:"ul.main-menu"})}).on("resize",function(){t()}),e(document).ready(function(){var o=20,i=o/e(document).height(),n=o/e(document).width();e("body").on("mousemove",function(a){var t=a.pageX-e(document).width()/2,o=a.pageY-e(document).height()/2,s=n*t*-1,m=i*o*-1,c=e(".lm-animated-bg");c.addClass("transition"),c.css({"background-position":"calc( 50% + "+s+"px ) calc( 50% + "+m+"px )"}),setTimeout(function(){c.removeClass("transition")},300)}),e(".menu-toggle").on("click",function(){e("#site_header").addClass("animate"),e("#site_header").toggleClass("mobile-menu-hide"),e(".menu-toggle").toggleClass("open")}),e(".main-menu").on("click","a",function(){t()}),e(".sidebar-toggle").on("click",function(){e("#blog-sidebar").toggleClass("open")});var s=e(".portfolio-grid");s.length&&s.imagesLoaded(function(){a(this)});var m=e(".blog-masonry");if(m.length&&m.imagesLoaded(function(){m.isotope({layoutMode:"masonry",itemSelector:".item"});var a=e(".blog-filters"),t=a.find("a.filter");t.on("click",function(ev){ev.preventDefault();var a=e(this);if(a.parent().hasClass("active"))return!1;t.parent().removeClass("active"),a.parent().addClass("active");var o=a.attr("data-filter");return m.isotope({filter:o}),!1})}),e(".text-rotation").length&&e(".text-rotation").owlCarousel({loop:!0,dots:!1,nav:!1,margin:0,items:1,autoplay:!0,autoplayHoverPause:!1,autoplayTimeout:3000,animateOut:"animated-section-scaleDown",animateIn:"animated-section-scaleUp"}),e(".testimonials.owl-carousel").length&&e(".testimonials.owl-carousel").owlCarousel({nav:!0,items:3,loop:!0,navText:!1,autoHeight:!0,margin:25,responsive:{0:{items:1},480:{items:1},768:{items:2},1200:{items:2}}}),e(".clients.owl-carousel").length&&e(".clients.owl-carousel").imagesLoaded(function(){e(".clients.owl-carousel").owlCarousel({loop:!0,dots:!1,nav:!1,margin:0,items:2,autoplay:!0,autoplayHoverPause:!1,autoplayTimeout:3800,animateOut:"animated-section-scaleDown",animateIn:"animated-section-scaleUp"})}),e(".form-control").val("").on("focusin",function(){e(this).parent(".form-group").addClass("form-group-focus")}).on("focusout",function(){0===e(this).val().length&&e(this).parent(".form-group").removeClass("form-group-focus")}),e("body").magnificPopup({delegate:"a.lightbox",type:"image",removalDelay:300,mainClass:"mfp-fade",image:{titleSrc:"title",gallery:{enabled:!0}},iframe:{markup:'<div class="mfp-iframe-scaler"><div class="mfp-close"></div><iframe class="mfp-iframe" frameborder="0" allowfullscreen></iframe><div class="mfp-title mfp-bottom-iframe-title"></div></div>',patterns:{youtube:{index:"youtube.com/",id:function(url){var match=url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?#]+)/);if(match&&url.indexOf("/embed/")===-1){return"https://www.youtube.com/embed/"+match[1]+"?autoplay=1"}return url.indexOf("?")>-1?url+"&autoplay=1":url+"?autoplay=1"},src:"%id%"},vimeo:{index:"vimeo.com/",id:"/",src:"//player.vimeo.com/video/%id%?autoplay=1"},gmaps:{index:"//maps.google.",src:"%id%&output=embed"}},srcAction:"iframe_src"},callbacks:{markupParse:function(e,a,t){a.title=t.el.attr("title")}}}),e(".lmpixels-map")[0]){var c="Pondok Pesantren Nurul Muhibbin Jl. M. Ramli",q=encodeURIComponent(c),r="https://maps.google.com/maps?q="+q+"&t=m&z=16&iwloc=near&output=embed";e(".lmpixels-map iframe").attr("src",r)}e(".messages").on("click",".close",function(){e(this).parent().remove()});e('section[data-id="resume"] .portfolio-filters a.filter').on("click",function(ev){ev.preventDefault();var li=e(this).parent("li");e('section[data-id="resume"] .portfolio-filters li').removeClass("active"),li.addClass("active")});e(".header-lng a").on("click",function(ev){ev.preventDefault();var lang=e(this).text().trim().toLowerCase();applyLanguage(lang==="en"?"en":"id")});try{var savedLang=localStorage.getItem("psbnmb_lang");if(savedLang==="en"){applyLanguage("en")}}catch(_err){}filterSelection("all")})}(jQuery);

function filterSelection(c, triggerEl) {
  var x = document.getElementsByClassName("filterDiv");
  var key = c === "all" ? "" : c;
  for (var i = 0; i < x.length; i++) {
    w3RemoveClass(x[i], "show");
    if (!key || x[i].className.indexOf(key) > -1) w3AddClass(x[i], "show");
  }
  var resumeFilters = document.querySelectorAll('section[data-id="resume"] .portfolio-filters li');
  if (resumeFilters.length) {
    for (var j = 0; j < resumeFilters.length; j++) {
      var anchor = resumeFilters[j].querySelector("a");
      var onclickAttr = anchor ? (anchor.getAttribute("onclick") || "") : "";
      if ((triggerEl && anchor === triggerEl) || (!triggerEl && onclickAttr.indexOf("'" + c + "'") > -1)) {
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
