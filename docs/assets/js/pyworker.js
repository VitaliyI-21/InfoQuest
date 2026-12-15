// ІнфоКвест (статична версія): виконання коду учня в окремому потоці через Pyodide.
// Логіка перевірки та сама, що в quests/checker.py серверної версії.
// Головний потік завершує цей потік, якщо перевірка триває довше за ліміт часу.
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");

const RUNNER = `
import contextlib, io, json
_tests = json.loads(_IQ_TESTS)
_ns = {"__name__": "__student__"}
_out = io.StringIO()
def _run():
    try:
        with contextlib.redirect_stdout(_out):
            exec(compile(_IQ_CODE, "<розв'язок>", "exec"), _ns)
    except BaseException as e:
        return {"error": type(e).__name__ + ": " + str(e),
                "results": [{"call": t["call"], "expected": t["expected"], "got": "—", "ok": False} for t in _tests],
                "stdout": _out.getvalue()[:2000]}
    results = []
    for t in _tests:
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                got = eval(t["call"], _ns)
            exp = eval(t["expected"], {})
            results.append({"call": t["call"], "expected": t["expected"], "got": repr(got)[:300], "ok": got == exp})
        except BaseException as e:
            results.append({"call": t["call"], "expected": t["expected"],
                            "got": type(e).__name__ + ": " + str(e)[:300], "ok": False})
    return {"error": None, "results": results, "stdout": _out.getvalue()[:2000]}
json.dumps(_run(), ensure_ascii=False)
`;

const TRY_RUN = `
import contextlib, io, traceback
_out = io.StringIO()
try:
    with contextlib.redirect_stdout(_out), contextlib.redirect_stderr(_out):
        exec(compile(_IQ_CODE, "<код>", "exec"), {"__name__": "__main__"})
except BaseException:
    _out.write(traceback.format_exc(limit=0))
_out.getvalue()[:4000]
`;

const ready = loadPyodide().then(function (py) { self.postMessage({ type: "ready" }); return py; });
ready.catch(function (e) { self.postMessage({ type: "load-error", error: String(e) }); });

self.onmessage = async function (event) {
  const msg = event.data;
  let py;
  try {
    py = await ready;
  } catch (e) {
    return;
  }
  // Кожен запуск — у власному просторі імен, щоб розв'язки не впливали один на одного
  const globals = py.globals.get("dict")();
  try {
    globals.set("_IQ_CODE", msg.code);
    globals.set("_IQ_TESTS", JSON.stringify(msg.tests || []));
    self.postMessage({ type: "started", id: msg.id });
    const out = py.runPython(msg.mode === "try" ? TRY_RUN : RUNNER, { globals: globals });
    self.postMessage({ type: "result", id: msg.id, result: msg.mode === "try" ? out : JSON.parse(out) });
  } catch (e) {
    self.postMessage({ type: "result", id: msg.id, error: String(e) });
  } finally {
    globals.destroy();
  }
};
