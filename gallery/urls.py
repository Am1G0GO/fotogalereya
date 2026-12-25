import uuid
from io import BytesIO

from PIL import Image
from django.conf import settings
from django.contrib import auth
from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.db.models import Count, Max, Q, Sum
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.urls import path
from django.views.decorators.http import require_POST, require_http_methods

from .models import Photo, Vote


def error(text, status=400):
    return JsonResponse({"error": text}, status=status)


def guest(request):
    value = request.get_signed_cookie("visitor", default=None)
    return uuid.UUID(value) if value else None


def cards(request):
    rows = Photo.objects.select_related("author").annotate(
        count=Count("vote"), total=Sum("vote__score", default=0),
        mine=Max("vote__score", filter=Q(vote__guest=guest(request))),
    ).order_by("-id")
    return rows


def serialize(request, p):
    return dict(id=p.pk, title=p.title, image=request.build_absolute_uri(p.image.url),
                author=p.author.username, count=p.count, sum=p.total, mine=p.mine,
                average=((20 * p.total + p.count) // (2 * p.count)) / 10 if p.count else None)


def detail(request, pk, status=200):
    p = cards(request).filter(pk=pk).first()
    return JsonResponse(serialize(request, p), status=status) if p else error("Фото не найдено", 404)


@require_http_methods(["GET", "POST"])
def photos(request):
    if request.method == "GET":
        response = JsonResponse(dict(user=request.user.get_username(), csrf=get_token(request),
                                     photos=[serialize(request, p) for p in cards(request)]))
        if not guest(request):
            response.set_signed_cookie("visitor", str(uuid.uuid4()), max_age=31536000,
                                       secure=True, httponly=True, samesite=settings.SESSION_COOKIE_SAMESITE)
        response["Cache-Control"] = "no-store"
        return response
    if not request.user.is_authenticated:
        return error("Войдите как автор", 401)
    title = request.POST.get("title", "").strip()
    file = request.FILES.get("file")
    if not title or len(title) > 100 or not file:
        return error("Укажите название и файл")
    if file.size > 10485760:
        return error("Размер превышает 10 МБ")
    try:
        image = Image.open(file, formats=["JPEG", "PNG"])
        if image.width * image.height > 40000000:
            return error("Слишком высокое разрешение")
        output = BytesIO()
        image.convert("RGB").save(output, "JPEG", quality=94)
    except (OSError, ValueError, Image.DecompressionBombError):
        return error("Нужен корректный JPEG или PNG")
    photo = Photo(author=request.user, title=title)
    photo.image.save(uuid.uuid4().hex + ".jpg", ContentFile(output.getvalue()), save=False)
    try:
        photo.save()
    except Exception:
        photo.image.delete(save=False)
        raise
    return detail(request, photo.pk, 201)


@require_POST
def vote(request):
    visitor = guest(request)
    if not visitor:
        return error("Разрешите cookie", 403)
    score = request.POST.get("score")
    key = request.POST.get("photo", "")
    if score not in ("1", "2", "3", "4", "5") or not key.isdecimal() or len(key) > 18:
        return error("Проверьте номер фото и оценку")
    if not Photo.objects.filter(pk=key).exists():
        return error("Фото не найдено", 404)
    try:
        with transaction.atomic():
            Vote.objects.create(photo_id=key, guest=visitor, score=int(score))
    except IntegrityError:
        return error("Вы уже оценили снимок", 409)
    return detail(request, key, 201)


@require_POST
def login(request):
    user = auth.authenticate(request, username=request.POST.get("username"), password=request.POST.get("password"))
    if not user:
        return error("Проверьте имя и пароль", 401)
    auth.login(request, user)
    return JsonResponse({})


@require_POST
def logout(request):
    auth.logout(request)
    return JsonResponse({})


urlpatterns = [path("photos", photos), path("photos/<int:pk>", detail), path("votes", vote),
               path("login", login), path("logout", logout)]
