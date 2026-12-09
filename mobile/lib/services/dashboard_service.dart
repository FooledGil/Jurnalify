import '../core/network/api_client.dart';
import '../models/models.dart';

class DashboardService {
  DashboardService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<DashboardSummaryResponse> getSummary([String? studentId]) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/dashboard/summary',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => DashboardSummaryResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<List<RecentActivityCardItem>> getRecentActivities({
    String? studentId,
    int limit = 5,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/dashboard/recent-activities',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
        'limit': limit,
      },
    );
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(RecentActivityCardItem.fromJson)
            .toList();
      }
      return const [];
    });
  }
}
