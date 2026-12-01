"""Модель даних платформи ІнфоКвест.

Сутності відповідають табл. 2.2 кваліфікаційної роботи: користувач, клас,
вебквест, роль, етап, тест, ресурс, критерій рубрики, команда, подання,
оцінка за рубрикою, відгук.
"""
import secrets

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class SchoolClass(models.Model):
    name = models.CharField("Назва", max_length=20, unique=True)
    year = models.CharField("Навчальний рік", max_length=9, default="2026/2027")

    class Meta:
        ordering = ["name"]
        verbose_name = "Клас"
        verbose_name_plural = "Класи"

    def __str__(self):
        return self.name


class User(AbstractUser):
    STUDENT = "student"
    TEACHER = "teacher"
    ADMIN = "admin"
    ROLE_CHOICES = [
        (STUDENT, "Учень"),
        (TEACHER, "Учитель"),
        (ADMIN, "Адміністратор"),
    ]
    LANG_CHOICES = [("uk", "Українська"), ("en", "English")]

    role = models.CharField("Роль", max_length=10, choices=ROLE_CHOICES, default=STUDENT)
    school_class = models.ForeignKey(
        SchoolClass, verbose_name="Клас", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="students",
    )
    language = models.CharField("Мова інтерфейсу", max_length=2, choices=LANG_CHOICES, default="uk")

    class Meta:
        verbose_name = "Користувач"
        verbose_name_plural = "Користувачі"

    @property
    def is_teacher(self):
        return self.role in (self.TEACHER, self.ADMIN) or self.is_superuser

    @property
    def is_platform_admin(self):
        return self.role == self.ADMIN or self.is_superuser

    @property
    def display_name(self):
        return self.get_full_name() or self.username


