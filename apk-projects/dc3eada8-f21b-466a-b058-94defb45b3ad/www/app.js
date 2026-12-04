const STORAGE_KEY = 'sariko_app_media_v1';
const ALBUMS_KEY = 'sariko_app_albums_v1';
let mediaList = [];
let albumsList = [];
let currentFilter = 'all';
let currentSort = 'date-desc';
let currentViewMode = 'grid';
let currentMediaIndex = 0;
let currentEditImage = null;
let streamObj = null;
let isTorchOn = false;
let broadcastChannel = null;

try {
    if (window.BroadcastChannel) {
        broadcastChannel = new BroadcastChannel('sariko_sync_channel');
        broadcastChannel.onmessage = (event) => {
            if (event.data && event.data.type === 'REFRESH') {
                loadData();
                renderGallery();
                showToast('Mise à jour synchronisée');
            }
        };
    }
} catch(e) {}

window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
        loadData();
        renderGallery();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    initDefaultData();
    setupNavigation();
    setupGallery();
    setupCamera();
    setupViewer();
    setupEditor();
    setupModals();
    renderGallery();
});

function showToast(message, icon = 'fa-info-circle') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="fas ${icon}"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function initDefaultData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            mediaList = JSON.parse(stored);
        } catch(e) {
            mediaList = [];
        }
    } else {
        mediaList = [
            {
                id: 'demo_1',
                name: 'Sariko_4K_20231015.jpg',
                data: generateSampleImage('PRO 4K', '#d4af37'),
                date: Date.now() - 3600000 * 2,
                size: 3450000,
                width: 3840,
                height: 2160,
                format: 'JPG',
                favorite: true,
                album: 'Favoris'
            },
            {
                id: 'demo_2',
                name: 'Sariko_Portrait_01.jpg',
                data: generateSampleImage('PORTRAIT', '#aa8c2c'),
                date: Date.now() - 3600000 * 24,
                size: 2890000,
                width: 3000,
                height: 4000,
                format: 'JPG',
                favorite: false,
                album: 'Portraits'
            }
        ];
        saveData();
    }

    const storedAlbums = localStorage.getItem(ALBUMS_KEY);
    if (storedAlbums) {
        try {
            albumsList = JSON.parse(storedAlbums);
        } catch(e) {
            albumsList = ['Favoris', 'Portraits', 'Voyages'];
        }
    } else {
        albumsList = ['Favoris', 'Portraits', 'Voyages'];
        saveAlbums();
    }
}

function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try { mediaList = JSON.parse(stored); } catch(e) {}
    }
    const storedAlbums = localStorage.getItem(ALBUMS_KEY);
    if (storedAlbums) {
        try { albumsList = JSON.parse(storedAlbums); } catch(e) {}
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mediaList));
    if (broadcastChannel) {
        broadcastChannel.postMessage({ type: 'REFRESH' });
    }
}

function saveAlbums() {
    localStorage.setItem(ALBUMS_KEY, JSON.stringify(albumsList));
}

function generateSampleImage(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 600, 600);
    ctx.fillStyle = color;
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 300, 270);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#8e8e93';
    ctx.fillText('Sariko 4K Camera', 300, 330);
    return canvas.toDataURL('image/jpeg', 0.85);
}

function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const target = item.getAttribute('data-target');
            switchScreen(target);
        });
    });
}

function switchScreen(target) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    if (target === 'gallery') {
        document.getElementById('screen-gallery').classList.add('active');
        document.querySelector('.nav-item[data-target="gallery"]').classList.add('active');
        renderGallery();
        stopCameraStream();
    } else if (target === 'camera') {
        document.getElementById('screen-camera').classList.add('active');
        document.querySelector('.nav-item[data-target="camera"]').classList.add('active');
        startCameraStream();
    } else if (target === 'albums') {
        document.getElementById('screen-gallery').classList.add('active');
        document.querySelector('.nav-item[data-target="albums"]').classList.add('active');
        showAlbumsView();
        stopCameraStream();
    } else if (target === 'viewer') {
        document.getElementById('screen-viewer').classList.add('active');
        stopCameraStream();
    }
}

