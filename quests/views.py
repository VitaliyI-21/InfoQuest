import csv

from django.conf import settings
from django.contrib import messages
from django.contrib.auth.decorators import login_required, user_passes_test
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST

from . import grading
from .checker import run_tests
from .forms import (CriterionFormSet, FeedbackForm, JoinByCodeForm, NewStageForm, QuestForm,
                    ResourceFormSet, RoleFormSet, StageForm, TeamJoinForm)
from .i18n import tr
from .models import (Feedback, Membership, Quest, RubricScore, SchoolClass, Stage, Submission, Team,
                     User)

SECTIONS = ["intro", "task", "roles", "process", "resources", "evaluation", "conclusion"]
SECTION_ICONS = {"intro": "book-open", "task": "target", "roles": "users", "process": "list-checks",
                 "resources": "link", "evaluation": "clipboard-check", "conclusion": "flag"}

teacher_required = user_passes_test(lambda u: u.is_authenticated and u.is_teacher)


# ---------------------------------------------------------------- загальне

@login_required
def home(request):
    if request.user.is_teacher:
        return redirect("teacher_quests")
    return redirect("student_home")


def set_lang(request, lang):
    lang = lang if lang in ("uk", "en") else "uk"
    request.session["lang"] = lang
    if request.user.is_authenticated:
        request.user.language = lang
        request.user.save(update_fields=["language"])
    back = request.META.get("HTTP_REFERER")
    if back and url_has_allowed_host_and_scheme(back, allowed_hosts={request.get_host()}):
        return redirect(back)
    return redirect("home")


def can_edit(user, quest):
    return user.is_platform_admin or quest.author_id == user.pk


def can_access(user, quest):
    """Учитель-автор бачить свій вебквест завжди; учень — опублікований,
    призначений його класу або той, до якого він приєднався за кодом."""
    if user.is_teacher:
        return can_edit(user, quest)
    if not quest.is_published:
        return False
    if user.school_class_id and quest.classes.filter(pk=user.school_class_id).exists():
        return True
    return quest.participants.filter(pk=user.pk).exists() or quest.teams.filter(members=user).exists()


def _quest_for_play(request, pk):
    quest = get_object_or_404(Quest, pk=pk)
    if not can_access(request.user, quest):
        raise PermissionDenied
    return quest


def _quest_for_edit(request, pk):
    quest = get_object_or_404(Quest, pk=pk)
    if not can_edit(request.user, quest):
        raise PermissionDenied
    return quest


def ensure_team(quest, user):
    """Команда учня; в індивідуальному режимі створюється автоматично."""
    team = grading.team_of(quest, user)
    if team is None and quest.is_individual and not user.is_teacher:
        with transaction.atomic():
            team = Team.objects.create(quest=quest, school_class=user.school_class,
                                       name=f"{user.display_name} ({user.username})")
            Membership.objects.create(team=team, student=user)
    return team


def student_quests(user):
    cond = Q(participants=user) | Q(teams__members=user)
    if user.school_class_id:
        cond |= Q(classes=user.school_class)
    return Quest.objects.filter(cond, status=Quest.PUBLISHED).distinct()


# ---------------------------------------------------------------- учень

@login_required
def student_home(request):
    user = request.user
    if user.is_teacher:
        return redirect("teacher_quests")
    if request.method == "POST":
        form = JoinByCodeForm(request.POST)
        if form.is_valid():
            quest = Quest.objects.filter(access_code=form.cleaned_data["code"], status=Quest.PUBLISHED).first()
            if quest:
                quest.participants.add(user)
                return redirect("quest_section", pk=quest.pk, section="intro")
        messages.error(request, tr(request, "code_not_found"))
        return redirect("student_home")

    cards = []
    for quest in student_quests(user).prefetch_related("stages"):
        cards.append({"quest": quest, "summary": grading.team_summary(quest, grading.team_of(quest, user))})
    return render(request, "quests/student_home.html", {
        "cards": cards, "nav": "home",
        "dodge_sections": [tr(request, "sec_" + k) for k in SECTIONS if k != "roles"],
    })