class Quest(models.Model):
    """Вебквест, побудований за моделлю Б. Доджа."""

    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"
    STATUS_CHOICES = [(DRAFT, "Чернетка"), (PUBLISHED, "Опубліковано"), (ARCHIVED, "В архіві")]

    # Таксономія завдань Б. Доджа (12 типів)
    TASK_TYPES = [
        ("retelling", "Переказ"),
        ("compilation", "Компіляція"),
        ("mystery", "Загадка"),
        ("journalistic", "Журналістське розслідування"),
        ("design", "Проєктування"),
        ("creative", "Творчий продукт"),
        ("consensus", "Досягнення консенсусу"),
        ("persuasion", "Переконання"),
        ("self_knowledge", "Самопізнання"),
        ("analytical", "Аналітичне завдання"),
        ("judgment", "Оцінювання"),
        ("scientific", "Наукове дослідження"),
    ]

    # Індивідуальне оформлення картки вебквесту
    COVERS = [
        ("ocean", "Океан"), ("forest", "Ліс"), ("sunset", "Захід сонця"), ("grape", "Виноград"),
        ("berry", "Ягода"), ("lagoon", "Лагуна"), ("honey", "Мед"), ("night", "Ніч"),
    ]
    ICONS = [
        ("code-2", "Код"), ("database", "Дані"), ("shield-check", "Безпека"), ("bar-chart-3", "Аналітика"),
        ("cpu", "Пристрої"), ("globe", "Мережа"), ("map", "Маршрут"), ("bot", "Штучний інтелект"),
        ("lightbulb", "Ідея"), ("search", "Розслідування"), ("puzzle", "Загадка"), ("rocket", "Проєкт"),
    ]
    # Іконка за замовчуванням залежно від типу завдання
    TASK_ICONS = {
        "retelling": "book-open", "compilation": "layers", "mystery": "puzzle", "journalistic": "search",
        "design": "rocket", "creative": "palette", "consensus": "users", "persuasion": "megaphone",
        "self_knowledge": "user", "analytical": "bar-chart-3", "judgment": "scale", "scientific": "flask-conical",
    }

    title = models.CharField("Назва", max_length=200)
    topic = models.CharField("Тема програми", max_length=200, blank=True)
    grade = models.PositiveSmallIntegerField(
        "Клас (рік навчання)", default=10,
        validators=[MinValueValidator(5), MaxValueValidator(11)],
    )
    task_type = models.CharField(
        "Тип завдання", max_length=20, choices=TASK_TYPES, default="analytical",
        help_text="Для інформатики рекомендовано аналітичні, проєктувальні, наукові та оцінювальні завдання.")
    TEAM = "team"
    INDIVIDUAL = "individual"
    MODE_CHOICES = [(TEAM, "Командний"), (INDIVIDUAL, "Індивідуальний")]
    work_mode = models.CharField("Режим роботи", max_length=10, choices=MODE_CHOICES, default=TEAM)
    duration = models.PositiveSmallIntegerField("Тривалість, уроків", default=2,
                                                validators=[MinValueValidator(1), MaxValueValidator(20)])
    cover = models.CharField("Колір картки", max_length=12, choices=COVERS, blank=True,
                             help_text="Якщо не обрано, колір призначається автоматично.")
    icon = models.CharField("Іконка", max_length=24, choices=ICONS, blank=True,
                            help_text="Якщо не обрано, іконка залежить від типу завдання.")
    intro = models.TextField("Вступ", blank=True)
    task = models.TextField("Завдання", blank=True)
    conclusion = models.TextField("Висновок", blank=True)
    reflection_questions = models.TextField("Питання для рефлексії (кожне з нового рядка)", blank=True)
    teacher_page = models.TextField("Сторінка вчителя", blank=True)
    access_code = models.CharField("Код доступу", max_length=12, unique=True, blank=True)
    status = models.CharField("Статус", max_length=10, choices=STATUS_CHOICES, default=DRAFT)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, verbose_name="Автор",
                               on_delete=models.CASCADE, related_name="authored_quests")
    classes = models.ManyToManyField(SchoolClass, verbose_name="Призначено класам",
                                     blank=True, related_name="quests")
    participants = models.ManyToManyField(settings.AUTH_USER_MODEL, verbose_name="Приєдналися за кодом",
                                          blank=True, related_name="joined_quests")
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated"]
        verbose_name = "Вебквест"
        verbose_name_plural = "Вебквести"

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.access_code:
            self.access_code = self._new_code()
        self.access_code = self.access_code.upper()
        super().save(*args, **kwargs)

    @classmethod
    def _new_code(cls):
        """Код доступу у форматі INF-123 (за потреби — INF-1234)."""
        for digits in (3, 3, 3, 4, 4, 4, 6):
            code = "INF-" + str(secrets.randbelow(9 * 10 ** (digits - 1)) + 10 ** (digits - 1))
            if not cls.objects.filter(access_code=code).exists():
                return code
        return "INF-" + secrets.token_hex(4).upper()

    @property
    def is_published(self):
        return self.status == self.PUBLISHED

    @property
    def reflection_list(self):
        return [q.strip() for q in self.reflection_questions.splitlines() if q.strip()]

    @property
    def cover_theme(self):
        """Колірна тема картки: обрана вчителем або стабільна автоматична за номером вебквесту."""
        if self.cover:
            return self.cover
        return self.COVERS[(self.pk or 0) % len(self.COVERS)][0]

    @property
    def cover_icon(self):
        return self.icon or self.TASK_ICONS.get(self.task_type, "compass")

    @property
    def is_individual(self):
        return self.work_mode == self.INDIVIDUAL


class Role(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="roles")
    name = models.CharField("Назва ролі", max_length=80)
    duties = models.TextField("Обов'язки", blank=True)

    class Meta:
        ordering = ["id"]
        verbose_name = "Роль"
        verbose_name_plural = "Ролі"

    def __str__(self):
        return self.name


class Stage(models.Model):
    QUIZ = "quiz"
    CODE = "code"
    OPEN = "open"
    KIND_CHOICES = [(QUIZ, "Тест із вибором відповіді"), (CODE, "Задача з Python"), (OPEN, "Відкрита відповідь")]

    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="stages")
    order = models.PositiveSmallIntegerField("Порядковий номер", default=1)
    title = models.CharField("Назва етапу", max_length=200)
    kind = models.CharField("Тип етапу", max_length=10, choices=KIND_CHOICES, default=OPEN)
    description = models.TextField("Умова", blank=True)
    hint = models.TextField("Підказка", blank=True)
    points = models.PositiveSmallIntegerField("Бали", default=10,
                                              validators=[MinValueValidator(1), MaxValueValidator(100)])
    options = models.TextField("Варіанти відповіді (кожен з нового рядка)", blank=True)
    correct_option = models.PositiveSmallIntegerField("Номер правильної відповіді (від 1)",
                                                      null=True, blank=True)
    starter_code = models.TextField("Початковий код", blank=True)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Етап"
        verbose_name_plural = "Етапи"

    def __str__(self):
        return f"{self.order}. {self.title}"

    @property
    def option_list(self):
        return [line.strip() for line in self.options.splitlines() if line.strip()]


