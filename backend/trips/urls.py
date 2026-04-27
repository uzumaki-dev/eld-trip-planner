from django.urls import path

from .views import plan_trip_view

urlpatterns = [
    path("plan/", plan_trip_view, name="trip-plan"),
]
