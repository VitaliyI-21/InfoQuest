"""Створює демонстраційні дані: класи, вчителя, учнів і два вебквести.

Запуск: python manage.py seed_demo
Команду можна запускати повторно — наявні записи не дублюються.
"""
from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand
from django.db import transaction

from quests.models import (Criterion, Membership, Quest, Resource, Role, SchoolClass, Stage, Team,
                           TestCase, User)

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

    @transaction.atomic
    def handle(self, *args, **options):
        classes = {name: SchoolClass.objects.get_or_create(name=name)[0] for name in STUDENTS}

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

        for cls_name, people in STUDENTS.items():
            for username, first, last in people:
                user, created = User.objects.get_or_create(
                    username=username,
                    defaults={"first_name": first, "last_name": last, "role": User.STUDENT,
                              "school_class": classes[cls_name]})
                if created:
                    user.set_password("student123")
                    user.save()

        q1 = self._sorting_quest(teacher, [classes["10-А"], classes["10-Б"]])
        self._passwords_quest(teacher, [classes["11-А"]])

        # Демо-команда, щоб журнал не був порожнім
        team, _ = Team.objects.get_or_create(quest=q1, school_class=classes["10-А"], name="Алгоритміки")
        roles = {r.name: r for r in q1.roles.all()}
        for username, role in [("s101", "Програміст"), ("s102", "Тестувальник")]:
            Membership.objects.get_or_create(team=team, student=User.objects.get(username=username),
                                             defaults={"role": roles.get(role)})

        self.stdout.write(self.style.SUCCESS(
            "Готово. Учитель: teacher / teacher123; учні: s101…s106, s201…s204, s301…s304 / student123"))

    # ------------------------------------------------------------------

    def _quest(self, code, teacher, classes, **fields):
        quest, created = Quest.objects.get_or_create(access_code=code, defaults={"author": teacher, **fields})
        if created:
            quest.classes.set(classes)
        return quest, created

    def _sorting_quest(self, teacher, classes):
        quest, created = self._quest(
            "INF-104", teacher, classes,
            title="Код під мікроскопом: як працюють алгоритми сортування",
            topic="Алгоритми та програмування. Алгоритми сортування",
            grade=10, task_type="analytical", work_mode=Quest.TEAM, duration=2, status=Quest.PUBLISHED,
            intro=("До вашої команди ІТ-аналітиків звернулася шкільна бібліотека: електронний каталог книжок "
                   "працює дедалі повільніше, особливо коли список треба впорядкувати за назвою чи роком видання. "
                   "Бібліотекарка підозрює, що програма використовує невдалий алгоритм сортування. Ваше завдання — "
                   "розібратися, як працюють алгоритми сортування «під мікроскопом», і порадити, що змінити."),
            task=("Підготуйте технічний звіт для шкільної бібліотеки. У звіті порівняйте алгоритми сортування, "
                  "наведіть власну реалізацію сортування бульбашкою мовою Python, результати вимірювання часу "
                  "виконання та обґрунтовану рекомендацію, який спосіб сортування використати в каталозі."),
            conclusion=("Ви дослідили, чому один і той самий результат можна отримати алгоритмами різної "
                        "ефективності. Подумайте: як зміниться ваша рекомендація, якщо в каталозі буде мільйон "
                        "записів? Які алгоритми варто дослідити далі (сортування злиттям, швидке сортування)? "
                        "Дайте відповіді на питання рефлексії та залиште відгук про вебквест."),
            reflection_questions=("Чого нового ви дізналися про алгоритми сортування?\n"
                                  "Яка роль у команді була найскладнішою і чому?\n"
                                  "Що варто покращити наступного разу?"),
            teacher_page=("10 клас, розділ «Алгоритми та програмування», 2 уроки. Урок 1 — етапи 1–3, урок 2 — "
                          "етапи 4–5 і рефлексія. Команди по 3–4 учні. Відкриті етапи 4 і 5 оцінюються "
                          "вчителем у журналі; рубрика — 4 критерії по 3 бали."),
        )
        if not created:
            return quest
        Role.objects.bulk_create([
            Role(quest=quest, name="Програміст", duties="Пише та виправляє код функцій сортування."),
            Role(quest=quest, name="Аналітик", duties="Рахує порівняння й обміни, вимірює час, робить висновки."),
            Role(quest=quest, name="Тестувальник", duties="Добирає тестові дані й перевіряє крайні випадки."),
            Role(quest=quest, name="Дизайнер звіту", duties="Оформлює технічний звіт і рекомендацію для бібліотеки."),
        ])
        Stage.objects.create(
            quest=quest, order=1, kind=Stage.QUIZ, points=10, title="Скільки порівнянь?",
            description=("Скільки порівнянь виконує сортування бульбашкою без оптимізації для списку з 5 елементів, "
                         "якщо кожен прохід порівнює всі ще не впорядковані сусідні пари?"),
            hint="На першому проході 4 порівняння, на другому — 3, і так далі.",
            options="5\n10\n20\n25", correct_option=2)
        s2 = Stage.objects.create(
            quest=quest, order=2, kind=Stage.CODE, points=20, title="Сортування бульбашкою",
            description=("Напишіть функцію bubble_sort(a), яка повертає новий список, відсортований за "
                         "зростанням, методом бульбашки. Не використовуйте sorted() і .sort()."),
            hint="Два вкладені цикли: на кожному проході найбільший елемент «спливає» в кінець.",
            starter_code="def bubble_sort(a):\n    a = list(a)\n    # ваш код\n    return a\n")
        TestCase.objects.bulk_create([
            TestCase(stage=s2, call="bubble_sort([3, 1, 2])", expected="[1, 2, 3]"),
            TestCase(stage=s2, call="bubble_sort([])", expected="[]"),
            TestCase(stage=s2, call="bubble_sort([5, -1, 5, 0, -3])", expected="[-3, -1, 0, 5, 5]"),
        ])
        s3 = Stage.objects.create(
            quest=quest, order=3, kind=Stage.CODE, points=20, title="Підрахунок обмінів",
            description=("Напишіть функцію count_swaps(a), яка повертає кількість обмінів, що виконає "
                         "сортування бульбашкою для списку a. Сам список змінювати не потрібно."),
            hint="Скопіюйте свою bubble_sort і додайте лічильник, який збільшується під час кожного обміну.",
            starter_code="def count_swaps(a):\n    a = list(a)\n    swaps = 0\n    # ваш код\n    return swaps\n")
        TestCase.objects.bulk_create([
            TestCase(stage=s3, call="count_swaps([1, 2, 3])", expected="0"),
            TestCase(stage=s3, call="count_swaps([3, 1, 2])", expected="2"),
            TestCase(stage=s3, call="count_swaps([4, 3, 2, 1])", expected="6"),
        ])
        Stage.objects.create(
            quest=quest, order=4, kind=Stage.OPEN, points=20, title="Дослідження часу виконання",
            description=("За допомогою модуля timeit виміряйте час сортування списків із 100, 1000 і 3000 "
                         "випадкових чисел функцією bubble_sort і вбудованою sorted(). Наведіть таблицю "
                         "результатів і поясніть, як змінюється час зі зростанням розміру списку."),
            hint="timeit.timeit(lambda: bubble_sort(data), number=3)")
        Stage.objects.create(
            quest=quest, order=5, kind=Stage.OPEN, points=30, title="Технічний звіт для бібліотеки",
            description=("Подайте підсумковий звіт: текст (10–15 речень) або посилання на документ чи "
                         "презентацію. Звіт має містити порівняння алгоритмів, результати вимірювань і "
                         "обґрунтовану рекомендацію для електронного каталогу."))
        Resource.objects.bulk_create([
            Resource(quest=quest, title="Документація Python: Sorting Techniques",
                     url="https://docs.python.org/3/howto/sorting.html", note="Вбудовані засоби сортування"),
            Resource(quest=quest, title="Документація Python: модуль timeit",
                     url="https://docs.python.org/3/library/timeit.html", note="Вимірювання часу виконання"),
            Resource(quest=quest, title="VisuAlgo: візуалізація алгоритмів сортування",
                     url="https://visualgo.net/en/sorting", note="Покроково показує роботу алгоритмів"),
        ])
        Criterion.objects.bulk_create([
            Criterion(quest=quest, name="Коректність коду", max_points=3,
                      description="3 — функції правильні й охайні; 1 — є помилки"),
            Criterion(quest=quest, name="Аналіз ефективності", max_points=3,
                      description="3 — вимірювання часу і висновок про складність"),
            Criterion(quest=quest, name="Якість звіту", max_points=3,
                      description="3 — чітка рекомендація з аргументами"),
            Criterion(quest=quest, name="Командна взаємодія", max_points=3,
                      description="3 — кожен виконав свою роль"),
        ])
        return quest

    def _passwords_quest(self, teacher, classes):
        quest, created = self._quest(
            "SEC-211", teacher, classes,
            title="Фортеця паролів",
            topic="Інформаційна безпека. Рядки в Python",
            grade=11, task_type="design", work_mode=Quest.TEAM, duration=2, status=Quest.PUBLISHED,
            intro=("Після витоку даних у шкільному чаті адміністрація просить вашу команду розробити "
                   "перевірку надійності паролів для нового порталу. Чи зможете ви побудувати фортецю, "
                   "яку не зламає словникова атака?"),
            task=("Розробіть функцію перевірки надійності пароля, обґрунтуйте вимоги до паролів і "
                  "підготуйте пам'ятку для учнів школи з правилами безпечних паролів."),
            conclusion=("Надійний пароль — лише один рівень захисту. Обговоріть, навіщо потрібні менеджери "
                        "паролів і двофакторна автентифікація."),
            reflection_questions="Які ваші паролі варто змінити після цього вебквесту?\nЩо було найкориснішим?",
        )
        if not created:
            return quest
        Role.objects.bulk_create([
            Role(quest=quest, name="Програміст", duties="Реалізує функцію перевірки."),
            Role(quest=quest, name="Аналітик безпеки", duties="Досліджує типові атаки на паролі."),
            Role(quest=quest, name="Автор пам'ятки", duties="Готує пам'ятку для учнів."),
        ])
        Stage.objects.create(
            quest=quest, order=1, kind=Stage.QUIZ, points=10, title="Словникова атака",
            description="Який із паролів найстійкіший до словникової атаки?",
            options="password2026\nqwerty123\nKyiv!Rain-73-lamp\n11111111", correct_option=3)
        s2 = Stage.objects.create(
            quest=quest, order=2, kind=Stage.CODE, points=30, title="Функція is_strong",
            description=("Напишіть функцію is_strong(p), яка повертає True, якщо пароль має щонайменше "
                         "12 символів і містить велику літеру, малу літеру, цифру та спеціальний символ."),
            starter_code="def is_strong(p):\n    # ваш код\n    return False\n")
        TestCase.objects.bulk_create([
            TestCase(stage=s2, call="is_strong('Kyiv!Rain-73-lamp')", expected="True"),
            TestCase(stage=s2, call="is_strong('short1!A')", expected="False"),
            TestCase(stage=s2, call="is_strong('alllowercase123!')", expected="False"),
            TestCase(stage=s2, call="is_strong('NoDigitsHere!!')", expected="False"),
        ])
        Stage.objects.create(
            quest=quest, order=3, kind=Stage.OPEN, points=20, title="Пам'ятка для учнів",
            description="Складіть пам'ятку з 5–7 правил безпечних паролів з короткими поясненнями.")
        Resource.objects.bulk_create([
            Resource(quest=quest, title="OWASP: Authentication Cheat Sheet",
                     url="https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"),
            Resource(quest=quest, title="Документація Python: рядкові методи",
                     url="https://docs.python.org/3/library/stdtypes.html#string-methods"),
        ])
        Criterion.objects.bulk_create([
            Criterion(quest=quest, name="Коректність функції", max_points=4),
            Criterion(quest=quest, name="Обґрунтування вимог", max_points=4),
            Criterion(quest=quest, name="Якість пам'ятки", max_points=4),
        ])
        return quest
