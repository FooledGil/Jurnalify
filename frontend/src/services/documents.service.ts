import { apiClient } from '../lib/apiClient';
import type {
  ApiSuccessResponse,
  DocumentFormat,
  DocumentPreviewResponse,
  DocumentTemplateMeta,
  DocumentType,
  GeneratedDocumentItem,
  PaginationMeta
} from '../types/models';

export interface DocumentFilterRequest {
  type: DocumentType;
  format?: DocumentFormat;
  startDate?: string;
  endDate?: string;
  month?: number;
  year?: number;
  usePklPeriod?: boolean;
  activityNoteId?: string;
  studentId?: string;
  includeDraftJournals?: boolean;
}

export const documentsService = {
  async getTemplates(): Promise<DocumentTemplateMeta[]> {
    const res = await apiClient.get<ApiSuccessResponse<DocumentTemplateMeta[]>>(
      '/documents/templates'
    );
    return res.data.data;
  },

  async preview(payload: DocumentFilterRequest): Promise<DocumentPreviewResponse> {
    const res = await apiClient.post<ApiSuccessResponse<DocumentPreviewResponse>>(
      '/documents/preview',
      payload
    );
    return res.data.data;
  },

  async generate(payload: DocumentFilterRequest): Promise<GeneratedDocumentItem> {
    const res = await apiClient.post<ApiSuccessResponse<GeneratedDocumentItem>>(
      '/documents/generate',
      payload
    );
    return res.data.data;
  },

  async history(params?: {
    type?: DocumentType;
    format?: DocumentFormat;
    studentId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: GeneratedDocumentItem[]; meta?: PaginationMeta }> {
    const res = await apiClient.get<ApiSuccessResponse<GeneratedDocumentItem[]>>(
      '/documents/history',
      { params }
    );
    return { items: res.data.data, meta: res.data.meta };
  },

  async downloadFile(docId: string, fallbackFileName: string): Promise<void> {
    const res = await apiClient.get<Blob>(`/documents/${docId}/download`, {
      responseType: 'blob'
    });

    const disposition = res.headers['content-disposition'] as string | undefined;
    let fileName = fallbackFileName;
    if (disposition) {
      const match = /filename\*?=(?:UTF-8'')?["']?([^;"'\n]+)["']?/i.exec(disposition);
      if (match?.[1]) {
        fileName = decodeURIComponent(match[1]);
      }
    }

    const blobUrl = window.URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);
  }
};