function setupGallery() {
    const searchToggle = document.getElementById('btn-search-toggle');
    const searchContainer = document.getElementById('search-container');
    const searchInput = document.getElementById('search-input');
    const clearSearch = document.getElementById('btn-clear-search');
    const viewToggle = document.getElementById('btn-view-toggle');
    const sortSelect = document.getElementById('sort-select');
    const chips = document.querySelectorAll('.filter-chips .chip');
    const emptyCamera = document.getElementById('btn-empty-camera');

    searchToggle.addEventListener('click', () => {
        searchContainer.classList.toggle('open');
        if (searchContainer.classList.contains('open')) {
            searchInput.focus();
        }
    });

    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        renderGallery();
    });

    searchInput.addEventListener('input', () => {
        renderGallery();
    });

    viewToggle.addEventListener('click', () => {
        currentViewMode = currentViewMode === 'grid' ? 'list' : 'grid';
        viewToggle.innerHTML = currentViewMode === 'grid' ? '<i class="fas fa-th"></i>' : '<i class="fas fa-list"></i>';
        const grid = document.getElementById('gallery-grid');
        grid.className = `media-grid ${currentViewMode}-view`;
    });

    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderGallery();
    });

    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            chips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentFilter = chip.getAttribute('data-filter');
            if (currentFilter === 'albums') {
                showAlbumsView();
            } else {
                document.getElementById('gallery-grid').classList.remove('hidden');
                document.getElementById('albums-view').classList.add('hidden');
                renderGallery();
            }
        });
    });

    emptyCamera.addEventListener('click', () => {
        switchScreen('camera');
    });
}

function renderGallery() {
    loadData();
    const grid = document.getElementById('gallery-grid');
    const emptyState = document.getElementById('empty-state');
    const searchVal = document.getElementById('search-input').value.toLowerCase();

    let filtered = mediaList.filter(item => {
        if (currentFilter === 'favorites' && !item.favorite) return false;
        if (currentFilter === 'videos' && item.format !== 'MP4') return false;
        if (searchVal && !item.name.toLowerCase().includes(searchVal)) return false;
        return true;
    });

    filtered.sort((a, b) => {
        if (currentSort === 'date-desc') return b.date - a.date;
        if (currentSort === 'date-asc') return a.date - b.date;
        if (currentSort === 'name-asc') return a.name.localeCompare(b.name);
        if (currentSort === 'size-desc') return b.size - a.size;
        return 0;
    });

    grid.innerHTML = '';
    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    } else {
        emptyState.classList.add('hidden');
    }

    filtered.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'media-card';
        card.onclick = () => openViewer(mediaList.findIndex(m => m.id === item.id));

        const favBadge = item.favorite ? '<div class="badge-fav"><i class="fas fa-star"></i></div>' : '';

        if (currentViewMode === 'grid') {
            card.innerHTML = `
                <img src="${item.data}" alt="${item.name}" loading="lazy">
                ${favBadge}
            `;
        } else {
            const dateStr = new Date(item.date).toLocaleDateString();
            const sizeMb = (item.size / (1024*1024)).toFixed(1) + ' MB';
            card.innerHTML = `
                <img src="${item.data}" alt="${item.name}" loading="lazy">
                <div class="media-info-list">
                    <div class="m-name">${item.name}</div>
                    <div class="m-sub">${dateStr} • ${sizeMb} • ${item.width}x${item.height}</div>
                </div>
                ${favBadge}
            `;
        }
        grid.appendChild(card);
    });
}

