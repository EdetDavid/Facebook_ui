from django.contrib import admin
from django.urls import path
from faceapp.views import api

urlpatterns = [path("api/feed", api), path("admin/", admin.site.urls)]
