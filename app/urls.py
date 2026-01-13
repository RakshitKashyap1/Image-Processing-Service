from django.urls import path
from .views import RegisterView, LoginView, ImageListView, ImageUploadView, ImageTransformView

urlpatterns = [
    path('auth/register', RegisterView.as_view()),
    path('auth/login', LoginView.as_view()),
    path('images', ImageListView.as_view()),
    path('images/upload', ImageUploadView.as_view()),
    # PK is now a UUID string, not an int. 
    path('images/<str:pk>/transform', ImageTransformView.as_view()),
]
