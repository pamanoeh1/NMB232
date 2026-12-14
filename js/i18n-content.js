(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PsbI18nContent = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function normalizeTextKey(str) {
    return String(str || "")
      .replace(/\u00a0/g, " ")
      .replace(/[\u2018\u2019\u02BC`]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  var PLAIN_DICT = {
    // Navigation & Sidebar
    "Profil": "Profile",
    "Sejarah": "History",
    "Galeri": "Gallery",
    "Artikel": "Articles",
    "Kontak": "Contact",
    "Menu Admin": "Admin Menu",
    "Daftar Online": "Register Online",
    "Pondok Pesantren": "Islamic Boarding School",
    "Panti Yatim & Tahfizul Qur'an": "Orphanage & Qur'an Tahfidz Center",
    "Tempat belajar, beribadah, dan mendalami ilmu agama dengan lingkungan yang mendukung pembentukan akhlak mulia dan keberkahan hidup.":
      "A place to learn, worship, and deepen Islamic knowledge in an environment that nurtures noble character and lifelong blessings.",

    // Profil - Fun Facts & Blocks
    "Santri saat ini": "Current Students",
    "Jumlah pengajar": "Teachers",
    "Tahun berdiri": "Established",
    "1986 M.": "1986 CE",
    "Profil singkat:": "Brief Profile:",
    "Sejarah pendirian": "Founding History",
    "Sistem pembelajaran": "Learning System",
    "Visi & misi pesantren": "Vision & Mission",
    "Hasil pembelajaran": "Learning Outcomes",
    "Sebagian Alumni": "Selected Alumni",
    "Alumni tahun 2020": "Class of 2020 Alumni",
    "Alumni tahun 2017": "Class of 2017 Alumni",
    "Pimpian PP.": "Pesantren Leadership",

    // Sejarah Page Titles & Filters
    "Sejarah dan program": "History & Programs",
    "Sejarah Berdiri": "Founding History",
    "Sejarah Berdirinya": "Founding History",
    "Kegiatan Pendidikan": "Educational Activities",
    "Materi Pendidikan": "Curriculum & Subjects",
    "Nama Kitab": "Classical Books",
    "Fasilitas": "Facilities",

    // Classes (Sejarah03)
    "Kelas 1": "Grade 1",
    "Kelas 2": "Grade 2",
    "Kelas 3": "Grade 3",
    "Kelas 4": "Grade 4",
    "Kelas 5": "Grade 5",
    "Kelas 6": "Grade 6",

    // Classical Subject Names (Sejarah03)
    "Tauhid": "Theology (Tauhid)",
    "Fiqh": "Jurisprudence (Fiqh)",
    "Akhlaq": "Character & Ethics (Akhlaq)",
    "Shoraf": "Arabic Morphology (Shoraf)",
    "Nahwu": "Arabic Grammar (Nahwu)",
    "Tajwid": "Qur'anic Recitation (Tajwid)",
    "Hadist": "Prophetic Tradition (Hadith)",
    "Hadits": "Prophetic Tradition (Hadith)",
    "Tarikh": "Islamic History (Tarikh)",
    "Tafsir": "Qur'anic Exegesis (Tafsir)",
    "Ushul Tafsir": "Principles of Tafsir",
    "Ushul Hadist": "Principles of Hadith",
    "Ushul Fiqh": "Principles of Jurisprudence",
    "Faraidl": "Inheritance Law (Faraidh)",
    "Arudl": "Arabic Prosody (Arudh)",
    "Mantiq": "Islamic Logic (Mantiq)",
    "Balaghah": "Arabic Rhetoric (Balaghah)",

    // Fasilitas Categories (Sejarah04)
    "Pendidikan Keagamaan": "Religious Education",
    "Majelis Ta’lim": "Public Religious Study (Majelis Ta'lim)",
    "Majelis Ta'lim": "Public Religious Study (Majelis Ta'lim)",
    "Fasilitas Pendukung": "Supporting Facilities",
    "Kebijakan Khusus": "Special Tuition Policy",

    // Search Empty-State UI
    "Tidak ditemukan kitab atau informasi yang cocok dengan pencarian Anda.":
      "No books or information matched your search.",
    "Tidak ditemukan artikel yang cocok dengan pencarian Anda.":
      "No articles matched your search.",
    "Cari di Semua Kategori": "Search All Categories",
    "Atur Ulang Pencarian": "Reset Search",

    // Galeri, Artikel & Kontak Headers / Filters
    "Kumpulan Foto & Video": "Photo & Video Collection",
    "Biografi": "Biography",
    "Kegiatan": "Activities",
    "Bangunan": "Facilities",
    "Seputar Pondok Pesantren": "Around the Pesantren",
    "Berita": "News",
    "Catatan": "Notes",
    "yang bisa dihubungi": "Get in touch",
    "All": "All",

    // Standalone Post & Rapot Pages
    "PENGISIAN NILAI RAPOT": "REPORT CARD GRADE ENTRY",
    "Rapot": "Report Cards",
    "Ulangan": "Exams",
    "Hari Santri": "Santri Day",
    "Ustadz & Ustadzah": "Teachers",
    "Majelis": "Religious Assembly",
    "Pelaksanaan ANBK di Pondok Pesantren Tahun 2024": "2024 Computer-Based National Assessment (ANBK) at the Pesantren",
    "Hari Santri 2024: Menyambung Juang Merengkuh Masa Depan": "National Santri Day 2024: Continuing the Struggle to Embrace the Future",
    "Ulangan Semester di Pondok Pesantren: Momen Evaluasi dan Refleksi": "Semester Exams at the Pesantren: A Moment of Evaluation and Reflection",
    "Keutamaan Niat dan Etika dalam Bekerja: Catatan Pengajian KH. Muhammad Bakhiet Al-Banjari": "The Virtue of Intention and Ethics in Work: Study Notes of KH. Muhammad Bakhiet Al-Banjari"
  };

  var RICH_HTML_DICT = {
    // Profil - Sejarah pendirian
    "Pondok Pesantren Nurul Muhibbin Barabai didirikan pada tahun 1994 dan merupakan gabungan dari dua buah Pondok Pesantren yaitu Pondok Pesantren Hidayaturrahman yang didirikan pada tahun 1986 dan Pondok Pesantren Rahmatul Ummah yang didirikan pada tahun 1990, bertujuan membentuk generasi muda yang berakhlak mulia, berilmu, dan bermanfaat bagi masyarakat.":
      "Pondok Pesantren <strong>Nurul Muhibbin Barabai</strong> was established in 1994 through the merger of two Islamic boarding schools: <strong>Hidayaturrahman</strong> (founded in 1986) and <strong>Rahmatul Ummah</strong> (founded in 1990), with the mission of nurturing a young generation of noble character, sound knowledge, and service to society.",
    "Pesantren ini dibangun dengan semangat dakwah Islam dan kini menjadi pusat pendidikan berbasis agama dan kemandirian.":
      "Built on the spirit of Islamic da'wah, the pesantren has grown into a leading center for religious education and self-reliance.",

    // Profil - Sistem pembelajaran
    "Pondok Pesantren Nurul Muhibbin Barabai menerapkan sistem pendidikan salafiyah dengan fokus pada pembelajaran keagamaan menggunakan kitab kuning.":
      "Pondok Pesantren <strong>Nurul Muhibbin Barabai</strong> implements a traditional <em>salafiyah</em> education system focused on classical Islamic scholarship through <em>kitab kuning</em> (classical Arabic texts).",
    "Santri di Pondok Pesantren Nurul Muhibbin Putra belajar selama 6 tahun, ditambah 2 tahun di Kelas Takhassus untuk memperdalam kitab kuning, sementara di Pondok Pesantren Nurul Muhibbin Putri belajar selama 5 tahun dengan tambahan 1 tahun di Kelas Takhassus.":
      "Male students at <strong>Nurul Muhibbin Putera</strong> study for 6 years followed by 2 years in the Takhassus specialization program to deepen their mastery of classical texts, while female students at <strong>Nurul Muhibbin Puteri</strong> study for 5 years plus 1 year of Takhassus.",
    "Materi yang diajarkan meliputi Tauhid, Fiqh, Akhlaq, Tafsir, Hadist, dan ilmu-ilmu keagamaan lainnya, dengan perbedaan materi dan kitab di setiap tingkatan. Selain itu, pesantren juga membuka Program Pendidikan Kesetaraan untuk memudahkan santri melanjutkan ke perguruan tinggi.":
      "Subjects include Theology (Tauhid), Jurisprudence (Fiqh), Ethics (Akhlaq), Qur'anic Exegesis (Tafsir), Hadith, and related Islamic sciences, tailored by grade level. In addition, the pesantren offers an accredited Equivalency Education Program (PKPPS) to support students pursuing higher education.",

    // Profil - Visi & misi pesantren
    "• Visi: Mencetak generasi unggul yang memiliki keseimbangan antara ilmu agama dan ilmu duniawi, serta siap menghadapi tantangan zaman.":
      "<strong>• Vision:</strong> <br>To cultivate an outstanding generation that balances religious scholarship with practical worldly knowledge and is ready to face modern challenges.",
    "• Misi:":
      "<strong>• Mission:</strong>",
    "Menyediakan pendidikan yang terintegrasi dengan nilai-nilai Islam.":
      "Provide holistic education rooted in Islamic values.",
    "Melatih santri untuk memiliki keterampilan hidup yang mandiri.":
      "Equip students with practical life skills for self-reliance.",
    "Membentuk karakter santri yang berlandaskan keimanan dan ketakwaan.":
      "Shape student character grounded in faith (<em>iman</em>) and piety (<em>taqwa</em>).",

    // Profil - Hasil pembelajaran
    "Lulusan Pondok Pesantren Nurul Muhibbin Barabai diharapkan menjadi generasi Islami yang kompeten, berkarakter, dan mandiri.":
      "Graduates of Pondok Pesantren <strong>Nurul Muhibbin Barabai</strong> are prepared to become competent, principled, and self-reliant Muslims.",
    "Mereka dibekali pemahaman agama yang mendalam, keterampilan komunikasi, serta keahlian praktis yang mendukung kemandirian dalam kehidupan sehari-hari. Selain itu, mereka juga dipersiapkan untuk berkontribusi aktif di masyarakat, baik sebagai pendakwah, wirausahawan, maupun profesional di berbagai bidang.":
      "They receive deep religious grounding, strong communication skills, and practical competencies for independent living, enabling them to serve society as preachers, entrepreneurs, educators, or professionals across diverse fields.",
    "Melalui pendidikan berbasis nilai-nilai Islam yang terintegrasi dengan penguasaan teknologi modern, pesantren mencetak individu yang memiliki kecerdasan intelektual, spiritual, dan emosional, serta siap bersaing di tingkat global.":
      "Through Islamic value-based education integrated with modern technological literacy, the pesantren develops well-rounded individuals with intellectual, spiritual, and emotional maturity ready to compete globally.",

    // Sejarah01 - Sejarah Berdirinya (8 paragraphs)
    "Pondok Pesantren Nurul Muhibbin Barabai merupakan hasil penggabungan dua pondok pesantren, yaitu Pondok Pesantren Ar Rahman yang didirikan pada tahun 1986 (kemudian berubah nama menjadi Pondok Pesantren Hidayaturrahman) dan Pondok Pesantren Rahmatul Ummah yang didirikan pada tahun 1990. Awalnya, kedua pondok pesantren tersebut mengalami perkembangan yang terhambat.":
      "Pondok Pesantren <strong>Nurul Muhibbin Barabai</strong> was formed by uniting two earlier Islamic boarding schools: <strong>Ar-Rahman</strong>, founded in <strong>1986</strong> <em>(later renamed Hidayaturrahman)</em>, and <strong>Rahmatul Ummah</strong>, founded in <strong>1990</strong>. Initially, both institutions faced slow early growth.",
    "Melihat belum adanya lembaga pendidikan serupa pondok pesantren yang mampu memenuhi kebutuhan masyarakat Barabai, pada tahun 1994, para penggagas memutuskan untuk mendirikan sebuah pondok pesantren baru dengan menggabungkan kedua pondok pesantren tersebut. Lembaga baru ini diberi nama Pondok Pesantren Nurul Muhibbin.":
      "Recognizing the pressing need for a pesantren capable of serving the wider Barabai community, the founders decided in <strong>1994</strong> to merge both schools into a single renewed institution named Pondok Pesantren <strong>Nurul Muhibbin</strong>.",
    "Pendirian Pondok Pesantren Nurul Muhibbin tidak terlepas dari doa restu para guru agama, tokoh masyarakat, serta dukungan seorang dermawan yang mewakafkan sebidang tanah beserta bangunannya. Fasilitas awal yang disediakan meliputi sebuah bangunan dua lantai, musholla, dan sebuah rumah. Sebelum resmi berdiri, lokasi tersebut telah digunakan untuk kegiatan pengajian umum yang bertempat di Kompleks Pondok Pesantren Hidayaturrahman.":
      "The establishment of Pondok Pesantren <strong>Nurul Muhibbin</strong> was made possible through the blessings of respected religious scholars, community leaders, and a generous benefactor who endowed a plot of land and buildings—a two-story hall, a prayer house (<em>mushalla</em>), and a residence—at the former <strong>Hidayaturrahman</strong> complex where public study sessions had already begun.",
    "Antusiasme masyarakat terhadap pengajian umum ini sangat besar, sehingga jumlah jamaah yang hadir mencapai ribuan. Karena kapasitas Kompleks Hidayaturrahman tidak lagi memadai, pengajian dipindahkan ke Kompleks Pondok Pesantren Rahmatul Ummah yang memiliki area lebih luas. Sejak saat itu, penggabungan kedua pondok pesantren resmi dinamai Pondok Pesantren dan Majelis Ta’lim Nurul Muhibbin.":
      "Community enthusiasm grew rapidly, drawing thousands of attendees to public gatherings. When the <strong>Hidayaturrahman</strong> site could no longer accommodate the crowd, sessions moved to the larger <strong>Rahmatul Ummah</strong> campus, and the unified institution was formally named <strong>Pondok Pesantren dan Majelis Ta'lim Nurul Muhibbin</strong>.",
    "Pada awal pendiriannya pada tahun 1994, Pondok Pesantren Nurul Muhibbin hanya menerima santri putra. Namun, atas desakan masyarakat yang ingin putri-putri mereka juga mendapatkan kesempatan belajar kitab kuning seperti santri putra, pada tahun 1998 dibuka pengajian khusus untuk santri putri. Kompleks putra bertempat di bekas lokasi Pondok Pesantren Rahmatul Ummah, sementara kompleks putri menggunakan bekas lokasi Pondok Pesantren Hidayaturrahman.":
      "When founded in <strong>1994</strong>, <strong>Nurul Muhibbin</strong> initially enrolled only male students. Responding to strong requests from families seeking the same classical curriculum for their daughters, a dedicated female division was opened in <strong>1998</strong>—with the male campus at the former <strong>Rahmatul Ummah</strong> site and the female campus at the former <strong>Hidayaturrahman</strong> complex.",
    "Selain mendidik santri, Pondok Pesantren Nurul Muhibbin juga menjalankan kegiatan sosial dengan menampung anak-anak yatim piatu dan terlantar melalui Panti Yatim Nurul Muhibbin. Panti ini berlokasi di dalam kompleks pesantren dan menjadi bagian integral dari kegiatannya.":
      "Beyond formal instruction, Pondok Pesantren <strong>Nurul Muhibbin</strong> also fulfills a social mission by caring for orphans and underprivileged children through the <strong>Nurul Muhibbin Orphanage</strong> integrated within the campus.",
    "Seiring meningkatnya minat masyarakat, terutama untuk mendaftarkan santri putri, daya tampung Pondok Pesantren menjadi tidak memadai. Oleh karena itu, pada tahun 2002, dimulai pembangunan lokasi baru yang tidak jauh dari kompleks utama. Pada tahun 2007, kompleks baru ini resmi digunakan oleh santri putri. Lokasi lama kemudian digunakan untuk Panti Yatim dan program Tahfidz Al-Qur'an yang baru dibuka pada tahun tersebut.":
      "As enrollment continued to rise—especially among female students—construction began in <strong>2002</strong> on a new campus nearby. Opened in <strong>2007</strong> for female students, the expansion allowed the original site to house the Orphanage and a newly launched Qur'an Memorization (Tahfidz) program.",
    "Kini, Pondok Pesantren Nurul Muhibbin terus berkembang. Selain lokasi utama di Barabai, pesantren ini memiliki beberapa cabang di Kabupaten Hulu Sungai Tengah dan Kabupaten Balangan, Kalimantan Selatan. Cabang-cabang lain juga telah didirikan di luar daerah, seperti di Provinsi Kalimantan Timur dan Provinsi Kepulauan Bangka Belitung.":
      "Today, Pondok Pesantren <strong>Nurul Muhibbin</strong> continues to expand. Alongside its main Barabai campuses, it operates branches across Hulu Sungai Tengah and Balangan in South Kalimantan, as well as regional branches in East Kalimantan and Bangka Belitung.",

    // Sejarah02 - Kegiatan & Materi Pendidikan
    "Kegiatan pendidikan di Pondok Pesantren Nurul Muhibbin berfokus pada pendidikan keagamaan dengan menerapkan sistem salafiyah. Model ini menekankan pada pemahaman mendalam (Tafaqquh Fiddien) melalui kajian kitab-kitab klasik atau kitab kuning.":
      "Educational life at Pondok Pesantren <strong>Nurul Muhibbin</strong> centers on classical Islamic instruction under the <em>salafiyah</em> tradition, emphasizing deep religious understanding (<em>Tafaqquh Fiddien</em>) through the study of classical Arabic texts (<em>kitab kuning</em>).",
    "Materi yang diajarkan meliputi berbagai disiplin ilmu keagamaan, di antaranya:":
      "The curriculum spans foundational Islamic disciplines, including:",
    "Akidah dan Syariah: Tauhid, Fiqh, Akhlaq":
      "<strong>Creed & Islamic Law:</strong> Theology (Tauhid), Jurisprudence (Fiqh), Ethics (Akhlaq)",
    "Kajian Al-Qur'an dan Hadis: Tafsir, Hadis, Ushul Tafsir, Ushul Hadis":
      "<strong>Qur'an & Hadith Studies:</strong> Exegesis (Tafsir), Hadith, Principles of Tafsir, Principles of Hadith",
    "Ilmu Keislaman Lainnya: Tarikh, Ushul Fiqh, Faraidl":
      "<strong>Additional Islamic Sciences:</strong> Islamic History (Tarikh), Legal Theory (Ushul Fiqh), Inheritance Law (Faraidh)",
    "Bahasa Arab: Nahwu, Shoraf, Balaghah":
      "<strong>Arabic Language:</strong> Grammar (Nahwu), Morphology (Shoraf), Rhetoric (Balaghah)",
    "Ilmu Logika dan Sastra: Mantiq, Arudh":
      "<strong>Logic & Literature:</strong> Classical Logic (Mantiq), Arabic Prosody (Arudh)",
    "Setiap tingkat pendidikan memiliki kurikulum dan kitab yang berbeda, disesuaikan dengan kebutuhan pembelajaran di masing-masing jenjang.":
      "Each grade follows a structured progression of subjects and classical textbooks suited to the students' level of mastery.",
    "Adapun rincian materi dan kitab yang digunakan pada masing-masing kelas adalah sebagai berikut:":
      "Detailed subjects and textbooks taught across Grades 1 through 6 are listed below:",

    // Sejarah04 - Fasilitas
    "Menyajikan pembelajaran kitab-kitab kuning karya para ulama terkemuka yang bermazhabkan Ahlus Sunnah Wal Jama'ah.":
      "Provides classical <em>kitab kuning</em> instruction authored by renowned scholars of the <strong>Ahlus Sunnah Wal Jama'ah</strong> tradition.",
    "Santri dapat mengikuti program pendidikan kesetaraan tingkat Wustha (MTs) dan Ulya (MA).":
      "Students may enroll in accredited equivalency education programs at the <strong>Wustha (Junior Secondary / MTs)</strong> and <strong>Ulya (Senior Secondary / MA)</strong> levels.",
    "Dibekali pemahaman mendalam mengenai Mazahibul Arba’ah (empat mazhab utama dalam Islam).":
      "Equips students with thorough grounding in the <strong>Mazahibul Arba'ah</strong> <i>(the four major schools of Islamic jurisprudence)</i>.",
    "Mendapatkan sanad kitab, ijazah, dan surat tanda tamat belajar sebagai pengakuan atas kelulusan.":
      "Graduates receive authentic text transmission chains (<em>sanad kitab</em>), certificates (<em>ijazah</em>), and official completion diplomas.",
    "Santri dapat mengikuti pengajian Majelis Ta’lim untuk memperdalam pemahaman agama sekaligus memperluas wawasan keislaman.":
      "Students can attend public <em>Majelis Ta'lim</em> study circles to deepen their devotion and broaden their Islamic insight.",
    "Kantin: Menyediakan kebutuhan sehari-hari santri.":
      "<strong>Canteen</strong>: Supplies daily necessities and refreshments for students.",
    "Telepon: Santri dapat menghubungi orang tua jika diperlukan.":
      "<strong>Telephone Service</strong>: Enables students to stay in touch with parents and guardians when needed.",
    "Klinik Kesehatan: Memberikan pelayanan pertolongan pertama dan obat-obatan ringan bagi santri.":
      "<strong>Health Clinic</strong>: Provides first aid, health monitoring, and basic medical care for students.",
    "Santri Alawiyyin/Habaib, anak yatim, dan program Tahfizh tidak dikenakan biaya uang pangkal, iuran bulanan, serta mendapatkan kitab secara gratis untuk tahun pertama.":
      "Alawiyyin/Habaib students, orphans, and Qur'an Tahfidz students are exempt from admission and monthly tuition fees and receive their first-year textbooks free of charge."
  };

  var NORMALIZED_PLAIN = {};
  Object.keys(PLAIN_DICT).forEach(function (k) {
    NORMALIZED_PLAIN[normalizeTextKey(k)] = PLAIN_DICT[k];
  });

  var NORMALIZED_HTML = {};
  Object.keys(RICH_HTML_DICT).forEach(function (k) {
    NORMALIZED_HTML[normalizeTextKey(k)] = RICH_HTML_DICT[k];
  });

  function translatePlainText(text) {
    var key = normalizeTextKey(text);
    return NORMALIZED_PLAIN[key] || null;
  }

  function translateRichHtml(text) {
    var key = normalizeTextKey(text);
    return NORMALIZED_HTML[key] || null;
  }

  function translateBookListHtml(html) {
    return String(html || "")
      .replace(/\bBuku Tajwid\b/g, "Tajwid Textbook")
      .replace(/\(separuh awal\)/gi, "(first half)")
      .replace(/\(separuh akhir\)/gi, "(second half)")
      .replace(/\(sampai surah ([^)]+)\)/gi, "(up to Surah $1)")
      .replace(/\(\s*juz\s+([0-9]+\s*,\s*[0-9]+)\s*\)/gi, "(Parts $1)")
      .replace(/\(\s*juz\s+([0-9]+)\s*\)/gi, "(Part $1)");
  }

  return {
    normalizeTextKey: normalizeTextKey,
    PLAIN_DICT: PLAIN_DICT,
    RICH_HTML_DICT: RICH_HTML_DICT,
    translatePlainText: translatePlainText,
    translateRichHtml: translateRichHtml,
    translateBookListHtml: translateBookListHtml,
  };
});
