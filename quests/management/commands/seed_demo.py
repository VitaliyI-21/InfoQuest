"""Створює демонстраційні дані: класи, вчителя, учнів і два вебквести.

Запуск: python manage.py seed_demo
        python manage.py seed_demo --series   # додатково решта серії з шести вебквестів (розділ 3)
Команду можна запускати повторно — наявні записи не дублюються.
"""
from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand
from django.db import transaction

from quests.models import (Criterion, Membership, Quest, Resource, Role, SchoolClass, Stage, Team,
                           TestCase, User)

from ._series import EXTRA_STUDENTS, OPEN_DATA, SERIES, SORTING

STUDENTS = {
    "10-А": [("s101", "Олена", "Коваль"), ("s102", "Максим", "Бондар"), ("s103", "Ірина", "Савчук"),
             ("s104", "Андрій", "Мельник"), ("s105", "Софія", "Ткаченко"), ("s106", "Денис", "Кравець")],
    "10-Б": [("s201", "Марія", "Лисенко"), ("s202", "Богдан", "Шевчук"), ("s203", "Анна", "Поліщук"),
             ("s204", "Артем", "Гончар")],
    "11-А": [("s301", "Вікторія", "Олійник"), ("s302", "Назар", "Руденко"), ("s303", "Дарина", "Марченко"),
             ("s304", "Тарас", "Клименко")],
}


class Command(BaseCommand):
    help = "Створює демонстраційні дані ІнфоКвест"

    def add_arguments(self, parser):
        parser.add_argument("--series", action="store_true",
                            help="Додати всю серію з шести вебквестів для 10–12 класів (табл. 3.1)")

    @transaction.atomic
    def handle(self, *args, **options):
        students = dict(STUDENTS)
        if options.get("series"):
            students.update(EXTRA_STUDENTS)
        classes = {name: SchoolClass.objects.get_or_create(name=name)[0] for name in students}

        teacher, created = User.objects.get_or_create(
            username="teacher",
            defaults={"first_name": "Віталій", "last_name": "Литвиненко", "role": User.TEACHER, "is_staff": True})
        if created:
            teacher.set_password("teacher123")
            teacher.save()
        # Група «Учителі»: доступ до адмінпанелі для керування класами, учнями й командами
        group, _ = Group.objects.get_or_create(name="Учителі")
        group.permissions.set(Permission.objects.filter(
            content_type__app_label="quests",
            content_type__model__in=["schoolclass", "user", "team", "membership"]))
        teacher.groups.add(group)

        for cls_name, people in students.items():
            for username, first, last in people:
                user, created = User.objects.get_or_create(
                    username=username,
                    defaults={"first_name": first, "last_name": last, "role": User.STUDENT,
                              "school_class": classes[cls_name]})
                if created:
                    user.set_password("student123")
                    user.save()

        q1 = self._build("INF-104", teacher, [classes["10-А"], classes["10-Б"]], SORTING)
        self._build("INF-102", teacher, [classes["10-А"], classes["10-Б"]], OPEN_DATA)
        if options.get("series"):
            for code, class_names, spec in SERIES:
                self._build(code, teacher, [classes[c] for c in class_names], spec)

        # Демо-команда, щоб журнал не був порожнім
        team, _ = Team.objects.get_or_create(quest=q1, school_class=classes["10-А"], name="Алгоритміки")
        roles = {r.name: r for r in q1.roles.all()}
        for username, role in [("s101", "Програміст"), ("s102", "Тестувальник")]:
            Membership.objects.get_or_create(team=team, student=User.objects.get(username=username),
                                             defaults={"role": roles.get(role)})

        self.stdout.write(self.style.SUCCESS(
            "Готово. Учитель: teacher / teacher123; учні: s101…s106, s201…s204, s301…s304"
            + (", s401…s404" if options.get("series") else "") + " / student123"))

    # ------------------------------------------------------------------

    def _quest(self, code, teacher, classes, **fields):
        quest, created = Quest.objects.get_or_create(access_code=code, defaults={"author": teacher, **fields})
        if created:
            quest.classes.set(classes)
        return quest, created

    def _build(self, code, teacher, classes, spec):
        """Створює вебквест за описом: ролі, етапи з тестами, ресурси, критерії рубрики."""
        quest, created = self._quest(code, teacher, classes, **spec["quest"])
        if not created:
            return quest
        Role.objects.bulk_create([Role(quest=quest, name=n, duties=d) for n, d in spec["roles"]])
        for order, st in enumerate(spec["stages"], start=1):
            st = dict(st)
            tests = st.pop("tests", [])
            stage = Stage.objects.create(quest=quest, order=order, **st)
            TestCase.objects.bulk_create([TestCase(stage=stage, call=c, expected=e) for c, e in tests])
        Resource.objects.bulk_create([Resource(quest=quest, title=t, url=u, note=n) for t, u, n in spec["resources"]])
        Criterion.objects.bulk_create([Criterion(quest=quest, name=n, description=d, max_points=3)
                                       for n, d in spec["criteria"]])
        return quest
