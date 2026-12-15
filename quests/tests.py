"""Автоматичні тести ІнфоКвест. Запуск: python manage.py test"""
from django.core.management import call_command
from django.test import TestCase as DjangoTestCase
from django.urls import reverse

from . import grading
from .checker import run_tests
from .models import Quest, RubricScore, Stage, Submission, Team, User


class GradingTests(DjangoTestCase):
    def test_twelve_point_scale(self):
        self.assertEqual(grading.to_twelve(100, 100, 12, 12), 12)
        self.assertEqual(grading.to_twelve(0, 100, 0, 12), 1)
        self.assertEqual(grading.to_twelve(50, 100, 6, 12), 6)
        # 12 * 61 / 112 = 6.53… → 7
        self.assertEqual(grading.to_twelve(55, 100, 6, 12), 7)
        self.assertIsNone(grading.to_twelve(0, 0, 0, 0))
        # приклад з підрозділу 2.3: 65 балів за етапи + 11 за рубрикою → 12 × 76 / 112 ≈ 8,1 → 8
        self.assertEqual(grading.to_twelve(65, 100, 11, 12), 8)

    def test_publish_rule(self):
        items = [("a", True)] * 9 + [("b", False)] * 2
        self.assertTrue(grading.can_publish(items))
        self.assertFalse(grading.can_publish(items[:8] + [("b", False)] * 3))
        self.assertEqual(grading.readiness(items), 82)

    def test_round_half_up(self):
        self.assertEqual(grading.round_half_up(6.5), 7)
        self.assertEqual(grading.round_half_up(2.49), 2)


class CheckerTests(DjangoTestCase):
    TESTS = [{"call": "f(2)", "expected": "4"}, {"call": "f(-3)", "expected": "9"}]

    def test_correct_solution(self):
        result = run_tests("def f(x):\n    return x * x\n", self.TESTS)
        self.assertIsNone(result["error"])
        self.assertTrue(all(r["ok"] for r in result["results"]))

    def test_wrong_and_syntax_error(self):
        self.assertFalse(run_tests("def f(x): return x", self.TESTS)["results"][0]["ok"])
        self.assertIn("SyntaxError", run_tests("def f(x) return x", self.TESTS)["error"])

    def test_timeout(self):
        result = run_tests("while True:\n    pass\n", self.TESTS, timeout=2)
        self.assertIn("2", result["error"])
        self.assertFalse(any(r["ok"] for r in result["results"]))


