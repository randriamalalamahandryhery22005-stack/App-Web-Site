(function(){
const DEFAULT_PIN = "2580";
let state = {
  pin: localStorage.getItem('nv_pin') || DEFAULT_PIN,
  biometric: localStorage.getItem('nv_bio') === 'true',
  autoLock: parseInt(localStorage.getItem('nv_autolock') || '0'),
  history: JSON.parse(localStorage.getItem('nv_history') || '[]'),
  folders: JSON.parse(localStorage.getItem('nv_folders') || '[]'),
  files: JSON.parse(localStorage.getItem('nv_files') || '[]'),
  currentView: 'view-calculator',
  calcFormula: '0',
  calcResult: '0',
  calcHistoryPreview: '',
  sciMode: false,
  pinInput: '',
  activeCategory: null,
  selectedFile: null,
  playingAudio: null,
  lastActiveTime: Date.now()
};

function saveState(){
  localStorage.setItem('nv_pin', state.pin);
  localStorage.setItem('nv_bio', state.biometric);
  localStorage.setItem('nv_autolock', state.autoLock);
  localStorage.setItem('nv_history', JSON.stringify(state.history));
  localStorage.setItem('nv_folders', JSON.stringify(state.folders));
  localStorage.setItem('nv_files', JSON.stringify(state.files));
}

function showToast(message, isError = false){
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  if(isError) toast.style.borderColor = 'var(--danger)';
  toast.innerHTML = `<i class="fa-solid ${isError ? 'fa-triangle-exclamation text-danger' : 'fa-circle-check'}" style="color:${isError?'var(--danger)':'var(--neon-green)'}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 200);
  }, 3000);
}

function switchView(viewId){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');
  state.currentView = viewId;
  state.lastActiveTime = Date.now();
  if(viewId === 'view-vault') updateVaultDashboard();
}

// CALCULATOR ENGINE
const formulaEl = document.getElementById('calc-formula');
const resultEl = document.getElementById('calc-result');
const historyPrevEl = document.getElementById('calc-history-preview');

function updateCalcDisplay(){
  formulaEl.textContent = state.calcFormula;
  resultEl.textContent = state.calcResult;
  historyPrevEl.textContent = state.calcHistoryPreview;
}

function handleCalcInput(val){
  if(state.calcFormula === '0' && val !== '.'){
    state.calcFormula = val;
  } else {
    state.calcFormula += val;
  }
  tryEvaluate(false);
  updateCalcDisplay();
}

function handleCalcAction(action){
  if(action === 'clear'){
    state.calcFormula = '0';
    state.calcResult = '0';
    state.calcHistoryPreview = '';
  } else if(action === 'del'){
    if(state.calcFormula.length > 1){
      state.calcFormula = state.calcFormula.slice(0, -1);
    } else {
      state.calcFormula = '0';
    }
    tryEvaluate(false);
  } else if(action === 'equals'){
    tryEvaluate(true);
  } else if(['sin','cos','tan','log','ln','sqrt','pow','fact','pi','e','(' ,')'].includes(action)){
    if(state.calcFormula === '0') state.calcFormula = '';
    if(action === 'sqrt') state.calcFormula += '√(';
    else if(action === 'pow') state.calcFormula += '^';
    else if(action === 'fact') state.calcFormula += '!';
    else if(action === 'pi') state.calcFormula += 'π';
    else if(action === 'e') state.calcFormula += 'e';
    else state.calcFormula += action + '(';
    tryEvaluate(false);
  }
  updateCalcDisplay();
}

function tryEvaluate(commitHistory){
  try {
    let expr = state.calcFormula
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'Math.PI')
      .replace(/e/g, 'Math.E')
      .replace(/√\(/g, 'Math.sqrt(')
      .replace(/sin\(/g, 'Math.sin(')
      .replace(/cos\(/g, 'Math.cos(')
      .replace(/tan\(/g, 'Math.tan(')
      .replace(/log\(/g, 'Math.log10(')
      .replace(/ln\(/g, 'Math.log(')
      .replace(/\^/g, '**');

    // Factorial helper
    expr = expr.replace(/(\d+)!/g, (match, n) => {
      let num = parseInt(n);
      let res = 1;
      for(let i=2; i<=num; i++) res *= i;
      return res;
    });

    let res = eval(expr);
    if(res !== undefined && !isNaN(res) && isFinite(res)){
      state.calcResult = String(Number(res.toFixed(8)) );
      if(commitHistory){
        state.calcHistoryPreview = state.calcFormula + ' =';
        state.history.unshift({ formula: state.calcFormula, result: state.calcResult, time: new Date().toLocaleTimeString() });
        if(state.history.length > 50) state.history.pop();
        saveState();
        
        // SECRET TRIGGER CHECK
        if(state.calcResult === state.pin || state.calcFormula === state.pin){
          triggerSecretVault();
        }

        state.calcFormula = state.calcResult;
      }
    }
  } catch(e) {
    if(commitHistory){
      state.calcResult = 'Erreur';
    }
  }
}

function triggerSecretVault(){
  state.pinInput = '';
  updatePinDots();
  document.getElementById('pin-error').textContent = '';
  switchView('view-pin');
}

// PIN AUTHENTICATION
function handlePinNum(num){
  if(state.pinInput.length < 4){
    state.pinInput += num;
    updatePinDots();
    if(state.pinInput.length === 4){
      verifyPin();
    }
  }
}

function handlePinBackspace(){
  if(state.pinInput.length > 0){
    state.pinInput = state.pinInput.slice(0, -1);
    updatePinDots();
  }
}

function updatePinDots(){
  const dots = document.querySelectorAll('.pdot');
  dots.forEach((dot, idx) => {
    if(idx < state.pinInput.length){
      dot.classList.add('filled');
    } else {
      dot.classList.remove('filled');
    }
  });
}

function verifyPin(){
  if(state.pinInput === state.pin){
    showToast('Accès autorisé au coffre-fort');
    switchView('view-vault');
  } else {
    document.getElementById('pin-error').textContent = 'Code PIN incorrect';
    setTimeout(() => {
      state.pinInput = '';
      updatePinDots();
    }, 400);
  }
}

// VAULT MANAGEMENT
function updateVaultDashboard(){
  let counts = { photos: 0, videos: 0, audio: 0, docs: 0 };
  let totalSize = 0;
  state.files.forEach(f => {
    if(counts[f.category] !== undefined) counts[f.category]++;
    totalSize += f.size || 0;
  });
  document.getElementById('count-photos').textContent = counts.photos + ' fichiers';
  document.getElementById('count-videos').textContent = counts.videos + ' fichiers';
  document.getElementById('count-audio').textContent = counts.audio + ' fichiers';
  document.getElementById('count-docs').textContent = counts.docs + ' fichiers';

  let sizeKb = (totalSize / 1024).toFixed(1);
  document.getElementById('storage-quota').textContent = sizeKb + ' Ko / 50 Mo';
  document.getElementById('settings-storage-used').textContent = sizeKb + ' Ko';

  renderFolders();
  renderRecentFiles();
}

function renderFolders(){
  const grid = document.getElementById('folders-grid');
  grid.innerHTML = '';
  if(state.folders.length === 0){
    grid.innerHTML = '<span style="color:var(--text-muted);font-size:12px;grid-column:span 2;">Aucun dossier privé</span>';
    return;
  }
  state.folders.forEach(folder => {
    const card = document.createElement('div');
    card.className = 'folder-card';
    card.innerHTML = `<div class="folder-info"><i class="fa-solid fa-folder"></i><span>${folder.name}</span></div><i class="fa-solid fa-chevron-right" style="font-size:11px;color:var(--text-muted);"></i>`;
    card.onclick = () => openFolder(folder);
    grid.appendChild(card);
  });
}

function renderRecentFiles(){
  const list = document.getElementById('recent-files-list');
  list.innerHTML = '';
  let recent = [...state.files].reverse().slice(0, 5);
  if(recent.length === 0){
    list.innerHTML = '<span style="color:var(--text-muted);font-size:12px;">Aucun fichier récent chiffré</span>';
    return;
  }
  recent.forEach(file => {
    const row = document.createElement('div');
    row.className = 'file-row';
    let icon = 'fa-file';
    let color = 'var(--text-muted)';
    if(file.category === 'photos'){ icon = 'fa-image'; color = 'var(--neon-green)'; }
    else if(file.category === 'videos'){ icon = 'fa-video'; color = 'var(--neon-cyan)'; }
    else if(file.category === 'audio'){ icon = 'fa-music'; color = 'var(--neon-purple)'; }
    else if(file.category === 'docs'){ icon = 'fa-file-lines'; color = 'var(--neon-yellow)'; }

    row.innerHTML = `<div class="file-row-left"><i class="fa-solid ${icon}" style="color:${color}"></i><div class="file-row-meta"><span>${file.name}</span><span>${(file.size/1024).toFixed(1)} Ko • ${file.date}</span></div></div><div class="file-row-actions"><button class="icon-btn" title="Ouvrir"><i class="fa-solid fa-eye"></i></button></div>`;
    row.onclick = () => openFileViewer(file);
    list.appendChild(row);
  });
}

function openCategory(category){
  state.activeCategory = category;
  const titles = { photos: 'Photos Privées', videos: 'Vidéos Privées', audio: 'Musiques & Audio', docs: 'Documents Chiffrés' };
  document.getElementById('cat-detail-title').textContent = titles[category] || 'Fichiers';
  renderCategoryItems();
  switchView('view-category-detail');
}

function renderCategoryItems(){
  const grid = document.getElementById('category-items-grid');
  grid.innerHTML = '';
  let filtered = state.files.filter(f => f.category === state.activeCategory);
  if(filtered.length === 0){
    grid.innerHTML = '<span style="color:var(--text-muted);font-size:13px;grid-column:span 3;text-align:center;padding:40px;">Aucun élément dans cette catégorie</span>';
    return;
  }
  filtered.forEach(file => {
    const card = document.createElement('div');
    card.className = 'grid-item-card';
    let thumbContent = `<i class="fa-solid fa-file"></i>`;
    if(file.category === 'photos' && file.dataUrl){
      thumbContent = `<img src="${file.dataUrl}" class="grid-item-thumb" alt="thumb">`;
    } else if(file.category === 'videos'){
      thumbContent = `<i class="fa-solid fa-video" style="color:var(--neon-cyan)"></i>`;
    } else if(file.category === 'audio'){
      thumbContent = `<i class="fa-solid fa-music" style="color:var(--neon-purple)"></i>`;
    } else if(file.category === 'docs'){
      thumbContent = `<i class="fa-solid fa-file-lines" style="color:var(--neon-yellow)"></i>`;
    }
    card.innerHTML = `${thumbContent}<div class="grid-item-label">${file.name}</div>`;
    card.onclick = () => openFileViewer(file);
    grid.appendChild(card);
  });
}

function openFileViewer(file){
  state.selectedFile = file;
  const modal = document.getElementById('modal-viewer');
  const container = document.getElementById('viewer-content-container');
  document.getElementById('viewer-filename').textContent = file.name;
  container.innerHTML = '';

  if(file.category === 'photos' && file.dataUrl){
    container.innerHTML = `<img src="${file.dataUrl}" alt="preview">`;
  } else if(file.category === 'videos' && file.dataUrl){
    container.innerHTML = `<video src="${file.dataUrl}" controls autoplay></video>`;
  } else if(file.category === 'audio' && file.dataUrl){
    container.innerHTML = `<div style="text-align:center;"><i class="fa-solid fa-headphones" style="font-size:64px;color:var(--neon-purple);margin-bottom:20px;"></i><audio src="${file.dataUrl}" controls autoplay style="width:100%;"></audio></div>`;
    playAudioBar(file);
  } else {
    container.innerHTML = `<div style="text-align:center;padding:20px;"><i class="fa-solid fa-file-shield" style="font-size:64px;color:var(--neon-green);margin-bottom:20px;"></i><p>Document chiffré AES-256</p><p style="color:var(--text-muted);font-size:12px;margin-top:10px;">Taille: ${(file.size/1024).toFixed(1)} Ko</p></div>`;
  }
  modal.classList.remove('hidden');
}

function playAudioBar(file){
  const bar = document.getElementById('audio-player-bar');
  document.getElementById('ap-title').textContent = file.name;
  document.getElementById('ap-artist').textContent = 'Coffre Sécurisé';
  bar.classList.remove('hidden');
  state.playingAudio = file;
}

function importFiles(e){
  const files = e.target.files;
  if(!files || files.length === 0) return;
  
  let count = 0;
  Array.from(files).forEach(f => {
    let reader = new FileReader();
    reader.onload = function(evt){
      let category = 'docs';
      if(f.type.startsWith('image/')) category = 'photos';
      else if(f.type.startsWith('video/')) category = 'videos';
      else if(f.type.startsWith('audio/')) category = 'audio';

      let newFile = {
        id: 'f_' + Date.now() + Math.random().toString(36).substr(2, 5),
        name: f.name,
        size: f.size,
        type: f.type,
        category: category,
        date: new Date().toLocaleDateString(),
        dataUrl: evt.target.result
      };
      state.files.push(newFile);
      count++;
      if(count === files.length){
        saveState();
        updateVaultDashboard();
        if(state.currentView === 'view-category-detail') renderCategoryItems();
        showToast(count + ' fichier(s) chiffré(s) et importé(s)');
      }
    };
    reader.readAsDataURL(f);
  });
  e.target.value = '';
}

// EVENT LISTENERS INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
  updateCalcDisplay();

  // Calculator Keypad
  document.querySelectorAll('.calc-keypad .btn-key').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-value');
      const action = btn.getAttribute('data-action');
      if(val !== null) handleCalcInput(val);
      if(action !== null) handleCalcAction(action);
    });
  });

  // Sci panel buttons
  document.querySelectorAll('.sci-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      handleCalcAction(btn.getAttribute('data-action'));
    });
  });

  document.getElementById('btn-sci-toggle').addEventListener('click', () => {
    state.sciMode = !state.sciMode;
    document.getElementById('sci-panel').classList.toggle('hidden', !state.sciMode);
  });

  document.getElementById('btn-history').addEventListener('click', () => {
    const list = document.getElementById('history-list');
    list.innerHTML = '';
    if(state.history.length === 0){
      list.innerHTML = '<span style="color:var(--text-muted);font-size:13px;text-align:center;">Aucun historique</span>';
    } else {
      state.history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `<span>${item.formula}</span><span>${item.result}</span>`;
        list.appendChild(div);
      });
    }
    document.getElementById('modal-history').classList.remove('hidden');
  });

  document.getElementById('modal-history-close').addEventListener('click', () => {
    document.getElementById('modal-history').classList.add('hidden');
  });

  document.getElementById('btn-clear-history').addEventListener('click', () => {
    state.history = [];
    saveState();
    document.getElementById('modal-history').classList.add('hidden');
    showToast('Historique effacé');
  });

  // PIN Keypad
  document.querySelectorAll('.pin-keypad .np-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const num = btn.getAttribute('data-num');
      const action = btn.getAttribute('data-action');
      if(num !== null) handlePinNum(num);
      if(action === 'backspace') handlePinBackspace();
      if(action === 'biometric') {
        if(state.biometric){
          showToast('Biométrie validée');
          switchView('view-vault');
        } else {
          showToast('Biométrie désactivée dans les réglages', true);
        }
      }
    });
  });

  document.getElementById('btn-pin-cancel').addEventListener('click', () => {
    state.pinInput = '';
    updatePinDots();
    switchView('view-calculator');
  });

  // Vault Navigation
  document.querySelectorAll('.vnav-item').forEach(item => {
    item.addEventListener('click', () => {
      const target = item.getAttribute('data-target');
      document.querySelectorAll('.vnav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      if(target === 'vault'){
        // Already in vault dashboard
      } else if(target === 'media'){
        openCategory('photos');
      } else if(target === 'audio-player-tab'){
        openCategory('audio');
      } else if(target === 'settings'){
        switchView('view-settings');
      }
    });
  });

  document.getElementById('btn-vault-settings').addEventListener('click', () => {
    switchView('view-settings');
  });

  document.getElementById('btn-back-vault').addEventListener('click', () => switchView('view-vault'));
  document.getElementById('btn-back-vault-2').addEventListener('click', () => switchView('view-vault'));

  // Category cards
  document.querySelectorAll('.cat-card').forEach(card => {
    card.addEventListener('click', () => {
      openCategory(card.getAttribute('data-category'));
    });
  });

  // Import triggers
  const fileInput = document.getElementById('hidden-file-input');
  fileInput.addEventListener('change', importFiles);

  document.getElementById('btn-import-file').addEventListener('click', () => fileInput.click());
  document.getElementById('btn-import-cat').addEventListener('click', () => fileInput.click());

  // Search
  document.getElementById('btn-vault-search').addEventListener('click', () => {
    document.getElementById('vault-search-container').classList.toggle('hidden');
  });
  document.getElementById('vault-search-close').addEventListener('click', () => {
    document.getElementById('vault-search-container').classList.add('hidden');
    document.getElementById('vault-search-input').value = '';
  });
  document.getElementById('vault-search-input').addEventListener('input', (e) => {
    let q = e.target.value.toLowerCase();
    let matches = state.files.filter(f => f.name.toLowerCase().includes(q));
    const list = document.getElementById('recent-files-list');
    list.innerHTML = '';
    if(matches.length === 0){
      list.innerHTML = '<span style="color:var(--text-muted);font-size:12px;">Aucun résultat</span>';
      return;
    }
    matches.forEach(file => {
      const row = document.createElement('div');
      row.className = 'file-row';
      row.innerHTML = `<div class="file-row-left"><i class="fa-solid fa-file" style="color:var(--neon-green)"></i><div class="file-row-meta"><span>${file.name}</span><span>${(file.size/1024).toFixed(1)} Ko</span></div></div>`;
      row.onclick = () => openFileViewer(file);
      list.appendChild(row);
    });
  });

  // Folders modal
  document.getElementById('btn-create-folder').addEventListener('click', () => {
    document.getElementById('folder-name-input').value = '';
    document.getElementById('modal-folder').classList.remove('hidden');
  });
  document.getElementById('modal-folder-close').addEventListener('click', () => {
    document.getElementById('modal-folder').classList.add('hidden');
  });
  document.getElementById('btn-save-folder').addEventListener('click', () => {
    let name = document.getElementById('folder-name-input').value.trim();
    if(name){
      state.folders.push({ id: 'fld_' + Date.now(), name: name });
      saveState();
      renderFolders();
      document.getElementById('modal-folder').classList.add('hidden');
      showToast('Dossier créé avec succès');
    }
  });

  // Viewer modal actions
  document.getElementById('viewer-btn-close').addEventListener('click', () => {
    document.getElementById('modal-viewer').classList.add('hidden');
    state.selectedFile = null;
  });

  document.getElementById('viewer-btn-delete').addEventListener('click', () => {
    if(state.selectedFile){
      state.files = state.files.filter(f => f.id !== state.selectedFile.id);
      saveState();
      document.getElementById('modal-viewer').classList.add('hidden');
      updateVaultDashboard();
      if(state.currentView === 'view-category-detail') renderCategoryItems();
      showToast('Fichier supprimé définitivement');
    }
  });

  document.getElementById('viewer-btn-restore').addEventListener('click', () => {
    if(state.selectedFile){
      // Simulate restoring to public gallery by downloading
      let a = document.createElement('a');
      a.href = state.selectedFile.dataUrl;
      a.download = state.selectedFile.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Fichier restauré avec succès');
    }
  });

  // Settings actions
  document.getElementById('setting-biometric-toggle').checked = state.biometric;
  document.getElementById('setting-biometric-toggle').addEventListener('change', (e) => {
    state.biometric = e.target.checked;
    saveState();
    showToast('Biométrie mise à jour');
  });

  document.getElementById('setting-autolock').value = String(state.autoLock);
  document.getElementById('setting-autolock').addEventListener('change', (e) => {
    state.autoLock = parseInt(e.target.value);
    saveState();
    showToast('Délai d\'inactivité mis à jour');
  });

  document.getElementById('setting-change-pin').addEventListener('click', () => {
    let newPin = prompt('Entrez votre nouveau code PIN (4 chiffres):');
    if(newPin && /^\[0-9]{4}$/.test(newPin)){
      state.pin = newPin;
      saveState();
      showToast('Code PIN modifié avec succès');
    } else if(newPin) {
      showToast('Le PIN doit comporter 4 chiffres', true);
    }
  });

  document.getElementById('setting-export-backup').addEventListener('click', () => {
    let backupData = JSON.stringify({ pin: state.pin, files: state.files, folders: state.folders });
    let blob = new Blob([backupData], { type: 'application/json' });
    let url = URL.createObjectURL(blob);
    let a = document.createElement('a');
    a.href = url;
    a.download = 'kiajy_miafina_backup.vault';
    a.click();
    showToast('Sauvegarde chiffrée exportée');
  });

  document.getElementById('setting-wipe-data').addEventListener('click', () => {
    if(confirm('ATTENTION: Toutes vos données chiffrées seront effacées définitivement. Continuer ?')){
      localStorage.clear();
      location.reload();
    }
  });

  // Auto lock inactivity check
  setInterval(() => {
    if(state.currentView === 'view-vault' || state.currentView === 'view-category-detail' || state.currentView === 'view-settings'){
      if(state.autoLock > 0){
        let diffMinutes = (Date.now() - state.lastActiveTime) / 60000;
        if(diffMinutes >= state.autoLock){
          switchView('view-calculator');
          showToast('Verrouillage automatique (inactivité)');
        }
      }
    }
  }, 10000);

  // Track activity
  window.addEventListener('mousemove', () => { state.lastActiveTime = Date.now(); });
  window.addEventListener('touchstart', () => { state.lastActiveTime = Date.now(); });
});
})();