@login_required
def quest_play(request, pk, section="intro"):
    quest = _quest_for_play(request, pk)
    if section not in SECTIONS:
        raise Http404
    user = request.user
    preview = user.is_teacher
    team = None if preview else ensure_team(quest, user)
    summary = grading.team_summary(quest, team)

    sections = [(k, tr(request, "sec_" + k), SECTION_ICONS[k]) for k in SECTIONS
                if k != "roles" or not quest.is_individual]
    keys = [k for k, _, _ in sections]
    nxt = keys[keys.index(section) + 1] if section in keys and keys.index(section) + 1 < len(keys) else None

    ctx = {"quest": quest, "section": section, "preview": preview, "team": team, "summary": summary,
           "sections": sections, "next_section": nxt, "nav": "home"}
    if team:
        ctx["memberships"] = Membership.objects.filter(team=team).select_related("student", "role")
        my = Membership.objects.filter(team=team, student=user).first()
        ctx["my_role"] = my.role if my else None
    if section == "roles":
        ctx["roles"] = quest.roles.all()
        if not team and not preview:
            ctx["team_form"] = TeamJoinForm(quest=quest, user=user)
    elif section == "process":
        stages = list(quest.stages.prefetch_related("tests"))
        rows = grading.stage_rows(stages, summary["progress"], preview=preview)
        if rows:
            try:
                idx = int(request.GET.get("stage", ""))
            except ValueError:
                idx = next((i for i, r in enumerate(rows) if r["state"] == "open"), len(rows) - 1)
            idx = min(max(idx, 0), len(rows) - 1)
            ctx["current"] = rows[idx]
            ctx["current_index"] = idx
        ctx["stage_rows"] = rows
    elif section == "resources":
        ctx["resources"] = quest.resources.all()
    elif section == "evaluation":
        ctx["criteria_rows"] = [(c, summary["scores"].get(c.pk)) for c in summary["criteria"]]
        ctx["auto_stages"] = [s for s in summary["stages"] if s.kind != Stage.OPEN]
    elif section == "conclusion":
        feedback = None if preview else Feedback.objects.filter(quest=quest, student=user).first()
        answers = feedback.answers if feedback else []
        ctx["feedback"] = feedback
        ctx["reflection"] = [(i, q, answers[i] if i < len(answers) else "")
                             for i, q in enumerate(quest.reflection_list)]
    return render(request, "quests/play.html", ctx)


@login_required
@require_POST
def team_join(request, pk):
    quest = _quest_for_play(request, pk)
    user = request.user
    if user.is_teacher:
        raise PermissionDenied
    if grading.team_of(quest, user) is None:
        form = TeamJoinForm(request.POST, quest=quest, user=user)
        if form.is_valid():
            with transaction.atomic():
                team = form.cleaned_data["team"] or Team.objects.create(
                    quest=quest, school_class=user.school_class, name=form.cleaned_data["new_team_name"])
                Membership.objects.create(team=team, student=user, role=form.cleaned_data["role"])
            messages.success(request, tr(request, "joined_team") + team.name)
        else:
            for error in form.non_field_errors():
                messages.error(request, error)
    return redirect("quest_section", pk=pk, section="roles")


@login_required
@require_POST
def stage_submit(request, pk, stage_pk):
    quest = _quest_for_play(request, pk)
    stage = get_object_or_404(Stage, pk=stage_pk, quest=quest)
    user = request.user
    if user.is_teacher:
        raise PermissionDenied
    stages = list(quest.stages.all())
    index = next(i for i, s in enumerate(stages) if s.pk == stage.pk)
    back = reverse("quest_section", args=[pk, "process"]) + f"?stage={index}"

    team = ensure_team(quest, user)
    if team is None:
        messages.error(request, tr(request, "need_team"))
        return redirect(back)
    progress = grading.team_progress(team, stages)
    if not grading.is_unlocked(stage, stages, progress):
        messages.error(request, tr(request, "locked"))
        return redirect(back)
    first_time = not progress[stage.pk]["done"]

    if stage.kind == Stage.QUIZ:
        try:
            choice = int(request.POST.get("choice", ""))
        except ValueError:
            return redirect(back)
        options = stage.option_list
        if not 0 <= choice < len(options):
            return redirect(back)
        passed = choice + 1 == stage.correct_option
        score = stage.points if passed else 0
        answer, details = options[choice], {"choice": choice}
        if not passed:
            messages.error(request, tr(request, "incorrect"))
    elif stage.kind == Stage.CODE:
        code = request.POST.get("code", "")[: settings.CODE_MAX_LENGTH]
        tests = [{"call": t.call, "expected": t.expected} for t in stage.tests.all()]
        details = run_tests(code, tests, timeout=settings.CODE_CHECK_TIMEOUT)
        ok = sum(1 for r in details["results"] if r["ok"])
        passed = bool(tests) and ok == len(tests) and not details["error"]
        score = grading.round_half_up(stage.points * ok / len(tests)) if tests else 0
        answer = code
        details["passed_count"], details["total"] = ok, len(tests)
        if not passed:
            messages.warning(request, tr(request, "tests_passed").format(ok=ok, total=len(tests)))
    else:
        answer = request.POST.get("answer", "").strip()
        if not answer:
            messages.warning(request, tr(request, "answer_empty"))
            return redirect(back)
        # Відкриту відповідь зараховано для переходу далі, бали виставляє вчитель у журналі
        passed, score, details = True, 0, {"manual": True, "graded": False}
        messages.info(request, tr(request, "sent_to_teacher"))

    Submission.objects.create(stage=stage, team=team, student=user, answer=answer,
                              score=score, passed=passed, details=details)
    if passed and stage.kind != Stage.OPEN:
        if first_time:
            messages.success(request, tr(request, "stage_done").format(score=score))
        if index + 1 < len(stages):
            back = reverse("quest_section", args=[pk, "process"]) + f"?stage={index + 1}"
    return redirect(back)


