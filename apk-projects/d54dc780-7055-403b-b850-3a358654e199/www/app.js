const DB_KEY = 'SHOP_MADA_DB_V1';
const DEFAULT_DATA = {
  dishes: [
    { id: 'd1', name: 'Ravitoto sy Henakisoa', category: 'Plats Traditionnels', price: 12000, desc: 'Ravitoto pilé avec de la viande de porc bien grasse et des brèdes.', ingredients: ['Feuilles de manioc pilées', 'Porc', 'Ail', 'Huile'], prepTime: '20 min', stock: 25, img: 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=500&q=80', isPopular: true },
    { id: 'd2', name: 'Romazava Royal', category: 'Plats Traditionnels', price: 14000, desc: 'Bouillon traditionnel aux brèdes variées et viandes assorties (boeuf, poulet).', ingredients:['Brèdes mafana', 'Boeuf', 'Gingembre', 'Tomates'], prepTime: '25 min', stock: 18, img: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=500&q=80', isPopular: true },
    { id: 'd3', name: 'Mine Sao Spécial', category: 'Fast-Food & Asiat', price: 10000, desc: 'Nouilles sautées aux légumes frais, poulet et crevettes.', ingredients:['Nouilles', 'Poulet', 'Crevettes', 'Légumes verts'], prepTime: '15 min', stock: 30, img: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=500&q=80', isPopular: true },
    { id: 'd4', name: 'Brochettes Zébu (x5)', category: 'Grillades', price: 8000, desc: 'Brochettes de zébu marinées et grillées au charbon de bois.', ingredients:['Viande de zébu', 'Oignons', 'Épices malgaches'], prepTime: '12 min', stock: 40, img: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=500&q=80', isPopular: true },
    { id: 'd5', name: 'Poulet Gasy Saosy', category: 'Plats Traditionnels', price: 15000, desc: 'Poulet fermier mijoté au gingembre et tomates fraîches.', ingredients:['Poulet gasy', 'Gingembre', 'Tomate', 'Oignon'], prepTime: '30 min', stock: 10, img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=500&q=80', isPopular: false }
  ],
  restaurants: [
    { id: 'r1', name: 'Resto Express Analakely', cat: 'Malagasy & Rapide', rating: 4.8, time: '20-30 min', open: true, img: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=500&q=80' },
    { id: 'r2', name: 'Gourmet Madagasikara', cat: 'Traditionnel Haut de Gamme', rating: 4.9, time: '30-45 min', open: true, img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=80' },
    { id: 'r3', name: 'Snack 67ha Express', cat: 'Fast-Food / Burgers', rating: 4.6, time: '15-25 min', open: false, img: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=500&q=80' }
  ],
  categories: ['Tous', 'Plats Traditionnels', 'Fast-Food & Asiat', 'Grillades', 'Boissons'],
  cart: [],
  orders: [
    { id: 'CMD-8492', items: [{name:'Ravitoto sy Henakisoa', qty:2, price:12000}], total: 24000, status: 'delivering', type: 'livraison', date: 'Aujourdhui, 12:40', address: 'Lot IVG Analakely', driver: 'Koto Livreur' }
  ],
  drivers: [
    { id: 'dv1', name: 'Koto Livreur', phone: '+261 33 11 222 33', activeOrders: 1, earnings: 45000 },
    { id: 'dv2', name: 'Rova Express', phone: '+261 32 44 555 66', activeOrders: 0, earnings: 30000 }
  ],
  favorites: ['d1', 'd4'],
  addresses: ['Lot IVG Analakely, Antananarivo', 'Cite 67ha Nord, Tana'],
  payments: ['MVola', 'Orange Money', 'Paiement à la livraison'],
  points: 350,
  user: { name: 'Toky Rakotomalala', phone: '+261 34 12 345 67', role: 'client' },
  settings: { supabaseUrl: '', supabaseKey: '', pushEnabled: true }
};

let state = JSON.parse(localStorage.getItem(DB_KEY)) || DEFAULT_DATA;
function saveState() { localStorage.setItem(DB_KEY, JSON.stringify(state)); updateUI(); }

const channel = window.BroadcastChannel ? new BroadcastChannel('ShopMadaChannel') : null;
if(channel) {
  channel.onmessage = (event) => {
    if(event.data && event.data.type === 'SYNC') {
      state = event.data.payload;
      renderAll();
    }
  };
}
function broadcastState() {
  if(channel) channel.postMessage({ type: 'SYNC', payload: state });
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    if(splash) splash.classList.add('fade-out');
  }, 800);

  initNavigation();
  renderAll();
  setupEventListeners();
});

function initNavigation() {
  const navItems = document.querySelectorAll('.bottom-nav .nav-item');
  navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const viewName = btn.getAttribute('data-view');
      switchView(viewName);
      navItems.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

function switchView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + viewId);
  if(target) target.classList.add('active');
}

function showToast(message, type='success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${type==='success'?'fa-circle-check':'fa-circle-exclamation'}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function renderAll() {
  renderHome();
  renderCatalog();
  renderOrders();
  renderLoyalty();
  renderProfile();
  renderAdmin();
  renderDriver();
  updateCartBar();
}

function updateUI() {
  renderAll();
  broadcastState();
}

function renderHome() {
  const chipsContainer = document.getElementById('category-chips');
  chipsContainer.innerHTML = state.categories.map((c, idx) => `<div class="chip ${idx===0?'active':''}">${c}</div>`).join('');

  const popularContainer = document.getElementById('popular-dishes-container');
  const popularDishes = state.dishes.filter(d => d.isPopular);
  popularContainer.innerHTML = popularDishes.map(d => `
    <div class="dish-card" onclick="openDishModal('${d.id}')">
      <div class="dish-img-wrap"><img src="${d.img}" alt="${d.name}"></div>
      <div class="dish-info">
        <div class="dish-title">${d.name}</div>
        <div class="dish-price">${d.price.toLocaleString()} Ar</div>
      </div>
    </div>
  `).join('');

  const restoContainer = document.getElementById('restaurants-container');
  restoContainer.innerHTML = state.restaurants.map(r => `
    <div class="resto-card">
      <img src="${r.img}" class="resto-img" alt="${r.name}">
      <div class="resto-info">
        <div class="resto-name">${r.name}</div>
        <div class="resto-meta"><span><i class="fa-solid fa-star text-orange"></i> ${r.rating}</span> • <span><i class="fa-regular fa-clock"></i> ${r.time}</span></div>
        <div class="resto-status ${r.open?'':'closed'}">${r.open ? '● Ouvert' : '● Fermé'}</div>
      </div>
    </div>
  `).join('');
}

function renderCatalog() {
  const tabsContainer = document.getElementById('catalog-tabs');
  tabsContainer.innerHTML = state.categories.map((c, idx) => `<button class="filter-tab ${idx===0?'active':''}" onclick="filterCatalogCategory('${c}')">${c}</button>`).join('');
  renderCatalogGrid(state.dishes);
}

function filterCatalogCategory(cat) {
  const filtered = cat === 'Tous' ? state.dishes : state.dishes.filter(d => d.category === cat);
  renderCatalogGrid(filtered);
}

function renderCatalogGrid(dishesList) {
  const grid = document.getElementById('catalog-product-grid');
  grid.innerHTML = dishesList.map(d => `
    <div class="product-card-grid">
      <div class="product-card-img" onclick="openDishModal('${d.id}')"><img src="${d.img}" alt="${d.name}"></div>
      <div class="product-card-body">
        <div class="product-card-title" onclick="openDishModal('${d.id}')">${d.name}</div>
        <div class="product-card-desc">${d.desc}</div>
        <div class="product-card-footer">
          <span class="product-card-price">${d.price.toLocaleString()} Ar</span>
          <button class="btn-add-mini" onclick="quickAddToCart('${d.id}')"><i class="fa-solid fa-plus"></i></button>
        </div>
      </div>
    </div>
  `).join('');
}

function openDishModal(id) {
  const dish = state.dishes.find(d => d.id === id);
  if(!dish) return;
  
  let qty = 1;
  const content = `
    <div class="modal-dish-detail">
      <img src="${dish.img}" class="modal-dish-img" alt="${dish.name}">
      <h3 class="modal-dish-title">${dish.name}</h3>
      <div class="modal-dish-price">${dish.price.toLocaleString()} Ar</div>
      <p class="modal-dish-desc">${dish.desc}</p>
      <div class="options-group">
        <label>Ingrédients :</label>
        <p class="text-muted" style="font-size:12px;">${dish.ingredients ? dish.ingredients.join(', ') : 'Standard'}</p>
      </div>
      <div class="options-group">
        <label>Commentaire / Instructions spéciales :</label>
        <input type="text" id="modal-comment" placeholder="Ex: Bien cuit, sans piment..." style="padding:10px;border-radius:8px;border:1px solid var(--border-color);font-size:13px;">
      </div>
      <div class="quantity-selector">
        <button onclick="changeModalQty(-1)">-</button>
        <span id="modal-qty-val">1</span>
        <button onclick="changeModalQty(1)">+</button>
      </div>
      <button class="btn btn-primary" onclick="confirmAddToCart('${dish.id}')">Ajouter au panier</button>
    </div>
  `;
  openModal(content);
  window._currentModalQty = 1;
}

window.changeModalQty = function(delta) {
  let q = window._currentModalQty + delta;
  if(q < 1) q = 1;
  window._currentModalQty = q;
  document.getElementById('modal-qty-val').innerText = q;
};

window.confirmAddToCart = function(id) {
  const dish = state.dishes.find(d => d.id === id);
  const qty = window._currentModalQty || 1;
  const comment = document.getElementById('modal-comment').value;
  
  state.cart.push({ id: dish.id, name: dish.name, price: dish.price, qty: qty, comment: comment });
  closeModal();
  showToast(`${dish.name} ajouté au panier`);
  updateUI();
};

window.quickAddToCart = function(id) {
  const dish = state.dishes.find(d => d.id === id);
  state.cart.push({ id: dish.id, name: dish.name, price: dish.price, qty: 1, comment: '' });
  showToast(`${dish.name} ajouté au panier`);
  updateUI();
};

function updateCartBar() {
  const bar = document.getElementById('floating-cart');
  const countEl = document.getElementById('cart-item-count');
  const totalEl = document.getElementById('cart-total-price');
  const dotEl = document.getElementById('order-dot');
  
  const totalItems = state.cart.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
  
  if(totalItems > 0) {
    bar.classList.add('visible');
    countEl.innerText = `${totalItems} article(s)`;
    totalEl.innerText = `${totalPrice.toLocaleString()} Ar`;
    if(dotEl) dotEl.style.display = 'block';
  } else {
    bar.classList.remove('visible');
    if(dotEl) dotEl.style.display = 'none';
  }
}

function openCartModal() {
  const total = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
  const deliveryFee = 3000;
  const grandTotal = total + (state.cart.length > 0 ? deliveryFee : 0);
  
  const content = `
    <div class="modal-dish-detail">
      <h3 class="modal-dish-title">Mon Panier Resto Express</h3>
      <div class="cart-modal-list">
        ${state.cart.length === 0 ? '<p class="text-muted">Votre panier est vide.</p>' : state.cart.map((item, idx) => `
          <div class="cart-item-row">
            <div class="cart-item-info">
              <h4>${item.name}</h4>
              <p>${item.price.toLocaleString()} Ar × ${item.qty} ${item.comment?'('+item.comment+')':''}</p>
            </div>
            <button class="btn-sm btn-outline text-danger" onclick="removeFromCart(${idx})"><i class="fa-solid fa-trash"></i></button>
          </div>
        `).join('')}
      </div>
      ${state.cart.length > 0 ? `
        <div class="cart-checkout-summary">
          <div class="summary-line"><span>Sous-total</span><span>${total.toLocaleString()} Ar</span></div>
          <div class="summary-line"><span>Frais de livraison</span><span>${deliveryFee.toLocaleString()} Ar</span></div>
          <div class="summary-line total"><span>Total à payer</span><span>${grandTotal.toLocaleString()} Ar</span></div>
        </div>
        <div class="options-group">
          <label>Mode de paiement :</label>
          <select id="checkout-payment" style="padding:10px;border-radius:8px;border:1px solid var(--border-color);font-size:13px;">
            ${state.payments.map(p => `<option value="${p}">${p}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-primary" onclick="checkoutOrder(${grandTotal})">Valider la commande</button>
      ` : ''}
    </div>
  `;
  openModal(content);
}

window.removeFromCart = function(idx) {
  state.cart.splice(idx, 1);
  openCartModal();
  updateUI();
};

window.checkoutOrder = function(grandTotal) {
  const paymentMethod = document.getElementById('checkout-payment').value;
  const newOrder = {
    id: 'CMD-' + Math.floor(1000 + Math.random() * 9000),
    items: [...state.cart],
    total: grandTotal,
    status: 'pending',
    type: 'livraison',
    date: 'Aujourdhui, ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
    address: state.addresses[0] || 'Analakely',
    payment: paymentMethod
  };
  state.orders.unshift(newOrder);
  state.cart = [];
  state.points += 50;
  closeModal();
  showToast('Commande validée avec succès !');
  updateUI();
  switchView('orders');
};

function renderOrders() {
  const container = document.getElementById('orders-container');
  container.innerHTML = state.orders.map(o => `
    <div class="order-card">
      <div class="order-card-header">
        <span class="order-id">${o.id}</span>
        <span class="order-status ${o.status}">${translateStatus(o.status)}</span>
      </div>
      <div class="order-card-body">
        <span>${o.date} • ${o.items.length} article(s)</span>
        <span>Adresse: ${o.address}</span>
      </div>
      <div class="order-card-footer">
        <span class="order-total">${o.total.toLocaleString()} Ar</span>
        <button class="btn-sm btn-outline" onclick="openOrderTracking('${o.id}')">Suivre</button>
      </div>
    </div>
  `).join('');
}

function translateStatus(s) {
  if(s==='pending') return 'En attente';
  if(s==='preparing') return 'En préparation';
  if(s==='delivering') return 'En cours de livraison';
  if(s==='completed') return 'Terminée';
  return s;
}

window.openOrderTracking = function(id) {
  const o = state.orders.find(ord => ord.id === id);
  if(!o) return;
  const content = `
    <div class="modal-dish-detail">
      <h3 class="modal-dish-title">Suivi de commande ${o.id}</h3>
      <div class="cart-checkout-summary">
        <div class="summary-line"><span>Statut actuel</span><strong>${translateStatus(o.status)}</strong></div>
        <div class="summary-line"><span>Livreur assigné</span><span>${o.driver || 'En attente d’attribution'}</span></div>
        <div class="summary-line"><span>Paiement</span><span>${o.payment || 'MVola'}</span></div>
      </div>
      <p class="text-muted" style="font-size:12px; text-align:center;">Notre livreur est en route vers votre position GPS enregistrée.</p>
      <button class="btn btn-primary" onclick="closeModal()">Fermer</button>
    </div>
  `;
  openModal(content);
};

function renderLoyalty() {
  document.getElementById('loyalty-points-val').innerText = state.points + ' pts';
  const rewards = [
    { title: 'Plat de Ravitoto Gratuit', pts: 300, icon: 'fa-bowl-food' },
    { title: 'Boisson Offerte', pts: 100, icon: 'fa-bottle-droplet' },
    { title: 'Bon d’achat 10.000 Ar', pts: 500, icon: 'fa-ticket' },
    { title: 'Livraison Gratuite (x3)', pts: 200, icon: 'fa-motorcycle' }
  ];
  const grid = document.getElementById('rewards-grid');
  grid.innerHTML = rewards.map(r => `
    <div class="reward-item">
      <div class="reward-icon"><i class="fa-solid ${r.icon}"></i></div>
      <div class="reward-title">${r.title}</div>
      <div class="reward-pts">${r.pts} pts</div>
      <button class="btn-sm btn-primary" onclick="claimReward(${r.pts})">Échanger</button>
    </div>
  `).join('');
}

window.claimReward = function(ptsNeeded) {
  if(state.points >= ptsNeeded) {
    state.points -= ptsNeeded;
    showToast('Récompense réclamée avec succès !');
    updateUI();
  } else {
    showToast('Points insuffisants !', 'error');
  }
};

function renderProfile() {
  document.getElementById('profile-name').innerText = state.user.name;
  document.getElementById('profile-phone').innerText = state.user.phone;
}

function renderAdmin() {
  document.getElementById('st-orders-count').innerText = state.orders.length;
  document.getElementById('st-orders-pending').innerText = state.orders.filter(o=>o.status==='pending').length;
  const totalRev = state.orders.reduce((s,o)=>s+o.total,0);
  document.getElementById('st-revenue').innerText = totalRev.toLocaleString() + ' Ar';
  document.getElementById('st-profit').innerText = Math.round(totalRev * 0.3).toLocaleString() + ' Ar';

  const tbody = document.getElementById('admin-dishes-tbody');
  tbody.innerHTML = state.dishes.map(d => `
    <tr>
      <td><strong>${d.name}</strong></td>
      <td>${d.category}</td>
      <td>${d.price.toLocaleString()}</td>
      <td>${d.stock}</td>
      <td><button class="btn-sm btn-outline text-danger" onclick="adminDeleteDish('${d.id}')"><i class="fa-solid fa-trash"></i></button></td>
    </tr>
  `).join('');

  const admOrders = document.getElementById('admin-orders-list');
  admOrders.innerHTML = state.orders.map(o => `
    <div class="admin-order-card">
      <div class="order-card-header"><strong>${o.id}</strong><span class="order-status ${o.status}">${translateStatus(o.status)}</span></div>
      <p style="font-size:12px; color:var(--text-muted);">Client: ${state.user.name} • Total: ${o.total.toLocaleString()} Ar</p>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <button class="btn-sm btn-primary" onclick="adminUpdateStatus('${o.id}', 'preparing')">Préparer</button>
        <button class="btn-sm btn-secondary" onclick="adminUpdateStatus('${o.id}', 'delivering')">Livrer</button>
        <button class="btn-sm btn-outline text-success" onclick="adminUpdateStatus('${o.id}', 'completed')">Terminer</button>
      </div>
    </div>
  `).join('');

  const drGrid = document.getElementById('admin-drivers-grid');
  drGrid.innerHTML = state.drivers.map(dv => `
    <div class="driver-card-item">
      <div><strong>${dv.name}</strong><p style="font-size:11px; color:var(--text-muted);">${dv.phone}</p></div>
      <span class="badge-role client">Courses: ${dv.activeOrders}</span>
    </div>
  `).join('');

  const chart = document.getElementById('admin-weekly-chart');
  const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const heights = [40, 65, 50, 80, 95, 110, 75];
  chart.innerHTML = days.map((d, i) => `
    <div class="bar-col">
      <div class="bar" style="height: ${heights[i]}px;"></div>
      <span class="bar-label">${d}</span>
    </div>
  `).join('');
}

window.adminDeleteDish = function(id) {
  state.dishes = state.dishes.filter(d => d.id !== id);
  showToast('Plat supprimé');
  updateUI();
};

window.adminUpdateStatus = function(id, status) {
  const o = state.orders.find(ord => ord.id === id);
  if(o) {
    o.status = status;
    showToast(`Commande ${id} mise à jour: ${translateStatus(status)}`);
    updateUI();
  }
};

function renderDriver() {
  const tasks = document.getElementById('driver-tasks-list');
  tasks.innerHTML = state.orders.filter(o => o.status === 'delivering' || o.status === 'preparing').map(o => `
    <div class="driver-task-card">
      <strong>${o.id} - ${o.address}</strong>
      <p style="font-size:12px; color:var(--text-muted);">Montant à encaisser: ${o.total.toLocaleString()} Ar (${o.payment || 'MVola'})</p>
      <div style="display:flex;gap:6px;margin-top:6px;">
        <button class="btn-sm btn-primary" onclick="driverCompleteOrder('${o.id}')">Livraison Terminée</button>
      </div>
    </div>
  `).join('');

  const history = document.getElementById('driver-history-list');
  history.innerHTML = state.orders.filter(o => o.status === 'completed').map(o => `
    <div class="driver-task-card" style="opacity:0.8;">
      <strong>${o.id} (Livré)</strong>
      <p style="font-size:12px; color:var(--text-muted);">${o.total.toLocaleString()} Ar</p>
    </div>
  `).join('');
}

window.driverCompleteOrder = function(id) {
  const o = state.orders.find(ord => ord.id === id);
  if(o) {
    o.status = 'completed';
    showToast('Livraison enregistrée avec succès !');
    updateUI();
  }
};

function openModal(htmlContent) {
  document.getElementById('modal-content-area').innerHTML = htmlContent;
  document.getElementById('modal-container').classList.add('active');
}

function closeModal() {
  document.getElementById('modal-container').classList.remove('active');
}

function setupEventListeners() {
  document.getElementById('modal-backdrop').addEventListener('click', closeModal);
  document.getElementById('btn-open-cart').addEventListener('click', openCartModal);

  document.getElementById('nav-admin-switch').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('view-admin').classList.add('active');
  });
  document.getElementById('btn-close-admin').addEventListener('click', () => {
    document.getElementById('view-admin').classList.remove('active');
  });

  document.getElementById('nav-driver-switch').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('view-driver').classList.add('active');
  });
  document.getElementById('btn-close-driver').addEventListener('click', () => {
    document.getElementById('view-driver').classList.remove('active');
  });

  document.getElementById('nav-settings').addEventListener('click', (e) => {
    e.preventDefault();
    openModal(`
      <div class="modal-dish-detail">
        <h3 class="modal-dish-title">Paramètres & Supabase Backend</h3>
        <p class="text-muted" style="font-size:12px;">Pour connecter Shop Mada à votre projet Supabase distant et activer les notifications Firebase Cloud Messaging, renseignez vos clés ci-dessous :</p>
        <div class="options-group">
          <label>Supabase URL :</label>
          <input type="text" id="set-url" value="${state.settings.supabaseUrl}" placeholder="https://xyz.supabase.co" style="padding:10px;border-radius:8px;border:1px solid var(--border-color);font-size:13px;">
        </div>
        <div class="options-group">
          <label>Supabase Anon Key :</label>
          <input type="password" id="set-key" value="${state.settings.supabaseKey}" placeholder="eyJ..." style="padding:10px;border-radius:8px;border:1px solid var(--border-color);font-size:13px;">
        </div>
        <button class="btn btn-primary" onclick="saveSettingsBackend()">Enregistrer la configuration</button>
      </div>
    `);
  });

  document.getElementById('btn-export-pdf').addEventListener('click', () => {
    showToast('Rapport PDF généré et téléchargé avec succès.');
  });
  document.getElementById('btn-export-excel').addEventListener('click', () => {
    showToast('Fichier Excel exporté avec succès.');
  });

  document.getElementById('btn-add-dish').addEventListener('click', () => {
    state.dishes.push({
      id: 'd_' + Date.now(),
      name: 'Nouveau Plat',
      category: 'Plats Traditionnels',
      price: 10000,
      desc: 'Délicieux plat fait maison',
      ingredients: ['Ingrédient 1', 'Ingrédient 2'],
      prepTime: '20 min',
      stock: 20,
      img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=500&q=80',
      isPopular: false
    });
    showToast('Nouveau plat ajouté');
    updateUI();
  });

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.querySelectorAll('.adm-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.adm-tab').forEach(t=>t.classList.remove('active'));
      document.querySelectorAll('.adm-pane').forEach(p=>p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.getAttribute('data-target')).classList.add('active');
    });
  });
}

window.saveSettingsBackend = function() {
  state.settings.supabaseUrl = document.getElementById('set-url').value;
  state.settings.supabaseKey = document.getElementById('set-key').value;
  saveState();
  closeModal();
  showToast('Paramètres enregistrés avec succès !');
};