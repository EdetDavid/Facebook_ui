from django.db import models
from django.contrib.auth.models import User


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    bio = models.CharField(max_length=200, blank=True)
    avatar = models.BinaryField(blank=True, default=bytes)
    following = models.ManyToManyField(User, related_name="followers", blank=True)
    blocked = models.ManyToManyField(User, related_name="blockers", blank=True)


class Post(models.Model):
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    text = models.CharField(max_length=1000)
    created = models.DateTimeField(auto_now_add=True)
    audience = models.CharField(
        max_length=12,
        choices=[(x, x) for x in ("public", "followers", "private")],
        default="public",
    )
    media = models.BinaryField(blank=True, default=bytes)
    video = models.BooleanField(default=False)
    likes = models.ManyToManyField(User, related_name="liked", blank=True)
    saved = models.ManyToManyField(User, related_name="saved", blank=True)
    hidden = models.BooleanField(default=False)


class Comment(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    text = models.CharField(max_length=300)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE)
    created = models.DateTimeField(auto_now_add=True)


class Event(models.Model):
    sender = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="sent_events"
    )
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="events")
    message = models.BooleanField(default=False)
    text = models.CharField(max_length=1000)
    created = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)


class Report(models.Model):
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    post = models.ForeignKey(Post, on_delete=models.CASCADE)
    reason = models.CharField(max_length=250)
    resolved = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["author", "post"], name="one_report")
        ]


class RequestWindow(models.Model):
    key = models.CharField(max_length=64, primary_key=True)
    expires = models.DateTimeField(db_index=True)
    attempts = models.PositiveIntegerField(default=0)
