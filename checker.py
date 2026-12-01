"""Серверна перевірка коду учнів на Python.

Код учня виконується в окремому процесі інтерпретатора з обмеженням часу,
а на Linux/macOS — ще й пам'яті, процесорного часу та розміру файлів.
Цей модуль не залежить від Django, тому його можна тестувати окремо.

Обмеження: окремий процес не є повноцінною «пісочницею». Для відкритого
розгортання в мережі запускайте перевірку в ізольованому контейнері
(Docker, nsjail тощо) — див. README.
"""
import json
import os
import secrets
import subprocess
import sys
import tempfile

RUNNER = r'''
import contextlib, io, json, sys
_data = json.loads(sys.stdin.read())
_marker = _data.pop("marker")
_tests = _data["tests"]
_ns = {"__name__": "__student__"}
_out = io.StringIO()

def _emit(payload):
    sys.__stdout__.write("\n" + _marker + json.dumps(payload, ensure_ascii=False) + "\n")
    sys.__stdout__.flush()

try:
    with contextlib.redirect_stdout(_out):
        exec(compile(_data["code"], "<розв'язок>", "exec"), _ns)
except BaseException as e:
    _emit({"error": type(e).__name__ + ": " + str(e),
           "results": [{"call": t["call"], "expected": t["expected"], "got": "—", "ok": False} for t in _tests],
           "stdout": _out.getvalue()[:2000]})
    sys.exit(0)

_results = []
for _t in _tests:
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            _got = eval(_t["call"], _ns)
        _exp = eval(_t["expected"], {})
        _results.append({"call": _t["call"], "expected": _t["expected"],
                         "got": repr(_got)[:300], "ok": _got == _exp})
    except BaseException as e:
        _results.append({"call": _t["call"], "expected": _t["expected"],
                         "got": type(e).__name__ + ": " + str(e)[:300], "ok": False})
_emit({"error": None, "results": _results, "stdout": _out.getvalue()[:2000]})
'''


def _limit_resources():  # pragma: no cover - виконується в дочірньому процесі
    import resource
    mem = 256 * 1024 * 1024
    resource.setrlimit(resource.RLIMIT_AS, (mem, mem))
    resource.setrlimit(resource.RLIMIT_CPU, (4, 4))
    resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))


def run_tests(code, tests, timeout=5):
    """Виконує код учня й тести.

    tests — список словників {"call": "f(1)", "expected": "2"}.
    Повертає {"error": str|None, "results": [{"call", "expected", "got", "ok"}], "stdout": str}.
    """
    marker = "@@IQ-" + secrets.token_hex(8) + "@@"
    payload = json.dumps({"code": code, "tests": tests, "marker": marker}, ensure_ascii=False)

    env = {"PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1"}
    if os.name == "nt" and "SYSTEMROOT" in os.environ:  # без неї Python на Windows не стартує
        env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]

    kwargs = {}
    if os.name == "posix":
        kwargs["preexec_fn"] = _limit_resources

    with tempfile.TemporaryDirectory() as workdir:
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", RUNNER],
                input=payload, capture_output=True, text=True, encoding="utf-8",
                timeout=timeout, cwd=workdir, env=env, **kwargs,
            )
        except subprocess.TimeoutExpired:
            return _failed(tests, f"Перевищено ліміт часу ({timeout} с). Можливо, у коді нескінченний цикл.")

    for line in reversed(proc.stdout.splitlines()):
        if line.startswith(marker):
            try:
                return json.loads(line[len(marker):])
            except json.JSONDecodeError:
                break
    message = (proc.stderr or "").strip().splitlines()
    return _failed(tests, message[-1] if message else "Програма завершилася аварійно (можливо, забагато пам'яті).")


def _failed(tests, error):
    return {
        "error": error,
        "results": [{"call": t["call"], "expected": t["expected"], "got": "—", "ok": False} for t in tests],
        "stdout": "",
    }
