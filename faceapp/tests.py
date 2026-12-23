from django.test import TestCase, Client
from django.contrib.auth.models import User
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from .models import Profile, Post, Report, Event
from django.conf import settings

url = "/api/feed"


class FeedTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.a = User.objects.create_user("anna")
        cls.b = User.objects.create_user("ben")
        for u in (cls.a, cls.b):
            Profile.objects.create(user=u)

    def action(self, action, **data):
        return self.client.post(url, {"action": action, **data})

    def test_privacy(self):
        self.client.force_login(self.a)
        for audience in ("public", "followers", "private"):
            self.assertEqual(
                self.action("publish", text=audience, audience=audience).status_code,
                200,
            )
        self.client.force_login(self.b)
        self.assertEqual(
            [p["text"] for p in self.client.get(url).json()["posts"]], ["public"]
        )
        self.action("follow", target=self.a.pk)
        self.assertEqual(len(self.client.get(url).json()["posts"]), 2)
        self.action("message", target=self.a.pk, text="Hello")
        self.assertEqual(len(self.client.get(url).json()["events"]), 1)
        self.client.force_login(self.a)
        self.assertEqual(len(self.client.get(url).json()["events"]), 2)
        self.action("block", target=self.b.pk)
        self.client.force_login(self.b)
        self.assertFalse(self.client.get(url).json()["posts"])
        self.assertEqual(
            self.action("message", target=self.a.pk, text="hello").status_code, 404
        )
        self.assertFalse(self.client.get(url).json()["events"])
        self.assertFalse(self.b.profile.following.exists())

    def test_media(self):
        self.client.force_login(self.a)
        file = SimpleUploadedFile(
            "preview.jpg",
            (settings.BASE_DIR / "web/public/images/maya.jpg").read_bytes(),
        )
        self.assertEqual(
            self.action(
                "publish", text="Photo", audience="private", file=file
            ).status_code,
            200,
        )
        path = f"{url}?media={Post.objects.get().pk}"
        self.assertEqual(self.client.get(path)["Content-Type"], "image/jpeg")
        self.client.logout()
        self.assertEqual(self.client.get(path).status_code, 404)

    def test_controls(self):
        p = Post.objects.create(author=self.a, text="test")
        self.assertEqual(self.action("like", id=p.pk).status_code, 401)
        self.client.force_login(self.b)
        for act in ("like", "like", "save", "comment", "report"):
            self.assertEqual(self.action(act, id=p.pk, text="A note").status_code, 200)
        self.assertEqual(p.likes.count(), 1)
        self.assertEqual(Report.objects.count(), 1)
        self.assertEqual(Event.objects.count(), 2)
        self.assertEqual(self.action("delete", id=p.pk).status_code, 400)
        self.assertEqual(self.action("edit", id=p.pk, text="no").status_code, 404)
        self.client.force_login(self.a)
        self.action("comment", id=p.pk, text="thanks", parent=p.comments.get().pk)
        self.assertEqual(p.comments.count(), 2)
        self.assertEqual(self.action("delete", id=p.pk).status_code, 200)
        self.assertFalse(Post.objects.exists())

    def test_auth(self):
        self.assertEqual(
            Client(enforce_csrf_checks=True)
            .post(url, {"action": "register"})
            .status_code,
            403,
        )
        email = "test@example.org"
        self.assertEqual(
            self.action(
                "register",
                name="New Person",
                username="testuser",
                email=email,
                password="example-94x-camp",
            ).status_code,
            200,
        )
        self.action("logout")
        self.action("recover", email=email)
        uid, token = mail.outbox[0].body.strip().split("/")[-2:]
        data = dict(uid=uid, token=token, password="summer!fly-49")
        self.assertEqual(self.action("reset", **data).status_code, 200)
        self.assertEqual(self.action("reset", **data).status_code, 400)