class FlowTests(DjangoTestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", verbosity=0)
        cls.quest = Quest.objects.get(access_code="INF-104")
        cls.student = User.objects.get(username="s103")
        cls.teacher = User.objects.get(username="teacher")

    def test_checklist_passes_for_demo(self):
        self.assertTrue(all(ok for _, ok in grading.checklist(self.quest)))

    def test_student_flow(self):
        self.client.force_login(self.student)
        self.assertContains(self.client.get(reverse("student_home")), self.quest.title)

        # без команди подати відповідь не можна
        stage1 = self.quest.stages.get(order=1)
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage1.pk]), {"choice": "1"})
        self.assertFalse(Submission.objects.exists())

        # створюємо команду
        self.client.post(reverse("team_join", args=[self.quest.pk]), {"new_team_name": "Тест"})
        team = Team.objects.get(name="Тест")

        # етап 2 ще закритий
        stage2 = self.quest.stages.get(order=2)
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage2.pk]), {"code": "x"})
        self.assertFalse(Submission.objects.filter(stage=stage2).exists())

        # правильна відповідь на етап 1 (варіант №2 → індекс 1)
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage1.pk]), {"choice": "1"})
        self.assertTrue(Submission.objects.get(stage=stage1).passed)

        # код для етапу 2 перевіряється на сервері
        code = ("def bubble_sort(a):\n    a = list(a)\n    for i in range(len(a)):\n"
                "        for j in range(len(a) - 1 - i):\n            if a[j] > a[j + 1]:\n"
                "                a[j], a[j + 1] = a[j + 1], a[j]\n    return a\n")
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage2.pk]), {"code": code})
        sub = Submission.objects.get(stage=stage2)
        self.assertTrue(sub.passed)
        self.assertEqual(sub.score, stage2.points)

        summary = grading.team_summary(self.quest, team)
        self.assertEqual(summary["auto"], 30)
        self.assertIsNone(summary["grade"])  # рубрику ще не заповнено

        # етап 3: підрахунок обмінів
        stage3 = self.quest.stages.get(order=3)
        swaps = ("def count_swaps(a):\n    a = list(a)\n    s = 0\n    for i in range(len(a)):\n"
                 "        for j in range(len(a) - 1 - i):\n            if a[j] > a[j + 1]:\n"
                 "                a[j], a[j + 1] = a[j + 1], a[j]\n                s += 1\n    return s\n")
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage3.pk]), {"code": swaps})
        self.assertTrue(Submission.objects.get(stage=stage3).passed)

        # етап 4: відкрита відповідь зараховується, але бали ставить учитель
        stage4 = self.quest.stages.get(order=4)
        self.client.post(reverse("stage_submit", args=[self.quest.pk, stage4.pk]), {"answer": "Таблиця вимірювань"})
        sub4 = Submission.objects.get(stage=stage4)
        self.assertTrue(sub4.passed)
        self.assertEqual(sub4.score, 0)

        # учитель оцінює відкритий етап і заповнює рубрику в журналі
        self.client.force_login(self.teacher)
        data = {f"r_{team.pk}_{c.pk}": "2" for c in self.quest.criteria.all()}
        data[f"s_{team.pk}_{stage4.pk}"] = "15"
        self.client.post(reverse("journal", args=[self.quest.pk]), data)
        self.assertEqual(RubricScore.objects.filter(team=team).count(), 4)
        self.assertEqual(Submission.objects.get(stage=stage4).score, 15)
        summary = grading.team_summary(self.quest, team)
        # авто: 10 + 20 + 20 + 15 = 65; рубрика 8; 12 × 73 / 112 = 7,8 → 8
        self.assertEqual(summary["auto"], 65)
        self.assertEqual(summary["grade"], 8)

        csv = self.client.get(reverse("journal_csv", args=[self.quest.pk]))
        self.assertIn("Тест", csv.content.decode("utf-8-sig"))

    def test_individual_mode_creates_team(self):
        self.quest.work_mode = Quest.INDIVIDUAL
        self.quest.save()
        self.client.force_login(self.student)
        self.client.get(reverse("quest_section", args=[self.quest.pk, "process"]))
        self.assertEqual(Team.objects.filter(quest=self.quest, members=self.student).count(), 1)

    def test_all_student_sections_render(self):
        self.client.force_login(User.objects.get(username="s101"))
        for section in ["intro", "task", "roles", "process", "resources", "evaluation", "conclusion"]:
            self.assertEqual(self.client.get(reverse("quest_section", args=[self.quest.pk, section])).status_code,
                             200, section)
        self.assertEqual(self.client.get(reverse("my_results")).status_code, 200)
        self.assertEqual(self.client.get(reverse("student_home")).status_code, 200)

    def test_feedback_with_reflection(self):
        self.client.force_login(self.student)
        self.client.post(reverse("feedback_submit", args=[self.quest.pk]),
                         {"rating": "5", "text": "Цікаво", "r_0": "Бульбашка повільна", "r_1": "", "r_2": "Більше часу"})
        from .models import Feedback
        fb = Feedback.objects.get(quest=self.quest, student=self.student)
        self.assertEqual(fb.rating, 5)
        self.assertEqual(fb.answers[0], "Бульбашка повільна")
        self.client.force_login(self.teacher)
        self.assertContains(self.client.get(reverse("feedback_overview")), "Цікаво")

    def test_student_cannot_open_teacher_pages(self):
        self.client.force_login(self.student)
        response = self.client.get(reverse("quest_edit", args=[self.quest.pk]))
        self.assertNotEqual(response.status_code, 200)

    def test_other_class_cannot_access(self):
        other = User.objects.get(username="s301")  # 11-А, не призначено
        self.client.force_login(other)
        self.assertEqual(self.client.get(reverse("quest_section", args=[self.quest.pk, "intro"])).status_code, 403)

    def test_teacher_builder_pages(self):
        self.client.force_login(self.teacher)
        for url in [reverse("teacher_quests"), reverse("quest_create"), reverse("quest_edit", args=[self.quest.pk]),
                    reverse("stage_create", args=[self.quest.pk]), reverse("journal", args=[self.quest.pk]),
                    reverse("feedback_overview"), reverse("journal_home"),
                    reverse("quest_section", args=[self.quest.pk, "process"])]:
            self.assertEqual(self.client.get(url).status_code, 200, url)

    def test_create_quest_and_quiz_validation(self):
        self.client.force_login(self.teacher)
        data = {
            "title": "Новий", "topic": "", "grade": "9", "task_type": "design", "work_mode": "team",
            "duration": "1", "reflection_questions": "",
            "intro": "", "task": "", "conclusion": "", "teacher_page": "",
        }
        for prefix in ("roles", "resources", "criteria"):
            data.update({f"{prefix}-TOTAL_FORMS": "0", f"{prefix}-INITIAL_FORMS": "0",
                         f"{prefix}-MIN_NUM_FORMS": "0", f"{prefix}-MAX_NUM_FORMS": "1000"})
        response = self.client.post(reverse("quest_create"), data)
        quest = Quest.objects.get(title="Новий")
        self.assertRedirects(response, reverse("quest_edit", args=[quest.pk]))
        self.assertTrue(quest.access_code.startswith("INF-"))

        stage_data = {"order": "1", "title": "Q", "kind": Stage.QUIZ, "points": "5", "description": "",
                      "hint": "", "options": "лише один", "correct_option": "1", "starter_code": "", "tests_text": ""}
        self.client.post(reverse("stage_create", args=[quest.pk]), stage_data)
        self.assertFalse(quest.stages.exists())

        # швидке додавання етапу з програмуванням і тести у форматі «виклик => результат»
        self.client.post(reverse("stage_quick_add", args=[quest.pk]), {"title": "Квадрат", "kind": "code"})
        stage = quest.stages.get(title="Квадрат")
        self.client.post(reverse("stage_edit", args=[quest.pk, stage.pk]), {
            "order": "1", "title": "Квадрат", "kind": "code", "points": "10", "description": "f(x)=x*x",
            "hint": "", "options": "", "correct_option": "", "starter_code": "def f(x):\n    return x\n",
            "tests_text": "f(2) => 4\nf(-3) => 9\n"})
        self.assertEqual(stage.tests.count(), 2)
        self.assertEqual(stage.tests.first().expected, "4")

        # переміщення етапу вгору
        self.client.post(reverse("stage_quick_add", args=[quest.pk]), {"title": "Другий", "kind": "open"})
        second = quest.stages.get(title="Другий")
        self.client.post(reverse("stage_move", args=[quest.pk, second.pk]))
        self.assertEqual(list(quest.stages.values_list("title", flat=True)), ["Другий", "Квадрат"])


