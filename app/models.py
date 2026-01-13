from django.db import models
from django.contrib.auth.models import User

# We are using MongoDB for Images, so we don't need SQL models for them.
# However, we keep the User model behavior from Django Auth (stored in SQLite/Default DB).

# You might want to extend User or add a profile, but basic User is fine.
