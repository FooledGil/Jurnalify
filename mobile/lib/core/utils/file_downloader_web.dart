import 'dart:js_interop';
import 'dart:typed_data';

import 'package:web/web.dart' as web;

Future<String?> saveAndOpenFileImpl({
  required List<int> bytes,
  required String fileName,
  required String mimeType,
}) async {
  final u8 = Uint8List.fromList(bytes);
  final blob = web.Blob(
    <web.BlobPart>[u8.toJS].toJS,
    web.BlobPropertyBag(type: mimeType),
  );
  final url = web.URL.createObjectURL(blob);
  final anchor = web.document.createElement('a') as web.HTMLAnchorElement;
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  web.URL.revokeObjectURL(url);
  return fileName;
}
