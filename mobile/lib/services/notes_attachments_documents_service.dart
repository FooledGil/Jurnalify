import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../core/network/api_client.dart';
import '../core/utils/file_downloader.dart';
import '../models/models.dart';

class ActivityNotesService {
  ActivityNotesService([ApiClient? client])
      : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<List<ActivityNoteItem>> list([String? studentId]) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/activity-notes',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(ActivityNoteItem.fromJson)
            .toList();
      }
      return const [];
    });
  }

  Future<ActivityNoteItem> create(
    Map<String, dynamic> payload, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/activity-notes',
      data: payload,
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => ActivityNoteItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<ActivityNoteItem> update(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final resp = await _client.dio.patch<Map<String, dynamic>>(
      '/activity-notes/$id',
      data: payload,
    );
    return _client.unwrapData(
      resp,
      (raw) => ActivityNoteItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> remove(String id) async {
    await _client.dio.delete<dynamic>('/activity-notes/$id');
  }
}

class AttachmentsService {
  AttachmentsService([ApiClient? client])
      : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<AttachmentItem> uploadBytes({
    required Uint8List bytes,
    required String fileName,
    String? activityId,
    String? activityNoteId,
  }) async {
    final lower = fileName.toLowerCase();
    final mimeStr = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg';

    final formData = FormData.fromMap({
      'file': MultipartFile.fromBytes(
        bytes,
        filename: fileName,
        contentType: DioMediaType.parse(mimeStr),
      ),
      if (activityId != null && activityId.isNotEmpty) 'activityId': activityId,
      if (activityNoteId != null && activityNoteId.isNotEmpty)
        'activityNoteId': activityNoteId,
    });

    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/attachments',
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return _client.unwrapData(
      resp,
      (raw) => AttachmentItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> remove(String id) async {
    await _client.dio.delete<dynamic>('/attachments/$id');
  }
}

class DocumentsService {
  DocumentsService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<List<DocumentTemplateMeta>> getTemplates() async {
    final resp =
        await _client.dio.get<Map<String, dynamic>>('/documents/templates');
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(DocumentTemplateMeta.fromJson)
            .toList();
      }
      return const [];
    });
  }

  Future<DocumentPreviewResponse> preview(Map<String, dynamic> filters) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/documents/preview',
      data: filters,
    );
    return _client.unwrapData(
      resp,
      (raw) => DocumentPreviewResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<GeneratedDocumentItem> generate(Map<String, dynamic> payload) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/documents/generate',
      data: payload,
    );
    return _client.unwrapData(
      resp,
      (raw) => GeneratedDocumentItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<List<GeneratedDocumentItem>> history({
    String? studentId,
    int limit = 15,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/documents/history',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
        'limit': limit,
      },
    );
    final rawList = resp.data?['data'];
    if (rawList is List) {
      return rawList
          .whereType<Map<String, dynamic>>()
          .map(GeneratedDocumentItem.fromJson)
          .toList();
    }
    return const [];
  }

  Future<String?> downloadAndSave(GeneratedDocumentItem doc) async {
    final resp = await _client.dio.get<List<int>>(
      '/documents/${doc.id}/download',
      options: Options(responseType: ResponseType.bytes),
    );
    final bytes = resp.data ?? const <int>[];
    final ext = doc.format.toLowerCase();
    final fallbackName = 'dokumen-pkl.$ext';
    final name =
        doc.fileName != null && doc.fileName!.isNotEmpty ? doc.fileName! : fallbackName;
    final mime = doc.mimeType ??
        (ext == 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    return saveAndOpenDocumentBytes(
      bytes: bytes,
      fileName: name,
      mimeType: mime,
    );
  }
}
