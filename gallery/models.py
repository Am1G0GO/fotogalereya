from django.db import models
from django.contrib.auth.models import User


class Photo(models.Model):
    author = models.ForeignKey(User, on_delete=models.PROTECT)
    title = models.CharField(max_length=100)
    image = models.ImageField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Vote(models.Model):
    photo = models.ForeignKey(Photo, on_delete=models.CASCADE)
    guest = models.UUIDField()
    score = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["photo", "guest"], name="one_vote"),
            models.CheckConstraint(condition=models.Q(score__range=(1, 5)), name="valid_score"),
        ]
