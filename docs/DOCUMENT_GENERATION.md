# Mekanisme Generator Dokumen Resmi (DOCX & PDF) — Jurnal PKL Smart

Sistem ekspor dokumen di [`backend/src/modules/documents/`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/documents.service.ts) menghasilkan dokumen resmi **DOCX** dan **PDF** yang menjaga tata letak, tipografi, tabel biru `#DEEAF6`, kotak teks Form-5, serta struktur buku jurnal PKL SMK dari dokumen acuan resmi.

---

## 1. Sanitasi Template Resmi (`prepare-template.cjs`)

File acuan sekolah [`JURNAL_PKL.docx`](file:///home/archgil/Proyek/jurnal-pkl-smart/JURNAL_PKL.docx) mengandung teks contoh pribadi pada Form-1 dan metadata `docProps/core.xml`. Untuk menjamin tidak ada satu pun data pribadi contoh yang terbawa ke kode atau hasil cetakan aplikasi:

- Skrip [`backend/scripts/prepare-template.cjs`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/scripts/prepare-template.cjs) (`npm run template:prepare`) membuka arsip ZIP `JURNAL_PKL.docx`.
- Menyetel `dc:creator` dan `cp:lastModifiedBy` pada `docProps/core.xml` menjadi `"Jurnal PKL Smart"`.
- Mengganti seluruh isian teks pribadi Form-1 dengan placeholder terstruktur (`{{COMPANY_NAME}}`, `{{STUDENT_FULL_NAME}}`, `{{STUDENT_NISN}}`, `{{CLASS_AND_PROGRAM}}`, `{{SIGN_CITY_DATE}}`, dll.) sembari mempertahankan kontrol SDT (`<w:sdt>`), gambar bingkai pas foto, dan akhir bagian `<w:sectPr>`.
- Menyimpan hasil template bersih ke [`backend/templates/jurnal_pkl_template.docx`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/templates/jurnal_pkl_template.docx).

---

## 2. Struktur Bagian OOXML (`docxBuilder.ts`)

Berdasarkan struktur `word/document.xml` pada template resmi (156 elemen anak langsung di bawah `<w:body>`), [`buildOfficialDocx`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/docxBuilder.ts) merakit bagian dokumen sesuai `DocumentType`:

| Tipe Dokumen (`DocumentType`) | Indeks Elemen Template | Cara Pengisian Dinamis |
| :--- | :--- | :--- |
| **`IDENTITY`** (Sampul & Form-1) | `[0]` (Sampul) + `[1..37]` (Form-1) | Mengganti seluruh placeholder `{{...}}`, menghapus atribut `<w:showingPlcHdr/>` agar teks tampil berwarna standar hitam formal, dan memperbarui tahun sampul sesuai periode PKL |
| **`ATTENDANCE_FORM`** (Form-2) | `[38..62]` | Mencetak lembar daftar hadir berkapasitas **48 tanggal per halaman** (8 kolom tanggal/paraf). Jika rentang hari melebihi 48 tanggal kerja, bagian Form-2 otomatis digandakan per potongan 48 hari (*multi-page continuation*). **Kolom `Paraf` selalu dibiarkan kosong** |
| **`ATTENDANCE_RECAP`** (Form-3) | `[63..86]` | Mengisi tabel rekapitulasi angka `Hadir`, `Sakit`, `Izin Tertulis`, `Tanpa Keterangan`, periode tanggal rekap, dan catatan pembimbing dunia kerja bila tersedia |
| **`DAILY_JOURNAL`** (Form-4) | `[87..93]` (Halaman 1) + `[94..108]` (Halaman Lanjutan & Blok Tanda Tangan) | Kolom diisi kronologis sesuai `JournalEntry.sequenceNumber` (`No`, `Hari / Tanggal`, `Unit Kerja / Pekerjaan`, `Catatan Kegiatan` — dengan kolom 3 memadukan `workUnit — title`). Halaman 1 menampung maksimal 8 baris; baris ke-9 dan seterusnya dipindah otomatis ke Halaman Lanjutan dengan menyalin struktur baris header biru `#DEEAF6` dan baris data standar. Jika entri `<= 8`, blok tanda tangan `[101..108]` ditempel langsung setelah tabel halaman 1 |
| **`ACTIVITY_NOTE`** (Form-5) | `[109..130]` (Catatan 1) + `[131..154]` (Catatan ke-2 dst.) | Setiap catatan kegiatan memetakan kotak teks judul kegiatan, agenda, pelaksanaan & proses kerja + hasil pekerjaan, serta kotak **Catatan Instruktur** |
| **`COMPLETE_BUNDLE`** | Seluruh Form 1–5 | Menggabungkan Sampul + Form-1 + Form-2 + Form-3 + Form-4 + Form-5 ke dalam satu paket `.docx` / `.pdf` utuh |

Akhir `<w:body>` dipastikan menutup tepat satu `<w:sectPr>` langsung di level `<w:body>` sesuai spesifikasi **ECMA-376 WordprocessingML** melalui fungsi `finalizeBodySections`.

---

## 3. Penyematan Foto & Sinkronisasi Textbox Form-5

Kotak pada Form-5 dalam template Word menggunakan struktur `<mc:AlternateContent>` ganda:
- Cabang Modern Word (`<mc:Choice>` dengan `wps:txbx > w:txbxContent`).
- Cabang Kompatibilitas VML (`<mc:Fallback>` dengan `v:textbox > w:txbxContent`).

Fungsi `setTextboxParagraphs` di `docxBuilder.ts` menyinkronkan isi teks pada **keduanya** (`wps:txbx` maupun `v:textbox`) dan pada kotak *Pelaksanaan Kegiatan* turut menyematkan lampiran foto aktivitas (`JPG` / `PNG` / `WEBP`) ke dalam `word/media/pkl_photo_*.ext`, mendaftarkan relasi di `word/_rels/document.xml.rels`, dan menghitung proporsi dimensi EMU aman melalui [`imageUtils.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/imageUtils.ts).

---

## 4. Kebijakan Ketat Tanda Tangan & Paraf

Untuk menjaga keaslian administrasi sekolah dan IDUKA:
- **Tidak pernah** menyisipkan gambar tanda tangan digital palsu, paraf tiruan, atau mencoret kolom tanda tangan fisik.
- Seluruh ruang tanda tangan murid, guru pembimbing, kepala sekolah, maupun kolom **Paraf** di Form-2, Form-3, Form-4, dan Form-5 dibiarkan kosong siap tanda tangan basah/resmi, dengan hanya mencetak label tempat, tahun, atau nama terang profil bila sudah terisi.

---

## 5. Konversi PDF melalui LibreOffice Headless

Saat `format: "PDF"` dipilih pada `/api/v1/documents/generate`, [`convertDocxBufferToPdf`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/pdfConverter.ts):
1. Membuat direktori kerja sementara `/tmp/pkl-pdf-*` dan subdirektori profil LibreOffice terisolasi `lo-profile` (`-env:UserInstallation=file://...`) agar tidak terjadi *file lock conflict* ketika beberapa ekspor PDF berjalan paralel.
2. Menjalankan `soffice --headless --nologo --nofirststartwizard --norestore --convert-to pdf` dengan batas waktu 45 detik dan memvalidasi header `%PDF`.
3. Hanya menggunakan `pdf-lib` fallback apabila binary `soffice` benar-benar tidak terpasang (`ENOENT`), serta selalu menghapus direktori sementara pada blok `finally`.
