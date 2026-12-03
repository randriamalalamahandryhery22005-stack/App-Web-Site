/* Mada Food Application JavaScript - Production Ready */

const CATEGORIES = [
    'Tous',
    'Plats malgaches',
    'Riz et accompagnements',
    'Poulet',
    'Viande',
    'Poisson',
    'Plats européens',
    'Fast-food',
    'Sandwichs',
    'Pizzas',
    'Burgers',
    'Pâtes',
    'Desserts',
    'Boissons',
    'Menus spéciaux'
];

const INITIAL_PRODUCTS = [
    {
        id: 'p1',
        name: 'Ravitoto sy Henakisoa',
        category: 'Plats malgaches',
        price: 12000,
        description: 'Feuilles de manioc pilées avec de la viande de porc bien tendre, cuites à l\'étuvée.',
        ingredients: ['Feuilles de manioc', 'Porc', 'Ail', 'Gingembre', 'Huile'],
        available: true,
        image: 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=400&q=80',
        popular: true
    },
    {
        id: 'p2',
        name: 'Romazava Royal',
        category: 'Plats malgaches',
        price: 14000,
        description: 'Bouillon traditionnel aux brèdes brèdes et morceaux de zébu et porc.',
        ingredients: ['Brèdes', 'Viande de zébu', 'Porc', 'Tomates', 'Gingembre'],
        available: true,
        image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=400&q=80',
        popular: true
    },
    {
        id: 'p3',
        name: 'Poulet Gasy Saosy',
        category: 'Poulet',
        price: 15000,
        description: 'Poulet fermier malgache mijoté aux oignons, tomates et gingembre frais.',
        ingredients: ['Poulet Gasy', 'Oignons', 'Tomates', 'Gingembre', 'Ail'],
        available: true,
        image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=400&q=80',
        popular: true
    },
    {
        id: 'p4',
        name: 'Zebu Burger Spécial',
        category: 'Burgers',
        price: 16000,
        description: 'Steak haché de zébu juteux, cheddar fondant, sauce maison et frites croustillantes.',
        ingredients: ['Pain brioché', 'Viande de zébu', 'Cheddar', 'Salade', 'Sauce secrète'],
        available: true,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80',
        popular: true
    },
    {
        id: 'p5',
        name: 'Pizza Reine Mada',
        category: 'Pizzas',
        price: 18000,
        description: 'Pâte fraîche étirée à la main, sauce tomate, mozzarella, jambon et champignons.',
        ingredients: ['Pâte à pizza', 'Mozzarella', 'Jambon', 'Champignons', 'Origan'],
        available: true,
        image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
        popular: false
    },
    {
        id: 'p6',
        name: 'Brochettes de Zébu (5 pcs)',
        category: 'Fast-food',
        price: 10000,
        description: 'Tendres morceaux de zébu marinés et grillés au feu de bois, accompagnés de achards.',
        ingredients: ['Zébu', 'Épices', 'Achards de légumes', 'Frites'],
        available: true,
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80',
        popular: true
    },
    {
        id: 'p7',
        name: 'Théo Cocktail Tropical (Boisson)',
        category: 'Boissons',
        price: 5000,
        description: 'Jus frais de fruits de saison : mangue, passion et ananas.',
        ingredients: ['Mangue', 'Fruit de la passion', 'Ananas', 'Sucre decanne'],
        available: true,
        image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=400&q=80',
        popular: false
    },
    {
        id: 'p8',
        name: 'Gâteau Chocolat Vanille de Madagascar',
        category: 'Desserts',
        price: 7000,
        description: 'Moelleux au chocolat intense rehaussé de gousses de vanille bourbon de Madagascar.',
        ingredients: ['Chocolat noir', 'Vanille bourbon', 'Œufs', 'Beurre', 'Farine'],
        available: true,
        image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=400&q=80',
        popular: false
    }
];

const INITIAL_PROMOTIONS = [
    {
        id: 'promo1',
        title: 'Méga Promo Weekend',
        discount: '-15% sur tous les plats malgaches',
        code: 'MADA15'
    }
];

