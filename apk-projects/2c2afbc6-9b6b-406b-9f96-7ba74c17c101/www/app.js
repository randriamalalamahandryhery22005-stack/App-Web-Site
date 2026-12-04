/* Mada Tafa RS - App Logic */
(function() {
  const CHANNEL_NAME = 'mada_tafa_rs_sync';
  let bc = null;
  try {
    bc = new BroadcastChannel(CHANNEL_NAME);
  } catch(e) {}

  let state = {
    currentUser: null,
    theme: 'light',
    posts: [],
    stories: [],
    conversations: [],
    activeConvId: null,
    friends: [],
    notifications: [],
    transactions: [],
    coins: 1250,
    isOnline: navigator.onLine
  };

  function initStorage() {
    const savedUser = localStorage.getItem('mada_user');
    if (savedUser) {
      try { state.currentUser = JSON.parse(savedUser); } catch(e) {}
    }
    const savedPosts = localStorage.getItem('mada_posts');
    if (savedPosts) {
      try { state.posts = JSON.parse(savedPosts); } catch(e) {}
    } else {
      state.posts = [
        {
          id: 'post_1',
          userId: 'usr_2',
          userName: 'Ranto Rakoto',
          userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100',
          content: 'Bienvenue sur Mada Tafa RS ! La nouvelle plateforme sociale connectée. 🇲🇬',
          mediaUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
          mediaType: 'image',
          likes: 42,
          liked: false,
          comments: [
            { id: 'c1', userName: 'Andry', text: 'Superbe application !', time: 'Il y a 10 min' }
          ],
          createdAt: Date.now()
        }
      ];
    }

    const savedStories = localStorage.getItem('mada_stories');
    if (savedStories) {
      try { state.stories = JSON.parse(savedStories); } catch(e) {}
    } else {
      state.stories = [
        { id: 's1', name: 'Hasina', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100', image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300' },
        { id: 's2', name: 'Lova', avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100', image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=300' }
      ];
    }

    const savedConvs = localStorage.getItem('mada_convs');
    if (savedConvs) {
      try { state.conversations = JSON.parse(savedConvs); } catch(e) {}
    } else {
      state.conversations = [
        {
          id: 'conv_1',
          name: 'Ranto Rakoto',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100',
          lastMessage: 'Salut, on se voit demain ?',
          messages: [
            { id: 'm1', sender: 'other', text: 'Salut, on se voit demain ?', time: '10:30' }
          ]
        }
      ];
    }

    const savedTheme = localStorage.getItem('mada_theme');
    if (savedTheme) {
      state.theme = savedTheme;
      document.documentElement.setAttribute('data-theme', state.theme);
    }
  }

  function saveState() {
    if (state.currentUser) {
      localStorage.setItem('mada_user', JSON.stringify(state.currentUser));
    } else {
      localStorage.removeItem('mada_user');
    }
    localStorage.setItem('mada_posts', JSON.stringify(state.posts));
    localStorage.setItem('mada_stories', JSON.stringify(state.stories));
    localStorage.setItem('mada_convs', JSON.stringify(state.conversations));
    localStorage.setItem('mada_theme', state.theme);

    if (bc) {
      bc.postMessage({ type: 'SYNC_UPDATE', timestamp: Date.now() });
    }
  }

  if (bc) {
    bc.onmessage = (event) => {
      if (event.data && event.data.type === 'SYNC_UPDATE') {
        initStorage();
        renderUI();
      }
    };
  }

  window.addEventListener('storage', (e) => {
    initStorage();
    renderUI();
  });

  function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function initApp() {
    initStorage();
    setupEventListeners();
    renderUI();
  }

  function setupEventListeners() {
    // Auth tabs
    document.querySelectorAll('.auth-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.auth-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.getAttribute('data-target');
        document.getElementById(target).classList.add('active');
      });
    });

    // Login
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      state.currentUser = {
        id: 'usr_' + Date.now(),
        name: email.split('@')[0],
        username: '@' + email.split('@')[0],
        email: email,
        phone: '+261340000000',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100',
        cover: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
        bio: 'Utilisateur actif de Mada Tafa RS',
        postsCount: 5,
        friendsCount: 142,
        followersCount: 300,
        followingCount: 120,
        verified: true,
        isAdmin: email.includes('admin')
      };
      saveState();
      renderUI();
      showToast('Connexion réussie !');
    });

    // Register
    document.getElementById('register-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name').value;
      const username = document.getElementById('reg-username').value;
      const email = document.getElementById('reg-email').value;
      const phone = document.getElementById('reg-phone').value;
      state.currentUser = {
        id: 'usr_' + Date.now(),
        name,
        username,
        email,
        phone,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100',
        cover: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
        bio: 'Nouveau membre',
        postsCount: 0,
        friendsCount: 0,
        followersCount: 1,
        followingCount: 1,
        verified: false,
        isAdmin: false
      };
      saveState();
      renderUI();
      showToast('Compte créé avec succès !');
    });

    document.getElementById('google-login-btn').addEventListener('click', () => {
      state.currentUser = {
        id: 'usr_google',
        name: 'Google User',
        username: '@googleuser',
        email: 'user@gmail.com',
        phone: '+261320000000',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100',
        cover: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600',
        bio: 'Connecté via Google',
        postsCount: 2,
        friendsCount: 45,
        followersCount: 60,
        followingCount: 30,
        verified: true,
        isAdmin: false
      };
      saveState();
      renderUI();
      showToast('Connecté avec Google !');
    });

    // Theme toggle
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.theme);
      saveState();
    });

    // Bottom Navigation
    document.querySelectorAll('.bottom-nav .nav-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.bottom-nav .nav-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.app-body .tab-content').forEach(tc => tc.classList.remove('active'));
        tab.classList.add('active');
        const targetTab = tab.getAttribute('data-tab');
        document.getElementById(targetTab).classList.add('active');
        const titles = { 'tab-feed': 'Fil d\'actualité', 'tab-explore': 'Explorer', 'tab-videos': 'Vidéos & Reels', 'tab-messages': 'Messages', 'tab-profile': 'Mon Profil' };
        document.getElementById('header-title').textContent = titles[targetTab] || 'Mada Tafa';
      });
    });

    // Publish post
    document.getElementById('publish-btn').addEventListener('click', () => {
      const text = document.getElementById('post-input').value.trim();
      if (!text && !window._pendingMedia) {
        showToast('Veuillez écrire un message ou ajouter un média');
        return;
      }
      const newPost = {
        id: 'post_' + Date.now(),
        userId: state.currentUser.id,
        userName: state.currentUser.name,
        userAvatar: state.currentUser.avatar,
        content: text,
        mediaUrl: window._pendingMedia || null,
        mediaType: window._pendingMediaType || 'image',
        likes: 0,
        liked: false,
        comments: [],
        createdAt: Date.now()
      };
      state.posts.unshift(newPost);
      document.getElementById('post-input').value = '';
      window._pendingMedia = null;
      window._pendingMediaType = null;
      document.getElementById('composer-media-preview').innerHTML = '';
      saveState();
      renderPosts();
      showToast('Publication partagée !');
    });

    // Post Media File input
    document.getElementById('post-media-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          window._pendingMedia = ev.target.result;
          window._pendingMediaType = file.type.includes('video') ? 'video' : 'image';
          document.getElementById('composer-media-preview').innerHTML = `<span style="font-size:12px;color:var(--success);">Média attaché prêt</span>`;
        };
        reader.readAsDataURL(file);
      }
    });

    // Profile Navigation tabs
    document.querySelectorAll('.profile-sections-nav .prof-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.profile-sections-nav .prof-nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.profile-tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.getAttribute('data-target')).classList.add('active');
      });
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', () => {
      state.currentUser = null;
      saveState();
      renderUI();
      showToast('Déconnecté avec succès');
    });

    // Delete Account
    document.getElementById('delete-acc-btn').addEventListener('click', () => {
      if (confirm('Voulez-vous vraiment supprimer votre compte ?')) {
        state.currentUser = null;
        saveState();
        renderUI();
        showToast('Compte supprimé');
      }
    });

    // Chat actions
    document.getElementById('send-msg-btn').addEventListener('click', sendChatMessage);
    document.getElementById('chat-msg-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') sendChatMessage();
    });

    document.getElementById('back-to-convs').addEventListener('click', () => {
      document.getElementById('chat-room-view').style.display = 'none';
    });

    // Global Search filter pills
    document.querySelectorAll('.explore-categories .cat-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.explore-categories .cat-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderSearchResults(document.getElementById('global-search-input').value);
      });
    });

    document.getElementById('global-search-input').addEventListener('input', (e) => {
      renderSearchResults(e.target.value);
    });
  }

  function sendChatMessage() {
    const input = document.getElementById('chat-msg-input');
    const text = input.value.trim();
    if (!text || !state.activeConvId) return;
    const conv = state.conversations.find(c => c.id === state.activeConvId);
    if (conv) {
      conv.messages.push({
        id: 'm_' + Date.now(),
        sender: 'me',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      conv.lastMessage = text;
      input.value = '';
      saveState();
      renderChatRoom(conv);
      renderConversations();
    }
  }

  function renderUI() {
    const authScreen = document.getElementById('auth-screen');
    const mainShell = document.getElementById('main-shell');

    if (!state.currentUser) {
      authScreen.classList.add('active');
      mainShell.classList.remove('active');
    } else {
      authScreen.classList.remove('active');
      mainShell.classList.add('active');
      updateProfileUI();
      renderStories();
      renderPosts();
      renderConversations();
      renderReels();

      if (state.currentUser.isAdmin) {
        document.getElementById('admin-panel-section').style.display = 'flex';
      } else {
        document.getElementById('admin-panel-section').style.display = 'none';
      }
    }
  }

  function updateProfileUI() {
    if (!state.currentUser) return;
    document.querySelectorAll('.user-avatar-target').forEach(img => img.src = state.currentUser.avatar);
    document.getElementById('profile-avatar').src = state.currentUser.avatar;
    document.getElementById('profile-cover').style.backgroundImage = `url(${state.currentUser.cover})`;
    document.getElementById('profile-fullname').textContent = state.currentUser.name;
    document.getElementById('profile-username').textContent = state.currentUser.username;
    document.getElementById('profile-bio').textContent = state.currentUser.bio;
    document.getElementById('stat-posts').textContent = state.currentUser.postsCount;
    document.getElementById('stat-friends').textContent = state.currentUser.friendsCount;
    document.getElementById('stat-followers').textContent = state.currentUser.followersCount;
    document.getElementById('stat-following').textContent = state.currentUser.followingCount;
    document.getElementById('wallet-coins-count').textContent = state.coins;

    const badge = document.getElementById('profile-verified-badge');
    if (state.currentUser.verified) {
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }

  function renderStories() {
    const container = document.getElementById('stories-tray');
    container.innerHTML = state.stories.map(s => `
      <div class="story-card" onclick="window._viewStory('${s.id}')">
        <img src="${escapeHtml(s.avatar)}" alt="Story">
        <span>${escapeHtml(s.name)}</span>
      </div>
    `).join('');
  }

  window._viewStory = function(id) {
    const story = state.stories.find(s => s.id === id);
    if (story) {
      showToast(`Visionnage de la story de ${story.name}`);
    }
  };

  function renderPosts() {
    const container = document.getElementById('posts-container');
    container.innerHTML = state.posts.map(p => `
      <div class="post-card" data-id="${p.id}">
        <div class="post-header">
          <div class="post-user-info">
            <img src="${escapeHtml(p.userAvatar)}" alt="Avatar" class="avatar-sm">
            <div class="post-meta">
              <h5>${escapeHtml(p.userName)}</h5>
              <span>${new Date(p.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
          ${p.userId === state.currentUser?.id ? `<button class="text-btn" onclick="window._deletePost('${p.id}')">Supprimer</button>` : ''}
        </div>
        <div class="post-content">
          <p>${escapeHtml(p.content)}</p>
          ${p.mediaUrl ? (
            p.mediaType === 'video' ? `<div class="post-media"><video src="${escapeHtml(p.mediaUrl)}" controls></video></div>` : `<div class="post-media"><img src="${escapeHtml(p.mediaUrl)}" alt="Media"></div>`
          ) : ''}
        </div>
        <div class="post-actions">
          <button class="action-btn ${p.liked ? 'liked' : ''}" onclick="window._likePost('${p.id}')">
            ❤️ <span>${p.likes}</span>
          </button>
          <button class="action-btn" onclick="window._focusComment('${p.id}')">
            💬 Commenter
          </button>
          <button class="action-btn" onclick="window._sharePost('${p.id}')">
            🔗 Partager
          </button>
        </div>
        <div class="comments-section">
          ${p.comments.map(c => `
            <div class="comment-item">
              <strong>${escapeHtml(c.userName)}:</strong> ${escapeHtml(c.text)}
            </div>
          `).join('')}
          <div class="comment-form">
            <input type="text" placeholder="Écrire un commentaire..." id="comment-input-${p.id}">
            <button class="btn primary-btn sm-btn" onclick="window._addComment('${p.id}')">Envoyer</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  window._likePost = function(id) {
    const post = state.posts.find(p => p.id === id);
    if (post) {
      if (post.liked) {
        post.liked = false;
        post.likes--;
      } else {
        post.liked = true;
        post.likes++;
      }
      saveState();
      renderPosts();
    }
  };

  window._deletePost = function(id) {
    if (confirm('Supprimer cette publication ?')) {
      state.posts = state.posts.filter(p => p.id !== id);
      saveState();
      renderPosts();
      showToast('Publication supprimée');
    }
  };

  window._addComment = function(id) {
    const input = document.getElementById(`comment-input-${id}`);
    const text = input.value.trim();
    if (!text) return;
    const post = state.posts.find(p => p.id === id);
    if (post) {
      post.comments.push({
        id: 'c_' + Date.now(),
        userName: state.currentUser.name,
        text,
        time: 'À l\'instant'
      });
      input.value = '';
      saveState();
      renderPosts();
      showToast('Commentaire ajouté');
    }
  };

  window._sharePost = function(id) {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Lien de la publication copié !');
  };

  function renderConversations() {
    const container = document.getElementById('conversations-container');
    container.innerHTML = state.conversations.map(c => `
      <div style="display:flex;align-items:center;gap:12px;padding:12px;border-bottom:1px solid var(--border);cursor:pointer;" onclick="window._openChat('${c.id}')">
        <img src="${escapeHtml(c.avatar)}" alt="Avatar" class="avatar-sm">
        <div style="flex:1;">
          <h4 style="font-size:14px;">${escapeHtml(c.name)}</h4>
          <p style="font-size:12px;color:var(--text-secondary);">${escapeHtml(c.lastMessage)}</p>
        </div>
      </div>
    `).join('');
  }

  window._openChat = function(convId) {
    state.activeConvId = convId;
    const conv = state.conversations.find(c => c.id === convId);
    if (conv) {
      renderChatRoom(conv);
      document.getElementById('chat-room-view').style.display = 'flex';
    }
  };

  function renderChatRoom(conv) {
    document.getElementById('active-chat-avatar').src = conv.avatar;
    document.getElementById('active-chat-name').textContent = conv.name;
    const list = document.getElementById('chat-messages-list');
    list.innerHTML = conv.messages.map(m => `
      <div class="msg-bubble ${m.sender === 'me' ? 'outgoing' : 'incoming'}">
        ${escapeHtml(m.text)}
      </div>
    `).join('');
    list.scrollTop = list.scrollHeight;
  }

  function renderReels() {
    const container = document.getElementById('reels-feed-container');
    container.innerHTML = `
      <div class="reel-card">
        <div style="text-align:center;">
          <p>Vidéo courte / Reel Mada Tafa</p>
          <button class="btn primary-btn sm-btn" style="margin-top:12px;" onclick="window._likeReel()">❤️ J'aimer</button>
        </div>
      </div>
    `;
  }

  window._likeReel = function() {
    showToast('Reel aimé !');
  };

  function renderSearchResults(query) {
    const container = document.getElementById('search-results-container');
    if (!query) {
      container.innerHTML = '<p style="color:var(--text-secondary);font-size:13px;text-align:center;">Tapez un terme pour rechercher...</p>';
      return;
    }
    container.innerHTML = `
      <div style="padding:12px;background:var(--surface);border-radius:var(--radius);">
        <h5>Résultat pour "${escapeHtml(query)}"</h5>
        <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">Aucun résultat distant, affichage des correspondances locales simulées.</p>
      </div>
    `;
  }

  window.addEventListener('DOMContentLoaded', initApp);
})();