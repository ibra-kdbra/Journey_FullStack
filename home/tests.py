import importlib
import types
from unittest import mock

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase


class UrlsApiFallbackTests(SimpleTestCase):
    """core.urls must tolerate a missing `api` app, log it, and not hide other errors.

    importlib.import_module is mocked, so results never depend on whether a
    generated `api/` directory exists on disk.
    """

    def setUp(self):
        import core.urls
        # Leave core.urls in its real state for the other tests.
        self.addCleanup(importlib.reload, core.urls)

    def _reload_urls_with(self, import_module):
        import core.urls
        with mock.patch.object(importlib, "import_module", import_module):
            return importlib.reload(core.urls)

    @staticmethod
    def _has_api_route(urls):
        return any(str(p.pattern) == "api/" for p in urls.urlpatterns)

    def test_missing_api_app_logs_warning(self):
        def missing(name, *a, **k):
            raise ModuleNotFoundError("No module named 'api'", name="api")

        with self.assertLogs("core.urls", level="WARNING") as logs:
            urls = self._reload_urls_with(missing)
        self.assertIn("generate-api", logs.output[0])
        self.assertFalse(self._has_api_route(urls))

    def test_other_import_errors_are_not_swallowed(self):
        def broken(name, *a, **k):
            raise ModuleNotFoundError("No module named 'something_else'", name="something_else")

        with self.assertRaises(ModuleNotFoundError):
            self._reload_urls_with(broken)

    def test_api_routes_included_when_module_imports(self):
        fake_api_urls = types.ModuleType("api.urls")
        fake_api_urls.urlpatterns = []
        with self.assertNoLogs("core.urls", level="WARNING"):
            urls = self._reload_urls_with(lambda name, *a, **k: fake_api_urls)
        self.assertTrue(self._has_api_route(urls))
        self.assertTrue(any(str(p.pattern) == "login/jwt/" for p in urls.urlpatterns))


class StaticStorageTests(SimpleTestCase):
    def test_manifest_storage_when_not_debug(self):
        self.assertFalse(settings.DEBUG)
        self.assertEqual(
            settings.STORAGES["staticfiles"]["BACKEND"],
            "core.storage.ForgivingManifestStorage",
        )


class PagesSmokeTests(TestCase):
    """Guards the template/theme package pins: pages must render."""

    protected = ("/", "/tables/")

    def test_login_page_renders(self):
        self.assertEqual(self.client.get("/accounts/login/").status_code, 200)

    def test_dashboard_views_require_login(self):
        for url in self.protected:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 302)
                self.assertTrue(response["Location"].startswith("/accounts/login/"))

    def test_dashboard_views_render_when_logged_in(self):
        user = get_user_model().objects.create_user("tester", password="pw-for-tests-only")
        self.client.force_login(user)
        for url in self.protected:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_login_flow_redirects_to_dashboard(self):
        get_user_model().objects.create_user("tester", password="pw-for-tests-only")
        response = self.client.post(
            "/accounts/login/", {"username": "tester", "password": "pw-for-tests-only"}
        )
        self.assertRedirects(response, "/", fetch_redirect_response=False)


class AdminFormTemplateTests(TestCase):
    """The Datta Able admin fieldset template used the `length_is` filter, which
    Django removed in 5.1, so every admin add/change form raised
    TemplateSyntaxError (HTTP 500). templates/admin/includes/fieldset.html overrides it."""

    def setUp(self):
        self.user = get_user_model().objects.create_superuser("root", "root@example.com", "pw-for-tests-1")
        self.client.force_login(self.user)

    def test_admin_add_and_change_forms_render(self):
        for url in (
            "/admin/auth/user/add/",
            f"/admin/auth/user/{self.user.pk}/change/",
            "/admin/auth/group/add/",
            "/admin/home/product/add/",
        ):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)


class DynDtDataModuleTests(SimpleTestCase):
    """django-dyn-dt's page imports data/index.js via {% static %} while
    src/index.js imports '../data/index.js'. If the first is hashed, the browser
    loads two module instances and the Tables page throws and shows no rows."""

    def test_data_module_keeps_a_stable_url(self):
        from core.storage import ForgivingManifestStorage

        self.assertEqual(ForgivingManifestStorage().hashed_name("data/index.js"), "data/index.js")