// State Management
const Store = {
    state: {
        currentView: 'home',
        isAdminMode: false,
        adminTab: 'orders',
        searchQuery: '',
        selectedCategory: 'Tous',
        cart: [],
        favorites: [],
        orders: [],
        products: [],
        promotions: [],
        user: {
            name: 'Jean Rakoto',
            phone: '+261 34 12 345 67',
            email: 'jean.rakoto@gmail.com',
            address: 'Lot IVG Bis Analakely, Antananarivo'
        },
        addresses: [
            'Lot IVG Bis Analakely, Antananarivo',
            'Ambatonkakanga, Antananarivo',
            'Ivandry, près ambassade'
        ],
        notifications: [],
        backendConfigured: false
    },

    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        
        // Simulate splash screen removal
        setTimeout(() => {
            document.getElementById('splash-screen').style.opacity = '0';
            setTimeout(() => {
                document.getElementById('splash-screen').classList.add('hidden');
                document.getElementById('main-app').classList.remove('hidden');
                this.render();
            }, 400);
        }, 1200);
    },

    loadFromStorage() {
        const savedProducts = localStorage.getItem('mada_products');
        const savedCart = localStorage.getItem('mada_cart');
        const savedOrders = localStorage.getItem('mada_orders');
        const savedFavs = localStorage.getItem('mada_favs');
        const savedUser = localStorage.getItem('mada_user');
        const savedNotifs = localStorage.getItem('mada_notifs');

        this.state.products = savedProducts ? JSON.parse(savedProducts) : INITIAL_PRODUCTS;
        this.state.cart = savedCart ? JSON.parse(savedCart) : [];
        this.state.orders = savedOrders ? JSON.parse(savedOrders) : [
            {
                id: 'CMD-1042',
                date: new Date(Date.now() - 3600000 * 2).toISOString(),
                items: [{name: 'Ravitoto sy Henakisoa', qty: 2, price: 12000}],
                subtotal: 24000,
                deliveryFee: 3000,
                discount: 0,
                total: 27000,
                address: 'Lot IVG Bis Analakely, Antananarivo',
                type: 'delivery',
                payment: 'MVola',
                status: 'En préparation'
            }
        ];
        this.state.favorites = savedFavs ? JSON.parse(savedFavs) : ['p1', 'p4'];
        this.state.user = savedUser ? JSON.parse(savedUser) : this.state.user;
        this.state.promotions = INITIAL_PROMOTIONS;
        this.state.notifications = savedNotifs ? JSON.parse(savedNotifs) : [
            { id: 1, title: 'Bienvenue sur Mada Food !', text: 'Profitez de nos délicieux plats cuisinés.', time: 'Il y a 1h', read: false }
        ];
    },

    saveToStorage() {
        localStorage.setItem('mada_products', JSON.stringify(this.state.products));
        localStorage.setItem('mada_cart', JSON.stringify(this.state.cart));
        localStorage.setItem('mada_orders', JSON.stringify(this.state.orders));
        localStorage.setItem('mada_favs', JSON.stringify(this.state.favorites));
        localStorage.setItem('mada_user', JSON.stringify(this.state.user));
        localStorage.setItem('mada_notifs', JSON.stringify(this.state.notifications));
    },

    setState(newState) {
        this.state = { ...this.state, ...newState };
        this.saveToStorage();
        this.render();
    },

    setupEventListeners() {
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = btn.getAttribute('data-view');
                this.setState({ currentView: view, isAdminMode: false });
            });
        });

        document.getElementById('admin-mode-toggle').addEventListener('click', () => {
            this.setState({ isAdminMode: !this.state.isAdminMode });
        });

        document.getElementById('notification-bell-btn').addEventListener('click', () => {
            this.showNotificationsModal();
        });
    },

    showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<span>${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    render() {
        // Update active nav items
        document.querySelectorAll('.nav-item').forEach(item => {
            const view = item.getAttribute('data-view');
            if (view === this.state.currentView && !this.state.isAdminMode) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Update badges
        const cartCount = this.state.cart.reduce((sum, item) => sum + item.qty, 0);
        const cartBadge = document.getElementById('cart-badge');
        if (cartCount > 0) {
            cartBadge.style.display = 'block';
            cartBadge.textContent = cartCount;
        } else {
            cartBadge.style.display = 'none';
        }

        const notifBadge = document.getElementById('notif-badge');
        const unreadNotifs = this.state.notifications.some(n => !n.read);
        notifBadge.style.display = unreadNotifs ? 'block' : 'none';

        // Render Content View
        const contentEl = document.getElementById('app-content');
        
        if (this.state.isAdminMode) {
            contentEl.innerHTML = this.renderAdminView();
            this.bindAdminEvents();
            return;
        }

        switch (this.state.currentView) {
            case 'home':
                contentEl.innerHTML = this.renderHomeView();
                this.bindHomeEvents();
                break;
            case 'menu':
                contentEl.innerHTML = this.renderMenuView();
                this.bindMenuEvents();
                break;
            case 'cart':
                contentEl.innerHTML = this.renderCartView();
                this.bindCartEvents();
                break;
            case 'orders':
                contentEl.innerHTML = this.renderOrdersView();
                this.bindOrdersEvents();
                break;
            case 'profile':
                contentEl.innerHTML = this.renderProfileView();
                this.bindProfileEvents();
                break;
            default:
                contentEl.innerHTML = this.renderHomeView();
                this.bindHomeEvents();
        }
    },

    // --- HOME VIEW --- 
    renderHomeView() {
        const popularProducts = this.state.products.filter(p => p.popular && p.available);
        return `
            <div class="view-container">
                <div class="search-bar-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <input type="text" id="home-search-input" placeholder="Rechercher un plat, ingrédient..." value="${this.state.searchQuery}">
                </div>

                <div class="promo-banner">
                    <h2>${this.state.promotions[0]?.title || 'Promo du Jour'}</h2>
                    <p>${this.state.promotions[0]?.discount || 'Profitez de réductions exceptionnelles'}</p>
                    <button class="promo-btn" id="banner-order-btn">Commander vite</button>
                </div>

                <div class="section-header">
                    <h3>Catégories</h3>
                    <button class="see-all-link" id="see-all-menu-btn">Voir tout</button>
                </div>

                <div class="categories-scroll">
                    ${CATEGORIES.map(cat => `
                        <div class="category-chip ${this.state.selectedCategory === cat ? 'active' : ''}" data-category="${cat}">
                            ${cat}
                        </div>
                    `).join('')}
                </div>

                <div class="section-header">
                    <h3>Plats Populaires</h3>
                </div>

                <div class="products-grid">
                    ${popularProducts.map(p => this.renderProductCard(p)).join('')}
                </div>
            </div>
        `;
    },

    bindHomeEvents() {
        document.getElementById('home-search-input').addEventListener('input', (e) => {
            this.state.searchQuery = e.target.value;
            if (e.target.value.trim().length > 0) {
                this.setState({ currentView: 'menu' });
            }
        });

        document.querySelectorAll('.category-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const cat = chip.getAttribute('data-category');
                this.setState({ selectedCategory: cat, currentView: 'menu' });
            });
        });

        document.getElementById('see-all-menu-btn').addEventListener('click', () => {
            this.setState({ selectedCategory: 'Tous', currentView: 'menu' });
        });

        document.getElementById('banner-order-btn').addEventListener('click', () => {
            this.setState({ currentView: 'menu' });
        });

        this.bindProductCardEvents();
    },

    // --- MENU VIEW ---
    renderMenuView() {
        const query = this.state.searchQuery.toLowerCase();
        const filtered = this.state.products.filter(p => {
            const matchesCat = this.state.selectedCategory === 'Tous' || p.category === this.state.selectedCategory;
            const matchesQuery = p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query);
            return matchesCat && matchesQuery;
        });

        return `
            <div class="view-container">
                <div class="search-bar-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <input type="text" id="menu-search-input" placeholder="Rechercher dans le menu..." value="${this.state.searchQuery}">
                </div>

                <div class="categories-scroll">
                    ${CATEGORIES.map(cat => `
                        <div class="category-chip ${this.state.selectedCategory === cat ? 'active' : ''}" data-category="${cat}">
                            ${cat}
                        </div>
                    `).join('')}
                </div>

                <div class="section-header">
                    <h3>${this.state.selectedCategory} (${filtered.length})</h3>
                </div>

                ${filtered.length === 0 ? `
                    <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
                        <p>Aucun plat trouvé dans cette catégorie.</p>
                    </div>
                ` : `
                    <div class="products-grid">
                        ${filtered.map(p => this.renderProductCard(p)).join('')}
                    </div>
                `}
            </div>
        `;
    },

    bindMenuEvents() {
        document.getElementById('menu-search-input').addEventListener('input', (e) => {
            this.state.searchQuery = e.target.value;
            this.render();
        });

        document.querySelectorAll('.category-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const cat = chip.getAttribute('data-category');
                this.setState({ selectedCategory: cat });
            });
        });

        this.bindProductCardEvents();
    },

    renderProductCard(p) {
        const isFav = this.state.favorites.includes(p.id);
        return `
            <div class="product-card" data-id="${p.id}">
                <div class="product-img-box">
                    <img src="${p.image}" alt="${p.name}" loading="lazy">
                    <button class="fav-btn ${isFav ? 'active' : ''}" data-fav="${p.id}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    </button>
                </div>
                <div class="product-info">
                    <div class="product-title">${p.name}</div>
                    <div class="product-desc">${p.description}</div>
                    <div class="product-footer">
                        <span class="product-price">${p.price.toLocaleString()} Ar</span>
                        <button class="add-to-cart-sm" data-add="${p.id}">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                    </div>
                </div>
            </div>
        `;
    },

    bindProductCardEvents() {
        document.querySelectorAll('.add-to-cart-sm').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-add');
                this.addToCart(id);
            });
        });

        document.querySelectorAll('.fav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-fav');
                this.toggleFavorite(id);
            });
        });

        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', () => {
                const id = card.getAttribute('data-id');
                this.showProductDetailModal(id);
            });
        });
    },

    addToCart(productId, qty = 1) {
        const product = this.state.products.find(p => p.id === productId);
        if (!product || !product.available) {
            this.showToast('Ce produit n\'est plus disponible', 'error');
            return;
        }

        const existing = this.state.cart.find(item => item.id === productId);
        if (existing) {
            existing.qty += qty;
        } else {
            this.state.cart.push({ ...product, qty });
        }
        this.saveToStorage();
        this.render();
        this.showToast(`Ajouté au panier : ${product.name}`);
    },

    toggleFavorite(productId) {
        let favs = [...this.state.favorites];
        if (favs.includes(productId)) {
            favs = favs.filter(id => id !== productId);
            this.showToast('Retiré des favoris', 'warning');
        } else {
            favs.push(productId);
            this.showToast('Ajouté aux favoris');
        }
        this.setState({ favorites: favs });
    },

    showProductDetailModal(productId) {
        const p = this.state.products.find(prod => prod.id === productId);
        if (!p) return;

        const modal = document.getElementById('modal-container');
        modal.classList.remove('hidden');
        modal.innerHTML = `
            <div class="modal-overlay" id="close-modal">
                <div class="modal-content" onclick="event.stopPropagation()">
                    <div style="width: 100%; height: 200px; border-radius: var(--radius-md); overflow: hidden; margin-bottom: 14px;">
                        <img src="${p.image}" alt="${p.name}" style="width: 100%; height: 100%; object-fit: cover;">
                    </div>
                    <h2 style="font-size: 1.2rem; font-weight: 800; margin-bottom: 6px;">${p.name}</h2>
                    <p style="font-size: 1.1rem; font-weight: 800; color: var(--primary-dark); margin-bottom: 10px;">${p.price.toLocaleString()} Ar</p>
                    <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 14px;">${p.description}</p>
                    
                    <div style="margin-bottom: 16px;">
                        <strong style="font-size: 0.8rem; display: block; margin-bottom: 4px;">Ingrédients :</strong>
                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                            ${p.ingredients.map(ing => `<span style="background: var(--bg-main); border: 1px solid var(--border); padding: 4px 8px; border-radius: var(--radius-sm); font-size: 0.75rem;">${ing}</span>`).join('')}
                        </div>
                    </div>

                    <div style="display: flex; gap: 10px;">
                        <button class="btn-primary" id="modal-add-btn">
                            Ajouter au panier
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('close-modal').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        document.getElementById('modal-add-btn').addEventListener('click', () => {
            this.addToCart(p.id);
            modal.classList.add('hidden');
        });
    },

    // --- CART & CHECKOUT VIEW ---
    renderCartView() {
        if (this.state.cart.length === 0) {
            return `
                <div class="view-container" style="text-align: center; padding-top: 80px;">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="1.5" style="margin-bottom: 16px;"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                    <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 6px;">Votre panier est vide</h3>
                    <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 20px;">Découvrez nos délicieux plats et faites votre choix.</p>
                    <button class="btn-primary" id="go-to-menu-btn" style="max-width: 200px; margin: 0 auto;">Voir le menu</button>
                </div>
            `;
        }

        const subtotal = this.state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        const deliveryFee = 3000;
        const total = subtotal + deliveryFee;

        return `
            <div class="view-container">
                <div class="section-header">
                    <h3>Mon Panier (${this.state.cart.length})</h3>
                </div>

                <div>
                    ${this.state.cart.map(item => `
                        <div class="cart-item">
                            <img src="${item.image}" alt="${item.name}" class="cart-item-img">
                            <div class="cart-item-details">
                                <div class="cart-item-title">${item.name}</div>
                                <div class="cart-item-price">${(item.price * item.qty).toLocaleString()} Ar</div>
                            </div>
                            <div class="qty-control">
                                <button class="qty-btn" data-dec="${item.id}">-</button>
                                <span style="font-size: 0.8rem; font-weight: 700;">${item.qty}</span>
                                <button class="qty-btn" data-inc="${item.id}">+</button>
                            </div>
                        </div>
                    `).join('')}
                </div>

                <div class="cart-summary">
                    <div class="summary-row"><span>Sous-total</span><span>${subtotal.toLocaleString()} Ar</span></div>
                    <div class="summary-row"><span>Frais de livraison</span><span>${deliveryFee.toLocaleString()} Ar</span></div>
                    <div class="summary-row total"><span>Total à payer</span><span>${total.toLocaleString()} Ar</span></div>
                </div>

                <button class="btn-primary" id="proceed-checkout-btn">Passer la commande</button>
            </div>
        `;
    },

    bindCartEvents() {
        const menuBtn = document.getElementById('go-to-menu-btn');
        if (menuBtn) {
            menuBtn.addEventListener('click', () => this.setState({ currentView: 'menu' }));
        }

        document.querySelectorAll('.qty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const inc = btn.getAttribute('data-inc');
                const dec = btn.getAttribute('data-dec');
                const id = inc || dec;
                const item = this.state.cart.find(i => i.id === id);
                if (!item) return;

                if (inc) item.qty++;
                if (dec) item.qty--;

                if (item.qty <= 0) {
                    this.state.cart = this.state.cart.filter(i => i.id !== id);
                }
                this.saveToStorage();
                this.render();
            });
        });

        const checkoutBtn = document.getElementById('proceed-checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', () => this.showCheckoutModal());
        }
    },

    showCheckoutModal() {
        const subtotal = this.state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        const deliveryFee = 3000;
        const total = subtotal + deliveryFee;

        const modal = document.getElementById('modal-container');
        modal.classList.remove('hidden');
        modal.innerHTML = `
            <div class="modal-overlay" id="close-checkout">
                <div class="modal-content" onclick="event.stopPropagation()">
                    <h2 style="font-size: 1.1rem; font-weight: 800; margin-bottom: 14px;">Finaliser la commande</h2>
                    
                    <div class="form-group">
                        <label>Mode de réception</label>
                        <select class="form-select" id="order-type-select">
                            <option value="delivery">Livraison à domicile (${deliveryFee.toLocaleString()} Ar)</option>
                            <option value="pickup">Retrait sur place (Gratuit)</option>
                        </select>
                    </div>

                    <div class="form-group" id="address-group">
                        <label>Adresse de livraison</label>
                        <select class="form-select" id="order-address-select">
                            ${this.state.addresses.map(addr => `<option value="${addr}" ${addr === this.state.user.address ? 'selected' : ''}>${addr}</option>`).join('')}
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Mode de paiement</label>
                        <select class="form-select" id="order-payment-select">
                            <option value="MVola">MVola (Mobile Money)</option>
                            <option value="Orange Money">Orange Money</option>
                            <option value="Airtel Money">Airtel Money</option>
                            <option value="Paiement à la livraison">Paiement à la livraison</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Instructions spéciales / Commentaires</label>
                        <textarea class="form-textarea" id="order-notes" placeholder="Ex: Sonnez fort, moins de piment..."></textarea>
                    </div>

                    <div style="background: var(--bg-main); padding: 10px; border-radius: var(--radius-sm); margin-bottom: 16px; font-size: 0.8rem;">
                        <div>Total : <strong>${total.toLocaleString()} Ar</strong></div>
                    </div>

                    <button class="btn-primary" id="confirm-order-btn">Confirmer la commande</button>
                </div>
            </div>
        `;

        document.getElementById('close-checkout').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        document.getElementById('order-type-select').addEventListener('change', (e) => {
            const addrGroup = document.getElementById('address-group');
            addrGroup.style.display = e.target.value === 'pickup' ? 'none' : 'block';
        });

        document.getElementById('confirm-order-btn').addEventListener('click', () => {
            const type = document.getElementById('order-type-select').value;
            const address = type === 'delivery' ? document.getElementById('order-address-select').value : 'Retrait au Restaurant Mada Food';
            const payment = document.getElementById('order-payment-select').value;
            const notes = document.getElementById('order-notes').value;

            const newOrder = {
                id: 'CMD-' + Math.floor(1000 + Math.random() * 9000),
                date: new Date().toISOString(),
                items: [...this.state.cart],
                subtotal,
                deliveryFee: type === 'delivery' ? deliveryFee : 0,
                discount: 0,
                total: type === 'delivery' ? total : subtotal,
                address,
                type,
                payment,
                notes,
                status: 'En attente de confirmation'
            };

            this.state.orders.unshift(newOrder);
            this.state.cart = [];
            this.saveToStorage();
            modal.classList.add('hidden');
            this.setState({ currentView: 'orders' });
            this.showToast('Commande passée avec succès !');

            // Add notification
            this.state.notifications.unshift({
                id: Date.now(),
                title: 'Commande ' + newOrder.id + ' reçue',
                text: 'Votre commande est en attente de validation.',
                time: 'À l\'instant',
                read: false
            });
        });
    },

    // --- ORDERS VIEW ---
    renderOrdersView() {
        return `
            <div class="view-container">
                <div class="section-header">
                    <h3>Mes Commandes (${this.state.orders.length})</h3>
                </div>

                ${this.state.orders.length === 0 ? `
                    <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                        <p>Vous n'avez pas encore passé de commande.</p>
                    </div>
                ` : `
                    <div>
                        ${this.state.orders.map(o => `
                            <div class="order-card">
                                <div class="order-header-row">
                                    <span class="order-id">${o.id}</span>
                                    <span class="order-status-badge ${this.getStatusClass(o.status)}">${o.status}</span>
                                </div>
                                <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 6px;">
                                    ${new Date(o.date).toLocaleString('fr-FR')} • ${o.payment}
                                </div>
                                <div style="font-size: 0.8rem; margin-bottom: 8px;">
                                    ${o.items.map(i => `${i.qty}x ${i.name}`).join(', ')}
                                </div>
                                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); pt: 6px; margin-top: 6px; padding-top: 6px;">
                                    <span style="font-size: 0.85rem; font-weight: 800;">${o.total.toLocaleString()} Ar</span>
                                    ${o.status === 'Livrée' ? `<button class="btn-outline" style="padding: 4px 10px; font-size: 0.75rem; width: auto;" data-reorder="${o.id}">Recommander</button>` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        `;
    },

    getStatusClass(status) {
        switch(status) {
            case 'Commande reçue': return 'status-pending';
            case 'En attente de confirmation': return 'status-pending';
            case 'Confirmée': return 'status-confirmed';
            case 'En préparation': return 'status-preparing';
            case 'Prête': return 'status-ready';
            case 'En livraison': return 'status-delivering';
            case 'Livrée': return 'status-delivered';
            case 'Annulée': return 'status-cancelled';
            default: return 'status-pending';
        }
    },

    bindOrdersEvents() {
        document.querySelectorAll('[data-reorder]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-reorder');
                const order = this.state.orders.find(o => o.id === id);
                if (order) {
                    order.items.forEach(item => {
                        this.addToCart(item.id || INITIAL_PRODUCTS[0].id, item.qty);
                    });
                    this.setState({ currentView: 'cart' });
                }
            });
        });
    },

    // --- PROFILE VIEW ---
    renderProfileView() {
        const u = this.state.user;
        return `
            <div class="view-container">
                <div style="background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px; text-align: center;">
                    <div style="width: 60px; height: 60px; background: var(--primary-light); color: var(--primary); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.2rem; margin: 0 auto 10px auto;">
                        ${u.name.charAt(0)}
                    </div>
                    <h3 style="font-size: 1rem; font-weight: 700;">${u.name}</h3>
                    <p style="font-size: 0.8rem; color: var(--text-muted);">${u.phone}</p>
                </div>

                <div style="background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                    <h4 style="font-size: 0.9rem; font-weight: 700; margin-bottom: 12px;">Modifier mon profil</h4>
                    <div class="form-group">
                        <label>Nom complet</label>
                        <input type="text" class="form-input" id="profile-name" value="${u.name}">
                    </div>
                    <div class="form-group">
                        <label>Numéro de téléphone</label>
                        <input type="text" class="form-input" id="profile-phone" value="${u.phone}">
                    </div>
                    <div class="form-group">
                        <label>Adresse principale</label>
                        <input type="text" class="form-input" id="profile-address" value="${u.address}">
                    </div>
                    <button class="btn-primary" id="save-profile-btn">Enregistrer</button>
                </div>

                <div style="background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px;">
                    <h4 style="font-size: 0.9rem; font-weight: 700; margin-bottom: 12px;">Synchronisation & Données</h4>
                    <p style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 12px;">Toutes vos données sont stockées localement en toute sécurité. Pour activer une synchronisation distante avec Supabase, configurez vos clés d'API dans les paramètres système.</p>
                    <button class="btn-outline" id="export-data-btn">Exporter mes données</button>
                </div>
            </div>
        `;
    },

    bindProfileEvents() {
        document.getElementById('save-profile-btn').addEventListener('click', () => {
            const name = document.getElementById('profile-name').value;
            const phone = document.getElementById('profile-phone').value;
            const address = document.getElementById('profile-address').value;

            this.setState({
                user: { ...this.state.user, name, phone, address }
            });
            this.showToast('Profil mis à jour avec succès');
        });

        document.getElementById('export-data-btn').addEventListener('click', () => {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.state));
            const dlAnchor = document.createElement('a');
            dlAnchor.setAttribute("href", dataStr);
            dlAnchor.setAttribute("download", "mada_food_backup.json");
            document.body.appendChild(dlAnchor);
            dlAnchor.click();
            dlAnchor.remove();
            this.showToast('Données exportées avec succès');
        });
    },

    // --- ADMIN VIEW ---
    renderAdminView() {
        const totalSales = this.state.orders.reduce((sum, o) => sum + o.total, 0);
        return `
            <div class="view-container">
                <div style="background: #1e293b; color: white; padding: 14px; border-radius: var(--radius-md); margin-bottom: 16px;">
                    <h3 style="font-size: 0.9rem; margin-bottom: 4px;">Espace Administrateur</h3>
                    <p style="font-size: 0.75rem; opacity: 0.8;">Gestion globale du restaurant Mada Food</p>
                </div>

                <div class="admin-tabs">
                    <button class="admin-tab-btn ${this.state.adminTab === 'orders' ? 'active' : ''}" data-atab="orders">Commandes (${this.state.orders.length})</button>
                    <button class="admin-tab-btn ${this.state.adminTab === 'products' ? 'active' : ''}" data-atab="products">Plats (${this.state.products.length})</button>
                    <button class="admin-tab-btn ${this.state.adminTab === 'stats' ? 'active' : ''}" data-atab="stats">Statistiques</button>
                </div>

                ${this.renderAdminTabContent()}
            </div>
        `;
    },

    renderAdminTabContent() {
        if (this.state.adminTab === 'orders') {
            return `
                <div>
                    ${this.state.orders.map(o => `
                        <div class="order-card">
                            <div class="order-header-row">
                                <span class="order-id">${o.id}</span>
                                <span class="order-status-badge ${this.getStatusClass(o.status)}">${o.status}</span>
                            </div>
                            <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 4px;">${o.address} • ${o.payment}</div>
                            <div style="font-size: 0.8rem; margin-bottom: 8px;">${o.items.map(i => `${i.qty}x ${i.name}`).join(', ')}</div>
                            <div style="display: flex; gap: 6px; margin-top: 8px;">
                                <select class="form-select" style="font-size: 0.75rem; padding: 4px;" data-status-id="${o.id}">
                                    <option value="En attente de confirmation" ${o.status === 'En attente de confirmation' ? 'selected' : ''}>En attente</option>
                                    <option value="Confirmée" ${o.status === 'Confirmée' ? 'selected' : ''}>Confirmée</option>
                                    <option value="En préparation" ${o.status === 'En préparation' ? 'selected' : ''}>En préparation</option>
                                    <option value="Prête" ${o.status === 'Prête' ? 'selected' : ''}>Prête</option>
                                    <option value="En livraison" ${o.status === 'En livraison' ? 'selected' : ''}>En livraison</option>
                                    <option value="Livrée" ${o.status === 'Livrée' ? 'selected' : ''}>Livrée</option>
                                    <option value="Annulée" ${o.status === 'Annulée' ? 'selected' : ''}>Annulée</option>
                                </select>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        if (this.state.adminTab === 'products') {
            return `
                <div>
                    <button class="btn-primary" id="admin-add-product-btn" style="margin-bottom: 12px;">+ Ajouter un nouveau plat</button>
                    ${this.state.products.map(p => `
                        <div class="cart-item">
                            <img src="${p.image}" alt="${p.name}" class="cart-item-img">
                            <div class="cart-item-details">
                                <div class="cart-item-title">${p.name}</div>
                                <div class="cart-item-price">${p.price.toLocaleString()} Ar</div>
                            </div>
                            <button class="btn-outline" style="padding: 4px 8px; font-size: 0.75rem; width: auto;" data-delete-prod="${p.id}">Supprimer</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        if (this.state.adminTab === 'stats') {
            const totalRevenue = this.state.orders.reduce((sum, o) => sum + o.total, 0);
            return `
                <div class="stat-grid">
                    <div class="stat-card">
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Ventes Totales</div>
                        <div style="font-size: 1.1rem; font-weight: 800; color: var(--primary-dark);">${totalRevenue.toLocaleString()} Ar</div>
                    </div>
                    <div class="stat-card">
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Commandes</div>
                        <div style="font-size: 1.1rem; font-weight: 800;">${this.state.orders.length}</div>
                    </div>
                </div>
            `;
        }
    },

    bindAdminEvents() {
        document.querySelectorAll('.admin-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.getAttribute('data-atab');
                this.setState({ adminTab: tab });
            });
        });

        document.querySelectorAll('[data-status-id]').forEach(select => {
            select.addEventListener('change', (e) => {
                const id = select.getAttribute('data-status-id');
                const newStatus = e.target.value;
                const order = this.state.orders.find(o => o.id === id);
                if (order) {
                    order.status = newStatus;
                    this.saveToStorage();
                    this.render();
                    this.showToast('Statut de la commande mis à jour');
                }
            });
        });

        const addProdBtn = document.getElementById('admin-add-product-btn');
        if (addProdBtn) {
            addProdBtn.addEventListener('click', () => {
                const name = prompt('Nom du nouveau plat :');
                if (!name) return;
                const price = parseInt(prompt('Prix en Ariary (ex: 12000) :'), 10) || 10000;
                const newProduct = {
                    id: 'p_' + Date.now(),
                    name,
                    category: 'Plats malgaches',
                    price,
                    description: 'Délicieux plat fait maison',
                    ingredients: ['Ingrédient 1', 'Ingrédient 2'],
                    available: true,
                    image: 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=400&q=80',
                    popular: false
                };
                this.state.products.push(newProduct);
                this.saveToStorage();
                this.render();
                this.showToast('Plat ajouté avec succès');
            });
        }

        document.querySelectorAll('[data-delete-prod]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-delete-prod');
                if (confirm('Voulez-vous vraiment supprimer ce plat ?')) {
                    this.state.products = this.state.products.filter(p => p.id !== id);
                    this.saveToStorage();
                    this.render();
                    this.showToast('Plat supprimé', 'warning');
                }
            });
        });
    },

    showNotificationsModal() {
        const modal = document.getElementById('modal-container');
        modal.classList.remove('hidden');
        modal.innerHTML = `
            <div class="modal-overlay" id="close-notif">
                <div class="modal-content" onclick="event.stopPropagation()">
                    <h2 style="font-size: 1.1rem; font-weight: 800; margin-bottom: 14px;">Notifications</h2>
                    ${this.state.notifications.map(n => `
                        <div style="padding: 10px; border-bottom: 1px solid var(--border); margin-bottom: 8px;">
                            <div style="font-size: 0.85rem; font-weight: 700;">${n.title}</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">${n.text}</div>
                            <div style="font-size: 0.7rem; color: var(--primary); margin-top: 4px;">${n.time}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        document.getElementById('close-notif').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        this.state.notifications.forEach(n => n.read = true);
        this.saveToStorage();
    }
};

window.addEventListener('DOMContentLoaded', () => {
    Store.init();
});