@login_required
@require_POST
def feedback_submit(request, pk):
    quest = _quest_for_play(request, pk)
    user = request.user
    if user.is_teacher:
        raise PermissionDenied
    feedback = Feedback.objects.filter(quest=quest, student=user).first()
    form = FeedbackForm(request.POST, instance=feedback)
    if form.is_valid():
        obj = form.save(commit=False)
        obj.quest, obj.student = quest, user
        obj.answers = [request.POST.get(f"r_{i}", "").strip()[:2000] for i in range(len(quest.reflection_list))]
        obj.save()
        messages.success(request, tr(request, "feedback_sent"))
    else:
        messages.warning(request, tr(request, "rate_stars"))
    if request.POST.get("next") == "results":
        return redirect("quest_results", pk=pk)
    return redirect("quest_section", pk=pk, section="conclusion")


@login_required
def quest_results(request, pk):
    """«Мої результати» за одним вебквестом: бали, оцінка, бейджі та форма відгуку."""
    quest = _quest_for_play(request, pk)
    user = request.user
    if user.is_teacher:
        return redirect("journal", pk=pk)
    team = grading.team_of(quest, user)
    summary = grading.team_summary(quest, team)
    feedback = Feedback.objects.filter(quest=quest, student=user).first()
    answers = feedback.answers if feedback else []
    return render(request, "quests/quest_results.html", {
        "quest": quest, "team": team, "summary": summary, "feedback": feedback,
        "badges": [b for b in grading.badges(summary, feedback is not None) if b["earned"]],
        "rows": grading.stage_rows(summary["stages"], summary["progress"]),
        "reflection": [(i, q, answers[i] if i < len(answers) else "")
                       for i, q in enumerate(quest.reflection_list)],
        "nav": "results",
    })


@login_required
def my_results(request):
    user = request.user
    if user.is_teacher:
        return redirect("teacher_quests")
    overview = grading.student_overview(user, student_quests(user))
    return render(request, "quests/my_results.html", {**overview, "nav": "results"})


# ---------------------------------------------------------------- учитель

def _teacher_quests_qs(user):
    return Quest.objects.all() if user.is_platform_admin else Quest.objects.filter(author=user)


@teacher_required
def teacher_quests(request):
    quests = _teacher_quests_qs(request.user).annotate(
        n_stages=Count("stages", distinct=True), n_teams=Count("teams", distinct=True))
    return render(request, "quests/teacher_quests.html", {
        "quests": quests.prefetch_related("classes"), "nav": "tquests",
        "classes": SchoolClass.objects.all(),
    })


def _formsets(request, quest):
    data = request.POST if request.method == "POST" else None
    return {
        "roles": RoleFormSet(data, instance=quest, prefix="roles"),
        "resources": ResourceFormSet(data, instance=quest, prefix="resources"),
        "criteria": CriterionFormSet(data, instance=quest, prefix="criteria"),
    }


@teacher_required
def quest_edit(request, pk=None):
    quest = _quest_for_edit(request, pk) if pk else Quest(author=request.user)
    form = QuestForm(request.POST or None, instance=quest)
    formsets = _formsets(request, quest)
    if request.method == "POST":
        if form.is_valid() and all(fs.is_valid() for fs in formsets.values()):
            with transaction.atomic():
                quest = form.save()
                for fs in formsets.values():
                    fs.instance = quest
                    fs.save()
            if request.POST.get("then") == "publish":
                return quest_publish(request, quest.pk)
            messages.success(request, tr(request, "saved_ok"))
            return redirect("quest_edit", pk=quest.pk)
        messages.error(request, tr(request, "form_errors"))
    items = grading.checklist(quest)
    published_modal = None
    if quest.pk and request.GET.get("published") and quest.is_published:
        published_modal = quest
    return render(request, "quests/quest_edit.html", {
        "quest": quest, "form": form, "formsets": formsets, "nav": "builder",
        "checklist": [(key, tr(request, key), ok) for key, ok in items],
        "readiness": grading.readiness(items), "can_publish": grading.can_publish(items),
        "stages": quest.stages.prefetch_related("tests") if quest.pk else [],
        "new_stage_form": NewStageForm(), "published_modal": published_modal,
    })


