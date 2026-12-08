import { env } from '../../config/env';
import {
  AiActivityNoteStructuredOutput,
  aiActivityNoteStructuredOutputSchema,
  AiJournalStructuredOutput,
  aiJournalStructuredOutputSchema,
  GenerateActivityNoteInput,
  GenerateJournalInput
} from './ai.schema';

export interface IAiProvider {
  readonly name: string;
  generateJournal(input: GenerateJournalInput): Promise<AiJournalStructuredOutput>;
  generateActivityNote(input: GenerateActivityNoteInput): Promise<AiActivityNoteStructuredOutput>;
  refineText(text: string, fieldType: string): Promise<{ refined_text: string }>;
}

const SYSTEM_RULES_PROMPT = `Kamu adalah asisten penyusun Jurnal Praktik Kerja Lapangan (PKL) SMK berbahasa Indonesia formal.
ATURAN KETAT (WAJIB DIPATUHI):
1. DILARANG menambahkan pekerjaan, teknologi, hasil, atau pencapaian yang TIDAK disebutkan dalam catatan murid.
2. DILARANG mengarang durasi pekerjaan atau jam kerja.
3. DILARANG mengarang nama instruktur, guru pembimbing, atau catatan/persetujuan instruktur.
4. DILARANG mengklaim kegiatan telah selesai jika murid tidak menyatakan selesai/berhasil.
5. Perbaiki ejaan dan ubah kalimat informal menjadi Bahasa Indonesia formal yang ringkas dan jelas untuk dokumen PKL.
6. Jika catatan kurang jelas (misalnya hasil pekerjaan belum disebutkan), cantumkan pada missing_information dan buat pertanyaan singkat pada clarification_questions.
Kembalikan HANYA JSON valid sesuai skema.`;

const COLLOQUIAL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\b(hari ini|tadi|barusan)\s+/gi, ''],
  [/\b(aku|saya|gue|gw)\s+/gi, ''],
  [/\b(bikin|ngebuat|buat)\b/gi, 'membuat'],
  [/\b(benerin|perbaikin|ngefix|fix)\b/gi, 'memperbaiki'],
  [/\b(ngetes|nyoba|nyobain|testing|test)\b/gi, 'melakukan pengujian'],
  [/\b(belajar|pelajarin|ngulik)\b/gi, 'mempelajari'],
  [/\b(lanjutin|ngelanjutin)\b/gi, 'melanjutkan'],
  [/\b(cek|ngecek)\b/gi, 'memeriksa'],
  [/\b(rapihin|ngerapihin)\b/gi, 'merapikan'],
  [/\b(pasang|install|nginstall)\b/gi, 'memasang dan mengonfigurasi'],
  [/\b(ketemu|nemu)\b/gi, 'menemukan'],
  [/\b(udah|sudah)\b/gi, 'telah'],
  [/\b(belom|blm)\b/gi, 'belum'],
  [/\b(yg)\b/gi, 'yang'],
  [/\b(dgn|dg)\b/gi, 'dengan'],
  [/\b(utk)\b/gi, 'untuk'],
  [/\b(krn)\b/gi, 'karena'],
  [/\b(tp|tapi)\b/gi, 'namun'],
  [/\b(pake|pakai)\b/gi, 'menggunakan']
];