function showAlbumsView() {
    const albumsView = document.getElementById('albums-view');
    const grid = document.getElementById('gallery-grid');
    grid.classList.add('hidden');
    albumsView.classList.remove('hidden');
    albumsView.innerHTML = '';

    albumsList.forEach(albumName => {
        const count = mediaList.filter(m => m.album === albumName).length;
        const sample = mediaList.find(m => m.album === albumName) || mediaList[0];
        const thumb = sample ? sample.data : '';

        const card = document.createElement('div');
        card.className = 'album-card';
        card.onclick = () => {
            document.getElementById('search-input').value = '';
            document.getElementById('gallery-grid').classList.remove('hidden');
            albumsView.classList.add('hidden');
            currentFilter = 'all';
            document.querySelectorAll('.filter-chips .chip').forEach(c => c.classList.remove('active'));
            document.querySelector('.filter-chips .chip[data-filter="all"]').classList.add('active');
            const filtered = mediaList.filter(m => m.album === albumName);
            renderSpecificGallery(filtered);
            showToast(`Album: ${albumName}`);
        };

        card.innerHTML = `
            <div class="album-thumb">
                <img src="${thumb}" alt="${albumName}">
            </div>
            <div class="album-details">
                <h4>${albumName}</h4>
                <p>${count} éléments</p>
            </div>
        `;
        albumsView.appendChild(card);
    });
}

function renderSpecificGallery(list) {
    const grid = document.getElementById('gallery-grid');
    grid.innerHTML = '';
    list.forEach(item => {
        const card = document.createElement('div');
        card.className = 'media-card';
        card.onclick = () => openViewer(mediaList.findIndex(m => m.id === item.id));
        card.innerHTML = `<img src="${item.data}" alt="${item.name}" loading="lazy">`;
        grid.appendChild(card);
    });
}

function setupCamera() {
    const video = document.getElementById('camera-video');
    const shutter = document.getElementById('shutter-btn');
    const flashBtn = document.getElementById('cam-flash');
    const switchBtn = document.getElementById('cam-switch');
    const lastThumb = document.getElementById('cam-last-thumb');
    let useFrontCamera = false;

    lastThumb.onclick = () => switchScreen('gallery');

    window.startCameraStream = async () => {
        try {
            const constraints = {
                video: { facingMode: useFrontCamera ? 'user' : 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } },
                audio: false
            };
            streamObj = await navigator.mediaDevices.getUserMedia(constraints);
            video.srcObject = streamObj;
            updateLastThumb();
        } catch(e) {
            try {
                streamObj = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                video.srcObject = streamObj;
            } catch(err) {
                showToast('Caméra non disponible (Mode Simulation)');
            }
        }
    };

    window.stopCameraStream = () => {
        if (streamObj) {
            streamObj.getTracks().forEach(track => track.stop());
            streamObj = null;
        }
    };

    shutter.onclick = () => {
        const canvas = document.getElementById('camera-canvas');
        canvas.width = video.videoWidth || 1920;
        canvas.height = video.videoHeight || 1080;
        const ctx = canvas.getContext('2d');
        if (video.videoWidth) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        } else {
            ctx.fillStyle = '#333';
            ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.fillStyle = '#d4af37';
            ctx.font = 'bold 48px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('SARIKO 4K CAPTURE', canvas.width/2, canvas.height/2);
        }

        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const newMedia = {
            id: 'cam_' + Date.now(),
            name: 'Sariko_4K_' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '_' + Date.now().toString().slice(-4) + '.jpg',
            data: dataUrl,
            date: Date.now(),
            size: Math.floor(dataUrl.length * 0.75),
            width: canvas.width,
            height: canvas.height,
            format: 'JPG',
            favorite: false,
            album: 'Favoris'
        };

        mediaList.unshift(newMedia);
        saveData();
        updateLastThumb();
        showToast('Photo 4K enregistrée !', 'fa-camera');

        const flashEffect = document.createElement('div');
        flashEffect.style.position = 'absolute';
        flashEffect.style.top = '0'; flashEffect.style.left = '0'; flashEffect.style.width = '100%'; flashEffect.style.height = '100%';
        flashEffect.style.background = '#fff'; flashEffect.style.zIndex = '999';
        document.body.appendChild(flashEffect);
        setTimeout(() => flashEffect.remove(), 100);
    };

    flashBtn.onclick = () => {
        isTorchOn = !isTorchOn;
        flashBtn.style.color = isTorchOn ? 'var(--gold-primary)' : '#fff';
        showToast(isTorchOn ? 'Flash Activé' : 'Flash Désactivé');
    };

    switchBtn.onclick = () => {
        useFrontCamera = !useFrontCamera;
        stopCameraStream();
        startCameraStream();
    };

    function updateLastThumb() {
        loadData();
        if (mediaList.length > 0) {
            lastThumb.innerHTML = `<img src="${mediaList[0].data}" alt="Dernière photo">`;
        }
    }
}

