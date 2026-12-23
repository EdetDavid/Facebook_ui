from io import BytesIO
from PIL import Image, ImageOps
from django.contrib import auth
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q, F
from django.db.models.functions import Length
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from .limits import allowed
from .models import Post, Profile, Report, Event, Comment


def field(request, key, limit):
    value = request.POST.get(key, "").strip()
    if not value or len(value) > limit:
        raise ValidationError(f"Enter {key} (up to {limit} characters).")
    return value


def upload(file, avatar=False):
    if file.size > 3_000_000:
        raise ValidationError("Choose a file under 3 MB.")
    data = file.read()
    if (
        not avatar
        and data[4:8] == b"ftyp"
        and data[8:12] in (b"isom", b"mp42", b"mp41", b"avc1")
    ):
        return data, True
    try:
        with Image.open(BytesIO(data), formats=["PNG", "JPEG", "WEBP"]) as im:
            if im.width * im.height > 16000000:
                raise ValidationError("Choose a smaller image.")
            im.thumbnail((400, 400) if avatar else (1600, 1600))
            out = BytesIO()
            ImageOps.exif_transpose(im).convert("RGB").save(out, "JPEG", quality=82)
            return out.getvalue(), False
    except (OSError, Image.DecompressionBombError, ValueError):
        raise ValidationError("Choose a JPEG, PNG, WebP or MP4 file.")


def account(r, action):
    name = r.POST.get("username", "").strip().lower()
    password = r.POST.get("password", "")
    if action == "logout":
        auth.logout(r)
    elif action == "login":
        user = auth.authenticate(r, username=name, password=password)
        if not user:
            raise ValidationError("Check your username and password.")
        auth.login(r, user)
    elif action == "register":
        email = field(r, "email", 254).lower()
        validate_email(email)
        user = User(username=name, email=email, first_name=field(r, "name", 60))
        user.set_password(password)
        user.full_clean(exclude=["password"])
        validate_password(password, user)
        user.save()
        Profile.objects.create(user=user)
        auth.login(r, user)
    elif action == "recover":
        email = field(r, "email", 254)
        validate_email(email)
        for user in User.objects.filter(email__iexact=email, is_active=True)[:5]:
            if user.has_usable_password():
                token = default_token_generator.make_token(user)
                url = r.build_absolute_uri(f"/#reset/{user.pk}/{token}")
                send_mail(
                    "Reset your Flexbook password",
                    f"Open this link to choose a new password for {user.username}.\n{url}",
                    None,
                    [user.email],
                )
    elif action == "reset":
        user = get_object_or_404(User, pk=int(r.POST.get("uid", "0")), is_active=True)
        if not default_token_generator.check_token(user, r.POST.get("token", "")):
            raise ValidationError("This link expired. Request another email.")
        validate_password(password, user)
        user.set_password(password)
        user.save()
        auth.login(r, user)


def accessible(user):
    people = User.objects.filter(is_active=True)
    posts = Post.objects.filter(hidden=False)
    if user.is_anonymous:
        return people, posts.filter(audience="public", author__in=people)
    people = people.exclude(pk__in=user.profile.blocked.all()).exclude(
        pk__in=user.blockers.values("user_id")
    )
    posts = posts.filter(author__in=people).filter(
        Q(author=user)
        | Q(audience="public")
        | Q(audience="followers", author__in=user.profile.following.all())
    )
    return people, posts


def timeline(r, people, posts):
    u = r.user
    me = u.pk
    events = []
    blocked = []
    if me:
        blocked = list(u.profile.blocked.values("id", "username"))
        events = list(
            Event.objects.filter(
                Q(recipient=u) | Q(sender=u, message=True),
                sender__in=people,
                recipient__in=people,
            )
            .order_by("-pk")[:100]
            .values(
                "id", "sender_id", "recipient_id", "message", "text", "created", "read"
            )
        )
    users = list(
        people.annotate(photo=Length("profile__avatar"))
        .values("id", "username", "photo", name=F("first_name"), bio=F("profile__bio"))
        .order_by("id")
    )
    items = []
    focus = r.GET.get("post", "")
    if focus.isdecimal():
        posts = posts.filter(pk=int(focus))
    posts = (
        posts.annotate(size=Length("media"))
        .defer("media")
        .prefetch_related("likes", "saved", "comments")
        .order_by("-id")[:100]
    )
    ids = {person["id"] for person in users}
    for p in posts:
        likes = [a.pk for a in p.likes.all() if a.pk in ids]
        comments = [
            dict(
                id=c.pk,
                author=c.author_id,
                text=c.text,
                created=c.created,
                parent=c.parent_id,
            )
            for c in p.comments.all()
            if c.author_id in ids
        ]
        items.append(
            dict(
                id=p.pk,
                author=p.author_id,
                text=p.text,
                created=p.created,
                audience=p.audience,
                media=("video" if p.video else "image") if p.size else "",
                likes=len(likes),
                liked=me in likes,
                saved=any(a.pk == me for a in p.saved.all()),
                comments=comments,
            )
        )
    return JsonResponse(
        dict(
            me=me,
            people=users,
            posts=items,
            blocked=blocked,
            events=events,
            following=(
                list(u.profile.following.values_list("pk", flat=True)) if me else []
            ),
        )
    )


