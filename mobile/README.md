# Jurnal PKL Smart — Aplikasi Flutter (Mobile & Web)

Aplikasi **Jurnal PKL Smart** versi Flutter dibangun agar setara 1:1 dengan aplikasi web (`v1.3.0`) dengan desain **Matte Obsidian Bento UI**, alur khusus peserta PKL (tanpa fitur AI maupun panel pengawas), panduan spotlight interaktif gelap, serta integrasi penuh ke backend REST API (`/api/v1`) termasuk ekspor dokumen Word (`.docx`) dan `.pdf`.

## Fitur Utama

1. **Pendaftaran 4 Langkah & Jadwal PKL Fleksibel**: Mengisi biodata lengkap Form-1 sejak awal, menentukan hari pertama hadir PKL (`pklStartDate`) di tengah bulan maupun tanggal kapan pun, serta memilih pola hari kerja perusahaan.
2. **Panduan Interaktif Full-Screen Spotlight (6 Langkah)**: Saat pertama kali masuk, layar digelapkan di seluruh area kecuali tombol/bagian yang disorot biru, disertai penjelasan mengambang tanpa kotak penghalang.
3. **Matte Obsidian Bento Dashboard**: Grafik batang ritme aktivitas diagonal-hatch + Cobalt Sky, mini kalender kehadiran, ringkasan status donut chart, meter kelengkapan profil 22-bar, formulir catatan cepat harian + preview Form-4 manual, dan tombol unduh DOCX 1-klik.
4. **Jurnal Harian Auto-Save & Multi-Aktivitas**: Debounce 1.5 detik, penyematan foto bukti, progresif disclosure untuk hasil/catatan tambahan, serta pencarian riwayat.
5. **Kehadiran (Form-2 & Form-3)**, **Kalender PKL**, **Catatan Kegiatan (Form-5 dengan foto Bagian C)**, **Proyek & Template**, dan **Ekspor Dokumen DOCX/PDF**.

## Prasyarat

- Flutter SDK `>= 3.24` (Dart `>= 3.5`)
- Backend **Jurnal PKL Smart** aktif di `http://localhost:3000/api/v1` (atau default HP Android pada Wi-Fi lokal `http://192.168.17.86:3000/api/v1`)

## Menjalankan Secara Lokal

```bash
cd mobile
flutter pub get

# Jalankan analisis statis, unit/widget test, & build Android/Web
flutter analyze --no-fatal-infos
flutter test
flutter build apk --debug
flutter build apk --release --android-skip-build-dependency-validation
flutter build web --release

# Jalankan di Android Emulator / perangkat terhubung
flutter run

# Atau gunakan URL backend khusus (mis. IP LAN untuk HP fisik)
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000/api/v1
```

## Build via Docker (`jurnal-pkl-flutter:3.50.2`) & GitHub Release APK

Jika membangun di lingkungan Docker lokal tanpa SDK Flutter di host, mount direktori `mobile/` ke `/work`:

```bash
cd mobile
docker run --rm -v "$(pwd):/work" -w /work jurnal-pkl-flutter:3.50.2 \
  flutter build apk --release --android-skip-build-dependency-validation
```

Selain build lokal, setiap tag versi `v*` yang didorong ke repositori GitHub [`FooledGil/Jurnalify`](https://github.com/FooledGil/Jurnalify) otomatis menjalankan workflow `.github/workflows/build-apk.yml` untuk mengompilasi Release APK dan melampirkannya ke halaman **GitHub Releases**.

> Pengguna juga dapat mengubah URL Server Backend kapan saja langsung dari tombol **Atur URL Backend API** di halaman Login atau menu **Pengaturan** — akhiran `/api/v1` otomatis dilengkapi dan tersedia tombol **Tes Koneksi** (`/health`) serta **Reset Default**.
