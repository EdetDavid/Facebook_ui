from django.contrib import admin
from .models import Report, Post, Comment


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ["post", "reason", "author", "resolved"]
    list_filter = ["resolved"]
    list_editable = ["resolved"]


@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ["id", "text", "author", "hidden"]
    list_editable = ["hidden"]


admin.site.register(Comment)
