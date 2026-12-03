const STORAGE_KEY = 'mada_food_data_v1';
let db = {
  user: { name: 'Client Mada', phone: '0341234567', address: 'Analakely, Antananarivo', logged: true },
  categories: ['Tous', 'Plats malgaches', 'Riz & Accompagnements', 'Poulet', 'Viande', 'Poisson', 'Plats européens', 'Fast-food', 'Sandwichs', 'Pizzas', 'Burgers', 'Pâtes', 'Desserts', 'Boissons', 'Menues spéciaux'],
  products: [
    { id: '1', name: 'Ravitoto sy Henakisoa', category: 'Plats malgaches', price: 12000, desc: 'Feuilles de manioc pilées avec de la viande de porc bien tendre.', ingredients: ['Ravitoto', 'Porc', 'Ail', 'Gingembre', 'Huile'], available: true, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400' },
    { id: '2', name: 'Romazava', category: 'Plats malgaches', price: 14000, desc: 'Bouillon traditionnel aux brèdes et viandes variées.', ingredients: ['Brèdes', 'Bœuf', 'Porc', 'Gingembre', 'Tomate'], available: true, image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=400' },
    { id: '3', name: 'Akoho sy Voanio', category: 'Poulet', price: 13000, desc: 'Poulet mijoté dans un délicieux jus de coco frais.', ingredients: ['Poulet', 'Lait de coco', 'Oignon', 'Ail'], available: true, image: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=400' },
    { id: '4', name: 'Zebu Burger & Frites', category: 'Burgers', price: 15000, desc: 'Burger juteux pur zébu avec fromage fondu et frites croustillantes.', ingredients: ['Steak de zébu', 'Pain burger', 'Cheddar', 'Salade', 'Frites'], available: true, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400' },
    { id: '5', name: 'Thé glacé Vanille', category: 'Boissons', price: 4000, desc: 'Thé glacé maison parfumé à la vanille de Madagascar.', ingredients: ['Thé noir', 'Vanille', 'Sucre de canne', 'Glaçons'], available: true, image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400' }
  ],
  cart: [],
  orders: [
    { id: 'ORD-9821', date: '2023-10-25 12:30', items: [{name: 'Ravitoto sy Henakisoa', qty: 1, price: 12000}], total: 14000, status: 'delivered', payment: 'MVola', address: 'Analakely' }
  ],
  notifications: [
    { id: 1, title: 'Bienvenue sur Mada Food !', text: 'Profitez de nos délicieux plats malgaches.', time: 'Il y a 1h', read: false }
  ],
  favorites: ['1']
};

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try { db = JSON.parse(saved); } catch(e) { console.error(e); }
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

let currentTab = 'home';
let selectedCategory = 'Tous';

function initApp() {
  loadData();
  setupNavigation();
  setupHeaderActions();
  renderView(currentTab);
  updateBadges();
}

function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      const target = btn.getAttribute('data-target');
      btn.classList.add('active');
      currentTab = target;
      renderView(target);
    });
  });
}

function setupHeaderActions() {
  const btnSearch = document.getElementById('btn-search');
  const searchContainer = document.getElementById('search-container');
  const searchInput = document.getElementById('search-input');
  
  btnSearch.addEventListener('click', () => {
    searchContainer.classList.toggle('hidden');
    if(!searchContainer.classList.contains('hidden')) searchInput.focus();
  });

  searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    filterProducts(term);
  });

  document.getElementById('btn-notif').addEventListener('click', showNotificationsModal);
  document.getElementById('btn-admin-access').addEventListener('click', showAdminModal);
}

function renderView(tab) {
  const main = document.getElementById('main-content');
  main.innerHTML = '';
  
  if (tab === 'home') renderHome(main);
  else if (tab === 'menu') renderMenu(main);
  else if (tab === 'cart') renderCart(main);
  else if (tab === 'orders') renderOrders(main);
  else if (tab === 'profile') renderProfile(main);
}

function renderHome(container) {
  container.innerHTML = `
    <div class="banner">
      <h2>Tsara ny Sakafo !</h2>
      <p>Commandez vos plats préférés en un clic. Livraison rapide à Antananarivo.</p>
      <button class="btn" onclick="switchTab('menu')"><i class="fa-solid fa-utensils"></i> Voir le Menu</button>
    </div>
    <div class="section-title">Plats Populaires</div>
    <div class="grid-products" id="popular-grid"></div>
  `;
  renderProductGrid(db.products.slice(0, 4), document.getElementById('popular-grid'));
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.nav-item').forEach(b => {
    if(b.getAttribute('data-target') === tab) b.classList.add('active');
    else b.classList.remove('active');
  });
  renderView(tab);
}

