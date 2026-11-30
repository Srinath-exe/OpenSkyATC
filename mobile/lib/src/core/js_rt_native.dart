import 'package:flutter_js/flutter_js.dart';

/// QuickJS via flutter_js (the phone).
class JsRt {
  JsRt._(this._rt);
  final JavascriptRuntime _rt;
  static JsRt create() => JsRt._(getJavascriptRuntime(xhr: false));

  /// Evaluate; returns the result as text, or throws [JsRtError].
  String eval(String code, {String? source}) {
    final r = _rt.evaluate(code, sourceUrl: source);
    if (r.isError) throw JsRtError(r.stringResult);
    return r.stringResult;
  }

  /// Run pending promise jobs; how many ran (0 = none left).
  int pump() => _rt.executePendingJob();
  void dispose() => _rt.dispose();
}

class JsRtError implements Exception {
  JsRtError(this.message);
  final String message;
  @override
  String toString() => message;
}
