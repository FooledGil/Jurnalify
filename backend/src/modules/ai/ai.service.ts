import { env } from '../../config/env';
import {
  DeterministicIndonesianAiProvider,
  GeminiAiProvider,
  IAiProvider,
  OpenAiCompatibleProvider
} from './ai.providers';
import {
  aiActivityNoteStructuredOutputSchema,
  aiJournalStructuredOutputSchema,
  GenerateActivityNoteInput,
  GenerateJournalInput
} from './ai.schema';

let providerOverride: IAiProvider | null = null;

export function setAiProviderOverride(provider: IAiProvider | null): void {
  providerOverride = provider;
}

export function resolvePrimaryAiProvider(): IAiProvider {
  if (providerOverride) return providerOverride;

  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    return new GeminiAiProvider();
  }
  if (env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY) {
    return new OpenAiCompatibleProvider();
  }
  if (env.AI_PROVIDER === 'auto') {
    if (env.GEMINI_API_KEY) return new GeminiAiProvider();
    if (env.OPENAI_API_KEY) return new OpenAiCompatibleProvider();
  }
  return new DeterministicIndonesianAiProvider();
}

export async function generateStructuredJournalDraft(input: GenerateJournalInput) {
  const primary = resolvePrimaryAiProvider();
  const fallback = new DeterministicIndonesianAiProvider();

  try {
    const rawResult = await primary.generateJournal(input);
    const validated = aiJournalStructuredOutputSchema.parse(rawResult);
    return {
      ...validated,
      original_raw_note: input.rawNote,
      provider: primary.name,
      used_fallback: false,
      status_recommendation:
        validated.missing_information.length > 0 ? 'REVIEW_REQUIRED' : 'AI_GENERATED',
      disclaimer:
        'Hasil AI merupakan draf bantu. Periksa kembali kesesuaian dengan pekerjaan aktual sebelum menandai jurnal selesai.'
    };
  } catch (err) {
    if (providerOverride) {
      throw err;
    }
    const fallbackResult = await fallback.generateJournal(input);
    return {
      ...fallbackResult,
      original_raw_note: input.rawNote,
      provider: fallback.name,
      used_fallback: true,
      status_recommendation:
        fallbackResult.missing_information.length > 0 ? 'REVIEW_REQUIRED' : 'AI_GENERATED',
      disclaimer:
        'Disusun menggunakan pemroses bahasa formal lokal karena layanan AI eksternal sedang tidak tersedia. Periksa kembali sebelum menyimpan.'
    };
  }
}

export async function generateStructuredActivityNoteDraft(input: GenerateActivityNoteInput) {
  const primary = resolvePrimaryAiProvider();
  const fallback = new DeterministicIndonesianAiProvider();

  try {
    const rawResult = await primary.generateActivityNote(input);
    const validated = aiActivityNoteStructuredOutputSchema.parse(rawResult);
    return {
      ...validated,
      provider: primary.name,
      used_fallback: false,
      disclaimer:
        'Catatan kegiatan ini merupakan draf yang dihasilkan dari aktivitas tercatat. Catatan instruktur hanya boleh diisi oleh instruktur berwenang.'
    };
  } catch (err) {
    if (providerOverride) {
      throw err;
    }
    const fallbackResult = await fallback.generateActivityNote(input);
    return {
      ...fallbackResult,
      provider: fallback.name,
      used_fallback: true,
      disclaimer:
        'Disusun menggunakan pemroses bahasa formal lokal. Periksa kembali sebelum digunakan.'
    };
  }
}

export async function refineJournalText(text: string, fieldType: string) {
  const primary = resolvePrimaryAiProvider();
  const fallback = new DeterministicIndonesianAiProvider();

  try {
    const res = await primary.refineText(text, fieldType);
    return {
      original_text: text,
      refined_text: res.refined_text,
      provider: primary.name
    };
  } catch (err) {
    if (providerOverride) throw err;
    const res = await fallback.refineText(text);
    return {
      original_text: text,
      refined_text: res.refined_text,
      provider: fallback.name
    };
  }
}

export async function askJournalClarification(rawNote: string) {
  const draft = await generateStructuredJournalDraft({ rawNote });
  return {
    raw_note: rawNote,
    needs_clarification: draft.clarification_questions.length > 0,
    missing_information: draft.missing_information,
    questions: draft.clarification_questions
  };
}
