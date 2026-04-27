from rest_framework import serializers


class TripPlanRequestSerializer(serializers.Serializer):
    current_location = serializers.CharField(max_length=300, trim_whitespace=True)
    pickup_location = serializers.CharField(max_length=300, trim_whitespace=True)
    dropoff_location = serializers.CharField(max_length=300, trim_whitespace=True)
    cycle_used_hours = serializers.FloatField(min_value=0, max_value=70)
    start_hour = serializers.IntegerField(
        min_value=0, max_value=23, required=False, default=8,
        help_text="Clock hour (0–23) when the trip begins on Day 1.",
    )
