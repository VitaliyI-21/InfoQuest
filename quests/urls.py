from django.urls import path

from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("lang/<str:lang>/", views.set_lang, name="set_lang"),

    # учень
    path("student/", views.student_home, name="student_home"),
    path("results/", views.my_results, name="my_results"),
    path("results/<int:pk>/", views.quest_results, name="quest_results"),
    path("quest/<int:pk>/", views.quest_play, name="quest_play"),
    path("quest/<int:pk>/<str:section>/", views.quest_play, name="quest_section"),
    path("quest/<int:pk>/team/join/", views.team_join, name="team_join"),
    path("quest/<int:pk>/stage/<int:stage_pk>/submit/", views.stage_submit, name="stage_submit"),
    path("quest/<int:pk>/feedback/send/", views.feedback_submit, name="feedback_submit"),

    # учитель
    path("teacher/", views.teacher_quests, name="teacher_quests"),
    path("teacher/quest/new/", views.quest_edit, name="quest_create"),
    path("teacher/quest/<int:pk>/", views.quest_edit, name="quest_edit"),
    path("teacher/quest/<int:pk>/publish/", views.quest_publish, name="quest_publish"),
    path("teacher/quest/<int:pk>/delete/", views.quest_delete, name="quest_delete"),
    path("teacher/quest/<int:pk>/stage/add/", views.stage_quick_add, name="stage_quick_add"),
    path("teacher/quest/<int:pk>/stage/new/", views.stage_edit, name="stage_create"),
    path("teacher/quest/<int:pk>/stage/<int:stage_pk>/", views.stage_edit, name="stage_edit"),
    path("teacher/quest/<int:pk>/stage/<int:stage_pk>/delete/", views.stage_delete, name="stage_delete"),
    path("teacher/quest/<int:pk>/stage/<int:stage_pk>/up/", views.stage_move, name="stage_move"),
    path("teacher/journal/", views.journal_home, name="journal_home"),
    path("teacher/quest/<int:pk>/journal/", views.journal, name="journal"),
    path("teacher/quest/<int:pk>/journal.csv", views.journal_csv, name="journal_csv"),
    path("teacher/feedback/", views.feedback_overview, name="feedback_overview"),
]