function renderMenu(container) {
  let catsHtml = '<div class="categories-scroll">';
  db.categories.forEach(cat => {
    catsHtml += `<div class="cat-chip ${selectedCategory === cat ? 'active' : ''}" onclick="filterCategory('${cat}')">${cat}</div>`;
  });
  catsHtml += '</div>';

  container.innerHTML = `
    <div class="section-title">Notre Menu</div>
    ${catsHtml}
    <div class="grid-products" id="menu-grid"></div>
  `;
  
  const filtered = selectedCategory === 'Tous' ? db.products : db.products.filter(p => p.category === selectedCategory);
  renderProductGrid(filtered, document.getElementById('menu-grid'));
}

function filterCategory(cat) {
  selectedCategory = cat;
  renderView('menu');
}

function filterProducts(term) {
  if(currentTab !== 'menu') switchTab('menu');
  const grid = document.getElementById('menu-grid');
  if(!grid) return;
  const filtered = db.products.filter(p => p.name.toLowerCase().includes(term) || p.desc.toLowerCase().includes(term));
  renderProductGrid(filtered, grid);
}

function renderProductGrid(products, element) {
  if(products.length === 0) {
    element.innerHTML = '<div class="empty-state" style="grid-column: span 2;"><i class="fa-solid fa-plate-wheat"></i><p>Aucun plat trouvé</p></div>';
    return;
  }
  element.innerHTML = products.map(p => `
    <div class="product-card" onclick="showProductDetail('${p.id}')">
      <img src="${p.image}" class="product-img" alt="${p.name}">
      <div class="product-info">
        <div class="product-title">${p.name}</div>
        <div class="product-desc">${p.desc}</div>
        <div class="product-footer">
          <span class="product-price">${p.price.toLocaleString()} Ar</span>
          <button class="add-btn" onclick="event.stopPropagation(); addToCart('${p.id}')"><i class="fa-solid fa-plus"></i></button>
        </div>
      </div>
    </div>
  `).join('');
}

function showProductDetail(id) {
  const p = db.products.find(x => x.id === id);
  if(!p) return;
  
  const modal = document.getElementById('modal-root');
  modal.innerHTML = `
    <div class="modal-overlay" onclick="closeModal(event)">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Détails du plat</h3>
          <button class="close-modal" onclick="closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <img src="${p.image}" style="width:100%;height:180px;object-fit:cover;border-radius:12px;margin-bottom:12px;">
        <h2 style="font-size:16px;margin-bottom:6px;">${p.name}</h2>
        <p style="font-size:13px;color:var(--text-light);margin-bottom:10px;">${p.desc}</p>
        <p style="font-size:12px;font-weight:600;margin-bottom:4px;">Ingrédients :</p>
        <p style="font-size:12px;color:var(--text-light);margin-bottom:12px;">${p.ingredients.join(', ')}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;">
          <span style="font-size:18px;font-weight:bold;color:var(--primary);">${p.price.toLocaleString()} Ar</span>
          <button class="btn" onclick="addToCart('${p.id}'); closeModal();"><i class="fa-solid fa-basket-shopping"></i> Ajouter au panier</button>
        </div>
      </div>
    </div>
  `;
}

function addToCart(id) {
  const p = db.products.find(x => x.id === id);
  const item = db.cart.find(x => x.id === id);
  if(item) {
    item.qty += 1;
  } else {
    db.cart.push({ ...p, qty: 1 });
  }
  saveData();
  updateBadges();
  showToast('Plat ajouté au panier');
}

