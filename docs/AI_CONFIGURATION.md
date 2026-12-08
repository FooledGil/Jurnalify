# Konfigurasi AI & Prinsip Anti-Halusinasi — Jurnal PKL Smart

Layanan AI pada [`backend/src/modules/ai/`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/ai/ai.service.ts) dirancang untuk memoles catatan kerja harian murid yang sering kali singkat atau informal menjadi draf jurnal PKL berbahasa Indonesia baku **tanpa mengarang informasi apa pun yang tidak pernah dilakukan murid**.

---

## Pemilihan Penyedia AI (`AI_PROVIDER`)

Pada `backend/.env`, perilaku penyedia dikendalikan oleh `AI_PROVIDER` dan diselesaikan oleh fungsi [`resolvePrimaryAiProvider`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/ai/ai.service.ts#L21-L35):

| Nilai `AI_PROVIDER` | Urutan Prioritas Penyedia | Catatan Penggunaan |
| :--- | :--- | :--- |
| `auto` *(Default)* | 1. **Gemini** (jika `GEMINI_API_KEY` terisi)<br>2. **OpenAI-Compatible** (jika `OPENAI_API_KEY` terisi)<br>3. **Deterministic Indonesian NLP** | Paling disarankan. Jika penyedia eksternal timeout/galat, otomatis jatuh aman ke pemroses lokal (*graceful fallback*) dan menandai `used_fallback: true` |
| `gemini` | Google Gemini REST API (`GEMINI_MODEL`, default `gemini-2.5-flash`) | Membutuhkan `GEMINI_API_KEY` |
| `openai` | Endpoint kompatibel OpenAI (`OPENAI_BASE_URL` + `OPENAI_MODEL`, default `gpt-4o-mini`) | Membutuhkan `OPENAI_API_KEY`; dapat diarahkan ke LLM Gateway / vLLM kompatibel |
| `rule-based` | `DeterministicIndonesianAiProvider` | Bekerja 100% offline, cepat, deterministik, cocok untuk lingkungan tertutup atau tanpa kuota API |

Parameter pendukung di `backend/.env`:
```env
AI_PROVIDER=auto
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-2.5-flash"
OPENAI_API_KEY=""
OPENAI_BASE_URL="https://api.openai.com/v1"
OPENAI_MODEL="gpt-4o-mini"
AI_TIMEOUT_MS=15000
```

---

## Kontrak Skema Output AI

Seluruh penyedia (baik LLM eksternal maupun mesin deterministik lokal) wajib lulus validasi Zod pada [`ai.schema.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/ai/ai.schema.ts):

### 1. Output `POST /api/v1/ai/generate-journal`
```json
{
  "activity_title": "Pembuatan Komponen Navigasi React dan Pengujian Responsivitas",
  "work_unit": "Pengembangan antarmuka aplikasi",
  "agenda": [
    "Membuat komponen navbar menggunakan React",
    "Melakukan pengujian responsif pada browser"
  ],
  "implementation": "Membuat komponen navbar menggunakan React serta melakukan pengujian responsif pada browser.",
  "work_result": "Hasil akhir pekerjaan perlu dikonfirmasi oleh murid.",
  "journal_notes": "Membuat komponen navbar menggunakan React serta melakukan pengujian responsif pada browser.",
  "missing_information": [
    "Status atau hasil akhir pekerjaan belum disebutkan secara eksplisit"
  ],
  "clarification_questions": [
    "Bagaimana status atau hasil pekerjaan hari ini (misalnya masih dalam proses atau bagian tertentu telah diuji)?"
  ],
  "original_raw_note": "hari ini bikin navbar React sama ngetes responsif di browser",
  "provider": "deterministic-indonesian-formal",
  "used_fallback": false,
  "status_recommendation": "REVIEW_REQUIRED",
  "disclaimer": "Hasil AI merupakan draf bantu. Periksa kembali kesesuaian dengan pekerjaan aktual sebelum menandai jurnal selesai."
}
```

### 2. Rekomendasi Status Otomatis
- Apabila `missing_information.length > 0`, `status_recommendation` diset ke **`REVIEW_REQUIRED`** (*Perlu Diperiksa*) dan UI menampilkan kolom pertanyaan klarifikasi opsional.
- Apabila catatan cukup lengkap, `status_recommendation` adalah **`AI_GENERATED`** (*Draf AI*).
- Status **tidak pernah** langsung diset ke `COMPLETED` atau `APPROVED`.

---

## 10 Aturan Anti-Halusinasi (*Guardrails*)

Aturan ini ditanamkan pada `SYSTEM_RULES_PROMPT` di [`ai.providers.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/ai/ai.providers.ts) dan direplikasi pada logika `DeterministicIndonesianAiProvider`:

1. **Dilarang Menambah Fakta Teknis**: Tidak menambahkan library, bahasa pemrograman, atau alat kerja di luar catatan murid / parameter proyek eksplisit.
2. **Dilarang Mengarang Hasil Kuantitatif**: Jika murid tidak menuliskan metrik/hasil, AI tidak boleh mengarang angka persentase atau pencapaian.
3. **Dilarang Mengklaim Selesai Sepihak**: Kata selesai/berhasil hanya muncul pada `work_result` apabila murid menyebutnya di `rawNote` atau `knownWorkResult`.
4. **Dilarang Mengarang Jam Kerja / Durasi**: Durasi atau jam pelaksanaan tidak pernah disisipkan bila tidak tertulis di catatan.
5. **Dilarang Mengarang Nama/Catatan Pembimbing**: Nama instruktur, guru, maupun persetujuan tidak pernah diisi oleh AI.
6. **Pertahankan Catatan Asli (`original_raw_note`)**: Nilai `Activity.rawNote` tetap tersimpan terpisah dan ditampilkan berdampingan pada `JournalPreview`.
7. **Deteksi Informasi Kurang (`missing_information`)**: Jika catatan di bawah 5 kata, unit kerja tidak jelas, atau hasil pekerjaan kosong, AI secara eksplisit meminta klarifikasi.
8. **Validasi Skema Ketat (`zod.parse`)**: Output JSON LLM yang menyimpang akan ditolak dan dialihkan secara aman ke fallback deterministik lokal.
9. **Pengendalian Rate Limit (`aiLimiter`)**: Mencegah penyalahgunaan endpoint AI (maksimal 30 permintaan/menit di produksi).
10. **Peringatan Wajib (*Disclaimer*)**: Setiap respons AI dan panel editor menampilkan keterangan jelas bahwa hasil AI adalah draf bantu yang wajib diperiksa ulang oleh murid sebelum dijadikan jurnal resmi.
