from pymongo import MongoClient
from django.conf import settings

class MongoDBClient:
    _instance = None

    @classmethod
    def get_db(cls):
        if cls._instance is None:
            # Connect to MongoDB
            client = MongoClient('mongodb://localhost:27017/')
            cls._instance = client['image_processing_service']
        return cls._instance

db = MongoDBClient.get_db()
images_collection = db['images']
processed_collection = db['processed_images']