function renderCart(container) {
  if(db.cart.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-basket-shopping"></i>
        <p>Votre panier est vide</p>
        <button class="btn" style="margin-top:16px;" onclick="switchTab('menu')">Commander maintenant</button>
      </div>
    `;
    return;
  }

  let itemsHtml = db.cart.map(item => `
    <div class="cart-item">
      <img src="${item.image}" class="cart-img">
      <div class="cart-details">
        <div class="cart-title">${item.name}</div>
        <div class="cart-price">${(item.price * item.qty).toLocaleString()} Ar</div>
        <div class="qty-control">
          <button class="qty-btn" onclick="updateQty('${item.id}', -1)">-</button>
          <span style="font-size:12px;font-weight:bold;">${item.qty}</span>
          <button class="qty-btn" onclick="updateQty('${item.id}', 1)">+</button>
        </div>
      </div>
      <button onclick="removeFromCart('${item.id}')" style="background:none;border:none;color:var(--danger);cursor:pointer;padding:8px;"><i class="fa-solid fa-trash"></i></button>
    </div>
  `).join('');

  const subtotal = db.cart.reduce((acc, i) => acc + (i.price * i.qty), 0);
  const deliveryFee = 2000;
  const total = subtotal + deliveryFee;

  container.innerHTML = `
    <div class="section-title">Mon Panier</div>
    <div style="margin-bottom:20px;">${itemsHtml}</div>
    
    <div style="background:var(--bg);padding:12px;border-radius:10px;margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:13px;"><span>Sous-total</span><span>${subtotal.toLocaleString()} Ar</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:13px;"><span>Frais de livraison</span><span>${deliveryFee.toLocaleString()} Ar</span></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0;">
      <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:15px;"><span>Total</span><span style="color:var(--primary);">${total.toLocaleString()} Ar</span></div>
    </div>

    <form id="checkout-form" onsubmit="submitOrder(event)">
      <div class="form-group"><label>Type de commande</label><select id="order-type" class="form-control"><option value="delivery">Livraison à domicile</option><option value="pickup">Retrait sur place</option></select></div>
      <div class="form-group"><label>Adresse de livraison / Retrait</label><input type="text" id="order-address" class="form-control" value="${db.user.address}" required></div>
      <div class="form-group"><label>Instructions spéciales</label><input type="text" id="order-notes" class="form-control" placeholder="Ex: Moins piquant, sonner à l'interphone..."></div>
      <div class="form-group"><label>Mode de paiement</label><select id="order-payment" class="form-control"><option value="MVola">MVola</option><option value="Orange Money">Orange Money</option><option value="Airtel Money">Airtel Money</option><option value="Livraison">Paiement à la livraison</option></select></div>
      <button type="submit" class="btn btn-block"><i class="fa-solid fa-check"></i> Confirmer la commande</button>
    </form>
  `;
}

function updateQty(id, delta) {
  const item = db.cart.find(x => x.id === id);
  if(!item) return;
  item.qty += delta;
  if(item.qty <= 0) {
    db.cart = db.cart.filter(x => x.id !== id);
  }
  saveData();
  renderCart(document.getElementById('main-content'));
  updateBadges();
}

function removeFromCart(id) {
  db.cart = db.cart.filter(x => x.id !== id);
  saveData();
  renderCart(document.getElementById('main-content'));
  updateBadges();
  showToast('Article retiré');
}

function submitOrder(e) {
  e.preventDefault();
  if(db.cart.length === 0) return;
  
  const subtotal = db.cart.reduce((acc, i) => acc + (i.price * i.qty), 0);
  const total = subtotal + 2000;
  
  const newOrder = {
    id: 'ORD-' + Math.floor(1000 + Math.random() * 9000),
    date: new Date().toISOString().replace('T', ' ').substring(0, 16),
    items: [...db.cart],
    total: total,
    status: 'pending',
    payment: document.getElementById('order-payment').value,
    address: document.getElementById('order-address').value,
    notes: document.getElementById('order-notes').value
  };
  
  db.orders.unshift(newOrder);
  db.cart = [];
  db.notifications.unshift({
    id: Date.now(),
    title: 'Commande reçue !',
    text: `Votre commande ${newOrder.id} est en attente de confirmation.`,
    time: 'À l\'instant',
    read: false
  });
  
  saveData();
  updateBadges();
  switchTab('orders');
  showToast('Commande validée avec succès !');
}

function renderOrders(container) {
  if(db.orders.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-receipt"></i>
        <p>Aucune commande passée</p>
      </div>
    `;
    return;
  }

  const statusLabels = {
    pending: 'En attente',
    confirmed: 'Confirmée',
    preparing: 'En préparation',
    ready: 'Prête',
    delivering: 'En livraison',
    delivered: 'Livrée',
    cancelled: 'Annulée'
  };

  container.innerHTML = `<div class="section-title">Mes Commandes</div>` + db.orders.map(o => `
    <div class="order-card">
      <div class="order-header"><span><b>${o.id}</b> • ${o.date}</span><span class="order-status status-${o.status}">${statusLabels[o.status] || o.status}</span></div>
      <div style="font-size:12px;margin-bottom:6px;">${o.items.map(i => `${i.qty}x ${i.name}`).join(', ')}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:bold;">
        <span>Total : ${o.total.toLocaleString()} Ar</span>
        <span style="font-size:11px;color:var(--text-light);">Paiement: ${o.payment}</span>
      </div>
    </div>
  `).join('');
}