class ResultsAndMetricsTests(DjangoTestCase):
    """Сторінка «Мої результати» за вебквестом, показники журналу та серія вебквестів (розділ 3)."""

    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", "--series", verbosity=0)
        cls.quest = Quest.objects.get(access_code="INF-102")  # «Відкриті дані громади»
        cls.student = User.objects.get(username="s103")
        cls.teacher = User.objects.get(username="teacher")

    def test_series_of_six_quests(self):
        codes = ["INF-101", "INF-102", "INF-104", "INF-111", "INF-112", "INF-121"]
        quests = Quest.objects.filter(access_code__in=codes)
        self.assertEqual(sorted(q.grade for q in quests), [10, 10, 10, 11, 11, 12])
        for q in quests:
            self.assertEqual(sum(s.points for s in q.stages.all()), 100, q.title)
            self.assertTrue(grading.can_publish(grading.checklist(q)), q.title)

    def test_open_data_matches_tables(self):
        stages = list(self.quest.stages.all())
        self.assertEqual([s.points for s in stages], [10, 20, 20, 15, 35])
        self.assertEqual(sum(c.max_points for c in self.quest.criteria.all()), 12)
        for stage in stages:
            if stage.kind == Stage.CODE:
                tests = [{"call": t.call, "expected": t.expected} for t in stage.tests.all()]
                self.assertFalse(all(r["ok"] for r in run_tests(stage.starter_code, tests)["results"]))

    def test_quest_results_page_and_feedback(self):
        self.client.force_login(self.student)
        url = reverse("quest_results", args=[self.quest.pk])
        self.assertEqual(self.client.get(url).status_code, 200)
        response = self.client.post(reverse("feedback_submit", args=[self.quest.pk]),
                                    {"rating": "4", "text": "Добре", "next": "results"})
        self.assertRedirects(response, url)
        self.assertContains(self.client.get(url), "Добре")

    def test_journal_metrics(self):
        from .models import Membership
        team = Team.objects.create(quest=self.quest, name="Аналітики", school_class=self.student.school_class)
        Membership.objects.create(team=team, student=self.student)
        stage = self.quest.stages.get(order=2)
        Submission.objects.create(stage=stage, team=team, student=self.student, score=0, passed=False)
        Submission.objects.create(stage=stage, team=team, student=self.student, score=20, passed=True)
        metrics = grading.quest_metrics(self.quest, [team])
        self.assertEqual(metrics["teams"], 1)
        self.assertEqual(metrics["avg_code_attempts"], 2.0)
        self.assertEqual(metrics["first_try_pct"], 0)
        self.assertEqual(metrics["hardest"], stage)
        self.client.force_login(self.teacher)
        self.assertContains(self.client.get(reverse("journal", args=[self.quest.pk])), "Показники вебквесту")
