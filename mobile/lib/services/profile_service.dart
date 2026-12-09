import '../core/network/api_client.dart';
import '../models/models.dart';

class ProfileService {
  ProfileService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<ProfileResponse> getProfile([String? studentId]) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/profile',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => ProfileResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<ProfileResponse> updateProfile(
    Map<String, dynamic> payload, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.put<Map<String, dynamic>>(
      '/profile',
      data: payload,
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => ProfileResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}
