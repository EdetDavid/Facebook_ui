from datetime import timedelta
from django.conf import settings
from django.db.models import F
from django.utils import timezone
from django.utils.crypto import salted_hmac
from .models import RequestWindow


def allowed(request, action):
    """Bound unauthenticated account requests across serverless instances."""
    limit = {"register": 10, "login": 40, "recover": 5, "reset": 15}.get(action)
    if not limit:
        return True
    address = request.META.get("REMOTE_ADDR", "")
    if settings.ON_VERCEL:
        address = request.META.get("HTTP_X_VERCEL_FORWARDED_FOR", address).split(",")[0]
    now = timezone.now()
    window = int(now.timestamp()) // 600
    key = salted_hmac("flexbook.api", f"{address}/{action}/{window}").hexdigest()
    bucket, created = RequestWindow.objects.get_or_create(
        key=key, defaults={"expires": now + timedelta(minutes=10)}
    )
    if created:
        RequestWindow.objects.filter(expires__lt=now).delete()
    return (
        RequestWindow.objects.filter(pk=bucket.pk, attempts__lt=limit).update(
            attempts=F("attempts") + 1
        )
        > 0
    )
