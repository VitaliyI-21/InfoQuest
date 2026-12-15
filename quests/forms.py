from django import forms
from django.forms import inlineformset_factory

from .models import Criterion, Feedback, Quest, Resource, Role, Stage, Team, TestCase


class QuestForm(forms.ModelForm):
    class Meta:
        model = Quest
        fields = ["title", "topic", "grade", "task_type", "work_mode", "duration", "classes", "cover", "icon",
                  "intro", "task", "conclusion", "reflection_questions", "teacher_page"]
        widgets = {
            "classes": forms.CheckboxSelectMultiple,
            "cover": forms.RadioSelect,
            "icon": forms.RadioSelect,
            "intro": forms.Textarea(attrs={"rows": 4}),
            "task": forms.Textarea(attrs={"rows": 4}),
            "conclusion": forms.Textarea(attrs={"rows": 3}),
            "reflection_questions": forms.Textarea(attrs={"rows": 3}),
            "teacher_page": forms.Textarea(attrs={"rows": 3}),
        }


RoleFormSet = inlineformset_factory(
    Quest, Role, fields=["name", "duties"], extra=1, can_delete=True,
    widgets={"name": forms.TextInput(attrs={"placeholder": "Роль"}),
             "duties": forms.TextInput(attrs={"placeholder": "Обов'язки"})},
)
ResourceFormSet = inlineformset_factory(
    Quest, Resource, fields=["title", "url", "note"], extra=1, can_delete=True,
    widgets={"title": forms.TextInput(attrs={"placeholder": "Назва"}),
             "url": forms.URLInput(attrs={"placeholder": "https://"}),
             "note": forms.TextInput(attrs={"placeholder": "Примітка"})},
)
CriterionFormSet = inlineformset_factory(
    Quest, Criterion, fields=["name", "description", "max_points"], extra=1, can_delete=True,
    widgets={"name": forms.TextInput(attrs={"placeholder": "Критерій"}),
             "description": forms.TextInput(attrs={"placeholder": "Опис рівнів (необов'язково)"})},
)


class NewStageForm(forms.Form):
    title = forms.CharField(max_length=200, widget=forms.TextInput(attrs={"placeholder": "Назва етапу"}))
    kind = forms.ChoiceField(choices=Stage.KIND_CHOICES)


def parse_tests(text):
    """Рядки «виклик => очікуваний результат» → список пар."""
    tests, errors = [], []
    for n, line in enumerate((text or "").splitlines(), start=1):
        line = line.strip()
        if not line:
            continue
        if "=>" not in line:
            errors.append(f"Рядок {n}: немає «=>».")
            continue
        call, expected = (part.strip() for part in line.split("=>", 1))
        if not call or not expected:
            errors.append(f"Рядок {n}: потрібні і виклик, і очікуваний результат.")
            continue
        tests.append((call, expected))
    return tests, errors


class StageForm(forms.ModelForm):
    tests_text = forms.CharField(
        label="Тести (кожен рядок: виклик => очікуваний результат)", required=False,
        help_text="Напр.: bubble_sort([3, 1, 2]) => [1, 2, 3]",
        widget=forms.Textarea(attrs={"rows": 4, "class": "code", "spellcheck": "false"}),
    )

    class Meta:
        model = Stage
        fields = ["order", "title", "kind", "points", "description", "hint",
                  "options", "correct_option", "starter_code"]
        widgets = {
            "description": forms.Textarea(attrs={"rows": 4}),
            "hint": forms.TextInput(),
            "options": forms.Textarea(attrs={"rows": 4}),
            "starter_code": forms.Textarea(attrs={"rows": 6, "class": "code", "spellcheck": "false"}),
        }
        labels = {"hint": "Підказка (риштування)"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk and not self.is_bound:
            self.fields["tests_text"].initial = "\n".join(
                f"{t.call} => {t.expected}" for t in self.instance.tests.all())

    def clean(self):
        data = super().clean()
        kind = data.get("kind")
        if kind == Stage.QUIZ:
            options = [o.strip() for o in (data.get("options") or "").splitlines() if o.strip()]
            if len(options) < 2:
                self.add_error("options", "Для тесту потрібно щонайменше два варіанти відповіді.")
            correct = data.get("correct_option")
            if not correct or not 1 <= correct <= max(len(options), 1):
                self.add_error("correct_option", "Вкажіть номер правильного варіанта (від 1).")
        tests, errors = parse_tests(data.get("tests_text"))
        if kind == Stage.CODE:
            for e in errors:
                self.add_error("tests_text", e)
        self.parsed_tests = tests if kind == Stage.CODE else []
        return data

    def save(self, commit=True):
        stage = super().save(commit=commit)
        if commit:
            stage.tests.all().delete()
            TestCase.objects.bulk_create([TestCase(stage=stage, call=c, expected=e) for c, e in self.parsed_tests])
        return stage


class JoinByCodeForm(forms.Form):
    code = forms.CharField(max_length=12)

    def clean_code(self):
        return self.cleaned_data["code"].strip().upper()


class TeamJoinForm(forms.Form):
    team = forms.ModelChoiceField(queryset=Team.objects.none(), required=False)
    new_team_name = forms.CharField(max_length=80, required=False)
    role = forms.ModelChoiceField(queryset=Role.objects.none(), required=False)

    def __init__(self, *args, quest, user, **kwargs):
        super().__init__(*args, **kwargs)
        self.quest = quest
        self.user = user
        self.fields["team"].queryset = Team.objects.filter(quest=quest, school_class=user.school_class)
        self.fields["role"].queryset = quest.roles.all()

    def clean(self):
        data = super().clean()
        name = (data.get("new_team_name") or "").strip()
        if not data.get("team") and not name:
            raise forms.ValidationError("Оберіть команду або введіть назву нової.")
        if not data.get("team") and Team.objects.filter(
                quest=self.quest, school_class=self.user.school_class, name=name).exists():
            raise forms.ValidationError("Команда з такою назвою вже є — оберіть її у списку.")
        data["new_team_name"] = name
        return data


class FeedbackForm(forms.ModelForm):
    rating = forms.TypedChoiceField(choices=[(i, str(i)) for i in range(1, 6)], coerce=int)

    class Meta:
        model = Feedback
        fields = ["rating", "text"]