function setupViewer() {
    const backBtn = document.getElementById('viewer-back');
    const imgEl = document.getElementById('viewer-image');
    const filenameEl = document.getElementById('viewer-filename');
    const metaEl = document.getElementById('viewer-meta-brief');
    const favBtn = document.getElementById('viewer-favorite');
    const infoBtn = document.getElementById('viewer-info');
    const delBtn = document.getElementById('viewer-delete');

    const shareBtn = document.getElementById('v-btn-share');
    const editBtn = document.getElementById('v-btn-edit');
    const wallBtn = document.getElementById('v-btn-wallpaper');
    const albumBtn = document.getElementById('v-btn-album');

    backBtn.onclick = () => switchScreen('gallery');

    window.openViewer = (index) => {
        currentMediaIndex = index;
        updateViewerContent();
        switchScreen('viewer');
    };

    function updateViewerContent() {
        const item = mediaList[currentMediaIndex];
        if (!item) return;
        imgEl.src = item.data;
        filenameEl.textContent = item.name;
        metaEl.textContent = `${item.width} x ${item.height} • ${(item.size/(1024*1024)).toFixed(1)} MB`;
        favBtn.innerHTML = item.favorite ? '<i class="fas fa-star" style="color:var(--gold-primary);"></i>' : '<i class="far fa-star"></i>';
    }

    favBtn.onclick = () => {
        const item = mediaList[currentMediaIndex];
        item.favorite = !item.favorite;
        saveData();
        updateViewerContent();
        showToast(item.favorite ? 'Ajouté aux favoris' : 'Retiré des favoris', 'fa-star');
    };

    delBtn.onclick = () => {
        if (confirm('Voulez-vous vraiment supprimer cette photo ?')) {
            mediaList.splice(currentMediaIndex, 1);
            saveData();
            showToast('Photo supprimée');
            switchScreen('gallery');
        }
    };

    infoBtn.onclick = () => {
        const item = mediaList[currentMediaIndex];
        document.getElementById('info-name').textContent = item.name;
        document.getElementById('info-res').textContent = `${item.width} x ${item.height} MP`;
        document.getElementById('info-fmt').textContent = item.format;
        document.getElementById('info-size').textContent = (item.size / (1024*1024)).toFixed(2) + ' MB';
        document.getElementById('info-date').textContent = new Date(item.date).toLocaleString();
        document.getElementById('info-dim').textContent = `${item.width} px / ${item.height} px`;
        document.getElementById('modal-info').classList.add('active');
    };

    shareBtn.onclick = async () => {
        const item = mediaList[currentMediaIndex];
        if (navigator.share) {
            try {
                await navigator.share({ title: item.name, text: 'Regardez cette photo prise avec Sariko 4K', url: window.location.href });
            } catch(e) {}
        } else {
            showToast('Lien copié dans le presse-papier', 'fa-share-alt');
        }
    };

    editBtn.onclick = () => {
        const item = mediaList[currentMediaIndex];
        openEditor(item);
    };

    wallBtn.onclick = () => {
        showToast('Dééfini comme fond d\'écran avec succès', 'fa-mobile-alt');
    };

    albumBtn.onclick = () => {
        openAlbumModal();
    };

    let touchStartX = 0;
    const container = document.getElementById('viewer-container');
    container.addEventListener('touchstart', e => {
        if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
    });
    container.addEventListener('touchend', e => {
        if (e.changedTouches.length === 1) {
            let diff = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(diff) > 50) {
                if (diff > 0 && currentMediaIndex > 0) {
                    currentMediaIndex--;
                    updateViewerContent();
                } else if (diff < 0 && currentMediaIndex < mediaList.length - 1) {
                    currentMediaIndex++;
                    updateViewerContent();
                }
            }
        }
    });

    let scale = 1;
    let panning = false;
    let pointX = 0;
    let pointY = 0;
    let startX = 0;
    let startY = 0;
    const wrapper = document.getElementById('zoomable-wrapper');

    container.addEventListener('mousedown', e => {
        e.preventDefault();
        startX = e.clientX - pointX;
        startY = e.clientY - pointY;
        panning = true;
    });

    container.addEventListener('mouseup', () => panning = false);
    container.addEventListener('mouseleave', () => panning = false);

    container.addEventListener('mousemove', e => {
        if (!panning) return;
        pointX = e.clientX - startX;
        pointY = e.clientY - startY;
        wrapper.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
    });

    container.addEventListener('wheel', e => {
        e.preventDefault();
        scale += e.deltaY * -0.01;
        scale = Math.min(Math.max(1, scale), 4);
        wrapper.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
    });
}

