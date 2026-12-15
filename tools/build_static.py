"""Генерує docs/assets/js/data.js для статичної версії ІнфоКвест (GitHub Pages).

Бере словники інтерфейсу з quests/i18n.py, переліки з quests/models.py та зміст
вебквестів із quests/management/commands/_series.py, щоб статична версія й
Django-версія мали однакові дані. Запуск із кореня репозиторію:
    python tools/build_static.py
"""
import ast
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def model_list(name):
    """Читає список-константу з класу Quest у models.py без запуску Django."""
    tree = ast.parse((ROOT / "quests/models.py").read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", None) == name:
            return ast.literal_eval(node.value)
    raise KeyError(name)


i18n = load("quests/i18n.py", "i18n")
series = load("quests/management/commands/_series.py", "series")
seed_src = (ROOT / "quests/management/commands/seed_demo.py").read_text(encoding="utf-8")
students = ast.literal_eval(seed_src.split("STUDENTS = ", 1)[1].split("\n\n", 1)[0])
students.update(series.EXTRA_STUDENTS)

ids = iter(range(1, 100000))
classes = [{"id": next(ids), "name": n, "year": "2026/2027"} for n in students]
cls_id = {c["name"]: c["id"] for c in classes}
users = [{"id": next(ids), "username": "teacher", "password": "teacher123", "first": "Віталій",
          "last": "Литвиненко", "role": "teacher", "classId": None}]
for cname, people in students.items():
    for username, first, last in people:
        users.append({"id": next(ids), "username": username, "password": "student123", "first": first,
                      "last": last, "role": "student", "classId": cls_id[cname]})
teacher_id = users[0]["id"]

plan = [("INF-104", ["10-А", "10-Б"], series.SORTING), ("INF-102", ["10-А", "10-Б"], series.OPEN_DATA)]
plan += [(code, cl, spec) for code, cl, spec in series.SERIES]
order = ["INF-101", "INF-102", "INF-104", "INF-111", "INF-112", "INF-121"]
plan.sort(key=lambda p: order.index(p[0]))

quests = []
for code, cl, spec in plan:
    q = dict(spec["quest"])
    q.update({
        "id": next(ids), "access_code": code, "authorId": teacher_id, "cover": "", "icon": "",
        "classIds": [cls_id[c] for c in cl], "participantIds": [],
        "roles": [{"id": next(ids), "name": n, "duties": d} for n, d in spec["roles"]],
        "stages": [], "resources": [], "criteria": [],
    })
    for i, st in enumerate(spec["stages"], start=1):
        st = dict(st)
        tests = st.pop("tests", [])
        q["stages"].append({"id": next(ids), "order": i, "title": "", "kind": "open", "description": "",
                            "hint": "", "points": 10, "options": "", "correct_option": None,
                            "starter_code": "", **st,
                            "tests": [{"call": c, "expected": e} for c, e in tests]})
    q["resources"] = [{"id": next(ids), "title": t, "url": u, "note": n} for t, u, n in spec["resources"]]
    q["criteria"] = [{"id": next(ids), "name": n, "description": d, "max_points": 3} for n, d in spec["criteria"]]
    quests.append(q)

# Демо-команда, як у seed_demo
sorting = next(q for q in quests if q["access_code"] == "INF-104")
role = {r["name"]: r["id"] for r in sorting["roles"]}
uid = {u["username"]: u["id"] for u in users}
teams = [{"id": next(ids), "questId": sorting["id"], "classId": cls_id["10-А"], "name": "Алгоритміки",
          "members": [{"userId": uid["s101"], "roleId": role["Програміст"]},
                      {"userId": uid["s102"], "roleId": role["Тестувальник"]}]}]

seed = {"version": 1, "seq": next(ids), "classes": classes, "users": users, "quests": quests, "teams": teams,
        "submissions": [], "rubricScores": [], "feedback": []}
lists = {"TASK_TYPES": model_list("TASK_TYPES"), "COVERS": model_list("COVERS"), "ICONS": model_list("ICONS"),
         "TASK_ICONS": model_list("TASK_ICONS")}

out = ROOT / "docs/assets/js/data.js"
out.write_text(
    "// Згенеровано tools/build_static.py — не редагуйте вручну.\n"
    "window.IQ_I18N = " + json.dumps({"uk": i18n.UK, "en": i18n.EN}, ensure_ascii=False) + ";\n"
    "window.IQ_LISTS = " + json.dumps(lists, ensure_ascii=False) + ";\n"
    "window.IQ_SEED = " + json.dumps(seed, ensure_ascii=False, indent=0) + ";\n",
    encoding="utf-8")
print(f"{out.relative_to(ROOT)}: {len(quests)} вебквестів, {len(users)} користувачів")
