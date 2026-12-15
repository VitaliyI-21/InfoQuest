"""Підрахунок прогресу, балів, оцінки за 12-бальною шкалою та бейджів."""
import math


def round_half_up(x):
    """Округлення «до більшого» на половині (як Math.round), а не банківське."""
    return int(math.floor(x + 0.5))


def to_twelve(auto, auto_max, rubric, rubric_max):
    """Переводить суму автоматичних балів і балів за рубрикою у 12-бальну шкалу.

    Оцінка = max(1, round(12 * (auto + rubric) / (auto_max + rubric_max))).
    """
    total = auto_max + rubric_max
    if total <= 0:
        return None
    return max(1, min(12, round_half_up(12 * (auto + rubric) / total)))


def team_of(quest, user):
    from .models import Team
    if not user.is_authenticated:
        return None
    return Team.objects.filter(quest=quest, members=user).first()


def team_progress(team, stages):
    """Для кожного етапу: найкращий бал, чи зараховано, кількість спроб, остання спроба."""
    from .models import Submission
    progress = {s.pk: {"best": 0, "done": False, "attempts": 0, "last": None, "first_try": False}
                for s in stages}
    if team is None:
        return progress
    for sub in Submission.objects.filter(team=team, stage__in=stages).order_by("created", "id"):
        p = progress[sub.stage_id]
        p["attempts"] += 1
        p["last"] = sub
        p["best"] = max(p["best"], sub.score)
        if sub.passed and not p["done"]:
            p["done"] = True
            p["first_try"] = p["attempts"] == 1
    return progress


def is_unlocked(stage, stages, progress):
    """Етап відкривається лише після зарахування всіх попередніх."""
    for s in stages:
        if s.pk == stage.pk:
            return True
        if not progress.get(s.pk, {}).get("done"):
            return False
    return False


def stage_rows(stages, progress, preview=False):
    rows = []
    previous_done = True
    for s in stages:
        p = progress.get(s.pk, {})
        if p.get("done"):
            state = "done"
        elif previous_done or preview:
            state = "open"
        else:
            state = "locked"
        rows.append({"stage": s, "state": state, "best": p.get("best", 0),
                     "attempts": p.get("attempts", 0), "last": p.get("last")})
        previous_done = previous_done and p.get("done", False)
    return rows


def team_summary(quest, team):
    """Автоматичні бали, бали за рубрикою та підсумкова оцінка команди.

    Оцінка показується лише тоді, коли вчитель заповнив усі критерії рубрики.
    """
    from .models import RubricScore
    stages = list(quest.stages.all())
    criteria = list(quest.criteria.all())
    progress = team_progress(team, stages)
    auto = sum(p["best"] for p in progress.values())
    auto_max = sum(s.points for s in stages)
    scores = {}
    if team is not None:
        scores = {rs.criterion_id: rs.score for rs in RubricScore.objects.filter(team=team)}
    rubric = sum(scores.get(c.pk, 0) for c in criteria)
    rubric_max = sum(c.max_points for c in criteria)
    complete = team is not None and all(c.pk in scores for c in criteria)
    grade = to_twelve(auto, auto_max, rubric, rubric_max) if complete else None
    done = sum(1 for p in progress.values() if p["done"])
    return {
        "stages": stages, "criteria": criteria, "progress": progress, "scores": scores,
        "auto": auto, "auto_max": auto_max, "rubric": rubric, "rubric_max": rubric_max,
        "rubric_complete": complete, "grade": grade,
        "done": done, "total": len(stages),
        "percent": round_half_up(100 * done / len(stages)) if stages else 0,
    }


def badges(summary, has_feedback):
    """Бейджі: загальні та окремий бейдж за кожну розв'язану задачу з програмування.

    Повертає список словників {"code", "earned", "stage"}; stage заповнено для бейджів за задачі.
    """
    progress = summary["progress"]
    stages = summary["stages"]
    code_first_try = any(progress[s.pk]["first_try"] for s in stages if s.kind == "code")
    result = [
        {"code": "first_step", "earned": summary["done"] >= 1, "stage": None},
        {"code": "clean_code", "earned": code_first_try, "stage": None},
        {"code": "finisher", "earned": summary["total"] > 0 and summary["done"] == summary["total"], "stage": None},
        {"code": "reflective", "earned": has_feedback, "stage": None},
    ]
    for s in stages:
        if s.kind == "code":
            result.append({"code": "stage", "earned": progress[s.pk]["done"], "stage": s})
    return result


