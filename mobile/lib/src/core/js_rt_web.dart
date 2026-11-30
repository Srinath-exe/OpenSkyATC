import 'dart:js_interop';

@JS('eval')
external JSAny? _jsEval(JSString code);
@JS('__atcRun')
external JSString _atcRun(JSString code);
@JS('JSON.parse')
external JSAny? _jsonParse(JSString s);

/// The browser's own JavaScript engine (the web build). The core replaces globals (localStorage, fetch, timers) with its
/// own shims, so it runs in a hidden iframe: its own window, same thread, synchronous calls, and the page is untouched.
class JsRt {
  JsRt._();
  static bool _ready = false;
  static JsRt create() {
    if (!_ready) {
      _jsEval(r'''
globalThis.__atcRun = (() => {
  const f = document.createElement('iframe'); f.style.display = 'none'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
  const w = f.contentWindow;
  for (const k of ['localStorage', 'sessionStorage', 'fetch', 'performance']) { try { Object.defineProperty(w, k, { value: undefined, writable: true, configurable: true }) } catch (e) {} }
  w.eval('globalThis.__atcEval = (c) => { try { const v = (0, eval)(c); return JSON.stringify({ ok: true, v: v === undefined ? "undefined" : (typeof v === "string" ? v : String(v)) }) } catch (e) { return JSON.stringify({ ok: false, v: String((e && e.stack) || e) }) } }');
  return (c) => w.__atcEval(c);
})(); 0'''.toJS);
      _ready = true;
    }
    return JsRt._();
  }

  /// Evaluate in the core's frame; returns the result as text, or throws [JsRtError].
  String eval(String code, {String? source}) {
    final out = _atcRun((source == null ? code : '$code\n//# sourceURL=$source').toJS).toDart;
    final ok = out.startsWith('{"ok":true');
    final v = (_jsonParse(out.substring(out.indexOf('"v":') + 4, out.length - 1).toJS) as JSString).toDart;
    if (!ok) throw JsRtError(v);
    return v;
  }

  /// The browser runs promise jobs itself between tasks.
  int pump() => 0;
  void dispose() {}
}

class JsRtError implements Exception {
  JsRtError(this.message);
  final String message;
  @override
  String toString() => message;
}
