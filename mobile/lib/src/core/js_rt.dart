// The JavaScript engine the core runs on: QuickJS (flutter_js) on the phone, the browser's own engine on the web.
export 'js_rt_native.dart' if (dart.library.js_interop) 'js_rt_web.dart';
