import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const i18n = require("./i18n-content.js") as {
  translatePlainText: (t: string) => string | null;
  translateRichHtml: (t: string) => string | null;
  translateBookListHtml: (html: string) => string;
};

describe("PsbI18nContent", () => {
  it("translates Profil and Sejarah plain headings, dates, and subject labels cleanly", () => {
    assert.equal(i18n.translatePlainText("1986 M."), "1986 CE");
    assert.equal(i18n.translatePlainText("Profil singkat:"), "Brief Profile:");
    assert.equal(i18n.translatePlainText("Sejarah Berdirinya"), "Founding History");
    assert.equal(i18n.translatePlainText("Kelas 1"), "Grade 1");
    assert.equal(i18n.translatePlainText("Tauhid"), "Theology (Tauhid)");
    assert.equal(i18n.translatePlainText("Majelis Ta’lim"), "Public Religious Study (Majelis Ta'lim)");
    assert.equal(i18n.translatePlainText("Unknown string"), null);
  });

  it("translates Profil and Sejarah rich paragraphs and Fasilitas items with whitespace tolerance", () => {
    const pProfil = i18n.translateRichHtml(
      "  Pesantren ini dibangun dengan semangat dakwah Islam dan kini menjadi pusat pendidikan berbasis agama dan kemandirian. "
    );
    assert.ok(pProfil && pProfil.includes("leading center for religious education"));

    const pVisi = i18n.translateRichHtml(
      "• Visi: Mencetak generasi unggul yang memiliki keseimbangan antara ilmu agama dan ilmu duniawi, serta siap menghadapi tantangan zaman."
    );
    assert.ok(pVisi && pVisi.includes("Vision:"));

    const pSejarah = i18n.translateRichHtml(
      "Pondok Pesantren Nurul Muhibbin Barabai merupakan hasil penggabungan dua pondok pesantren, yaitu Pondok Pesantren Ar Rahman yang didirikan pada tahun 1986 (kemudian berubah nama menjadi Pondok Pesantren Hidayaturrahman) dan Pondok Pesantren Rahmatul Ummah yang didirikan pada tahun 1990. Awalnya, kedua pondok pesantren tersebut mengalami perkembangan yang terhambat."
    );
    assert.ok(pSejarah && pSejarah.includes("Ar-Rahman") && pSejarah.includes("Rahmatul Ummah"));

    const pFasilitas = i18n.translateRichHtml(
      "Santri Alawiyyin/Habaib, anak yatim, dan program Tahfizh tidak dikenakan biaya uang pangkal, iuran bulanan, serta mendapatkan kitab secara gratis untuk tahun pertama."
    );
    assert.ok(pFasilitas && pFasilitas.includes("exempt from admission and monthly tuition fees"));
  });

  it("translates kitab annotations without stripping Arabic titles", () => {
    const input = "I’anatut Thalibin (juz 2) <br> Al-Fawaidul Mukhtarah (separuh awal) <br> Tafsir (sampai surah Al-Baqarah) <br> Buku Tajwid";
    const out = i18n.translateBookListHtml(input);
    assert.ok(out.includes("I’anatut Thalibin (Part 2)"));
    assert.ok(out.includes("Al-Fawaidul Mukhtarah (first half)"));
    assert.ok(out.includes("Tafsir (up to Surah Al-Baqarah)"));
    assert.ok(out.includes("Tajwid Textbook"));
  });
});
