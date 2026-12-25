from django.test import TestCase, Client
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from tempfile import TemporaryDirectory
from pathlib import Path
from .models import Vote


class GalleryTests(TestCase):
    def setUp(self):
        self.author = User.objects.create_user("test")
        self.client.secure = True

    def test_gallery(self):
        self.assertEqual(self.client.post("/photos").status_code, 401)
        self.client.force_login(self.author)
        with TemporaryDirectory() as folder, self.settings(MEDIA_ROOT=folder):
            for content in [b"invalid", b"x" * 10485761]:
                self.assertEqual(self.client.post("/photos", {
                    "title": "test", "file": SimpleUploadedFile("a.jpg", content)
                }).status_code, 400)
            with Path("public/1.jpg").open("rb") as file:
                result = self.client.post("/photos", {"file": file, "title": "test", "author": "fake"})
            self.assertEqual(result.status_code, 201)
            self.assertEqual(result.json()["author"], "test")
            pk = result.json()["id"]
            for score in [3, 5, 5]:
                guest = Client()
                guest.get("/photos")
                for bad in [0, 6, 2.5]:
                    self.assertEqual(guest.post("/votes", {"photo": pk, "score": bad}).status_code, 400)
                data = {"photo": pk, "score": score}
                self.assertEqual(guest.post("/votes", data).status_code, 201)
                self.assertEqual(guest.post("/votes", data).status_code, 409)
                self.assertEqual(guest.get(f"/photos/{pk}").json()["mine"], score)
            self.assertEqual(Vote.objects.count(), 3)
            self.assertEqual(guest.get(f"/photos/{pk}").json()["average"], 4.3)
