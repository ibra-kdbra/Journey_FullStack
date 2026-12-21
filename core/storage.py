from whitenoise.storage import CompressedManifestStaticFilesStorage


class ForgivingManifestStorage(CompressedManifestStaticFilesStorage):
    """WhiteNoise compressed + hashed storage that tolerates dangling references.

    The vendored admin/theme CSS references files (``.map`` source maps,
    ``assets/img/*.svg``) that are not shipped in ``static/``. Django's
    post-processing would abort ``collectstatic`` with a MissingFileError, so a
    reference that cannot be resolved is left as-is instead of being hashed.
    """

    manifest_strict = False

    # JS modules whose URL must stay stable. django-dyn-dt's page imports
    # data/index.js through {% static %} (hashed), while src/index.js imports it
    # by the relative path '../data/index.js' (Django cannot rewrite imports that
    # have no trailing semicolon). Hashing it gives two module instances, so the
    # table data set by the page is invisible to src/index.js (TypeError).
    unhashed = frozenset({"data/index.js"})

    def hashed_name(self, name, content=None, filename=None):
        if name in self.unhashed:
            return name
        try:
            return super().hashed_name(name, content, filename)
        except ValueError:
            return name
