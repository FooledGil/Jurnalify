import { z } from 'zod';

export const generateJournalInputSchema = z.object({
  rawNote: z
    .string()
    .trim()
    .min(3, 'Catatan kegiatan minimal 3 karakter untuk diolah AI')
    .max(5000),
  workUnit: z.string().trim().max(200).nullable().optional(),
  projectName: z.string().trim().max(200).nullable().optional(),
  templateName: z.string().trim().max(200).nullable().optional(),
  knownWorkResult: z.string().trim().max(2000).nullable().optional(),
  clarificationAnswers: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string()
      })
    )
    .optional()
});

export const aiJournalStructuredOutputSchema = z.object({
  activity_title: z.string().min(2),
  work_unit: z.string().min(2),
  agenda: z.array(z.string().min(2)).min(1),
  implementation: z.string().min(5),
  work_result: z.string(),
  journal_notes: z.string(),
  missing_information: z.array(z.string()),
  clarification_questions: z.array(z.string())
});

export const generateActivityNoteInputSchema = z.object({
  rawNotes: z.array(z.string().trim().min(2)).min(1, 'Masukkan minimal satu catatan aktivitas'),
  activityTitle: z.string().trim().max(200).optional(),
  workUnit: z.string().trim().max(200).optional(),
  knownWorkResult: z.string().trim().max(2000).optional()
});

export const aiActivityNoteStructuredOutputSchema = z.object({
  activity_name: z.string().min(2),
  agenda: z.string().min(3),
  implementation: z.string().min(5),
  work_process: z.string().min(5),
  work_result: z.string(),
  missing_information: z.array(z.string())
});

export const refineTextInputSchema = z.object({
  text: z.string().trim().min(3, 'Teks minimal 3 karakter').max(5000),
  fieldType: z
    .enum(['implementation', 'work_process', 'work_result', 'agenda'])
    .optional()
    .default('implementation')
});

export const askClarificationInputSchema = z.object({
  rawNote: z.string().trim().min(2, 'Catatan singkat wajib diisi').max(5000)
});

export type GenerateJournalInput = z.infer<typeof generateJournalInputSchema>;
export type AiJournalStructuredOutput = z.infer<typeof aiJournalStructuredOutputSchema>;
export type GenerateActivityNoteInput = z.infer<typeof generateActivityNoteInputSchema>;
export type AiActivityNoteStructuredOutput = z.infer<typeof aiActivityNoteStructuredOutputSchema>;
