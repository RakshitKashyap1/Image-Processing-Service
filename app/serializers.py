from rest_framework import serializers

class ImageSerializer(serializers.Serializer):
    id = serializers.CharField(read_only=True)
    user_id = serializers.IntegerField(read_only=True)
    original_name = serializers.CharField()
    created_at = serializers.DateTimeField()
    path = serializers.CharField()
    filename = serializers.CharField()

class ProcessedImageSerializer(serializers.Serializer):
    id = serializers.CharField(read_only=True)
    user_id = serializers.IntegerField(read_only=True)
    filename = serializers.CharField()
    originalName = serializers.CharField()
    created_at = serializers.DateTimeField()
    path = serializers.CharField()