@teacher_required
@require_POST
def quest_publish(request, pk):
    quest = _quest_for_edit(request, pk)
    if quest.is_published and request.POST.get("then") != "publish":
        quest.status = Quest.DRAFT
        quest.save(update_fields=["status", "updated"])
        messages.info(request, tr(request, "unpublished_ok"))
        return redirect("quest_edit", pk=pk)
    items = grading.checklist(quest)
    missing = [tr(request, key) for key, ok in items if not ok]
    if not grading.can_publish(items):
        messages.error(request, tr(request, "publish_blocked") + " " + "; ".join(missing))
        return redirect("quest_edit", pk=pk)
    quest.status = Quest.PUBLISHED
    quest.save(update_fields=["status", "updated"])
    if missing:
        messages.warning(request, tr(request, "published_missing") + "; ".join(missing))
    return redirect(reverse("quest_edit", args=[pk]) + "?published=1")


@teacher_required
@require_POST
def quest_delete(request, pk):
    quest = _quest_for_edit(request, pk)
    quest.delete()
    messages.success(request, tr(request, "deleted_ok"))
    return redirect("teacher_quests")


@teacher_required
@require_POST
def stage_quick_add(request, pk):
    quest = _quest_for_edit(request, pk)
    form = NewStageForm(request.POST)
    if not form.is_valid():
        messages.warning(request, tr(request, "stage_title_needed"))
        return redirect(reverse("quest_edit", args=[pk]) + "#stages")
    kind = form.cleaned_data["kind"]
    defaults = {Stage.CODE: {"points": 20, "starter_code": "def solve(x):\n    return x\n"},
                Stage.QUIZ: {"points": 10}, Stage.OPEN: {"points": 20}}[kind]
    stage = Stage.objects.create(quest=quest, title=form.cleaned_data["title"], kind=kind,
                                 order=quest.stages.count() + 1, **defaults)
    return redirect("stage_edit", pk=pk, stage_pk=stage.pk)


@teacher_required
def stage_edit(request, pk, stage_pk=None):
    quest = _quest_for_edit(request, pk)
    if stage_pk:
        stage = get_object_or_404(Stage, pk=stage_pk, quest=quest)
    else:
        stage = Stage(quest=quest, order=quest.stages.count() + 1)
    form = StageForm(request.POST or None, instance=stage)
    if request.method == "POST":
        if form.is_valid():
            with transaction.atomic():
                form.save()
            messages.success(request, tr(request, "saved_ok"))
            return redirect(reverse("quest_edit", args=[quest.pk]) + "#stages")
        messages.error(request, tr(request, "form_errors"))
    return render(request, "quests/stage_edit.html",
                  {"quest": quest, "stage": stage, "form": form, "nav": "builder"})


@teacher_required
@require_POST
def stage_delete(request, pk, stage_pk):
    quest = _quest_for_edit(request, pk)
    get_object_or_404(Stage, pk=stage_pk, quest=quest).delete()
    messages.success(request, tr(request, "deleted_ok"))
    return redirect(reverse("quest_edit", args=[quest.pk]) + "#stages")


@teacher_required
@require_POST
def stage_move(request, pk, stage_pk):
    """Переміщує етап на одну позицію вгору."""
    quest = _quest_for_edit(request, pk)
    stages = list(quest.stages.all())
    i = next((n for n, s in enumerate(stages) if s.pk == stage_pk), None)
    if i:
        stages[i - 1], stages[i] = stages[i], stages[i - 1]
        with transaction.atomic():
            for n, s in enumerate(stages, start=1):
                if s.order != n:
                    s.order = n
                    s.save(update_fields=["order"])
    return redirect(reverse("quest_edit", args=[quest.pk]) + "#stages")


def _journal_rows(quest, class_id):
    teams = quest.teams.select_related("school_class")
    if class_id:
        teams = teams.filter(school_class_id=class_id)
    rows = []
    for team in teams:
        s = grading.team_summary(quest, team)
        rows.append({
            "team": team,
            "members": Membership.objects.filter(team=team).select_related("student", "role"),
            "cells": [{"stage": st, "best": s["progress"][st.pk]["best"],
                       "attempted": s["progress"][st.pk]["attempts"] > 0, "last": s["progress"][st.pk]["last"]}
                      for st in s["stages"]],
            "rubric_cells": [(c, s["scores"].get(c.pk)) for c in s["criteria"]],
            "summary": s,
        })
    return rows