class TestCase(models.Model):
    """Тест для етапу з програмуванням: виклик функції та очікуваний результат."""

    stage = models.ForeignKey(Stage, on_delete=models.CASCADE, related_name="tests")
    call = models.CharField("Виклик", max_length=300, help_text="Напр.: bubble_sort([3, 1, 2])")
    expected = models.CharField("Очікуваний результат", max_length=300, help_text="Напр.: [1, 2, 3]")

    class Meta:
        ordering = ["id"]
        verbose_name = "Тест"
        verbose_name_plural = "Тести"

    def __str__(self):
        return f"{self.call} == {self.expected}"


class Resource(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="resources")
    title = models.CharField("Назва", max_length=200)
    url = models.URLField("Адреса (URL)", max_length=500)
    note = models.CharField("Примітка", max_length=300, blank=True)

    class Meta:
        ordering = ["id"]
        verbose_name = "Ресурс"
        verbose_name_plural = "Ресурси"

    def __str__(self):
        return self.title


class Criterion(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="criteria")
    name = models.CharField("Критерій", max_length=200)
    description = models.TextField("Опис рівнів", blank=True)
    max_points = models.PositiveSmallIntegerField("Максимальний бал", default=3,
                                                  validators=[MinValueValidator(1), MaxValueValidator(50)])

    class Meta:
        ordering = ["id"]
        verbose_name = "Критерій рубрики"
        verbose_name_plural = "Критерії рубрики"

    def __str__(self):
        return self.name


class Team(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="teams")
    school_class = models.ForeignKey(SchoolClass, null=True, blank=True, on_delete=models.SET_NULL,
                                     related_name="teams", verbose_name="Клас")
    name = models.CharField("Назва команди", max_length=80)
    members = models.ManyToManyField(settings.AUTH_USER_MODEL, through="Membership", related_name="teams")

    class Meta:
        ordering = ["name"]
        verbose_name = "Команда"
        verbose_name_plural = "Команди"
        constraints = [
            models.UniqueConstraint(fields=["quest", "school_class", "name"], name="unique_team_name"),
        ]

    def __str__(self):
        return self.name


class Membership(models.Model):
    team = models.ForeignKey(Team, on_delete=models.CASCADE)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    role = models.ForeignKey(Role, null=True, blank=True, on_delete=models.SET_NULL, verbose_name="Роль")

    class Meta:
        verbose_name = "Учасник команди"
        verbose_name_plural = "Учасники команд"
        constraints = [models.UniqueConstraint(fields=["team", "student"], name="unique_membership")]


class Submission(models.Model):
    stage = models.ForeignKey(Stage, on_delete=models.CASCADE, related_name="submissions")
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="submissions")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="submissions")
    answer = models.TextField("Відповідь або код", blank=True)
    score = models.PositiveSmallIntegerField("Бали", default=0)
    passed = models.BooleanField("Зараховано", default=False)
    details = models.JSONField("Результати перевірки", default=dict, blank=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created"]
        verbose_name = "Подання"
        verbose_name_plural = "Подання"


class RubricScore(models.Model):
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="rubric_scores")
    criterion = models.ForeignKey(Criterion, on_delete=models.CASCADE, related_name="scores")
    score = models.PositiveSmallIntegerField("Бали", default=0)

    class Meta:
        verbose_name = "Оцінка за рубрикою"
        verbose_name_plural = "Оцінки за рубрикою"
        constraints = [models.UniqueConstraint(fields=["team", "criterion"], name="unique_rubric_score")]


class Feedback(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="feedback")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="feedback")
    rating = models.PositiveSmallIntegerField("Оцінка вебквесту",
                                              validators=[MinValueValidator(1), MaxValueValidator(5)])
    text = models.TextField("Що було корисним, що варто змінити", blank=True)
    answers = models.JSONField("Відповіді на питання рефлексії", default=list, blank=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created"]
        verbose_name = "Відгук"
        verbose_name_plural = "Відгуки"
        constraints = [models.UniqueConstraint(fields=["quest", "student"], name="unique_feedback")]
