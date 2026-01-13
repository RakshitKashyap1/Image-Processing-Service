# PixelFlow - Image Processing Service

A robust backend system for image processing, similar to Cloudinary, featuring user authentication (SQLite), image storage (MongoDB), and powerful transformations.

## Features

- **User Authentication**: Secure Sign-Up and Log-In with JWT (Django Auth).
- **Image Management**: upload, store, and list images (MongoDB GridFS/Storage).
- **Transformations**:
  - Resize
  - Rotate
  - Flip / Mirror
  - Grayscale
  - Watermark
  - Format Conversion (JPEG, PNG, WebP)
  - Compression

## Tech Stack

- **Backend**: Python, Django, Django REST Framework
- **Database**: 
  - **SQLite**: User Accounts & Authentication
  - **MongoDB**: Image Metadata & Logs
- **Image Processing**: Pillow (PIL)
- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphism), JavaScript

## Setup & Run

1.  **Install Dependencies**:
    ```bash
    pip install django djangorestframework django-cors-headers pymongo Pillow pyjwt
    ```

2.  **Database**:
    - Ensure **MongoDB** is running locally on port `27017`.
    - Run migrations for Auth:
      ```bash
      python manage.py migrate
      ```

3.  **Start the Server**:
    ```bash
    python manage.py runserver
    ```

4.  **Access the Application**:
    Open [http://localhost:8000](http://localhost:8000) in your browser.

## API Endpoints

-   `POST /api/auth/register`: Create account
-   `POST /api/auth/login`: Get JWT token
-   `POST /api/images/upload`: Upload image (multipart/form-data)
-   `GET /api/images`: List user images
-   `POST /api/images/:id/transform`: Apply transformations

## License

ISC