function formalizeClause(raw: string): string {
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  for (const [pattern, replacement] of COLLOQUIAL_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  cleaned = cleaned.replace(/^[,.\-;\s]+|[,.\-;\s]+$/g, '').trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function splitIntoClauses(rawNote: string): string[] {
  const normalized = rawNote
    .replace(/\r\n/g, '\n')
    .split(/\n|;|,\s*(?:lalu|kemudian|serta|dan\s+)|,\s+|\s+dan\s+(?=(?:membuat|memperbaiki|melakukan|mempelajari|menguji|bikin|buat|fix|testing|ngetes|mengecek|menyusun|mengikuti|merapikan))/i)
    .map((s) => formalizeClause(s))
    .filter((s) => s.length >= 3);

  return normalized.length > 0 ? normalized : [formalizeClause(rawNote) || rawNote.trim()];
}

function inferWorkUnitFromText(
  text: string,
  explicitUnit?: string | null,
  projectName?: string | null,
  templateName?: string | null
): string {
  if (explicitUnit && explicitUnit.trim()) return explicitUnit.trim();
  const lower = text.toLowerCase();
  if (/(ui|navbar|komponen|react|tailwind|css|html|layout|responsive|tampilan|halaman|frontend)/.test(lower)) {
    return 'Pengembangan antarmuka aplikasi';
  }
  if (/(api|backend|endpoint|database|sql|query|server|auth|prisma|express)/.test(lower)) {
    return 'Pengembangan layanan backend dan basis data';
  }
  if (/(bug|error|debug|memperbaiki|fix|issue)/.test(lower)) {
    return 'Pemeliharaan dan perbaikan perangkat lunak';
  }
  if (/(pengujian|testing|test|qa|browser)/.test(lower)) {
    return 'Pengujian perangkat lunak';
  }
  if (/(dokumen|dokumentasi|laporan|readme|modul)/.test(lower)) {
    return 'Penyusunan dokumentasi teknis';
  }
  if (/(rapat|briefing|diskusi|koordinasi)/.test(lower)) {
    return 'Koordinasi dan komunikasi tim kerja';
  }
  if (/(jaringan|kabel|router|mikrotik|lan|server fisik)/.test(lower)) {
    return 'Administrasi infrastruktur dan jaringan';
  }
  if (/(desain|figma|poster|mockup|aset)/.test(lower)) {
    return 'Desain antarmuka dan aset visual';
  }
  if (projectName && projectName.trim()) {
    return `Pelaksanaan proyek ${projectName.trim()}`;
  }
  if (templateName && templateName.trim()) {
    return templateName.trim();
  }
  return 'Pelaksanaan tugas Praktik Kerja Lapangan';
}

function inferTitleFromAgenda(agenda: string[], templateName?: string | null): string {
  const first = agenda[0] || 'Pelaksanaan kegiatan PKL';
  let nounPhrase = first
    .replace(/^Membuat\b/i, 'Pembuatan')
    .replace(/^Memperbaiki\b/i, 'Perbaikan')
    .replace(/^Melakukan pengujian\b/i, 'Pengujian')
    .replace(/^Mempelajari\b/i, 'Pembelajaran materi')
    .replace(/^Melanjutkan\b/i, 'Kelanjutan pengerjaan')
    .replace(/^Memeriksa\b/i, 'Pemeriksaan')
    .replace(/^Merapikan\b/i, 'Penataan')
    .replace(/^Menyusun\b/i, 'Penyusunan')
    .replace(/^Mengikuti\b/i, 'Pelaksanaan');

  if (nounPhrase.length > 90) {
    nounPhrase = nounPhrase.slice(0, 87).trim() + '...';
  }
  return nounPhrase || templateName || 'Kegiatan Praktik Kerja Lapangan';
}

/**
 * Deterministic, zero-hallucination Indonesian formal NLP provider.
 * Ensures full offline capability and reliable fallback when external LLM API keys are unset or unavailable.
 */
export class DeterministicIndonesianAiProvider implements IAiProvider {
  public readonly name = 'deterministic-indonesian-formal';

  async generateJournal(input: GenerateJournalInput): Promise<AiJournalStructuredOutput> {
    const extraClarifications = (input.clarificationAnswers ?? [])
      .filter((c) => c.answer && c.answer.trim().length > 0)
      .map((c) => c.answer.trim());

    const combinedRaw = [input.rawNote, ...extraClarifications].join('. ');
    const agenda = splitIntoClauses(input.rawNote);
    const workUnit = inferWorkUnitFromText(
      combinedRaw,
      input.workUnit,
      input.projectName,
      input.templateName
    );
    const activityTitle = inferTitleFromAgenda(agenda, input.templateName);

    const lower = combinedRaw.toLowerCase();
    const mentionsCompletion = /(selesai|berhasil|tuntas|sudah jalan|berfungsi|siap digunakan)/.test(
      lower
    );
    const mentionsInProgress = /(masih|lanjut|belum selesai|proses|tahap)/.test(lower);

    let workResult: string;
    if (input.knownWorkResult && input.knownWorkResult.trim()) {
      workResult = formalizeClause(input.knownWorkResult) + '.';
    } else if (extraClarifications.length > 0) {
      workResult = formalizeClause(extraClarifications.join('; ')) + '.';
    } else if (mentionsCompletion) {
      workResult = `${activityTitle} telah dilaksanakan sesuai catatan pekerjaan.`;
    } else if (mentionsInProgress) {
      workResult = `Pekerjaan masih dalam tahap pengerjaan dan akan dilanjutkan sesuai kebutuhan.`;
    } else {
      workResult = '';
    }

    const agendaLower = agenda.map((item, idx) =>
      idx === 0 ? item : item.charAt(0).toLowerCase() + item.slice(1)
    );
    const implementationBody =
      agendaLower.length === 1
        ? `${agendaLower[0]}.`
        : agendaLower.length === 2
          ? `${agendaLower[0]} serta ${agendaLower[1]}.`
          : `${agendaLower.slice(0, -1).join(', ')}, serta ${agendaLower[agendaLower.length - 1]}.`;

    const missingInfo: string[] = [];
    const clarificationQuestions: string[] = [];

    if (input.rawNote.trim().split(/\s+/).length < 5) {
      missingInfo.push('Rincian langkah atau objek pekerjaan masih sangat singkat');
      clarificationQuestions.push(
        'Bagian atau fitur spesifik apa yang kamu kerjakan pada kegiatan tersebut?'
      );
    }

    if (!workResult) {
      missingInfo.push('Status atau hasil akhir pekerjaan belum disebutkan secara eksplisit');
      clarificationQuestions.push(
        'Bagaimana status atau hasil pekerjaan hari ini (misalnya masih dalam proses atau bagian tertentu telah diuji)?'
      );
    }

    if (!input.workUnit && workUnit === 'Pelaksanaan tugas Praktik Kerja Lapangan') {
      missingInfo.push('Unit kerja atau divisi penugasan belum disebutkan');
      clarificationQuestions.push('Di unit kerja atau bagian apa kegiatan ini dilakukan?');
    }

    const journalNotes = workResult
      ? `${implementationBody} ${workResult}`
      : implementationBody;

    return {
      activity_title: activityTitle,
      work_unit: workUnit,
      agenda,
      implementation: implementationBody,
      work_result: workResult || 'Hasil akhir pekerjaan perlu dikonfirmasi oleh murid.',
      journal_notes: journalNotes,
      missing_information: missingInfo,
      clarification_questions: clarificationQuestions
    };
  }

  async generateActivityNote(
    input: GenerateActivityNoteInput
  ): Promise<AiActivityNoteStructuredOutput> {
    const allClauses = input.rawNotes.flatMap((n) => splitIntoClauses(n));
    const title =
      input.activityTitle?.trim() || inferTitleFromAgenda(allClauses, input.workUnit);
    const agendaText = allClauses.map((c, i) => `${i + 1}. ${c}`).join('\n');
    const implementationText = allClauses.join('. ') + '.';
    const workProcess = allClauses
      .map((c, idx) => `Tahap ${idx + 1}: ${c}.`)
      .join('\n');

    const missing: string[] = [];
    if (!input.knownWorkResult) {
      missing.push('Hasil pekerjaan akhir belum dirinci secara spesifik');
    }

    return {
      activity_name: title,
      agenda: agendaText,
      implementation: implementationText,
      work_process: workProcess,
      work_result: input.knownWorkResult
        ? formalizeClause(input.knownWorkResult) + '.'
        : 'Pekerjaan dilaksanakan sesuai tahapan kegiatan yang tercatat.',
      missing_information: missing
    };
  }

  async refineText(text: string): Promise<{ refined_text: string }> {
    const clauses = splitIntoClauses(text);
    return {
      refined_text: clauses.join('. ').replace(/\.\.+$/, '') + '.'
    };
  }
}

async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  maxRetries = 1
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (response.status >= 500 && attempt < maxRetries) {
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt >= maxRetries) break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Permintaan ke penyedia AI gagal');
}

export class GeminiAiProvider implements IAiProvider {
  public readonly name = 'gemini';

  async generateJournal(input: GenerateJournalInput): Promise<AiJournalStructuredOutput> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
    const userPrompt = JSON.stringify({
      task: 'generate_daily_journal',
      raw_note: input.rawNote,
      work_unit_hint: input.workUnit ?? null,
      project_name: input.projectName ?? null,
      template_name: input.templateName ?? null,
      known_work_result: input.knownWorkResult ?? null,
      clarifications: input.clarificationAnswers ?? []
    });

    const res = await fetchWithTimeoutAndRetry(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_RULES_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      },
      env.AI_TIMEOUT_MS
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    return aiJournalStructuredOutputSchema.parse(JSON.parse(rawText));
  }

  async generateActivityNote(
    input: GenerateActivityNoteInput
  ): Promise<AiActivityNoteStructuredOutput> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
    const userPrompt = JSON.stringify({
      task: 'generate_activity_note_form5',
      raw_notes: input.rawNotes,
      activity_title: input.activityTitle ?? null,
      work_unit: input.workUnit ?? null,
      known_work_result: input.knownWorkResult ?? null
    });

    const res = await fetchWithTimeoutAndRetry(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_RULES_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      },
      env.AI_TIMEOUT_MS
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    return aiActivityNoteStructuredOutputSchema.parse(JSON.parse(rawText));
  }

  async refineText(text: string, fieldType: string): Promise<{ refined_text: string }> {
    const fallback = new DeterministicIndonesianAiProvider();
    if (!env.GEMINI_API_KEY) return fallback.refineText(text);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
    const res = await fetchWithTimeoutAndRetry(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_RULES_PROMPT }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Perbaiki kalimat berikut menjadi bahasa Indonesia formal untuk bagian ${fieldType} jurnal PKL tanpa menambah fakta baru. Kembalikan JSON {"refined_text": "..."}. Teks: ${text}`
                }
              ]
            }
          ],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
        })
      },
      env.AI_TIMEOUT_MS
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const parsed = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}') as {
      refined_text?: string;
    };
    if (!parsed.refined_text) throw new Error('Invalid refine output');
    return { refined_text: parsed.refined_text };
  }
}

export class OpenAiCompatibleProvider implements IAiProvider {
  public readonly name = 'openai-compatible';

  async generateJournal(input: GenerateJournalInput): Promise<AiJournalStructuredOutput> {
    const res = await fetchWithTimeoutAndRetry(
      `${env.OPENAI_BASE_URL.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_RULES_PROMPT },
            {
              role: 'user',
              content: JSON.stringify({
                schema_fields: [
                  'activity_title',
                  'work_unit',
                  'agenda',
                  'implementation',
                  'work_result',
                  'journal_notes',
                  'missing_information',
                  'clarification_questions'
                ],
                input
              })
            }
          ]
        })
      },
      env.AI_TIMEOUT_MS
    );
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content ?? '{}';
    return aiJournalStructuredOutputSchema.parse(JSON.parse(raw));
  }

  async generateActivityNote(
    input: GenerateActivityNoteInput
  ): Promise<AiActivityNoteStructuredOutput> {
    const res = await fetchWithTimeoutAndRetry(
      `${env.OPENAI_BASE_URL.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_RULES_PROMPT },
            {
              role: 'user',
              content: JSON.stringify({
                schema_fields: [
                  'activity_name',
                  'agenda',
                  'implementation',
                  'work_process',
                  'work_result',
                  'missing_information'
                ],
                input
              })
            }
          ]
        })
      },
      env.AI_TIMEOUT_MS
    );
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content ?? '{}';
    return aiActivityNoteStructuredOutputSchema.parse(JSON.parse(raw));
  }

  async refineText(text: string, fieldType: string): Promise<{ refined_text: string }> {
    const res = await fetchWithTimeoutAndRetry(
      `${env.OPENAI_BASE_URL.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_RULES_PROMPT },
            {
              role: 'user',
              content: `Perbaiki kalimat berikut menjadi bahasa Indonesia formal untuk bagian ${fieldType} jurnal PKL tanpa menambah fakta baru. Kembalikan JSON {"refined_text": "..."}. Teks: ${text}`
            }
          ]
        })
      },
      env.AI_TIMEOUT_MS
    );
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}') as {
      refined_text?: string;
    };
    if (!parsed.refined_text) throw new Error('Invalid refine output');
    return { refined_text: parsed.refined_text };
  }
}