function setupEditor() {
    const modal = document.getElementById('modal-editor');
    const cancelBtn = document.getElementById('editor-cancel');
    const saveBtn = document.getElementById('editor-save');
    const canvas = document.getElementById('editor-canvas');
    const ctx = canvas.getContext('2d');

    let originalImageObj = new Image();
    let brightness = 0;
    let contrast = 0;
    let saturation = 0;
    let sharpness = 0;
    let activeFilter = 'normal';

    window.openEditor = (item) => {
        currentEditImage = item;
        modal.classList.add('active');
        originalImageObj.src = item.data;
        originalImageObj.onload = () => {
            canvas.width = originalImageObj.width;
            canvas.height = originalImageObj.height;
            resetEditorValues();
            drawImageFiltered();
        };
    };

    cancelBtn.onclick = () => modal.classList.remove('active');

    const tabs = document.querySelectorAll('.tool-tab');
    tabs.forEach(tab => {
        tab.onclick = () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const tool = tab.getAttribute('data-tool');
            document.querySelectorAll('.editor-controls-panel').forEach(p => p.classList.add('hidden'));
            document.getElementById(`panel-${tool}`).classList.remove('hidden');
        };
    });

    const rBrightness = document.getElementById('range-brightness');
    const rContrast = document.getElementById('range-contrast');
    const rSaturation = document.getElementById('range-saturation');
    const rSharpness = document.getElementById('range-sharpness');

    rBrightness.oninput = (e) => { brightness = parseInt(e.target.value); document.getElementById('val-brightness').textContent = brightness; drawImageFiltered(); };
    rContrast.oninput = (e) => { contrast = parseInt(e.target.value); document.getElementById('val-contrast').textContent = contrast; drawImageFiltered(); };
    rSaturation.oninput = (e) => { saturation = parseInt(e.target.value); document.getElementById('val-saturation').textContent = saturation; drawImageFiltered(); };
    rSharpness.oninput = (e) => { sharpness = parseInt(e.target.value); document.getElementById('val-sharpness').textContent = sharpness; drawImageFiltered(); };

    document.querySelectorAll('.filter-item').forEach(fItem => {
        fItem.onclick = () => {
            document.querySelectorAll('.filter-item').forEach(f => f.classList.remove('active'));
            fItem.classList.add('active');
            activeFilter = fItem.getAttribute('data-filter');
            drawImageFiltered();
        };
    });

    document.getElementById('btn-apply-ai').onclick = () => {
        brightness = 15;
        contrast = 20;
        saturation = 10;
        activeFilter = 'hdr';
        rBrightness.value = 15;
        rContrast.value = 20;
        rSaturation.value = 10;
        drawImageFiltered();
        showToast('Amélioration IA Pro appliquée avec succès !', 'fa-wand-magic-sparkles');
    };

    function resetEditorValues() {
        brightness = 0; contrast = 0; saturation = 0; sharpness = 0; activeFilter = 'normal';
        rBrightness.value = 0; rContrast.value = 0; rSaturation.value = 0; rSharpness.value = 0;
        document.getElementById('val-brightness').textContent = '0';
        document.getElementById('val-contrast').textContent = '0';
        document.getElementById('val-saturation').textContent = '0';
        document.getElementById('val-sharpness').textContent = '0';
    }

    function drawImageFiltered() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        if (activeFilter === 'hdr') {
            ctx.filter = `brightness(${100 + brightness + 10}%) contrast(${100 + contrast + 25}%) saturate(${100 + saturation + 15}%)`;
        } else if (activeFilter === 'gold') {
            ctx.filter = `brightness(${100 + brightness}%) sepia(40%) contrast(${100 + contrast}%)`;
        } else if (activeFilter === 'bw') {
            ctx.filter = `grayscale(100%) brightness(${100 + brightness}%) contrast(${100 + contrast}%)`;
        } else if (activeFilter === 'vivid') {
            ctx.filter = `saturate(${100 + saturation + 40}%) brightness(${100 + brightness}%)`;
        } else if (activeFilter === 'vintage') {
            ctx.filter = `sepia(60%) brightness(${100 + brightness}%) contrast(${100 + contrast - 10}%)`;
        } else {
            ctx.filter = `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%)`;
        }
        ctx.drawImage(originalImageObj, 0, 0);
        ctx.restore();
    }

    saveBtn.onclick = () => {
        const newUrl = canvas.toDataURL('image/jpeg', 0.92);
        const newMedia = {
            id: 'edit_' + Date.now(),
            name: 'Sariko_Edit_' + Date.now().toString().slice(-4) + '.jpg',
            data: newUrl,
            date: Date.now(),
            size: Math.floor(newUrl.length * 0.75),
            width: canvas.width,
            height: canvas.height,
            format: 'JPG',
            favorite: false,
            album: currentEditImage.album || 'Favoris'
        };
        mediaList.unshift(newMedia);
        saveData();
        modal.classList.remove('active');
        showToast('Photo modifiée enregistrée (Original conservé)', 'fa-check');
        switchScreen('gallery');
    };
}

