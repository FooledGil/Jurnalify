import 'dart:io';

import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';

Future<String?> saveAndOpenFileImpl({
  required List<int> bytes,
  required String fileName,
  required String mimeType,
}) async {
  final dir = await getApplicationDocumentsDirectory();
  final safeName = fileName.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
  final filePath = '${dir.path}/$safeName';
  final file = File(filePath);
  await file.writeAsBytes(bytes, flush: true);
  try {
    await OpenFilex.open(filePath, type: mimeType);
  } catch (_) {
    // Tetap kembalikan path meskipun tidak ada viewer terpasang di perangkat uji
  }
  return filePath;
}
