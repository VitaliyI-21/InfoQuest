from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import (Criterion, Feedback, Membership, Quest, Resource, Role, RubricScore,
                     SchoolClass, Stage, Submission, Team, TestCase, User)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    fieldsets = BaseUserAdmin.fieldsets + (("ІнфоКвест", {"fields": ("role", "school_class", "language")}),)
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("ІнфоКвест", {"fields": ("first_name", "last_name", "role", "school_class")}),
    )
    list_display = ("username", "first_name", "last_name", "role", "school_class", "is_active")
    list_filter = ("role", "school_class", "is_active")


@admin.register(SchoolClass)
class SchoolClassAdmin(admin.ModelAdmin):
    list_display = ("name", "year")


class RoleInline(admin.TabularInline):
    model = Role
    extra = 0


class ResourceInline(admin.TabularInline):
    model = Resource
    extra = 0


class CriterionInline(admin.TabularInline):
    model = Criterion
    extra = 0


@admin.register(Quest)
class QuestAdmin(admin.ModelAdmin):
    list_display = ("title", "access_code", "status", "author", "updated")
    list_filter = ("status", "task_type", "classes")
    search_fields = ("title", "topic", "access_code")
    filter_horizontal = ("classes", "participants")
    inlines = [RoleInline, ResourceInline, CriterionInline]


class TestCaseInline(admin.TabularInline):
    model = TestCase
    extra = 0


@admin.register(Stage)
class StageAdmin(admin.ModelAdmin):
    list_display = ("title", "quest", "order", "kind", "points")
    list_filter = ("kind", "quest")
    inlines = [TestCaseInline]


class MembershipInline(admin.TabularInline):
    model = Membership
    extra = 0


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ("name", "quest", "school_class")
    list_filter = ("quest", "school_class")
    inlines = [MembershipInline]


@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = ("stage", "team", "student", "score", "passed", "created")
    list_filter = ("passed", "stage__quest")


admin.site.register(RubricScore)
admin.site.register(Feedback)
