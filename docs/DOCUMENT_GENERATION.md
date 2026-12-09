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

## 2. Arsitektur Modular Engine OOXML (`backend/src/modules/documents/docx/`)

Logika pembentuk dokumen dipisah secara modular ke dalam direktori [`docx/`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/docxBuilder.ts) agar tiap formulir mudah dipelihara tanpa menumpuk di satu file besar:

- [`types.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/types.ts): Kontrak `BuildDocxPayload` dan tipe foto tertanam (`EmbeddedDocxPhoto`).
- [`xmlHelpers.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/xmlHelpers.ts): Parser/serializer XML ECMA-376, manipulasi teks paragraf & run (termasuk pembersihan `<w:tab/>` berlebih), penomoran halaman, serta helper spasi sel/paragraf.
- [`imageUtils.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/imageUtils.ts): Deteksi dimensi gambar PNG/JPG/WEBP dan kalkulasi proporsi EMU aman agar foto tidak melampaui lebar kotak Form-5.
- [`textboxHelpers.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/textboxHelpers.ts): Pembantu penyelarasan dan sinkronisasi isi kotak teks ganda (`<mc:Choice>` `wps:txbx` + `<mc:Fallback>` VML `v:textbox`), identifikasi kotak konten berdasarkan heading terdekat (mengabaikan lencana shape `FORM -5`), serta pembuat grid foto **2 kolom x N baris** (`buildPhotoGalleryTables`) yang memadukan foto + keterangan rapi.
- [`sections/form1Identity.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/sections/form1Identity.ts): Pengisian Sampul & Form-1, normalisasi perataan kiri daftar `a.`/`b.`/`2.` (menghilangkan efek `Heading2` rata tengah dan angka yatim `2.`), serta penggantian garis titik sebelum kota/tanggal tanda tangan.
- [`sections/form2Attendance.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/sections/form2Attendance.ts): Form-2 daftar hadir multi-halaman (maksimal 48 tanggal kerja aktif per halaman dimulai dari `pklStartDate`), penyetelan tinggi sel agar blok tanda tangan tidak meluber ke halaman baru, dan menjaga kolom `Paraf` tetap kosong.
- [`sections/form3Recap.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/sections/form3Recap.ts): Pengisian Form-3 rekapitulasi kehadiran (`Hadir`, `Sakit`, `Izin Tertulis`, `Tanpa Keterangan`), menghapus kata ganda `"hari kerja hari kerja"`, memperbaiki ejaan `"Keterangan"`, dan menyisakan catatan dunia kerja untuk instruktur.
- [`sections/form4Journal.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/sections/form4Journal.ts): Form-4 Jurnal Kegiatan PKL (8 baris halaman 1 + halaman lanjutan dengan header biru `#DEEAF6`, pemformatan tab titik dua baris header `Kelas/Semester`, dan spasi baris aman dari luberan tanda tangan).
- [`sections/form5ActivityNote.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/sections/form5ActivityNote.ts): Form-5 Catatan Kegiatan PKL dengan perbaikan ejaan `"Pelaksanaan"` & `"Kerja"` dan penyematan foto lampiran **khusus di dalam kotak `C. Pelaksanaan Kegiatan`**.

Berdasarkan struktur `word/document.xml` pada template resmi (156 elemen anak langsung di bawah `<w:body>`), [`buildOfficialDocx`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/docxBuilder.ts) merakit bagian dokumen sesuai `DocumentType`:

| Tipe Dokumen (`DocumentType`) | Indeks Elemen Template | Cara Pengisian Dinamis |
| :--- | :--- | :--- |
| **`IDENTITY`** (Sampul & Form-1) | `[0]` (Sampul) + `[1..37]` (Form-1) | Mengganti seluruh placeholder `{{...}}`, merapikan perataan kiri & garis titik, dan memperbarui tahun sampul sesuai periode PKL |
| **`ATTENDANCE_FORM`** (Form-2) | `[38..62]` | Mencetak lembar daftar hadir berkapasitas **48 tanggal per halaman** mengikuti `pklStartDate` dan `activeWorkdays`. **Kolom `Paraf` selalu dibiarkan kosong** |
| **`ATTENDANCE_RECAP`** (Form-3) | `[63..86]` | Mengisi tabel rekapitulasi angka `Hadir`, `Sakit`, `Izin Tertulis`, `Tanpa Keterangan`, serta periode tanggal rekap aktual |
| **`DAILY_JOURNAL`** (Form-4) | `[87..93]` (Halaman 1) + `[94..108]` (Halaman Lanjutan & Blok Tanda Tangan) | Kolom diisi kronologis sesuai `JournalEntry.sequenceNumber`. Halaman 1 menampung maksimal 8 baris; baris ke-9+ otomatis ke Halaman Lanjutan |
| **`ACTIVITY_NOTE`** (Form-5) | `[109..130]` (Catatan 1) + `[131..154]` (Catatan ke-2 dst.) | Memetakan isi tepat ke kotak di bawah masing-masing heading (`Nama Kegiatan`, `Agenda Kegiatan`, `Pelaksanaan Kegiatan` beserta foto, dan `Catatan Instruktur`) |
| **`COMPLETE_BUNDLE`** | Seluruh Form 1–5 | Menggabungkan Sampul + Form-1..5 utuh; bila murid belum membuat `ActivityNote` manual, Form-5 disintesis otomatis dari aktivitas berfoto dalam rentang tanggal |

Akhir `<w:body>` dipastikan menutup tepat satu `<w:sectPr>` langsung di level `<w:body>` sesuai spesifikasi **ECMA-376 WordprocessingML** melalui fungsi `finalizeBodySections`.

---

## 3. Penyematan Foto & Sinkronisasi Textbox Form-5 (`Section C`)

Kotak pada Form-5 dalam template Word menggunakan struktur `<mc:AlternateContent>` ganda:
- Cabang Modern Word (`<mc:Choice>` dengan `wps:txbx > w:txbxContent`).
- Cabang Kompatibilitas VML (`<mc:Fallback>` dengan `v:textbox > w:txbxContent`).

Fungsi [`collectForm5SectionBoxes`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/textboxHelpers.ts) mendeteksi kotak konten **relatif terhadap label heading** (sehingga shape lencana `FORM -5` di sudut atas tidak ikut terhitung) dan menyinkronkan baik cabang `wps:txbx` maupun `v:textbox`:
- **Kotak A (`Nama Kegiatan`)**, **Kotak B (`Agenda Kegiatan`)**, dan **Kotak D (`Catatan Instruktur`)**: hanya menerima teks murni (kolom instruktur dikosongkan tanpa teks `"(Jika ada)"`).
- **Kotak C (`Pelaksanaan Kegiatan`)**: memuat uraian pelaksanaan + proses kerja + hasil pekerjaan, lalu menyisipkan foto lampiran (`JPG` / `PNG` / `WEBP`) dalam grid borderless 2 kolom (`word/media/pkl_photo_*.ext` dengan proporsi aman `fitImageEmu` dan relasi `word/_rels/document.xml.rels`).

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