def notify(sender, recipient, text, message=False):
    if sender != recipient:
        Event.objects.create(
            sender=sender, recipient=recipient, text=text, message=message
        )


def change(r, action, people, posts):
    u = r.user
    profile = u.profile
    data = r.POST
    file = r.FILES.get("file")
    if action == "profile":
        u.first_name = field(r, "name", 60)
        u.save(update_fields=["first_name"])
        profile.bio = data.get("bio", "").strip()[:200]
        if file and file.size:
            profile.avatar = upload(file, True)[0]
        profile.save()
    elif action == "read":
        u.events.filter(message=data.get("kind") == "messages", read=False).update(
            read=True
        )
    elif action == "unblock":
        profile.blocked.remove(int(data["target"]))
    elif action in ("block", "message", "follow", "unfollow"):
        person = get_object_or_404(people.exclude(pk=u.pk), pk=int(data["target"]))
        if action == "block":
            profile.blocked.add(person)
            profile.following.remove(person)
            person.profile.following.remove(u)
        elif action == "message":
            notify(u, person, field(r, "text", 1000), True)
        elif action == "follow":
            if not profile.following.filter(pk=person.pk).exists():
                profile.following.add(person)
                notify(u, person, "started following you.")
        else:
            profile.following.remove(person)
    elif action in ("publish", "edit"):
        p = (
            Post(author=u)
            if action == "publish"
            else get_object_or_404(posts, pk=int(data["id"]), author=u)
        )
        p.text = field(r, "text", 1000)
        p.audience = data.get("audience", "public")
        if p.audience not in ("public", "private", "followers"):
            raise ValidationError("Choose an audience.")
        if file:
            p.media, p.video = upload(file)
        p.save()
    else:
        p = get_object_or_404(posts, pk=int(data["id"]))
        if action == "delete" and p.author == u:
            p.delete()
        elif action in ("like", "unlike", "save", "unsave"):
            relation = p.likes if action.endswith("like") else p.saved
            if action.startswith("un"):
                relation.remove(u)
            elif not relation.filter(pk=u.pk).exists():
                relation.add(u)
                if action == "like":
                    notify(u, p.author, "liked your post.")
        elif action == "comment":
            parent = (
                get_object_or_404(
                    p.comments, pk=int(data["parent"]), author__in=people, parent=None
                )
                if data.get("parent")
                else None
            )
            Comment.objects.create(
                post=p, author=u, text=field(r, "text", 300), parent=parent
            )
            notify(
                u,
                parent.author if parent else p.author,
                "replied to your comment." if parent else "commented on your post.",
            )
        elif action == "report":
            Report.objects.update_or_create(
                author=u,
                post=p,
                defaults={"reason": field(r, "text", 250), "resolved": False},
            )
        else:
            raise ValidationError("Action unavailable.")


@never_cache
@ensure_csrf_cookie
@require_http_methods(["GET", "POST"])
def api(r):
    try:
        if r.user.is_authenticated and not hasattr(r.user, "profile"):
            Profile.objects.get_or_create(user=r.user)
        people, posts = accessible(r.user)
        if r.method == "GET":
            if "avatar" in r.GET or "media" in r.GET:
                if "avatar" in r.GET:
                    blob = get_object_or_404(
                        Profile, user__in=people, user_id=int(r.GET["avatar"])
                    ).avatar
                    video = False
                else:
                    p = get_object_or_404(posts, pk=int(r.GET["media"]))
                    blob, video = p.media, p.video
                return HttpResponse(
                    bytes(blob),
                    content_type="video/mp4" if video else "image/jpeg",
                    headers={"Content-Security-Policy": "default-src 'none'; sandbox"},
                )
            return timeline(r, people, posts)
        action = r.POST.get("action")
        if not allowed(r, action):
            return JsonResponse(
                {"error": "Too many attempts. Please try again in ten minutes."},
                status=429,
            )
        with transaction.atomic():
            if action in ("login", "register", "logout", "recover", "reset"):
                account(r, action)
            elif r.user.is_authenticated:
                change(r, action, people, posts)
            else:
                return JsonResponse({"error": "Sign in to continue."}, status=401)
        return JsonResponse({"ok": True})
    except ValidationError as e:
        return JsonResponse({"error": " ".join(e.messages)}, status=400)
    except (ValueError, KeyError, IntegrityError, OverflowError):
        return JsonResponse({"error": "Check your details and try again."}, status=400)
