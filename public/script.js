const API_URL = 'http://localhost:8000/api';

// --- Auth Handling ---

function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));

    if (tab === 'login') {
        document.querySelector('.tab-btn:first-child').classList.add('active');
        document.getElementById('login-form').classList.add('active');
    } else {
        document.querySelector('.tab-btn:last-child').classList.add('active');
        document.getElementById('register-form').classList.add('active');
    }
}

const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;

        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('username', data.user.username);
                window.location.href = 'dashboard.html';
            } else {
                alert(data.message);
            }
        } catch (err) {
            alert('Login failed');
        }
    });
}

const regForm = document.getElementById('register-form');
if (regForm) {
    regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value;
        const password = document.getElementById('reg-password').value;

        try {
            const res = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (res.ok) {
                alert('Registration successful! Please login.');
                switchTab('login');
            } else {
                alert(data.message);
            }
        } catch (err) {
            alert('Registration failed');
        }
    });
}

// --- Dashboard Logic ---

let currentImageId = null;

function loadUserInfo() {
    const userDisplay = document.getElementById('username-display');
    if (userDisplay) {
        userDisplay.textContent = localStorage.getItem('username') || 'User';
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    window.location.href = 'index.html';
}

function showView(view) {
    document.querySelectorAll('.view-section').forEach(el => el.style.display = 'none');
    document.getElementById(`view-${view}`).style.display = 'block'; // 'flex' if needed for editor

    // reset sidebar active state
    if (view !== 'editor') {
        // Logic to highlight sidebar button
    }

    if (view === 'editor') {
        document.getElementById('view-editor').style.height = '100%';
    }

    if (view === 'gallery') {
        loadGallery();
    }
}

async function loadGallery() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    grid.innerHTML = '<div class="loader" style="display:block"></div>';

    try {
        const res = await fetch(`${API_URL}/images`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const images = await res.json();

        grid.innerHTML = '';
        if (images.length === 0) {
            grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; opacity: 0.5;">No images yet. Upload one!</p>';
            return;
        }

        images.forEach(img => {
            const card = document.createElement('div');
            card.className = 'image-card';
            card.innerHTML = `
                <img src="${img.path}" alt="${img.originalName}">
                <div class="image-info">
                    <div class="image-name">${img.originalName}</div>
                </div>
            `;
            card.onclick = () => openEditor(img);
            grid.appendChild(card);
        });
    } catch (err) {
        console.error(err);
        grid.innerHTML = '<p>Error loading images</p>';
    }
}

// Upload
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');

if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = '#6366f1';
    });

    dropZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'rgba(255,255,255,0.1)';
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'rgba(255,255,255,0.1)';
        const file = e.dataTransfer.files[0];
        if (file) uploadImage(file);
    });
}

if (fileInput) {
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) uploadImage(file);
    });
}

async function uploadImage(file) {
    const status = document.getElementById('upload-status');
    status.textContent = 'Uploading...';

    const formData = new FormData();
    formData.append('image', file);

    try {
        const res = await fetch(`${API_URL}/images/upload`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
            body: formData
        });

        if (res.ok) {
            status.textContent = 'Upload successful!';
            setTimeout(() => {
                status.textContent = '';
                showView('gallery');
            }, 1000);
        } else {
            status.textContent = 'Upload failed';
        }
    } catch (err) {
        status.textContent = 'Error uploading';
    }
}

// Editor
function openEditor(img) {
    currentImageId = img.id;
    const imgEl = document.getElementById('editor-image');
    imgEl.src = img.path;
    showView('editor');

    // Reset controls
    document.getElementById('resize-w').value = '';
    document.getElementById('resize-h').value = '';
    document.getElementById('rotate-range').value = 0;
    document.getElementById('check-grayscale').checked = false;
    document.getElementById('watermark-text').value = '';
    document.getElementById('format-select').value = '';

    // Start Live Preview
    // attachLivePreviewListeners(); // Moved to init to avoid duplicate listeners
    updatePreview();
}

let transformOptions = {
    flip: false,
    mirror: false
};

function toggleOption(opt) {
    transformOptions[opt] = !transformOptions[opt];
    // Visual feedback could be added here
    // alert(`${opt} set to ${transformOptions[opt]}`); // Removed alert for smoother UX
    updatePreview();
}