def student_overview(user, quests):
    """Дані для сторінки «Мої результати»: рядки за вебквестами, кількість виконаних етапів, бейджі."""
    from .models import Feedback
    feedback_ids = set(Feedback.objects.filter(student=user).values_list("quest_id", flat=True))
    rows, badges_list, done, total = [], [], 0, 0
    for quest in quests:
        summary = team_summary(quest, team_of(quest, user))
        has_fb = quest.pk in feedback_ids
        done += summary["done"]
        total += summary["total"]
        rows.append({"quest": quest, "summary": summary, "feedback": has_fb})
        for b in badges(summary, has_fb):
            if b["earned"]:
                badges_list.append({**b, "quest": quest})
    return {"rows": rows, "stages_done": done, "stages_total": total, "badges": badges_list}


CHECKS = [
    "chk_title", "chk_intro", "chk_task", "chk_roles", "chk_stages", "chk_code_stage",
    "chk_resources", "chk_rubric", "chk_conclusion", "chk_classes", "chk_points",
]
MAX_MISSING_TO_PUBLISH = 2


def checklist(quest):
    """Одинадцять умов відповідності вебквесту моделі Б. Доджа (крок 10 алгоритму)."""
    if quest.pk is None:
        return [(key, False) for key in CHECKS]
    stages = list(quest.stages.prefetch_related("tests"))
    results = {
        "chk_title": bool(quest.title.strip()),
        "chk_intro": len(quest.intro.strip()) >= 20,
        "chk_task": len(quest.task.strip()) >= 20,
        "chk_roles": quest.is_individual or quest.roles.count() >= 2,
        "chk_stages": len(stages) >= 2,
        "chk_code_stage": any(s.kind == "code" and s.tests.exists() for s in stages),
        "chk_resources": quest.resources.count() >= 2,
        "chk_rubric": quest.criteria.count() >= 2,
        "chk_conclusion": len(quest.conclusion.strip()) >= 20,
        "chk_classes": quest.classes.exists(),
        "chk_points": bool(stages) and all(s.points > 0 for s in stages),
    }
    return [(key, results[key]) for key in CHECKS]


def readiness(items):
    """Показник готовності у відсотках."""
    return round_half_up(100 * sum(1 for _, ok in items if ok) / len(items)) if items else 0


def can_publish(items):
    """Публікацію заборонено, якщо не виконано більше двох умов."""
    return sum(1 for _, ok in items if not ok) <= MAX_MISSING_TO_PUBLISH


def metrics_from(summaries, stages, ratings):
    """Показники перебігу вебквесту для журналу (табл. 3.8 роботи).

    summaries — результати team_summary для кожної команди; stages — етапи вебквесту;
    ratings — оцінки відгуків (1–5). Функція не звертається до бази даних.
    """
    auto_kinds = ("quiz", "code")
    done_auto = first_try = 0
    code_attempts = []
    per_stage = {s.pk: 0 for s in stages}
    for summary in summaries:
        for s in stages:
            p = summary["progress"][s.pk]
            per_stage[s.pk] += p["attempts"]
            if s.kind in auto_kinds and p["done"]:
                done_auto += 1
                first_try += 1 if p["first_try"] else 0
            if s.kind == "code" and p["attempts"] > 0:
                code_attempts.append(p["attempts"])
    grades = [s["grade"] for s in summaries if s["grade"] is not None]
    hardest = max(stages, key=lambda s: per_stage[s.pk], default=None)
    if hardest is not None and per_stage[hardest.pk] == 0:
        hardest = None
    return {
        "teams": len(summaries),
        "first_try_pct": round_half_up(100 * first_try / done_auto) if done_auto else None,
        "avg_code_attempts": round(sum(code_attempts) / len(code_attempts), 1) if code_attempts else None,
        "avg_grade": round(sum(grades) / len(grades), 1) if grades else None,
        "graded_teams": len(grades),
        "avg_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
        "ratings": len(ratings),
        "hardest": hardest,
        "hardest_attempts": per_stage[hardest.pk] if hardest is not None else 0,
    }


def quest_metrics(quest, teams):
    """Показники вебквесту за вибраними командами (дані з бази)."""
    from .models import Feedback, Membership
    teams = list(teams)
    stages = list(quest.stages.all())
    summaries = [team_summary(quest, t) for t in teams]
    students = Membership.objects.filter(team__in=teams).values_list("student_id", flat=True)
    ratings = list(Feedback.objects.filter(quest=quest, student_id__in=students)
                   .values_list("rating", flat=True))
    return metrics_from(summaries, stages, ratings)
