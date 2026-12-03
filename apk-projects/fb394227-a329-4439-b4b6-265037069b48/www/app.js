const DEFAULT_CATEGORIES = ["Plats malgaches", "Riz et accompagnements", "Poulet", "Viande", "Poisson", "Plats européens", "Fast-food", "Sandwichs", "Pizzas", "Burgers", "Pâtes", "Desserts", "Boissons", "Menues spéciaux"];
const DEFAULT_PRODUCTS = [
  { id: 'p1', name: 'Ravitoto sy Henakisoa', category: 'Plats malgaches', price: 12000, desc: 'Feuilles de manioc pilées avec de la viande de porc mijotée.', ingredients: ['Feuilles de manioc', 'Porc', 'Ail', 'Gingembre'], available: true, image: '' },
  { id: 'p2', name: 'Romazava Royal', category: 'Plats malgaches', price: 14000, desc: 'Bouillon traditionnel aux brèdes et viandes assorties.', ingredients: ['Brèdes', 'Bœuf', 'Porc', 'Poulet', 'Gingembre'], available: true, image: '' },
  { id: 'p3', name: 'Henan’omy ritra', category: 'Viande', price: 15000, desc: 'Sauté de bœuf tendre aux épices malgaches.', ingredients: ['Bœuf', 'Oignons', 'Tomates', 'Ail'], available: true, image: '' },
  { id: 'p4', name: 'Akoho rony sy vary', category: 'Poulet', price: 13000, desc: 'Poulet fermier en bouillon avec riz blanc.', ingredients: ['Poulet', 'Riz', 'Gingembre', 'Sel'], available: true, image: '' },
  { id: 'p5', name: 'Tilapia frit et rougail', category: 'Poisson', price: 12500, desc: 'Poisson frais frit accompagné de rougail tomate.', ingredients: ['Tilapia', 'Tomates', 'Oignons', 'Piment'], available: true, image: '' },
  { id: 'p6', name: 'Burger Mada Gasy', category: 'Burgers', price: 10000, desc: 'Pain artisanal, steak haché, fromage et sauce secrète.', ingredients: ['Pain', 'Steak bœuf', 'Fromage', 'Salade'], available: true, image: '' },
  { id: 'p7', name: 'Pizza Zebu Pepperoni', category: 'Pizzas', price: 18000, desc: 'Pizza garnie de saucisse de zébu et fromage fondu.', ingredients: ['Pâte', 'Fromage', 'Saucisse zébu', 'Tomate'], available: true, image: '' },
  { id: 'p8', name: 'Jus de Voankazo sy Voasary', category: 'Boissons', price: 4000, desc: 'Jus de fruits frais pressés du jour.', ingredients: ['Fruits de saison', 'Sucre', 'Eau'], available: true, image: '' }
];
const App = {
  state: {
    activeTab: 'home',
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    cart: [],
    orders: [],
    notifications: [],
    user: { name: 'Client Mada Food', phone: '0340000000', email: 'client@madafood.mg', address: 'Lot IVK Ankadivato, Antananarivo' },
    adminMode: false,
    currentCategoryFilter: 'Tous',
    searchQuery: '',
    selectedProductModal: null
  },
  init() {
    this.loadStorage();
    this.bindEvents();
    this.render();
    setTimeout(() => {
      const splash = document.getElementById('splash-screen');
      if (splash) {
        splash.style.opacity = '0';
        setTimeout(() => splash.remove(), 400);
      }
    }, 800);
  },
  loadStorage() {
    try {
      const savedCart = localStorage.getItem('mada_cart');
      if (savedCart) this.state.cart = JSON.parse(savedCart);
      const savedOrders = localStorage.getItem('mada_orders');
      if (savedOrders) this.state.orders = JSON.parse(savedOrders);
      const savedProducts = localStorage.getItem('mada_products');
      if (savedProducts) this.state.products = JSON.parse(savedProducts);
      const savedUser = localStorage.getItem('mada_user');
      if (savedUser) this.state.user = JSON.parse(savedUser);
      const savedNotifs = localStorage.getItem('mada_notifs');
      if (savedNotifs) this.state.notifications = JSON.parse(savedNotifs);
    } catch (e) {
      console.error('Storage load error', e);
    }
  },
  saveStorage() {
    try {
      localStorage.setItem('mada_cart', JSON.stringify(this.state.cart));
      localStorage.setItem('mada_orders', JSON.stringify(this.state.orders));
      localStorage.setItem('mada_products', JSON.stringify(this.state.products));
      localStorage.setItem('mada_user', JSON.stringify(this.state.user));
      localStorage.setItem('mada_notifs', JSON.stringify(this.state.notifications));
    } catch (e) {
      console.error('Storage save error', e);
    }
  },
  bindEvents() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = btn.getAttribute('data-target');
        this.switchTab(target);
      });
    });
    document.getElementById('btn-search').addEventListener('click', () => {
      const searchContainer = document.getElementById('home-search-container');
      if (searchContainer) {
        searchContainer.style.display = searchContainer.style.display === 'none' ? 'flex' : 'none';
        if (searchContainer.style.display === 'flex') {
          document.getElementById('global-search-input').focus();
        }
      }
    });
    document.getElementById('close-search').addEventListener('click', () => {
      document.getElementById('home-search-container').style.display = 'none';
      this.state.searchQuery = '';
      document.getElementById('global-search-input').value = '';
      this.renderHome();
    });
    document.getElementById('global-search-input').addEventListener('input', (e) => {
      this.state.searchQuery = e.target.value;
      this.renderHome();
    });
    document.getElementById('btn-notifications').addEventListener('click', () => {
      this.openNotificationsModal();
    });
    document.getElementById('btn-admin-toggle').addEventListener('click', () => {
      this.toggleAdminMode(!this.state.adminMode);
    });
    document.getElementById('btn-exit-admin').addEventListener('click', () => {
      this.toggleAdminMode(false);
    });
    document.querySelectorAll('.adm-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.adm-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.adm-pane').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.getAttribute('data-target');
        document.getElementById(target).classList.add('active');
        this.renderAdminTab(target);
      });
    });
  },
  switchTab(tab) {
    if (this.state.adminMode && tab !== 'admin') {
      this.toggleAdminMode(false);
    }
    this.state.activeTab = tab;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const viewEl = document.getElementById('view-' + tab);
    if (viewEl) viewEl.classList.add('active');
    const navEl = document.querySelector(`.nav-item[data-target="${tab}"]`);
    if (navEl) navEl.classList.add('active');
    this.renderCurrentView();
  },
  toggleAdminMode(enable) {
    this.state.adminMode = enable;
    if (enable) {
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-admin').classList.add('active');
      document.getElementById('bottom-nav').style.display = 'none';
      this.renderAdminTab('adm-orders');
    } else {
      document.getElementById('bottom-nav').style.display = 'flex';
      this.switchTab(this.state.activeTab);
    }
  },
  render() {
    this.updateBadges();
    this.renderCurrentView();
  },
  updateBadges() {
    const totalCartCount = this.state.cart.reduce((sum, item) => sum + item.qty, 0);
    const cartBadge = document.getElementById('cart-badge');
    if (totalCartCount > 0) {
      cartBadge.textContent = totalCartCount;
      cartBadge.classList.add('visible');
    } else {
      cartBadge.classList.remove('visible');
    }
    const unreadNotifs = this.state.notifications.filter(n => !n.read).length;
    const notifBadge = document.getElementById('notif-badge');
    if (unreadNotifs > 0) {
      notifBadge.textContent = unreadNotifs;
      notifBadge.classList.add('visible');
    } else {
      notifBadge.classList.remove('visible');
    }
  },
  renderCurrentView() {
    switch (this.state.activeTab) {
      case 'home': this.renderHome(); break;
      case 'menu': this.renderMenu(); break;
      case 'cart': this.renderCart(); break;
      case 'orders': this.renderOrders(); break;
      case 'profile': this.renderProfile(); break;
    }
  },
  renderHome() {
    const catContainer = document.getElementById('home-categories');
    let catsHtml = `<div class="cat-chip active" onclick="App.switchTab('menu')"><i class="fa-solid fa-border-all"><span>Tous</span></div>`;
    this.state.categories.forEach(c => {
      catsHtml += `<div class="cat-chip" onclick="App.selectCategoryFilter('${c}')"><i class="fa-solid fa-utensils"></i><span>${c}</span></div>`;
    });
    catContainer.innerHTML = catsHtml;
    const popContainer = document.getElementById('home-popular');
    const popularProds = this.state.products.filter(p => p.available).slice(0, 5);
    popContainer.innerHTML = popularProds.map(p => `
      <div class="product-card-horiz" onclick="App.openProductModal('${p.id}')">
        <div class="img-placeholder"><i class="fa-solid fa-bowl-food"></i></div>
        <div class="info">
          <h4>${p.name}</h4>
          <div class="price">${p.price.toLocaleString()} Ar</div>
        </div>
      </div>
    `).join('');
    const newsContainer = document.getElementById('home-news');
    const newsProds = this.state.products.filter(p => p.available).slice(0, 3);
    newsContainer.innerHTML = newsProds.map(p => `
      <div class="product-card-horiz" onclick="App.openProductModal('${p.id}')">
        <div class="img-placeholder"><i class="fa-solid fa-utensils"></i></div>
        <div class="info">
          <h4>${p.name}</h4>
          <p style="font-size:11px;color:var(--gray);margin-bottom:4px;">${p.desc}</p>
          <div class="price">${p.price.toLocaleString()} Ar</div>
        </div>
      </div>
    `).join('');
  },
  selectCategoryFilter(cat) {
    this.state.currentCategoryFilter = cat;
    this.switchTab('menu');
  },
  renderMenu() {
    const filterContainer = document.getElementById('menu-categories-filter');
    let fHtml = `<div class="cat-chip ${this.state.currentCategoryFilter === 'Tous' ? 'active' : ''}" onclick="App.setMenuCategory('Tous')"><span>Tous</span></div>`;
    this.state.categories.forEach(c => {
      fHtml += `<div class="cat-chip ${this.state.currentCategoryFilter === c ? 'active' : ''}" onclick="App.setMenuCategory('${c}')"><span>${c}</span></div>`;
    });
    filterContainer.innerHTML = fHtml;
    const grid = document.getElementById('menu-product-grid');
    let prods = this.state.products;
    if (this.state.currentCategoryFilter !== 'Tous') {
      prods = prods.filter(p => p.category === this.state.currentCategoryFilter);
    }
    const searchInputVal = document.getElementById('menu-search-input').value.toLowerCase();
    if (searchInputVal) {
      prods = prods.filter(p => p.name.toLowerCase().includes(searchInputVal) || p.desc.toLowerCase().includes(searchInputVal));
    }
    if (prods.length === 0) {
      grid.innerHTML = `<div style="grid-column: span 2; text-align:center; padding: 40px; color: var(--gray);"><i class="fa-solid fa-face-sad-tear" style="font-size:32px;margin-bottom:8px;"></i><p>Aucun plat trouvé</p></div>`;
      return;
    }
    grid.innerHTML = prods.map(p => `
      <div class="product-card" onclick="App.openProductModal('${p.id}')">
        <div class="img-wrap">
          <i class="fa-solid fa-bowl-food"></i>
        </div>
        <div class="details">
          <div>
            <h4>${p.name}</h4>
          </div>
          <div class="price-row">
            <span class="price">${p.price.toLocaleString()} Ar</span>
            <button class="add-btn" onclick="event.stopPropagation(); App.quickAddToCart('${p.id}')"><i class="fa-solid fa-plus"></i></button>
          </div>
        </div>
      </div>
    `).join('');
    const searchInput = document.getElementById('menu-search-input');
    searchInput.oninput = (e) => {
      this.renderMenu();
    };
  },
  setMenuCategory(cat) {
    this.state.currentCategoryFilter = cat;
    this.renderMenu();
  },
  quickAddToCart(id) {
    const product = this.state.products.find(p => p.id === id);
    if (!product || !product.available) return;
    const existing = this.state.cart.find(item => item.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      this.state.cart.push({ ...product, qty: 1, instructions: '' });
    }
    this.saveStorage();
    this.updateBadges();
    this.showToast(`Ajouté au panier : ${product.name}`, 'success');
  },
  openProductModal(id) {
    const product = this.state.products.find(p => p.id === id);
    if (!product) return;
    let currentQty = 1;
    let instructions = '';
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
      <div class="modal-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3>${product.name}</h3>
          <button class="icon-btn" onclick="App.closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div style="height:160px;background:var(--light-gray);border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:48px;color:var(--gray);margin-bottom:16px;">
          <i class="fa-solid fa-bowl-food"></i>
        </div>
        <p style="font-size:13px;color:var(--gray);margin-bottom:12px;">${product.desc}</p>
        <div style="margin-bottom:12px;"><strong>Ingrédients :</strong> <span style="font-size:13px;color:var(--gray);">${product.ingredients.join(', ')}</span></div>
        <div style="font-size:18px;font-weight:800;color:var(--primary);margin-bottom:16px;">${product.price.toLocaleString()} Ar</div>
        <div style="margin-bottom:16px;">
          <label style="font-size:12px;font-weight:600;display:block;margin-bottom:6px;">Instructions spéciales (optionnel)</label>
          <input type="text" id="modal-instructions" placeholder="Ex: Moins piquant, sans oignon..." style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;">
          <span style="font-weight:600;font-size:14px;">Quantité</span>
          <div style="display:flex;align-items:center;gap:12px;">
            <button class="icon-btn" id="modal-dec"><i class="fa-solid fa-minus"></i></button>
            <span id="modal-qty-val" style="font-weight:700;font-size:16px;">1</span>
            <button class="icon-btn" id="modal-inc"><i class="fa-solid fa-plus"></i></button>
          </div>
        </div>
        <button class="btn-primary" style="width:100%;" id="modal-add-btn">Ajouter au panier</button>
      </div>
    `;
    modalRoot.classList.add('open');
    document.getElementById('modal-dec').onclick = () => {
      if (currentQty > 1) {
        currentQty--;
        document.getElementById('modal-qty-val').textContent = currentQty;
      }
    };
    document.getElementById('modal-inc').onclick = () => {
      currentQty++;
      document.getElementById('modal-qty-val').textContent = currentQty;
    };
    document.getElementById('modal-add-btn').onclick = () => {
      const inst = document.getElementById('modal-instructions').value;
      const existing = this.state.cart.find(item => item.id === product.id && item.instructions === inst);
      if (existing) {
        existing.qty += currentQty;
      } else {
        this.state.cart.push({ ...product, qty: currentQty, instructions: inst });
      }
      this.saveStorage();
      this.updateBadges();
      this.closeModal();
      this.showToast(`${product.name} (${currentQty}) ajouté au panier`, 'success');
    };
  },
  closeModal() {
    const modalRoot = document.getElementById('modal-root');
    modalRoot.classList.remove('open');
    modalRoot.innerHTML = '';
  },
  renderCart() {
    const container = document.getElementById('cart-content');
    if (this.state.cart.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;padding:60px 20px;color:var(--gray);">
          <i class="fa-solid fa-bag-shopping" style="font-size:48px;margin-bottom:12px;"></i>
          <h3 style="margin-bottom:6px;color:var(--dark);">Votre panier est vide</h3>
          <p style="font-size:13px;margin-bottom:20px;">Découvrez nos délicieux plats et faites votre choix.</p>
          <button class="btn-primary" onclick="App.switchTab('menu')">Voir le Menu</button>
        </div>
      `;
      return;
    }
    const subtotal = this.state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const deliveryFee = 3000;
    const total = subtotal + deliveryFee;
    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:20px;">
        ${this.state.cart.map((item, idx) => `
          <div style="background:var(--white);padding:12px;border-radius:12px;border:1px solid var(--light-gray);display:flex;align-items:center;justify-content:space-between;">
            <div style="flex:1;">
              <h4 style="font-size:14px;font-weight:700;margin-bottom:2px;">${item.name}</h4>
              ${item.instructions ? `<p style="font-size:11px;color:var(--accent);margin-bottom:2px;">Note: ${item.instructions}</p>` : ''}
              <div style="font-size:13px;font-weight:700;color:var(--primary);">${(item.price * item.qty).toLocaleString()} Ar</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="icon-btn" style="width:28px;height:28px;font-size:12px;" onclick="App.updateCartQty(${idx}, -1)"><i class="fa-solid fa-minus"></i></button>
              <span style="font-weight:700;font-size:13px;min-width:20px;text-align:center;">${item.qty}</span>
              <button class="icon-btn" style="width:28px;height:28px;font-size:12px;" onclick="App.updateCartQty(${idx}, 1)"><i class="fa-solid fa-plus"></i></button>
              <button class="icon-btn" style="width:28px;height:28px;font-size:12px;background:var(--danger);color:var(--white);" onclick="App.removeFromCart(${idx})"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        `).join('')}
      </div>
      <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;color:var(--gray);">
          <span>Sous-total</span>
          <span>${subtotal.toLocaleString()} Ar</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;color:var(--gray);">
          <span>Frais de livraison</span>
          <span>${deliveryFee.toLocaleString()} Ar</span>
        </div>
        <div style="border-top:1px solid var(--light-gray);margin:8px 0;padding-top:8px;display:flex;justify-content:space-between;font-weight:800;font-size:16px;color:var(--dark);">
          <span>Total</span>
          <span style="color:var(--primary);">${total.toLocaleString()} Ar</span>
        </div>
      </div>
      <button class="btn-primary" style="width:100%;" onclick="App.openCheckoutModal()">Passer la commande</button>
    `;
  },
  updateCartQty(index, change) {
    this.state.cart[index].qty += change;
    if (this.state.cart[index].qty <= 0) {
      this.state.cart.splice(index, 1);
    }
    this.saveStorage();
    this.updateBadges();
    this.renderCart();
  },
  removeFromCart(index) {
    this.state.cart.splice(index, 1);
    this.saveStorage();
    this.updateBadges();
    this.renderCart();
    this.showToast('Produit retiré du panier', 'warning');
  },
  openCheckoutModal() {
    const subtotal = this.state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const deliveryFee = 3000;
    const total = subtotal + deliveryFee;
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
      <div class="modal-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3>Finaliser la commande</h3>
          <button class="icon-btn" onclick="App.closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:20px;">
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Nom complet</label>
            <input type="text" id="checkout-name" value="${this.state.user.name}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Téléphone</label>
            <input type="text" id="checkout-phone" value="${this.state.user.phone}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Type de commande</label>
            <select id="checkout-type" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;background:var(--white);">
              <option value="livraison">Livraison à domicile</option>
              <option value="retrait">Retrait sur place (Restaurant)</option>
            </select>
          </div>
          <div id="address-wrap">
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Adresse de livraison</label>
            <input type="text" id="checkout-address" value="${this.state.user.address}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Mode de paiement</label>
            <select id="checkout-payment" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;background:var(--white);">
              <option value="Paiement à la livraison">Paiement à la livraison / retrait</option>
              <option value="MVola">MVola</option>
              <option value="Orange Money">Orange Money</option>
              <option value="Airtel Money">Airtel Money</option>
            </select>
          </div>
        </div>
        <div style="background:var(--light-gray);padding:12px;border-radius:10px;display:flex;justify-content:space-between;font-weight:800;font-size:15px;margin-bottom:20px;">
          <span>Total à payer</span>
          <span style="color:var(--primary);">${total.toLocaleString()} Ar</span>
        </div>
        <button class="btn-primary" style="width:100%;" id="confirm-order-btn">Confirmer la commande</button>
      </div>
    `;
    modalRoot.classList.add('open');
    const typeSelect = document.getElementById('checkout-type');
    const addressWrap = document.getElementById('address-wrap');
    typeSelect.onchange = () => {
      addressWrap.style.display = typeSelect.value === 'livraison' ? 'block' : 'none';
    };
    document.getElementById('confirm-order-btn').onclick = () => {
      const name = document.getElementById('checkout-name').value;
      const phone = document.getElementById('checkout-phone').value;
      const type = typeSelect.value;
      const address = type === 'livraison' ? document.getElementById('checkout-address').value : 'Retrait sur place';
      const payment = document.getElementById('checkout-payment').value;
      if (!name || !phone) {
        this.showToast('Veuillez remplir vos informations', 'error');
        return;
      }
      const newOrder = {
        id: 'CMD-' + Math.floor(100000 + Math.random() * 900000),
        date: new Date().toISOString(),
        items: [...this.state.cart],
        subtotal,
        deliveryFee: type === 'livraison' ? deliveryFee : 0,
        total: type === 'livraison' ? total : subtotal,
        name,
        phone,
        type,
        address,
        payment,
        status: 'Commande reçue'
      };
      this.state.orders.unshift(newOrder);
      this.state.cart = [];
      this.saveStorage();
      this.updateBadges();
      this.closeModal();
      this.addNotification(`Commande ${newOrder.id} enregistrée avec succès !`, 'success');
      this.switchTab('orders');
      this.showToast('Commande passée avec succès !', 'success');
    };
  },
  renderOrders() {
    const container = document.getElementById('orders-container');
    if (this.state.orders.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;padding:60px 20px;color:var(--gray);">
          <i class="fa-solid fa-receipt" style="font-size:48px;margin-bottom:12px;"></i>
          <h3 style="margin-bottom:6px;color:var(--dark);">Aucune commande</h3>
          <p style="font-size:13px;">Vos commandes passées apparaîtront ici.</p>
        </div>
      `;
      return;
    }
    container.innerHTML = this.state.orders.map(o => `
      <div style="background:var(--white);padding:14px;border-radius:12px;border:1px solid var(--light-gray);margin-bottom:12px;box-shadow:var(--shadow);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-weight:800;font-size:14px;color:var(--dark);">${o.id}</span>
          <span style="font-size:11px;font-weight:700;padding:4px 8px;border-radius:8px;background:var(--primary-light);color:var(--primary);">${o.status}</span>
        </div>
        <div style="font-size:12px;color:var(--gray);margin-bottom:8px;">
          ${new Date(o.date).toLocaleString()} • ${o.items.length} article(s)
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--primary);margin-bottom:12px;">Total : ${o.total.toLocaleString()} Ar (${o.payment})</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary btn-sm" style="flex:1;background:var(--light-gray);color:var(--dark);box-shadow:none;" onclick="App.openOrderDetails('${o.id}')">Détails</button>
        </div>
      </div>
    `).join('');
  },
  openOrderDetails(id) {
    const order = this.state.orders.find(o => o.id === id);
    if (!order) return;
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
      <div class="modal-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3>Détails ${order.id}</h3>
          <button class="icon-btn" onclick="App.closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div style="font-size:13px;color:var(--gray);margin-bottom:12px;">
          <strong>Statut :</strong> <span style="color:var(--primary);font-weight:700;">${order.status}</span><br>
          <strong>Mode :</strong> ${order.type === 'livraison' ? 'Livraison à domicile' : 'Retrait sur place'}<br>
          <strong>Adresse :</strong> ${order.address}<br>
          <strong>Paiement :</strong> ${order.payment}
        </div>
        <div style="border-top:1px solid var(--light-gray);border-bottom:1px solid var(--light-gray);padding:10px 0;margin-bottom:12px;">
          ${order.items.map(i => `
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
              <span>${i.qty}x ${i.name}</span>
              <span style="font-weight:600;">${(i.price * i.qty).toLocaleString()} Ar</span>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;font-weight:800;font-size:15px;margin-bottom:20px;">
          <span>Total</span>
          <span style="color:var(--primary);">${order.total.toLocaleString()} Ar</span>
        </div>
        <button class="btn-primary" style="width:100%;" onclick="App.closeModal()">Fermer</button>
      </div>
    `;
    modalRoot.classList.add('open');
  },
  renderProfile() {
    const container = document.getElementById('profile-content');
    container.innerHTML = `
      <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);margin-bottom:16px;">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
          <div style="width:54px;height:54px;background:var(--primary-light);color:var(--primary);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;"><i class="fa-solid fa-user"></i></div>
          <div>
            <h3 style="font-size:16px;font-weight:700;">${this.state.user.name}</h3>
            <p style="font-size:12px;color:var(--gray);">${this.state.user.phone}</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label style="font-size:11px;font-weight:600;color:var(--gray);">E-mail</label>
            <input type="text" id="prof-email" value="${this.state.user.email}" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          </div>
          <div>
            <label style="font-size:11px;font-weight:600;color:var(--gray);">Adresse par défaut</label>
            <input type="text" id="prof-address" value="${this.state.user.address}" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          </div>
          <button class="btn-primary btn-sm" style="margin-top:8px;" onclick="App.saveProfileInfo()">Enregistrer les modifications</button>
        </div>
      </div>
      <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);">
        <h4 style="font-size:14px;font-weight:700;margin-bottom:10px;">Informations application</h4>
        <p style="font-size:12px;color:var(--gray);margin-bottom:6px;">Nom : Mada Food (com.appwebsitemg.madaapp)</p>
        <p style="font-size:12px;color:var(--gray);margin-bottom:6px;">Version : 1.0.0 (Production Android)</p>
        <p style="font-size:12px;color:var(--gray);">Base de données : Synchronisée &amp; Locale</p>
      </div>
    `;
  },
  saveProfileInfo() {
    const email = document.getElementById('prof-email').value;
    const address = document.getElementById('prof-address').value;
    this.state.user.email = email;
    this.state.user.address = address;
    this.saveStorage();
    this.showToast('Profil mis à jour', 'success');
  },
  renderAdminTab(tabId) {
    if (tabId === 'adm-orders') {
      const pane = document.getElementById('adm-orders');
      if (this.state.orders.length === 0) {
        pane.innerHTML = `<p style="text-align:center;padding:20px;color:var(--gray);font-size:13px;">Aucune commande reçue</p>`;
        return;
      }
      pane.innerHTML = this.state.orders.map(o => `
        <div style="background:var(--white);padding:12px;border-radius:12px;border:1px solid var(--light-gray);margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span style="font-weight:800;font-size:14px;">${o.id} - ${o.name}</span>
            <span style="font-weight:700;color:var(--primary);font-size:13px;">${o.total.toLocaleString()} Ar</span>
          </div>
          <div style="font-size:12px;color:var(--gray);margin-bottom:8px;">${o.phone} • ${o.address} • <em>${o.payment}</em></div>
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <select onchange="App.updateOrderStatus('${o.id}', this.value)" style="padding:6px;border-radius:8px;border:1px solid var(--light-gray);font-size:12px;outline:none;">
              ${['Commande reçue', 'En attente de confirmation', 'Confirmée', 'En préparation', 'Prête', 'En livraison', 'Livrée', 'Annulée'].map(s => `<option ${o.status === s ? 'selected' : ''} value="${s}">${s}</option>`).join('')}
            </select>
          </div>
        </div>
      `).join('');
    } else if (tabId === 'adm-products') {
      const pane = document.getElementById('adm-products');
      pane.innerHTML = `
        <button class="btn-primary btn-sm" style="margin-bottom:12px;" onclick="App.openAddProductModal()"><i class="fa-solid fa-plus"></i> Ajouter un plat</button>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${this.state.products.map(p => `
            <div style="background:var(--white);padding:10px;border-radius:10px;border:1px solid var(--light-gray);display:flex;align-items:center;justify-content:space-between;">
              <div>
                <h4 style="font-size:13px;font-weight:700;">${p.name}</h4>
                <span style="font-size:12px;color:var(--primary);font-weight:700;">${p.price.toLocaleString()} Ar</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn-primary btn-sm" style="background:var(--danger);box-shadow:none;" onclick="App.deleteProduct('${p.id}')"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (tabId === 'adm-stats') {
      const pane = document.getElementById('adm-stats');
      const totalRevenue = this.state.orders.reduce((sum, o) => sum + o.total, 0);
      pane.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-bottom:16px;">
          <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);">
            <span style="font-size:11px;color:var(--gray);font-weight:600;display:block;margin-bottom:4px;">Chiffre d'affaires total</span>
            <span style="font-size:18px;font-weight:800;color:var(--primary);">${totalRevenue.toLocaleString()} Ar</span>
          </div>
          <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);">
            <span style="font-size:11px;color:var(--gray);font-weight:600;display:block;margin-bottom:4px;">Total Commandes</span>
            <span style="font-size:18px;font-weight:800;color:var(--dark);">${this.state.orders.length}</span>
          </div>
        </div>
      `;
    } else if (tabId === 'adm-settings') {
      const pane = document.getElementById('adm-settings');
      pane.innerHTML = `
        <div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--light-gray);">
          <h4 style="font-size:14px;font-weight:700;margin-bottom:8px;">Configuration Supabase &amp; Backend</h4>
          <p style="font-size:12px;color:var(--gray);margin-bottom:12px;">Pour connecter une base de données Supabase distante, veuillez configurer vos variables d'environnement sur votre serveur d'hébergement ou compiler via Capacitor.</p>
          <div style="font-size:12px;font-weight:700;color:var(--success);">Statut : Mode Local &amp; Temps Réel Actif</div>
        </div>
      `;
    }
  },
  updateOrderStatus(orderId, newStatus) {
    const order = this.state.orders.find(o => o.id === orderId);
    if (order) {
      order.status = newStatus;
      this.saveStorage();
      this.addNotification(`Statut ${order.id} : ${newStatus}`, 'info');
      this.showToast(`Statut mis à jour : ${newStatus}`, 'success');
    }
  },
  openAddProductModal() {
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
      <div class="modal-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3>Ajouter un plat</h3>
          <button class="icon-btn" onclick="App.closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:20px;">
          <input type="text" id="new-p-name" placeholder="Nom du plat" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          <select id="new-p-cat" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;background:var(--white);">
            ${this.state.categories.map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
          <input type="number" id="new-p-price" placeholder="Prix en Ariary (Ar)" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          <input type="text" id="new-p-desc" placeholder="Description courte" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
          <input type="text" id="new-p-ing" placeholder="Ingrédients (séparés par virgule)" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--light-gray);font-size:13px;outline:none;">
        </div>
        <button class="btn-primary" style="width:100%;" id="save-new-prod">Enregistrer le plat</button>
      </div>
    `;
    modalRoot.classList.add('open');
    document.getElementById('save-new-prod').onclick = () => {
      const name = document.getElementById('new-p-name').value;
      const category = document.getElementById('new-p-cat').value;
      const price = parseFloat(document.getElementById('new-p-price').value);
      const desc = document.getElementById('new-p-desc').value;
      const ingredients = document.getElementById('new-p-ing').value.split(',').map(s => s.trim());
      if (!name || isNaN(price)) {
        this.showToast('Veuillez remplir les champs obligatoires', 'error');
        return;
      }
      const newProd = {
        id: 'p-' + Date.now(),
        name,
        category,
        price,
        desc,
        ingredients,
        available: true,
        image: ''
      };
      this.state.products.push(newProd);
      this.saveStorage();
      this.closeModal();
      this.renderAdminTab('adm-products');
      this.showToast('Plat ajouté avec succès', 'success');
    };
  },
  deleteProduct(id) {
    if (confirm('Voulez-vous vraiment supprimer ce plat ?')) {
      this.state.products = this.state.products.filter(p => p.id !== id);
      this.saveStorage();
      this.renderAdminTab('adm-products');
      this.showToast('Plat supprimé', 'warning');
    }
  },
  addNotification(text, type = 'info') {
    this.state.notifications.unshift({ id: Date.now(), text, type, read: false, date: new Date().toISOString() });
    this.saveStorage();
    this.updateBadges();
  },
  openNotificationsModal() {
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
      <div class="modal-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3>Notifications</h3>
          <button class="icon-btn" onclick="App.closeModal()"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow-y:auto;">
          ${this.state.notifications.length === 0 ? '<p style="text-align:center;padding:20px;color:var(--gray);font-size:13px;">Aucune notification</p>' : this.state.notifications.map(n => `
            <div style="background:var(--light-gray);padding:10px;border-radius:10px;font-size:13px;">
              <p style="font-weight:600;margin-bottom:2px;">${n.text}</p>
              <span style="font-size:10px;color:var(--gray);">${new Date(n.date).toLocaleTimeString()}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    modalRoot.classList.add('open');
    this.state.notifications.forEach(n => n.read = true);
    this.saveStorage();
    this.updateBadges();
  },
  showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }
};
document.addEventListener('DOMContentLoaded', () => App.init());