function renderProfile(container) {
  container.innerHTML = `
    <div class="section-title">Mon Profil</div>
    <div style="background:var(--bg);padding:16px;border-radius:12px;margin-bottom:20px;text-align:center;">
      <div style="width:60px;height:60px;background:var(--primary);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:24px;margin:0 auto 10px auto;">
        <i class="fa-solid fa-user"></i>
      </div>
      <h3 style="font-size:16px;">${db.user.name}</h3>
      <p style="font-size:12px;color:var(--text-light);">${db.user.phone}</p>
    </div>
    <form onsubmit="updateProfile(event)">
      <div class="form-group"><label>Nom complet</label><input type="text" id="prof-name" class="form-control" value="${db.user.name}" required></div>
      <div class="form-group"><label>Téléphone</label><input type="text" id="prof-phone" class="form-control" value="${db.user.phone}" required></div>
      <div class="form-group"><label>Adresse par défaut</label><input type="text" id="prof-address" class="form-control" value="${db.user.address}" required></div>
      <button type="submit" class="btn btn-block"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
    </form>
  `;
}

function updateProfile(e) {
  e.preventDefault();
  db.user.name = document.getElementById('prof-name').value;
  db.user.phone = document.getElementById('prof-phone').value;
  db.user.address = document.getElementById('prof-address').value;
  saveData();
  showToast('Profil mis à jour');
}

function showNotificationsModal() {
  const modal = document.getElementById('modal-root');
  modal.innerHTML = `
    <div class="modal-overlay" onclick="closeModal(event)">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Notifications</h3>
          <button class="close-modal" onclick="closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        ${db.notifications.length === 0 ? '<p style="text-align:center;color:var(--text-light);padding:20px;">Aucune notification</p>' : db.notifications.map(n => `
          <div style="padding:10px 0;border-bottom:1px solid var(--border);">
            <div style="font-size:13px;font-weight:bold;">${n.title}</div>
            <div style="font-size:12px;color:var(--text-light);">${n.text}</div>
            <div style="font-size:10px;color:var(--primary);margin-top:4px;">${n.time}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function showAdminModal() {
  const modal = document.getElementById('modal-root');
  const statuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivering', 'delivered', 'cancelled'];
  
  modal.innerHTML = `
    <div class="modal-overlay" onclick="closeModal(event)">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Espace Administrateur</h3>
          <button class="close-modal" onclick="closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="badge-config"><i class="fa-solid fa-triangle-exclamation"></i> Supabase Realtime / Backend distant requis pour synchroniser multi-appareils. Mode local actif.</div>
        <h4 style="font-size:14px;margin:12px 0 6px 0;">Gestion des commandes (${db.orders.length})</h4>
        ${db.orders.map(o => `
          <div class="order-card">
            <div style="font-size:12px;font-weight:bold;">${o.id} - ${o.total.toLocaleString()} Ar</div>
            <div style="font-size:11px;color:var(--text-light);margin-bottom:6px;">${o.address} (${o.payment})</div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select class="form-control" style="font-size:11px;padding:4px;" onchange="adminUpdateStatus('${o.id}', this.value)">
                ${statuses.map(s => `<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>
        `).join('')}
        <button class="btn btn-block" style="margin-top:16px;" onclick="adminAddSampleProduct()"><i class="fa-solid fa-plus">+ Ajouter un plat test</i></button>
      </div>
    </div>
  `;
}

function adminUpdateStatus(id, newStatus) {
  const ord = db.orders.find(x => x.id === id);
  if(ord) {
    ord.status = newStatus;
    db.notifications.unshift({
      id: Date.now(),
      title: 'Mise à jour commande',
      text: `Votre commande ${ord.id} est passée au statut : ${newStatus}`,
      time: 'À l\'instant',
      read: false
    });
    saveData();
    updateBadges();
    showToast('Statut mis à jour');
  }
}

function adminAddSampleProduct() {
  const newP = {
    id: 'prod_' + Date.now(),
    name: 'Mofo Gasy & Café',
    category: 'Desserts',
    price: 3000,
    desc: 'Beignets traditionnels malgaches avec café chaud.',
    ingredients: ['Riz', 'Sucre', 'Café'],
    available: true,
    image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=400'
  };
  db.products.push(newP);
  saveData();
  closeModal();
  renderView(currentTab);
  showToast('Nouveau plat ajouté');
}

function closeModal(e) {
  if(!e || e.target.classList.contains('modal-overlay') || e.target.classList.contains('close-modal') || e.target.closest('.close-modal')) {
    document.getElementById('modal-root').innerHTML = '';
  }
}

function updateBadges() {
  const cartCount = db.cart.reduce((acc, i) => acc + i.qty, 0);
  document.getElementById('cart-badge').innerText = cartCount;
  document.getElementById('notif-badge').innerText = db.notifications.filter(n => !n.read).length;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.innerText = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 2500);
}

window.addEventListener('DOMContentLoaded', initApp);
