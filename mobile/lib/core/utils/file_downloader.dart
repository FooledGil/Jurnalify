import 'file_downloader_stub.dart'
    if (dart.library.io) 'file_downloader_io.dart'
    if (dart.library.js_interop) 'file_downloader_web.dart';

Future<String?> saveAndOpenDocumentBytes({
  required List<int> bytes,
  required String fileName,
  required String mimeType,
}) {
  return saveAndOpenFileImpl(
    bytes: bytes,
    fileName: fileName,
    mimeType: mimeType,
  );
}
