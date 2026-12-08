import { apiClient } from '../lib/apiClient';
import type {
  AiActivityNoteDraftResponse,
  AiJournalDraftResponse,
  ApiSuccessResponse
} from '../types/models';

export const aiService = {
  async generateJournal(payload: {
    rawNote: string;
    workUnit?: string | null;
    projectName?: string | null;
    templateName?: string | null;
    knownWorkResult?: string | null;
    clarificationAnswers?: Array<{ question: string; answer: string }>;
  }): Promise<AiJournalDraftResponse> {
    const res = await apiClient.post<ApiSuccessResponse<AiJournalDraftResponse>>(
      '/ai/generate-journal',
      payload
    );
    return res.data.data;
  },

  async generateActivityNote(payload: {
    rawNotes: string[];
    activityTitle?: string;
    workUnit?: string;
    knownWorkResult?: string;
  }): Promise<AiActivityNoteDraftResponse> {
    const res = await apiClient.post<ApiSuccessResponse<AiActivityNoteDraftResponse>>(
      '/ai/generate-activity-note',
      payload
    );
    return res.data.data;
  },

  async refineText(
    text: string,
    fieldType: 'implementation' | 'work_process' | 'work_result' | 'agenda' = 'implementation'
  ): Promise<{ original_text: string; refined_text: string; provider: string }> {
    const res = await apiClient.post<
      ApiSuccessResponse<{ original_text: string; refined_text: string; provider: string }>
    >('/ai/refine-text', { text, fieldType });
    return res.data.data;
  },

  async askClarification(rawNote: string): Promise<{
    raw_note: string;
    needs_clarification: boolean;
    missing_information: string[];
    questions: string[];
  }> {
    const res = await apiClient.post<
      ApiSuccessResponse<{
        raw_note: string;
        needs_clarification: boolean;
        missing_information: string[];
        questions: string[];
      }>
    >('/ai/ask-clarification', { rawNote });
    return res.data.data;
  }
};