@teacher_required
def journal_home(request):
    # Відкриваємо вебквест, у якому найбільше команд (там є що оцінювати)
    quest = _teacher_quests_qs(request.user).annotate(n_teams=Count("teams")).order_by("-n_teams", "-updated").first()
    if quest is None:
        return redirect("teacher_quests")
    return redirect("journal", pk=quest.pk)


@teacher_required
def journal(request, pk):
    quest = _quest_for_edit(request, pk)
    class_id = request.GET.get("class") or request.POST.get("class") or ""
    class_id = class_id if class_id.isdigit() else ""
    if not class_id and request.method == "GET" and "class" not in request.GET:
        first = quest.classes.first()
        class_id = str(first.pk) if first else ""
    criteria = list(quest.criteria.all())

    if request.method == "POST":
        teams = quest.teams.all()
        if class_id:
            teams = teams.filter(school_class_id=class_id)
        open_stages = list(quest.stages.filter(kind=Stage.OPEN))
        with transaction.atomic():
            for team in teams:
                for st in open_stages:
                    raw = request.POST.get(f"s_{team.pk}_{st.pk}", "").strip()
                    last = Submission.objects.filter(team=team, stage=st).order_by("-created", "-id").first()
                    if last is not None and raw.isdigit():
                        last.score = min(int(raw), st.points)
                        last.details = {**last.details, "graded": True}
                        last.save(update_fields=["score", "details"])
                for c in criteria:
                    raw = request.POST.get(f"r_{team.pk}_{c.pk}", "").strip()
                    if raw == "":
                        RubricScore.objects.filter(team=team, criterion=c).delete()
                    elif raw.isdigit():
                        RubricScore.objects.update_or_create(
                            team=team, criterion=c, defaults={"score": min(int(raw), c.max_points)})
        messages.success(request, tr(request, "saved_ok"))
        return redirect(reverse("journal", args=[pk]) + f"?class={class_id}")

    without_team = []
    if class_id:
        in_teams = Membership.objects.filter(team__quest=quest).values_list("student_id", flat=True)
        without_team = User.objects.filter(school_class_id=class_id, role=User.STUDENT).exclude(pk__in=in_teams)
    metric_teams = quest.teams.filter(school_class_id=class_id) if class_id else quest.teams.all()
    return render(request, "quests/journal.html", {
        "quest": quest, "rows": _journal_rows(quest, class_id), "stages": list(quest.stages.all()),
        "metrics": grading.quest_metrics(quest, metric_teams),
        "criteria": criteria, "classes": SchoolClass.objects.all(), "class_id": class_id,
        "without_team": without_team, "quests": _teacher_quests_qs(request.user), "nav": "journal",
    })


@teacher_required
def journal_csv(request, pk):
    quest = _quest_for_edit(request, pk)
    class_id = request.GET.get("class", "")
    class_id = class_id if class_id.isdigit() else ""
    stages = list(quest.stages.all())
    criteria = list(quest.criteria.all())
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="journal_{quest.access_code}.csv"'
    response.write("﻿")  # BOM, щоб Excel правильно показав кирилицю
    writer = csv.writer(response, delimiter=";")
    writer.writerow(["Клас", "Команда", "Учень", "Роль"] + [f"Е{i} {s.title}" for i, s in enumerate(stages, 1)]
                    + ["Авто"] + [f"К{i} {c.name}" for i, c in enumerate(criteria, 1)] + ["Рубрика", "Оцінка"])
    for row in _journal_rows(quest, class_id):
        s = row["summary"]
        tail = ([c["best"] if c["attempted"] else "" for c in row["cells"]] + [s["auto"]]
                + [v if v is not None else "" for _, v in row["rubric_cells"]]
                + [s["rubric"], s["grade"] if s["grade"] is not None else ""])
        for m in row["members"]:
            writer.writerow([row["team"].school_class or "", row["team"].name, m.student.display_name,
                             m.role.name if m.role else ""] + tail)
    return response


@teacher_required
def feedback_overview(request):
    quests = _teacher_quests_qs(request.user).annotate(avg=Avg("feedback__rating"), n=Count("feedback"))
    blocks = [{"quest": q, "items": q.feedback.select_related("student", "student__school_class")} for q in quests]
    return render(request, "quests/feedback.html", {"blocks": blocks, "nav": "feedback"})
