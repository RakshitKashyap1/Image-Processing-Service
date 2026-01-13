from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from .serializers import ImageSerializer, ProcessedImageSerializer
from django.conf import settings
from PIL import Image as PILImage, ImageFilter, ImageOps, ImageDraw, ImageFont
import jwt
import datetime
import os
import uuid
from .mongo_db import images_collection, processed_collection
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile

class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        
        if not username or not password:
            return Response({'message': 'Username and password required'}, status=status.HTTP_400_BAD_REQUEST)
        
        if User.objects.filter(username=username).exists():
            return Response({'message': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)
        
        user = User.objects.create_user(username=username, password=password)
        return Response({'message': 'User created successfully'}, status=status.HTTP_201_CREATED)

class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        
        if user:
            token_payload = {
                'user_id': user.id,
                'username': user.username,
                'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=1)
            }
            token = jwt.encode(token_payload, settings.SECRET_KEY, algorithm='HS256')
            if isinstance(token, bytes):
                token = token.decode('utf-8')
                
            return Response({
                'token': token,
                'user': {'id': user.id, 'username': user.username}
            })
        return Response({'message': 'Invalid credentials'}, status=status.HTTP_400_BAD_REQUEST)

class ImageUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file = request.FILES.get('image')
        if not file:
            return Response({'message': 'No image uploaded'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Save file physically using Django Storage (or standard write)
        # Generate unique filename
        ext = os.path.splitext(file.name)[1]
        filename = f"{uuid.uuid4()}{ext}"
        path = default_storage.save(filename, ContentFile(file.read()))
        
        # Create Mongo Record
        image_doc = {
            'id': str(uuid.uuid4()),
            'user_id': request.user.id,
            'original_name': file.name,
            'filename': filename,
            'path': f"/uploads/{filename}",
            'created_at': datetime.datetime.utcnow()
        }
        
        images_collection.insert_one(image_doc)
        
        # Remove _id for serialization or map it to id
        image_doc.pop('_id', None)
        
        serializer = ImageSerializer(image_doc)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class ImageListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Fetch from Mongo
        images = list(images_collection.find({'user_id': request.user.id}))
        processed = list(processed_collection.find({'user_id': request.user.id}))
        
        # Clean _id
        for img in images:
            img.pop('_id', None)
        for img in processed:
            img.pop('_id', None)
            
        img_serializer = ImageSerializer(images, many=True)
        # processed items usually have different structure in Frontend: { ..., originalName: ... }
        # Our Serializer handles mapping if keys match.
        # Processed Doc keys: user_id, originalName, filename, path, ...
        
        proc_serializer = ProcessedImageSerializer(processed, many=True)
        
        combined = img_serializer.data + proc_serializer.data
        return Response(combined)

class ImageTransformView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        # Find image in Mongo by 'id' (UUID string we generated)
        image_record = images_collection.find_one({'id': pk, 'user_id': request.user.id})
        
        if not image_record:
            return Response({'message': 'Image not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            # Resolve physical path
            # MEDIA_ROOT + filename
            img_path = os.path.join(settings.MEDIA_ROOT, image_record['filename'])
            
            with PILImage.open(img_path) as img:
                # 1. Resize
                resize_w = request.data.get('resize[width]')
                resize_h = request.data.get('resize[height]')
                
                if 'resize' in request.data and isinstance(request.data['resize'], dict):
                     resize_w = request.data['resize'].get('width')
                     resize_h = request.data['resize'].get('height')

                if resize_w and resize_h:
                     img = img.resize((int(resize_w), int(resize_h)))

                # 2. Rotate
                rotate = request.data.get('rotate')
                if rotate:
                    img = img.rotate(int(rotate) * -1, expand=True)

                # 3. Flip / Mirror
                flip = request.data.get('flip')
                mirror = request.data.get('mirror')
                
                if flip: img = ImageOps.flip(img)
                if mirror: img = ImageOps.mirror(img)

                # 4. Grayscale
                grayscale = request.data.get('grayscale')
                if grayscale:
                     img = ImageOps.grayscale(img)

                # 5. Watermark
                watermark = request.data.get('watermark')
                watermark_text = None
                if isinstance(watermark, dict):
                    watermark_text = watermark.get('text')
                
                if watermark_text:
                    draw = ImageDraw.Draw(img)
                    try:
                         font = ImageFont.load_default()
                    except:
                         font = None
                    draw.text((img.width/2, img.height/2), watermark_text, fill="white", anchor="mm")

                # 6. Format & Save
                fmt = request.data.get('format')
                if not fmt:
                    fmt = img.format if img.format else 'JPEG'
                
                fmt = fmt.lower()
                if fmt == 'jpg': fmt = 'jpeg'
                
                quality = 85
                if request.data.get('compress'):
                    quality = 60
                
                new_filename = f"processed-{uuid.uuid4()}.{fmt}"
                if fmt == 'jpeg': new_filename = new_filename.replace('.jpeg', '.jpg')
                
                save_path = os.path.join(settings.PROCESSED_ROOT, new_filename)
                
                if fmt == 'jpeg' and img.mode == 'RGBA':
                    img = img.convert('RGB')
                
                img.save(save_path, format=fmt.upper() if fmt != 'webp' else 'WEBP', quality=quality)
                
                # Save Record to Mongo
                processed_doc = {
                    'id': str(uuid.uuid4()),
                    'user_id': request.user.id,
                    'originalName': f"processed-{image_record['original_name']}",
                    'filename': new_filename,
                    'path': f"/processed/{new_filename}",
                    'created_at': datetime.datetime.utcnow()
                }
                
                processed_collection.insert_one(processed_doc)
                processed_doc.pop('_id', None)
                
                serializer = ProcessedImageSerializer(processed_doc)
                return Response(serializer.data)

        except Exception as e:
            # import traceback
            # traceback.print_exc()
            return Response({'message': 'Error processing image', 'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