// --- Live Preview Logic ---

function attachLivePreviewListeners() {
    const inputs = [
        'rotate-range',
        'check-grayscale',
        'watermark-text',
        // 'resize-w', 'resize-h' // Resize doesn't easily map to CSS preview without layout shifts, skipping for now or can use width/height style
    ];

    inputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', updatePreview);
            el.addEventListener('change', updatePreview);
        }
    });
}

function updatePreview() {
    const imgEl = document.getElementById('editor-image');
    if (!imgEl) return;

    // 1. Rotate
    const rotateVal = document.getElementById('rotate-range').value || 0;

    // 2. Flip / Mirror
    // Backend flip (ImageOps.flip) is Vertical. CSS scaleY(-1)
    // Backend mirror (ImageOps.mirror) is Horizontal. CSS scaleX(-1)
    let scaleX = transformOptions.mirror ? -1 : 1;
    let scaleY = transformOptions.flip ? -1 : 1;

    // Apply Transform
    // Note: Order matters. PIL rotates then flips? Or Flips then rotates?
    // Usually rotate then flip is safer for intuitive UI if user sees the rotated image then flips it relative to current view.
    // CSS transform applies right-to-left (or bottom-up). 
    // Let's try: rotate first, then flip. CSS: scale(...) rotate(...)
    imgEl.style.transform = `rotate(${rotateVal}deg) scale(${scaleX}, ${scaleY})`;

    // 3. Grayscale
    const isGrayscale = document.getElementById('check-grayscale').checked;
    imgEl.style.filter = isGrayscale ? 'grayscale(100%)' : 'none';

    // 4. Watermark
    updateWatermark();
}

function updateWatermark() {
    const text = document.getElementById('watermark-text').value;
    const previewContainer = document.querySelector('.editor-preview');
    let wmOverlay = document.getElementById('watermark-overlay');

    if (!text) {
        if (wmOverlay) wmOverlay.style.display = 'none';
        return;
    }

    if (!wmOverlay) {
        wmOverlay = document.createElement('div');
        wmOverlay.id = 'watermark-overlay';
        wmOverlay.className = 'watermark-overlay';
        previewContainer.appendChild(wmOverlay);
    }

    wmOverlay.textContent = text;
    wmOverlay.style.display = 'block';

    // Match the rotation/flip of the image? 
    // Usually watermark is applied ON TOP of the transformed image in the backend?
    // If backend applies watermark LAST, it will NOT be rotated/flipped with the image.
    // If backend applies watermark FIRST, it WILL be rotated/flipped.
    // Looking at backend code:
    // 1. Resize -> 2. Rotate -> 3. Flip -> 4. Grayscale -> 5. Watermark
    // So Watermark is applied LAST. It should NOT be rotated/flipped.
    // It should just sit on top.
}

async function saveTransformation() {
    if (!currentImageId) return;

    const payload = {
        ...transformOptions,
        rotate: document.getElementById('rotate-range').value,
        resize: {
            width: document.getElementById('resize-w').value,
            height: document.getElementById('resize-h').value
        },
        grayscale: document.getElementById('check-grayscale').checked,
        watermark: {
            text: document.getElementById('watermark-text').value
        },
        format: document.getElementById('format-select').value
    };

    // Clean up empty payload fields
    if (!payload.resize.width || !payload.resize.height) delete payload.resize;
    if (payload.rotate == 0) delete payload.rotate;
    if (!payload.watermark.text) delete payload.watermark;
    if (!payload.format) delete payload.format;

    // Show loading
    const btn = document.querySelector('#view-editor .btn-primary');
    const originalText = btn.textContent;
    btn.textContent = 'Processing...';
    btn.disabled = true;

    try {
        const res = await fetch(`${API_URL}/images/${currentImageId}/transform`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok) {
            alert('Image transformed and saved as new copy!');
            showView('gallery');
        } else {
            alert('Transformation failed: ' + data.message);
        }
    } catch (err) {
        console.error(err);
        alert('Error processing image');
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
        // reset options
        transformOptions = { flip: false, mirror: false };
    }
}

// Initialize listeners once
document.addEventListener('DOMContentLoaded', attachLivePreviewListeners);
// Fallback if script is loaded after DOM content loaded (e.g. defer)
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    attachLivePreviewListeners();
}