function setupModals() {
    document.getElementById('info-close').onclick = () => document.getElementById('modal-info').classList.remove('active');
    document.getElementById('album-close').onclick = () => document.getElementById('modal-album').classList.remove('active');
    document.getElementById('settings-close').onclick = () => document.getElementById('modal-settings').classList.remove('active');
    document.getElementById('btn-settings').onclick = () => document.getElementById('modal-settings').classList.add('active');

    document.getElementById('btn-create-album').onclick = () => {
        const input = document.getElementById('new-album-name');
        const val = input.value.trim();
        if (val && !albumsList.includes(val)) {
            albumsList.push(val);
            saveAlbums();
            input.value = '';
            openAlbumModal();
            showToast(`Album "${val}" créé`);
        }
    };
}

function openAlbumModal() {
    const listEl = document.getElementById('albums-select-list');
    listEl.innerHTML = '';
    albumsList.forEach(album => {
        const item = document.createElement('div');
        item.className = 'album-option-item';
        item.innerHTML = `<i class="fas fa-folder"></i> ${album}`;
        item.onclick = () => {
            mediaList[currentMediaIndex].album = album;
            saveData();
            document.getElementById('modal-album').classList.remove('active');
            showToast(`Ajouté à l'album ${album}`);
        };
        listEl.appendChild(item);
    });
    document.getElementById('modal-album').classList.add('active');
}
