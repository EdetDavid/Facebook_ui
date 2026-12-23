from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.conf import settings
from django.db import transaction
from django.utils.timezone import now
from datetime import timedelta
from faceapp.models import Post, Profile, Comment


class Command(BaseCommand):
    help = "Add four fictional profiles to an empty database"

    @transaction.atomic
    def handle(self, **options):
        if User.objects.exists():
            self.stdout.write("Skipping populated database.")
            return

        def image(name):
            return (settings.BASE_DIR / f"web/public/images/{name}.jpg").read_bytes()

        users = []
        for i, (name, photo, text) in enumerate(
            [
                (
                    "Joel Davies",
                    "city",
                    "A different view of the city today. Who else loves getting lost on a long walk? #Photography",
                ),
                (
                    "Amara Cole",
                    "ocean",
                    "Friday plans 🌞 A walk with friends and time away from my phone. #Outdoors",
                ),
                (
                    "Tobi Ade",
                    "coffee",
                    "Working on a new project from my favorite café. What are you building this week? ☕ #Design",
                ),
                (
                    "Maya Okon",
                    "mountain",
                    "A little stillness before the week begins. 🏔️ Where do you go to recharge? #Outdoors #Photography",
                ),
            ]
        ):
            handle = name.split()[0].lower()
            u = User.objects.create_user(username=handle, first_name=name)
            Profile.objects.create(
                user=u, avatar=image(handle), bio="Flexbook demo profile"
            )
            p = Post.objects.create(author=u, text=text, media=image(photo))
            Post.objects.filter(pk=p.pk).update(
                created=now() - timedelta(minutes=[480, 165, 53, 12][i])
            )
            p.likes.add(*users)
            users.append(u)
        Comment.objects.create(
            post=p, author=users[1], text="That reflection is incredible! 🌿"
        )
