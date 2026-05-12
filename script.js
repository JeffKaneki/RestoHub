// ============ AUTHENTICATION SYSTEM ============
// Logout function
function logout() {
  sessionStorage.removeItem('currentSession');
  currentUser = null;
  // Clear only in-memory session data, NOT persisted restaurant data
  // Restaurant data (menu, orders, earnings, queue, tables) persists for all users
  cart = [];
  queue = [];
  orderHistory = [];
  dailyEarnings = 0;
  tables = [];
  // NOTE: clearAllStorageData() NOT called - data persists across logout/login
  
  // Clear table grid
  if (tableGrid) {
    tableGrid.innerHTML = '';
  }
  
  renderCart();
  renderQueue();
  updateDashboard();
  
  // Redirect to login
  window.location.href = 'loginUI.html';
}
// ============ END AUTHENTICATION ============

function showPage(page){
  // Role-based access control
  if (currentUser && currentUser.role === 'staff') {
    // Staff can only access dashboard, orders (POS), and tables.
    if (!['dashboard', 'orders', 'tables'].includes(page)) {
      alert('Access denied. Staff members can only access Dashboard, POS, and Tables.');
      return;
    }
  }

  document.querySelectorAll('.content').forEach(p=>p.classList.remove('active'));
  document.getElementById(page).classList.add('active');
  document.getElementById('title').textContent = page.toUpperCase();
}


// Function to restore menu to defaults (database-only)
async function restoreDefaultMenu() {
  if (confirm('Are you sure you want to restore the default menu? This will replace all current menu items in the database.')) {
    try {
      // First, clear existing menu in database
      const response = await fetch('http://localhost:5000/api/menu/restore-default', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const result = await response.json();
      
      if (result.success) {
        // Clear frontend cache and force reload
        frontendMenuCache.data = null;
        frontendMenuCache.timestamp = 0;
        
        // Reload menu from database
        await loadMenuFromAPI();
        renderMenuList();
        loadMenu(); // Refresh POS menu display
        renderCart(); // Refresh cart display
        alert('Menu restored to defaults in database!');
      } else {
        alert('Failed to restore menu: ' + result.message);
      }
    } catch (e) {
      alert('Error connecting to database: ' + e.message);
    }
  }
}

window.restoreDefaultMenu = restoreDefaultMenu;

let menu = []; // Will be populated from API via loadMenuFromAPI()

let cart = [];
let queue = [];
let orderHistory = [];
window.orderHistory = orderHistory;
let dailyEarnings = 0;
let nextCustomerId = 1;
let currentReceiptId = null;
let selectedImageFile = null;
let selectedTableForOrder = null;

// ============ RECEIPT ID GENERATOR ============
function generateReceiptId() {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 5).toUpperCase();
  return `RCP-${timestamp}-${random}`;
}

function createNewReceiptId() {
  currentReceiptId = generateReceiptId();
  const display = document.getElementById('receiptIdDisplay');
  if(display) {
    display.textContent = currentReceiptId;
  }
  return currentReceiptId;
}
// ============ END RECEIPT ID GENERATOR ============


// ============ DATA PERSISTENCE (Database Only) ============
// Cart, Queue, Order History, Tables, Earnings still use localStorage for session data
// Menu is now database-only (no localStorage fallback)

// Frontend menu cache to reduce API calls
let frontendMenuCache = {
  data: null,
  timestamp: 0
};
const FRONTEND_MENU_CACHE_TTL = 25000; // 25 seconds cache on frontend

// Debounce utility for search inputs
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Optimized menu loading with frontend cache
async function loadMenuFromAPI() {
  const now = Date.now();
  
  // Check frontend cache first
  if (frontendMenuCache.data && 
      frontendMenuCache.data.length > 0 && 
      (now - frontendMenuCache.timestamp) < FRONTEND_MENU_CACHE_TTL) {
    menu = frontendMenuCache.data;
    return;
  }
  
  try {
    const response = await fetch('http://localhost:5000/api/menu', {
      credentials: 'include'
    });
    const data = await response.json();
    if (data.success && data.menu && data.menu.length > 0) {
      menu = data.menu.map(item => ({
        id: item.item_id,
        name: item.name,
        price: item.price,
        image: item.image_path || 'images/menu/default.jpg',
        category: item.category,
        hasSizes: Boolean(item.has_sizes),
        sizes: item.sizes || null,
        hasFlavors: Boolean(item.has_flavors),
        flavors: item.flavors || null
      }));
      
      // Update frontend cache
      frontendMenuCache.data = menu;
      frontendMenuCache.timestamp = now;
    } else {
      menu = [];
    }
  } catch (e) {
    console.error('Failed to load menu from database:', e.message);
    // If we have cached data, use it even if expired
    if (frontendMenuCache.data) {
      menu = frontendMenuCache.data;
    } else {
      menu = [];
    }
  }
}

// Force refresh menu (bypass cache)
async function refreshMenu() {
  frontendMenuCache.data = null;
  frontendMenuCache.timestamp = 0;
  await loadMenuFromAPI();
  renderMenuList();
}

function saveCartToStorage() {
  localStorage.setItem('restoCart', JSON.stringify(cart));
}

function saveQueueToStorage() {
  localStorage.setItem('restoQueue', JSON.stringify(queue));
}

function saveOrderHistoryToStorage() {
  localStorage.setItem('restoOrderHistory', JSON.stringify(orderHistory));
}

function saveEarningsToStorage() {
  localStorage.setItem('restoDailyEarnings', dailyEarnings.toString());
}

function saveCustomerIdToStorage() {
  localStorage.setItem('restoNextCustomerId', nextCustomerId.toString());
}

function saveTablesToStorage() {
  const tablesToSave = tables.map(t => ({
    id: t.id,
    occupied: t.occupied,
    customerName: t.customerName,
    partySize: t.partySize
  }));
  localStorage.setItem('restoTables', JSON.stringify(tablesToSave));
}

function loadCartFromStorage() {
  const saved = localStorage.getItem('restoCart');
  if (saved) {
    cart = JSON.parse(saved);
  }
}

function loadQueueFromStorage() {
  const saved = localStorage.getItem('restoQueue');
  if (saved) {
    queue = JSON.parse(saved);
  }
}

function loadOrderHistoryFromStorage() {
  const saved = localStorage.getItem('restoOrderHistory');
  if (saved) {
    orderHistory = JSON.parse(saved);
    window.orderHistory = orderHistory;
  }
}

function loadEarningsFromStorage() {
  const saved = localStorage.getItem('restoDailyEarnings');
  if (saved) {
    dailyEarnings = parseFloat(saved);
  }
}

function loadCustomerIdFromStorage() {
  const saved = localStorage.getItem('restoNextCustomerId');
  if (saved) {
    nextCustomerId = parseInt(saved);
  }
}

function loadTablesFromStorage() {
  const saved = localStorage.getItem('restoTables');
  if (saved) {
    const savedTables = JSON.parse(saved);
    // Merge saved state with initialized tables
    tables.forEach(table => {
      const saved = savedTables.find(t => t.id === table.id);
      if (saved) {
        table.occupied = saved.occupied;
        table.customerName = saved.customerName;
        table.partySize = saved.partySize;
      }
    });
  }
}

async function loadAllDataFromStorage() {
  await loadMenuFromAPI();
  loadCartFromStorage();
  loadQueueFromStorage();
  loadOrderHistoryFromStorage();
  loadEarningsFromStorage();
  loadCustomerIdFromStorage();
}

function clearAllStorageData() {
  localStorage.removeItem('restoMenu');
  localStorage.removeItem('restoCart');
  localStorage.removeItem('restoQueue');
  localStorage.removeItem('restoOrderHistory');
  localStorage.removeItem('restoDailyEarnings');
  localStorage.removeItem('restoNextCustomerId');
  localStorage.removeItem('restoTables');
}
// ============ END DATA PERSISTENCE ============

// MENU DISPLAY
function loadMenu(){
  const grid = document.getElementById('menuGrid');
  grid.innerHTML='';

  // Get filter values
  const menuSearchInput = document.getElementById('menuSearch');
  const searchTerm = ((menuSearchInput && menuSearchInput.value) || '').toLowerCase();
  const categoryFilterInput = document.getElementById('categoryFilter');
  const categoryFilter = (categoryFilterInput && categoryFilterInput.value) || '';

  // Filter menu items
  const filteredMenu = menu.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm);
    const matchesCategory = categoryFilter === '' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  if(filteredMenu.length === 0){
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#7f8c8d;padding:20px;">No menu items found.</p>';
    return;
  }

  filteredMenu.forEach((item,i)=>{
    // Find original index
    const originalIndex = menu.findIndex(m => m.name === item.name);
    const inCart = cart.find(x => x.name === item.name);
    const cartBadge = inCart ? `<div style="position:absolute;top:-8px;right:-8px;background:#e74c3c;color:white;border-radius:50%;width:24px;height:24px;font-size:12px;display:flex;align-items:center;justify-content:center;font-weight:bold;">${inCart.qty}</div>` : '';
    const inCartStyle = inCart ? 'border:3px solid #27ae60;' : '';
    const imageUrl = item.image || 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect fill=%22%23ddd%22 width=%22200%22 height=%22200%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dy=%22.3em%22 font-family=%22Arial%22 font-size=%2216%22 fill=%22%23999%22%3ENo Image%3C/text%3E%3C/svg%3E';
    
    let priceDisplay = `₱${item.price}`;
    if(item.hasSizes && item.sizes){
      priceDisplay = `₱${item.sizes.medium || item.price} (M)`;
    }
    
    grid.innerHTML += `
      <div class="food-card" onclick="showItemOptions(${originalIndex})" style="position:relative;${inCartStyle}">
        ${cartBadge}
        <img src="${imageUrl}" alt="${item.name}" style="width:100%;height:150px;object-fit:cover;border-radius:8px 8px 0 0;">
        <h3>${item.name}</h3>
        <p>${priceDisplay}</p>
        ${item.category ? `<p style="font-size:0.8em;color:#7f8c8d;margin-top:5px;">${item.category}</p>` : ''}
        ${item.hasSizes ? '<p style="font-size:0.7em;color:#3498db;">📏 S/M/L</p>' : ''}
        ${item.hasFlavors ? '<p style="font-size:0.7em;color:#9b59b6;">🍕 Flavors</p>' : ''}
      </div>`;
  });
}

// Filter function for POS menu - with debounce for search input
const debouncedFilter = debounce(() => {
  loadMenu();
}, 300);

function filterMenu(){
  loadMenu();
}

// Show item options modal (size and flavor selection)
function showItemOptions(index){
  const item = menu[index];
  let modalContent = `<div style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:1000;display:flex;align-items:center;justify-content:center;" onclick="closeModal(event)">
    <div style="background:white;padding:30px;border-radius:12px;max-width:400px;width:90%;max-height:80vh;overflow-y:auto;" onclick="event.stopPropagation()">
      <h3 style="margin-top:0;">${item.name}</h3>
      <p style="color:#27ae60;font-weight:bold;font-size:1.2em;">Base Price: ₱${item.price}</p>`;
  
  // Size options
  if(item.hasSizes && item.sizes){
    modalContent += `
      <div style="margin:20px 0;">
        <h4 style="margin-bottom:10px;">📏 Select Size</h4>
        <div style="display:flex;gap:10px;">
          <label style="flex:1;cursor:pointer;">
            <input type="radio" name="sizeOption" value="small" ${!item.sizes.small ? 'disabled' : ''}>
            <div style="border:2px solid #ddd;padding:10px;border-radius:8px;text-align:center;${item.sizes.small ? '' : 'opacity:0.5;'}">
              <strong>Small</strong><br>₱${item.sizes.small || 'N/A'}
            </div>
          </label>
          <label style="flex:1;cursor:pointer;">
            <input type="radio" name="sizeOption" value="medium" checked>
            <div style="border:2px solid #27ae60;padding:10px;border-radius:8px;text-align:center;background:#f0f9f0;">
              <strong>Medium</strong><br>₱${item.sizes.medium}
            </div>
          </label>
          <label style="flex:1;cursor:pointer;">
            <input type="radio" name="sizeOption" value="large">
            <div style="border:2px solid #ddd;padding:10px;border-radius:8px;text-align:center;">
              <strong>Large</strong><br>₱${item.sizes.large}
            </div>
          </label>
        </div>
      </div>`;
  }
  
  // Flavor options
  if(item.hasFlavors && item.flavors && item.flavors.length > 0){
    modalContent += `
      <div style="margin:20px 0;">
        <h4 style="margin-bottom:10px;">🍕 Select Flavor/Topping</h4>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">`;
    
    item.flavors.forEach(flavor => {
      modalContent += `
        <label style="cursor:pointer;">
          <input type="radio" name="flavorOption" value="${flavor}" checked>
          <div style="border:2px solid #9b59b6;padding:8px 12px;border-radius:20px;background:#f5eef8;">
            ${flavor}
          </div>
        </label>`;
    });
    
    modalContent += `</div></div>`;
  }
  
  // Quantity
  modalContent += `
    <div style="margin:20px 0;">
      <h4 style="margin-bottom:10px;">Quantity</h4>
      <div style="display:flex;align-items:center;gap:15px;">
        <button onclick="modalQtyDecrease()" style="width:40px;height:40px;font-size:1.5em;background:#3498db;color:white;border:none;border-radius:50%;">-</button>
        <span id="modalQty" style="font-size:1.5em;font-weight:bold;">1</span>
        <button onclick="modalQtyIncrease()" style="width:40px;height:40px;font-size:1.5em;background:#3498db;color:white;border:none;border-radius:50%;">+</button>
      </div>
    </div>
    
    <button onclick="confirmAddToCart(${index})" style="width:100%;padding:15px;background:#27ae60;color:white;border:none;border-radius:8px;font-size:1.1em;font-weight:bold;cursor:pointer;">Add to Cart</button>
    <button onclick="document.getElementById('itemOptionsModal').remove()" style="width:100%;padding:10px;margin-top:10px;background:#95a5a6;color:white;border:none;border-radius:8px;cursor:pointer;">Cancel</button>
    </div></div>`;
  
  // Remove existing modal
  const existingModal = document.getElementById('itemOptionsModal');
  if(existingModal) existingModal.remove();
  
  // Create modal container
  const modalDiv = document.createElement('div');
  modalDiv.id = 'itemOptionsModal';
  modalDiv.innerHTML = modalContent;
  document.body.appendChild(modalDiv);
}

let modalQuantity = 1;

function modalQtyIncrease(){
  modalQuantity++;
  document.getElementById('modalQty').textContent = modalQuantity;
}

function modalQtyDecrease(){
  if(modalQuantity > 1){
    modalQuantity--;
    document.getElementById('modalQty').textContent = modalQuantity;
  }
}

function closeModal(event){
  if(event.target.id === 'itemOptionsModal'){
    event.target.remove();
  }
}

function confirmAddToCart(index){
  const item = menu[index];
  
  // Get selected size
  let selectedSize = null;
  let selectedSizePrice = item.price;
  if(item.hasSizes && item.sizes){
    const sizeRadio = document.querySelector('input[name="sizeOption"]:checked');
    if(sizeRadio){
      selectedSize = sizeRadio.value;
      selectedSizePrice = item.sizes[selectedSize] || item.price;
    }
  }
  
  // Get selected flavor
  let selectedFlavor = null;
  if(item.hasFlavors && item.flavors){
    const flavorRadio = document.querySelector('input[name="flavorOption"]:checked');
    if(flavorRadio){
      selectedFlavor = flavorRadio.value;
    }
  }
  
  // Create cart item with variants
  const cartItem = {
    name: item.name,
    price: selectedSizePrice,
    image: item.image,
    category: item.category,
    size: selectedSize,
    flavor: selectedFlavor,
    qty: modalQuantity
  };
  
  // Check if same item with same options exists
  const exist = cart.find(x => 
    x.name === cartItem.name && 
    x.size === cartItem.size && 
    x.flavor === cartItem.flavor
  );
  
  if(exist) exist.qty += modalQuantity;
  else cart.push(cartItem);
  
  // Reset modal quantity
  modalQuantity = 1;
  
  // Close modal
  const modal = document.getElementById('itemOptionsModal');
  if(modal) modal.remove();
  
  saveCartToStorage();
  renderCart();
  loadMenu(); // Refresh to show cart indicator
}

function renderMenuList(){
  const list = document.getElementById('menuList');
  list.innerHTML='';

  // Get filter values
  const menuManagementSearchInput = document.getElementById('menuManagementSearch');
  const searchTerm = ((menuManagementSearchInput && menuManagementSearchInput.value) || '').toLowerCase();
  const menuManagementCategoryFilterInput = document.getElementById('menuManagementCategoryFilter');
  const categoryFilter = (menuManagementCategoryFilterInput && menuManagementCategoryFilterInput.value) || '';

  // Filter menu items
  const filteredMenu = menu.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm);
    const matchesCategory = categoryFilter === '' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  if(filteredMenu.length === 0){
    list.innerHTML = '<p style="text-align:center;color:#7f8c8d;padding:20px;">No menu items found.</p>';
    return;
  }

  filteredMenu.forEach((item,i)=>{
    // Find original index
    const originalIndex = menu.findIndex(m => m.name === item.name);
    const imagePreview = item.image ? `<img src="${item.image}" alt="${item.name}" style="width:80px;height:60px;object-fit:cover;border-radius:4px;">` : '<span style="color:#999;">No Image</span>';
    
    // Display variant info
    let variantInfo = '';
    if(item.hasSizes && item.sizes){
      variantInfo += ` <span style="background:#3498db;color:white;padding:2px 6px;border-radius:4px;font-size:0.7em;margin-right:5px;">S/M/L</span>`;
    }
    if(item.hasFlavors && item.flavors && item.flavors.length > 0){
      variantInfo += ` <span style="background:#9b59b6;color:white;padding:2px 6px;border-radius:4px;font-size:0.7em;">Flavors</span>`;
    }
    
    list.innerHTML += `
      <div class="menu-item" style="display:flex;justify-content:space-between;align-items:center;background:#fff;padding:12px;margin-bottom:10px;border-radius:8px;border:1px solid #ddd;">
        <div style="flex:1;">
          <strong>${item.name}</strong> - ₱${item.price} (${item.category || 'N/A'})
          <div style="margin-top:5px;">${imagePreview}</div>
          <div style="margin-top:5px;">${variantInfo}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="edit" onclick="editMenu(${originalIndex})">Edit</button>
          <button class="delete" onclick="deleteMenu(${originalIndex})">Delete</button>
        </div>
      </div>`;
  });
}

function addMenu(){
  const foodNameInput = document.getElementById('foodName');
  const foodPriceInput = document.getElementById('foodPrice');
  const foodCategoryInput = document.getElementById('foodCategory');
  const hasSizesInput = document.getElementById('hasSizes');
  const hasFlavorsInput = document.getElementById('hasFlavors');

  const name = (foodNameInput && foodNameInput.value) || '';
  const price = (foodPriceInput && foodPriceInput.value) || '';
  const category = (foodCategoryInput && foodCategoryInput.value) || 'Main Course';
  const hasSizes = hasSizesInput ? hasSizesInput.checked : false;
  const hasFlavors = hasFlavorsInput ? hasFlavorsInput.checked : false;
  const imageFile = selectedImageFile;
  
  if(!name||!price){
    alert('Please enter food name and price');
    return;
  }

  if(!imageFile){
    alert('Please attach an image. Images are required for menu items!');
    return;
  }

  // Process sizes
  let sizes = null;
  if(hasSizes){
    const smallPriceInput = document.getElementById('smallPrice');
    const mediumPriceInput = document.getElementById('mediumPrice');
    const largePriceInput = document.getElementById('largePrice');

    const small = (smallPriceInput && smallPriceInput.value) || '';
    const medium = (mediumPriceInput && mediumPriceInput.value) || '';
    const large = (largePriceInput && largePriceInput.value) || '';
    
    if(small || medium || large){
      sizes = {
        small: small ? Number(small) : null,
        medium: medium ? Number(medium) : Number(price),
        large: large ? Number(large) : null
      };
    }
  }

  // Process flavors
  let flavors = null;
  if(hasFlavors){
    const flavorListInput = document.getElementById('flavorList');
    const flavorList = flavorListInput ? flavorListInput.value : '';
    if(flavorList && flavorList.trim()){
      flavors = flavorList.split(',').map(f => f.trim()).filter(f => f);
    }
  }

  // Read image file and convert to data URL
  const reader = new FileReader();
  reader.onload = async function(e) {
    const imageData = e.target.result;
    
    const menuItem = {
      name: name.trim(),
      price: Number(price),
      image: imageData,
      category: category,
      hasSizes: hasSizes,
      sizes: sizes,
      hasFlavors: hasFlavors && flavors && flavors.length > 0,
      flavors: flavors
    };
    
    // Save to database only
    try {
      const response = await fetch('http://localhost:5000/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: menuItem.name,
          price: menuItem.price,
          category: menuItem.category,
          image_path: menuItem.image,
          has_sizes: menuItem.hasSizes,
          sizes: menuItem.sizes,
          has_flavors: menuItem.hasFlavors,
          flavors: menuItem.flavors
        })
      });
      const result = await response.json();
      
      if (result.success) {
        // Invalidate backend cache
        try {
          await fetch('http://localhost:5000/api/menu/invalidate', {
            method: 'POST',
            credentials: 'include'
          });
        } catch (e) {
          console.warn('Failed to invalidate backend cache:', e);
        }
        // Clear frontend cache and reload menu from database
        frontendMenuCache.data = null;
        frontendMenuCache.timestamp = 0;
        await loadMenuFromAPI();
        renderMenuList();
        loadMenu(); // Refresh POS menu display
        alert('Menu item added successfully!');
      } else {
        alert('Failed to add menu item: ' + result.message);
      }
    } catch (e) {
      alert('Error connecting to database: ' + e.message);
    }
    
    // Clear form
    document.getElementById('foodName').value='';
    document.getElementById('foodPrice').value='';
    document.getElementById('foodCategory').value='Main Course';
    document.getElementById('hasSizes').checked=false;
    document.getElementById('hasFlavors').checked=false;
    document.getElementById('smallPrice').value='';
    document.getElementById('mediumPrice').value='';
    document.getElementById('largePrice').value='';
    document.getElementById('flavorList').value='';
    if(document.getElementById('foodImage')) document.getElementById('foodImage').value='';
    selectedImageFile = null;
    
    // Hide optional fields
    document.getElementById('sizePrices').style.display='none';
    document.getElementById('flavorOptions').style.display='none';
  };
  reader.readAsDataURL(imageFile);
}

function editMenu(i){
  const item = menu[i];
  const n = prompt('Name', item.name);
  const p = prompt('Price', item.price);
  const c = prompt('Category', item.category || 'Main Course');
  
  // Edit sizes
  let hasSizes = item.hasSizes || false;
  let sizes = item.sizes ? {...item.sizes} : null;
  if(confirm('Edit size variants (S/M/L)?')){
    hasSizes = true;
    const small = prompt('Small price (or leave empty for none)', (item.sizes && item.sizes.small) || '');
    const medium = prompt('Medium price', (item.sizes && item.sizes.medium) || item.price);
    const large = prompt('Large price (or leave empty for none)', (item.sizes && item.sizes.large) || '');
    sizes = {
      small: small ? Number(small) : null,
      medium: medium ? Number(medium) : Number(item.price),
      large: large ? Number(large) : null
    };
  }
  
  // Edit flavors
  let hasFlavors = item.hasFlavors || false;
  let flavors = item.flavors ? [...item.flavors] : null;
  if(confirm('Edit flavor variants? (Enter flavors separated by commas)')){
    const currentFlavors = item.flavors ? item.flavors.join(', ') : '';
    const flavorInput = prompt('Enter flavors (separated by commas)', currentFlavors);
    if(flavorInput && flavorInput.trim()){
      hasFlavors = true;
      flavors = flavorInput.split(',').map(f => f.trim()).filter(f => f);
    } else {
      hasFlavors = false;
      flavors = null;
    }
  }
  
  if(n && p){
    // Check if a new image was selected, otherwise keep the existing one
    let newImage = item.image; // Default to existing image
    if (selectedImageFile) {
      // Convert new file to data URL
      const reader = new FileReader();
      reader.onload = function(e) {
        newImage = e.target.result;
        completeEdit(i, n, p, c, hasSizes, sizes, hasFlavors, flavors, newImage);
      };
      reader.readAsDataURL(selectedImageFile);
    } else {
      // No new image selected - use existing
      completeEdit(i, n, p, c, hasSizes, sizes, hasFlavors, flavors, newImage);
    }
  }
}

// Helper function to complete the edit (database-only)
async function completeEdit(i, n, p, c, hasSizes, sizes, hasFlavors, flavors, newImage) {
  const updatedItem = {
    name: n.trim(),
    price: Number(p),
    image: newImage,
    category: c || 'Main Course',
    hasSizes: hasSizes,
    sizes: sizes,
    hasFlavors: hasFlavors,
    flavors: flavors
  };
  
  // Save to database only
  try {
    const itemId = menu[i] ? menu[i].id : null;
    if (itemId) {
      const response = await fetch(`http://localhost:5000/api/menu/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: updatedItem.name,
          price: updatedItem.price,
          category: updatedItem.category,
          image_path: updatedItem.image,
          has_sizes: updatedItem.hasSizes,
          sizes: updatedItem.sizes,
          has_flavors: updatedItem.hasFlavors,
          flavors: updatedItem.flavors
        })
      });
      const result = await response.json();
      
      if (result.success) {
        // Invalidate backend cache
        try {
          await fetch('http://localhost:5000/api/menu/invalidate', {
            method: 'POST',
            credentials: 'include'
          });
        } catch (e) {
          console.warn('Failed to invalidate backend cache:', e);
        }
        // Clear frontend cache and reload menu from database
        frontendMenuCache.data = null;
        frontendMenuCache.timestamp = 0;
        await loadMenuFromAPI();
        renderMenuList();
        loadMenu(); // Refresh POS menu display
        alert('Menu item updated successfully!');
      } else {
        alert('Failed to update menu item: ' + result.message);
      }
    } else {
      alert('Cannot edit: item has no database ID');
    }
  } catch (e) {
    alert('Error connecting to database: ' + e.message);
  }
  
  // Clear the selected image after edit
  selectedImageFile = null;
}

async function deleteMenu(i){
  if(confirm('Are you sure you want to delete this item?')){
    try {
      const itemId = menu[i] ? menu[i].id : null;
      if (itemId) {
        const response = await fetch(`http://localhost:5000/api/menu/${itemId}`, {
          method: 'DELETE',
          credentials: 'include'
        });
        const result = await response.json();
        
        if (result.success) {
          // Invalidate backend cache
          try {
            await fetch('http://localhost:5000/api/menu/invalidate', {
              method: 'POST',
              credentials: 'include'
            });
          } catch (e) {
            console.warn('Failed to invalidate backend cache:', e);
          }
          // Clear frontend cache and reload menu from database
          frontendMenuCache.data = null;
          frontendMenuCache.timestamp = 0;
          await loadMenuFromAPI();
          renderMenuList();
          loadMenu(); // Refresh POS menu display
          alert('Menu item deleted successfully!');
        } else {
          alert('Failed to delete menu item: ' + result.message);
        }
      } else {
        alert('Cannot delete: item has no database ID');
      }
    } catch (e) {
      alert('Error connecting to database: ' + e.message);
    }
  }
}

function handleImageSelect(event){
  const file = event.target.files[0];
  if(file){
    if(file.type.startsWith('image/')){
      selectedImageFile = file;
      document.getElementById('imageFileName').textContent = 'Selected: ' + file.name;
    } else {
      alert('Please select a valid image file');
      event.target.value = '';
      selectedImageFile = null;
      document.getElementById('imageFileName').textContent = '';
    }
  }
}

// Toggle size pricing visibility
function toggleSizePricing(){
  const checkbox = document.getElementById('hasSizes');
  const container = document.getElementById('sizePrices');
  if(checkbox && container){
    container.style.display = checkbox.checked ? 'block' : 'none';
  }
}

// Toggle flavor options visibility
function toggleFlavorOptions(){
  const checkbox = document.getElementById('hasFlavors');
  const container = document.getElementById('flavorOptions');
  if(checkbox && container){
    container.style.display = checkbox.checked ? 'block' : 'none';
  }
}

// Initialize toggle event listeners when DOM is ready
document.addEventListener('DOMContentLoaded', function(){
  const sizeCheckbox = document.getElementById('hasSizes');
  const flavorCheckbox = document.getElementById('hasFlavors');
  
  if(sizeCheckbox){
    sizeCheckbox.addEventListener('change', toggleSizePricing);
  }
  if(flavorCheckbox){
    flavorCheckbox.addEventListener('change', toggleFlavorOptions);
  }
});

// CART
function addToCart(i){
  const item = menu[i];
  const exist = cart.find(x=>x.name===item.name);

  if(exist) exist.qty++;
  else cart.push({...item,qty:1});

  saveCartToStorage();
  renderCart();
}

function getMonthlyData() {
  const monthlyStats = {};
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  
  // Initialize all months with 0 values
  months.forEach((month, index) => {
    monthlyStats[month] = { earnings: 0, customers: 0, index: index + 1 };
  });
  
  let filteredOrders = orderHistory;
  
  // Filter orders based on creator chain (admin + their staff share dashboard data)
  if (currentUser) {
    const creatorChain = getMyCreatorChain();
    const chainUsernames = creatorChain.map(u => u.username);
    filteredOrders = orderHistory.filter(o => 
      chainUsernames.includes(o.staffUsername) || 
      chainUsernames.includes(o.createdBy || o.staffUsername)
    );
  }
  
  // Process each order
  filteredOrders.forEach(order => {
    const orderDate = order.timestamp ? new Date(order.timestamp) : (order.date ? new Date(order.date) : null);
    if (!orderDate || isNaN(orderDate.getTime())) return;

    const month = months[orderDate.getMonth()];
    if (!monthlyStats[month]) return;

    const totalValue = Number(order.total || 0);
    const customerCount = Number(order.partySize || order.party_size || 0) || 1;
    const isPaid = order.paid === true || String(order.orderStatus || order.status || '').toLowerCase() === 'paid';

    if (isPaid) {
      monthlyStats[month].earnings += totalValue;
      monthlyStats[month].customers += customerCount;
    }
  });
  
  return monthlyStats;
}

async function loadMonthlyStatsFromAPI(year = new Date().getFullYear()) {
  try {
    const response = await fetch(`${API_BASE}/dashboard/monthly?year=${year}`);
    if (!response.ok) {
      console.warn('Monthly stats API returned non-OK status:', response.status);
      return null;
    }
    const data = await response.json();
    if (data.success && Array.isArray(data.monthly)) {
      return data.monthly.reduce((stats, monthData) => {
        const monthName = monthData.month_name || monthData.month || 'Unknown';
        stats[monthName] = {
          earnings: Number(monthData.earnings || 0),
          customers: Number(monthData.customers || 0),
          index: Number(monthData.month_num || 0)
        };
        return stats;
      }, {});
    }
  } catch (error) {
    console.warn('Failed to load monthly dashboard stats from API:', error);
  }
  return null;
}

function renderMonthlyIncomeTracker(apiMonthlyStats = null) {
  const monthlyStats = apiMonthlyStats || getMonthlyData();
  const chart = document.getElementById('monthlyChart');
  const stats = document.getElementById('monthlyStats');
  
  if (!chart || !stats) return;
  
  // Ensure full month list exists even with API stats
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  months.forEach((month, index) => {
    if (!monthlyStats[month]) {
      monthlyStats[month] = { earnings: 0, customers: 0, index: index + 1 };
    }
  });
  
  chart.innerHTML = '';
  stats.innerHTML = '';
  
  // Find max values for scaling
  const earnings = Object.values(monthlyStats).map(m => m.earnings);
  const customers = Object.values(monthlyStats).map(m => m.customers);
  const maxEarnings = Math.max(...earnings, 1);
  const maxCustomers = Math.max(...customers, 1);
  
  // Find month with highest earnings and customers
  let topEarningMonth = { name: 'N/A', earnings: 0 };
  let topCustomerMonth = { name: 'N/A', customers: 0 };
  
  Object.entries(monthlyStats).forEach(([month, data]) => {
    if (data.earnings > topEarningMonth.earnings) {
      topEarningMonth = { name: month, earnings: data.earnings };
    }
    if (data.customers > topCustomerMonth.customers) {
      topCustomerMonth = { name: month, customers: data.customers };
    }
  });
  
  // Render chart bars for all months
  Object.entries(monthlyStats).forEach(([month, data]) => {
    const earningsHeight = (data.earnings / maxEarnings) * 100;
    const customersHeight = (data.customers / maxCustomers) * 100;
    
    const barContainer = document.createElement('div');
    barContainer.style.cssText = 'display:flex;flex-direction:column;align-items:center;flex:1;justify-content:flex-end;height:100%;';
    
    const earningsBar = document.createElement('div');
    earningsBar.style.cssText = `width:40%;background:#27ae60;border-radius:4px 4px 0 0;height:${earningsHeight}%;position:relative;`;
    earningsBar.title = `Earnings: ₱${data.earnings.toLocaleString()}`;
    
    const customersBar = document.createElement('div');
    customersBar.style.cssText = `width:40%;background:#3498db;border-radius:4px 4px 0 0;height:${customersHeight}%;margin-left:5px;position:relative;`;
    customersBar.title = `Customers: ${data.customers}`;
    
    const barsDiv = document.createElement('div');
    barsDiv.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;height:100%;width:100%;';
    barsDiv.appendChild(earningsBar);
    barsDiv.appendChild(customersBar);
    
    const monthLabel = document.createElement('div');
    monthLabel.style.cssText = 'font-size:0.75em;text-align:center;margin-top:5px;color:#7f8c8d;white-space:nowrap;';
    monthLabel.textContent = month.substring(0, 3);
    
    barContainer.appendChild(barsDiv);
    barContainer.appendChild(monthLabel);
    chart.appendChild(barContainer);
  });
  
  // Render statistics
  const totalEarnings = earnings.reduce((a, b) => a + b, 0);
  const totalCustomers = customers.reduce((a, b) => a + b, 0);
  
  stats.innerHTML = `
    <div style="background:#e8f5e9;padding:15px;border-radius:8px;border-left:4px solid #27ae60;">
      <div style="font-size:0.9em;color:#7f8c8d;margin-bottom:5px;">Total Annual Earnings</div>
      <div style="font-size:1.8em;font-weight:bold;color:#27ae60;">₱${totalEarnings.toLocaleString()}</div>
    </div>
    <div style="background:#e3f2fd;padding:15px;border-radius:8px;border-left:4px solid #3498db;">
      <div style="font-size:0.9em;color:#7f8c8d;margin-bottom:5px;">Total Annual Customers</div>
      <div style="font-size:1.8em;font-weight:bold;color:#3498db;">${totalCustomers.toLocaleString()}</div>
    </div>
    <div style="background:#fff3e0;padding:15px;border-radius:8px;border-left:4px solid #f39c12;">
      <div style="font-size:0.9em;color:#7f8c8d;margin-bottom:5px;">Highest Earning Month</div>
      <div style="font-size:1.8em;font-weight:bold;color:#f39c12;">${topEarningMonth.name}</div>
      <div style="font-size:0.9em;color:#e67e22;margin-top:5px;">₱${topEarningMonth.earnings.toLocaleString()}</div>
    </div>
    <div style="background:#fce4ec;padding:15px;border-radius:8px;border-left:4px solid #e91e63;">
      <div style="font-size:0.9em;color:#7f8c8d;margin-bottom:5px;">Busiest Month</div>
      <div style="font-size:1.8em;font-weight:bold;color:#e91e63;">${topCustomerMonth.name}</div>
      <div style="font-size:0.9em;color:#c2185b;margin-top:5px;">${topCustomerMonth.customers.toLocaleString()} customers</div>
    </div>
    <div style="grid-column:1/-1;margin-top:15px;display:flex;gap:20px;justify-content:center;flex-wrap:wrap;padding-top:15px;border-top:1px solid #ddd;">
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="width:15px;height:15px;background:#27ae60;border-radius:3px;"></div>
        <span style="font-size:0.9em;color:#7f8c8d;">Earnings</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="width:15px;height:15px;background:#3498db;border-radius:3px;"></div>
        <span style="font-size:0.9em;color:#7f8c8d;">Customers</span>
      </div>
    </div>
  `;
}

function recordOrder(order){
  orderHistory.push(order);
  window.orderHistory = orderHistory;
  saveOrderHistoryToStorage();
  updateDashboard();
}

function renderHistory(filteredOrders = orderHistory){
  const list = document.getElementById('historyList');
  list.innerHTML = '';

  if(filteredOrders.length===0){
    list.innerHTML = '<p>No customer activity yet.</p>';
    return;
  }

  // Sort by timestamp descending (newest first), then take last 8
  const sorted = [...filteredOrders].sort((a, b) => {
    if (!a.timestamp || !b.timestamp) return 0;
    return new Date(b.timestamp) - new Date(a.timestamp);
  });
  
  const recent = sorted.slice(0, 8); // Take first 8 from sorted (which are the newest)
  recent.forEach(order => {
    const items = Array.isArray(order.items)
      ? order.items
      : (typeof order.items === 'string' ? order.items.split(', ') : []);
    const itemText = items.map(i => {
      if (typeof i === 'string') return i;
      const qty = i.qty || i.quantity || 1;
      const name = i.name || i.item_name || 'Unknown item';
      return `${name} x${qty}`;
    }).join(', ');

    const div = document.createElement('div');
    div.className = 'history-item';
    div.innerHTML = `
      <h4>${order.receiptId || order.customerName} - ${order.status}</h4>
      <p><strong>Receipt ID:</strong> ${order.receiptId || 'N/A'}</p>
      <p><strong>Party size:</strong> ${order.partySize || 'N/A'}</p>
      <p><strong>Date & Time:</strong> ${order.date || 'N/A'} ${order.time || 'N/A'}</p>
      <p><strong>Total:</strong> ₱${order.total}</p>
      <p><strong>Items:</strong> ${itemText}</p>
    `;
    list.appendChild(div);
  });
}

function openFullHistoryModal() {
  try {
    const modal = document.getElementById('fullHistoryModal');
    if (!modal) {
      console.error('fullHistoryModal element not found');
      return;
    }
    modal.style.display = 'flex';
    
    // Reset search
    const searchInput = document.getElementById('historySearchInput');
    if (searchInput) {
      searchInput.value = '';
    }
    
    // Render all history
    renderFullHistory(orderHistory);
  } catch (error) {
    console.error('Error opening history modal:', error);
  }
}

function closeFullHistoryModal() {
  const modal = document.getElementById('fullHistoryModal');
  modal.style.display = 'none';
}

function renderFullHistory(ordersToShow = orderHistory) {
  try {
    const historyContainer = document.getElementById('fullHistoryList');
    if (!historyContainer) {
      console.error('fullHistoryList element not found');
      return;
    }
    historyContainer.innerHTML = '';
    
    // Show every order record in full history, without creator-chain filtering
    const filteredOrders = ordersToShow || [];
    
    if(filteredOrders.length === 0) {
      historyContainer.innerHTML = '<div style="text-align:center;color:#7f8c8d;padding:20px;">No records found</div>';
      const countEl = document.getElementById('filteredHistoryCount');
      if (countEl) countEl.textContent = '0';
      return;
    }

    // Sort by date descending (newest first)
    const sorted = [...filteredOrders].sort((a, b) => {
      if (!a.timestamp || !b.timestamp) return 0;
      return new Date(b.timestamp) - new Date(a.timestamp);
    });

    // Update counts
    const totalEl = document.getElementById('totalHistoryCount');
    const filteredEl = document.getElementById('filteredHistoryCount');
    if (totalEl) totalEl.textContent = orderHistory.length;
    if (filteredEl) filteredEl.textContent = sorted.length;

    sorted.forEach((order, index) => {
      const row = document.createElement('div');
      row.style.cssText = `padding:12px;border-bottom:1px solid #ecf0f1;${index % 2 === 0 ? 'background:#f9f9f9;' : 'background:#fff;'}border-radius:6px;margin-bottom:8px;`;
      
      const statusColor = {
        'Paid': '#27ae60',
        'Waiting': '#f39c12',
        'Canceled': '#e74c3c',
        'Seated': '#3498db',
        'Seated from Queue': '#9b59b6'
      }[order.status] || '#7f8c8d';

      const itemList = Array.isArray(order.items)
        ? order.items
        : (typeof order.items === 'string' ? order.items.split(', ').map(name => ({ name })) : []);
      const itemText = itemList.map(i => {
        const name = i.name || i.item_name || 'Unknown item';
        const qty = i.qty || i.quantity || 1;
        return `${name} x${qty}`;
      }).join(', ');
      
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:start;gap:10px;">
          <div style="flex:1;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
              <strong style="color:#2c3e50;font-size:1em;">${order.receiptId || 'N/A'}</strong>
              <span style="background:${statusColor};color:white;padding:2px 8px;border-radius:4px;font-size:0.75em;font-weight:600;">${order.status}</span>
            </div>
            <div style="color:#7f8c8d;font-size:0.9em;line-height:1.6;">
              <p style="margin:0 0 5px 0;">Party: <strong>${order.partySize || 'N/A'}</strong> | Total: <strong style="color:#27ae60;">₱${order.total}</strong></p>
              <p style="margin:0 0 5px 0;">Date/Time: ${order.date || 'N/A'} ${order.time || 'N/A'}</p>
              <p style="margin:0;">Items: ${itemText}</p>
            </div>
          </div>
        </div>
      `;
      historyContainer.appendChild(row);
    });
  } catch (error) {
    console.error('Error rendering full history:', error);
    const historyContainer = document.getElementById('fullHistoryList');
    if (historyContainer) {
      historyContainer.innerHTML = '<div style="text-align:center;color:#e74c3c;padding:20px;">Error loading history</div>';
    }
  }
}

function searchHistory() {
  try {
    const searchInput = document.getElementById('historySearchInput');
    if (!searchInput) {
      console.error('historySearchInput element not found');
      return;
    }
    
    const searchTerm = searchInput.value.toLowerCase().trim();
    
    if(searchTerm === '') {
      renderFullHistory(orderHistory);
      return;
    }
    
    // Filter orders by receipt ID
    const filtered = orderHistory.filter(order => {
      const receiptId = (order.receiptId || '').toLowerCase();
      return receiptId.includes(searchTerm);
    });
    
    renderFullHistory(filtered);
  } catch (error) {
    console.error('Error searching history:', error);
  }
}

async function updateDashboard(){
  // Try API first for stats
  try {
    const response = await fetch(`${API_BASE}/dashboard/stats`);
    if (!response.ok) {
      console.warn('Dashboard stats API returned non-OK status:', response.status);
      throw new Error('Dashboard stats request failed');
    }
    const data = await response.json();
    if (data.success && data.stats) {
      document.getElementById('dashboardEarnings').textContent = data.stats.todayEarnings;
      document.getElementById('dashboardCustomers').textContent = data.stats.totalCustomers;
      document.getElementById('dashboardOrders').textContent = data.stats.ordersServed;
      document.getElementById('dashboardTables').textContent = `${data.stats.occupiedTables} / ${data.stats.availableTables} available`;
      
      // Load orders for history
      const ordersResponse = await fetch(`${API_BASE}/orders`);
      if (!ordersResponse.ok) {
        console.warn('Orders API returned non-OK status:', ordersResponse.status);
      } else {
        const ordersData = await ordersResponse.json();
        if (ordersData.success) {
          orderHistory = (ordersData.orders || []).map(order => {
            let items = [];
            if (Array.isArray(order.items)) {
              items = order.items;
            } else if (typeof order.items === 'string') {
              try {
                items = JSON.parse(order.items || '[]');
              } catch (parseError) {
                items = [];
              }
            }

            const createdAt = order.created_at || order.createdAt || null;
            const createdAtString = createdAt ? String(createdAt) : null;
            const dateTimeParts = createdAtString ? createdAtString.split(' ') : [];
            const timestamp = createdAtString ? new Date(createdAtString).getTime() : null;
            const paidStatus = (order.order_status || order.orderStatus || order.status || '').toLowerCase() === 'paid';
            const totalValue = Number(order.total || 0);
            const partySizeValue = Number(order.party_size || order.partySize || 0) || 0;

            return {
              ...order,
              tableId: order.table_id || order.tableId || null,
              receiptId: order.receipt_id || order.receiptId || null,
              partySize: partySizeValue,
              customerName: order.customer_name || order.customerName || null,
              paymentMethod: order.payment_method || order.paymentMethod || null,
              orderStatus: order.order_status || order.orderStatus || order.status || null,
              status: order.order_status || order.orderStatus || order.status || null,
              createdAt: createdAtString,
              timestamp,
              date: order.date || dateTimeParts[0] || null,
              time: order.time || dateTimeParts[1] || null,
              paidAt: order.paid_at || order.paidAt || null,
              paid: paidStatus,
              items,
              total: totalValue
            };
          });
        window.orderHistory = orderHistory;
        }
      }

      const monthlyData = await loadMonthlyStatsFromAPI();
      renderHistory(orderHistory);
      renderMonthlyIncomeTracker(monthlyData);
      return;
    }
  } catch (e) {
    console.warn('API unavailable, using localStorage');
  }

  // Fallback to localStorage calculation
  let filteredOrders = orderHistory;
  let todayEarnings = 0;
  const today = new Date();

  if (currentUser) {
    const creatorChain = getMyCreatorChain();
    const chainUsernames = creatorChain.map(u => u.username);
    filteredOrders = orderHistory.filter(o => 
      chainUsernames.includes(o.staffUsername) || 
      chainUsernames.includes(o.createdBy || o.staffUsername)
    );
  }

  filteredOrders.forEach(order => {
    const orderDate = order.timestamp ? new Date(order.timestamp) : (order.date ? new Date(order.date) : null);
    const isToday = orderDate ? orderDate.toDateString() === today.toDateString() : false;
    const isPaid = order.paid === true || String(order.orderStatus || order.status || '').toLowerCase() === 'paid';
    if (isPaid && isToday) {
      todayEarnings += Number(order.total || 0);
    }
  });

  const servedOrders = filteredOrders.filter(o => {
    const isPaid = String(o.orderStatus || o.status || '').toLowerCase() === 'paid';
    return isPaid;
  }).length;
  const occupied = tables.filter(t => t.occupied).length;
  const available = tables.length - occupied;

  document.getElementById('dashboardEarnings').textContent = todayEarnings;
  document.getElementById('dashboardCustomers').textContent = filteredOrders.length;
  document.getElementById('dashboardOrders').textContent = servedOrders;
  document.getElementById('dashboardTables').textContent = `${occupied} / ${available} available`;

  renderHistory(filteredOrders);
  renderMonthlyIncomeTracker();
}

function renderCart(){
  const c = document.getElementById('cartItems');
  c.innerHTML='';
  let total=0;
  let itemCount = 0;

  cart.forEach((item,i)=>{
    total+=item.price*item.qty;
    itemCount += item.qty;

    // Build variant display
    let variantInfo = '';
    if(item.size) variantInfo += ` <span style="background:#3498db;color:white;padding:2px 6px;border-radius:4px;font-size:0.7em;">${item.size.toUpperCase()}</span>`;
    if(item.flavor) variantInfo += ` <span style="background:#9b59b6;color:white;padding:2px 6px;border-radius:4px;font-size:0.7em;">${item.flavor}</span>`;

    c.innerHTML+=`
    <div class="cart-item">
      <div>
        <strong>${item.name}</strong>${variantInfo}<br>
        <span style="color:#7f8c8d;font-size:0.85em;">₱${item.price} x ${item.qty}</span>
      </div>
      <div>
        <button onclick="changeQty(${i},-1)">-</button>
        <button onclick="changeQty(${i},1)">+</button>
      </div>
    </div>`;
  });

  document.getElementById('total').textContent=total;
  document.getElementById('cartCount').textContent = itemCount + ' items';
}

function changeQty(i,val){
  cart[i].qty+=val;
  if(cart[i].qty<=0) cart.splice(i,1);
  saveCartToStorage();
  renderCart();
}

function renderAvailableTablesInCart() {
  const container = document.getElementById('availableTablesCart');
  container.innerHTML = '';
  
  const availableTables = tables.filter(t => !t.occupied);
  
  if(availableTables.length === 0) {
    container.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#e74c3c;font-size:0.9em;padding:10px;">All tables occupied</div>';
    return;
  }
  
  availableTables.forEach(table => {
    const btn = document.createElement('button');
    btn.style.cssText = `padding:10px;border:2px solid #bdc3c7;background:#fff;border-radius:6px;cursor:pointer;font-weight:600;transition:all .2s;color:#2c3e50;`;
    btn.textContent = `T${table.id}`;
    btn.className = 'cart-table-btn';
    
    if(selectedTableForOrder && selectedTableForOrder.id === table.id) {
      btn.style.background = '#27ae60';
      btn.style.color = '#fff';
      btn.style.borderColor = '#229954';
    }
    
    btn.onmouseover = () => {
      if(!selectedTableForOrder || selectedTableForOrder.id !== table.id) {
        btn.style.background = '#ecf0f1';
      }
    };
    btn.onmouseout = () => {
      if(!selectedTableForOrder || selectedTableForOrder.id !== table.id) {
        btn.style.background = '#fff';
      }
    };
    
    btn.onclick = () => selectTableForOrder(table);
    container.appendChild(btn);
  });
}

function selectTableForOrder(table) {
  selectedTableForOrder = table;
  renderAvailableTablesInCart();
  
  const display = document.getElementById('selectedTableDisplay');
  if(table) {
    display.textContent = `✓ Table ${table.id} selected`;
    display.style.color = '#27ae60';
  } else {
    display.textContent = '';
  }
}

function clearSelectedTable() {
  selectedTableForOrder = null;
  renderAvailableTablesInCart();
  const display = document.getElementById('selectedTableDisplay');
  display.textContent = '';
}

// TABLE SYSTEM
let tableGrid = null;
let tables = [];

function initializeTables() {
  tableGrid = document.getElementById('tableGrid');
  tableGrid.innerHTML = '';
  tables = [];
  
  for(let i=1;i<=12;i++){
    const table = {id:i, occupied:false};
    tables.push(table);

    const div = document.createElement('div');
    div.className='table available';
    div.textContent='Table '+i;

    div.onclick=async ()=>{
      // Only allow removing customers from occupied tables
      // Cannot add customers by clicking available tables
      if(table.occupied){
        await handleTableLeave(table);
      }
    };

    table.element = div;
    tableGrid.appendChild(div);
  }
}

async function updateTables(){
  // Try API first to get table status from database
  try {
    const response = await fetch('http://localhost:5000/api/tables');
    const data = await response.json();
    if (data.success && data.tables) {
      // Update local tables array with API data
      tables.forEach(t => {
        const apiTable = data.tables.find(at => at.table_id === t.id);
        if (apiTable) {
          t.occupied = apiTable.is_occupied || apiTable.status === 'Occupied';
          if (t.occupied) {
            // Preserve a locally assigned receipt when present, otherwise mark occupied.
            t.customerName = t.customerName || 'Occupied';
          } else {
            t.customerName = '';
            t.partySize = 0;
          }
        }
      });
    }
  } catch (e) {
    console.warn('API unavailable, using localStorage');
  }

  // Update UI
  tables.forEach(t=>{
    t.element.className='table '+(t.occupied?'occupied':'available');
    if(t.occupied){
      const name = t.customerName ? t.customerName : 'Occupied';
      const size = t.partySize ? ` (${t.partySize})` : '';
      t.element.textContent = `Table ${t.id}\n${name}${size}`;
    } else {
      t.element.textContent = 'Table '+t.id;
    }
  });
  
  // Update available tables in cart
  renderAvailableTablesInCart();
}

function handleTableSeat(table){
  // Auto-generate receipt ID instead of asking for customer name
  const receiptId = generateReceiptId();
  const sizeInput = prompt('Party size (default: 1)', '1');
  const size = sizeInput ? parseInt(sizeInput) : 1;
  if(!size || size < 1) return;

  table.occupied = true;
  table.customerName = receiptId;
  table.partySize = size;
  saveTablesToStorage();
  updateTables();
  
  // Navigate to POS to add orders for this table
  showPage('orders');
  alert(`Table ${table.id} assigned with Receipt: ${receiptId}\nParty size: ${size}\n\nNow add items to this table's order in POS.`);
}

async function handleTableLeave(table){
  // Search for orders with matching tableId or matching receipt ID
  let order = orderHistory.slice().reverse().find(o => 
    ((o.tableId == table.id || o.table_id == table.id) || 
     (o.receiptId && o.receiptId === table.customerName)) && !o.paid
  );
  
  // If not found in localStorage, try to fetch from database
  if (!order) {
    try {
      const response = await fetch(`${API_BASE}/orders`);
      const data = await response.json();
      if (data.success && data.orders) {
        const dbOrder = data.orders.find(o => 
          ((o.table_id == table.id) || 
           (o.receipt_id && o.receipt_id === table.customerName)) && 
          o.status !== 'Paid'
        );
        if (dbOrder) {
          const rawItems = Array.isArray(dbOrder.items)
            ? dbOrder.items
            : (dbOrder.items ? dbOrder.items.split(', ') : []);
          const normalizedItems = rawItems.map(item => {
            if (typeof item === 'string') {
              const parts = item.split(' x');
              return {
                name: parts[0],
                qty: parseInt(parts[1]) || 1,
                price: dbOrder.total / (rawItems.length || 1)
              };
            }
            return {
              item_id: item.item_id,
              name: item.item_name || item.name,
              qty: item.quantity || item.qty || 1,
              price: item.unit_price || item.price || 0,
              size: item.size,
              flavor: item.flavor,
              subtotal: item.subtotal
            };
          });

          order = {
            order_id: dbOrder.order_id,
            receiptId: dbOrder.receipt_id,
            tableId: dbOrder.table_id,
            partySize: dbOrder.party_size,
            total: dbOrder.total,
            subtotal: dbOrder.subtotal,
            status: dbOrder.status,
            paid: dbOrder.status === 'Paid',
            items: normalizedItems,
            date: dbOrder.order_date,
            time: dbOrder.order_time,
            timestamp: dbOrder.timestamp
          };
          orderHistory.push(order);
          saveOrderHistoryToStorage();
        }
      }
    } catch (e) {
      console.warn('Failed to fetch order from database:', e.message);
    }
  }
  
  const receiptId = (order && order.receiptId) || table.customerName || 'N/A';
  let receipt = `Table ${table.id} - Receipt: ${receiptId}\n`;
  receipt += `Party size: ${table.partySize || 1}\n`;

  if(order){
    receipt += `\nReceipt:\n`;
    receipt += order.items.map(i => `${i.name} x${i.qty} = ₱${i.price * i.qty}`).join('\n');
    receipt += `\n\nTotal: ₱${order.total}`;
  } else {
    receipt += '\nNo recorded order found.';
  }

  receipt += '\n\nConfirm payment and free this table?';
  const paid = confirm(receipt);
  if(!paid) return;

  if(order){
    if(!order.paid){
      dailyEarnings += order.total;
      saveEarningsToStorage();
    }
    order.paid = true;
    order.status = 'Paid';
    order.staffUsername = currentUser ? currentUser.username : order.staffUsername;
    saveOrderHistoryToStorage();
    
    // Update order status in database
    if(order.order_id) {
      try {
        const response = await fetch(`${API_BASE}/orders/${order.order_id}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status: 'Paid' })
        });
        const result = await response.json();
        if (result.success) {
          console.log('Order marked as Paid in database');
        } else {
          console.warn('Failed to mark order as Paid in database:', result.message);
        }
      } catch (e) {
        console.warn('Failed to update order status in database:', e.message);
      }
    }
  }

  // Update table in database
  try {
    fetch(`http://localhost:5000/api/tables/${table.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        is_occupied: false,
        current_order_id: null
      })
    });
  } catch (e) {
    console.warn('Failed to update table in database:', e.message);
  }

  table.occupied = false;
  table.customerName = '';
  table.partySize = 0;
  saveTablesToStorage();
  updateTables();
  updateDashboard();
  assignQueue();
}

// QUEUE
function renderQueue(){
  const q = document.getElementById('queueList');
  q.innerHTML='';

  if(queue.length === 0) {
    q.innerHTML = '<div style="text-align:center;color:#7f8c8d;padding:20px;">Queue is empty</div>';
    return;
  }

  queue.forEach((order,i)=>{
    const queueItem = document.createElement('div');
    queueItem.className = 'queue-item';
    
    const infoDiv = document.createElement('div');
    infoDiv.className = 'queue-item-info';
    
    const receiptDiv = document.createElement('div');
    receiptDiv.className = 'queue-item-receipt';
    receiptDiv.textContent = `Receipt ${order.receiptId}`;
    
    const detailsDiv = document.createElement('div');
    detailsDiv.className = 'queue-item-details';
    detailsDiv.textContent = `Party: ${order.partySize} | Total: ₱${order.total}`;
    
    infoDiv.appendChild(receiptDiv);
    infoDiv.appendChild(detailsDiv);
    
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'queue-item-actions';
    
    const assignBtn = document.createElement('button');
    assignBtn.className = 'queue-action-btn queue-btn-assign';
    assignBtn.textContent = 'Assign to Table';
    assignBtn.onclick = () => showTableSelectionModal(order, i);
    
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'queue-action-btn queue-btn-cancel';
    cancelBtn.textContent = 'Cancel Order';
    cancelBtn.onclick = () => cancelQueueOrder(i);
    
    actionsDiv.appendChild(assignBtn);
    actionsDiv.appendChild(cancelBtn);
    
    queueItem.appendChild(infoDiv);
    queueItem.appendChild(actionsDiv);
    q.appendChild(queueItem);
  });
}

function showTableSelectionModal(order, queueIndex) {
  const modal = document.getElementById('tableSelectionModal');
  const customerInfo = document.getElementById('customerInfoText');
  const availableTablesGrid = document.getElementById('availableTablesGrid');
  
  customerInfo.textContent = `Receipt: ${order.receiptId} | Party Size: ${order.partySize} | Total: ₱${order.total}`;
  
  availableTablesGrid.innerHTML = '';
  
  const availableTables = tables.filter(t => !t.occupied);
  
  if(availableTables.length === 0) {
    availableTablesGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#e74c3c;padding:20px;">No available tables</div>';
  } else {
    availableTables.forEach(table => {
      const tableBtn = document.createElement('button');
      tableBtn.className = 'table-select-btn';
      tableBtn.style.cssText = 'padding:12px;background:#27ae60;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:600;transition:all .2s;';
      tableBtn.textContent = `Table ${table.id}`;
      tableBtn.onmouseover = () => { tableBtn.style.background = '#229954'; tableBtn.style.transform = 'scale(1.05)'; };
      tableBtn.onmouseout = () => { tableBtn.style.background = '#27ae60'; tableBtn.style.transform = 'scale(1)'; };
      tableBtn.onclick = () => moveQueueToTable(order, queueIndex, table);
      availableTablesGrid.appendChild(tableBtn);
    });
  }
  
  modal.style.display = 'flex';
}

function closeTableSelectionModal() {
  const modal = document.getElementById('tableSelectionModal');
  modal.style.display = 'none';
}

// Close modal when clicking outside of it
window.onclick = function(event) {
  const modal = document.getElementById('tableSelectionModal');
  const earningsModal = document.getElementById('earningsByDateModal');
  if(event.target === modal) {
    closeTableSelectionModal();
  }
  if(event.target === earningsModal) {
    closeEarningsByDatePanel();
  }
}

function openEarningsByDatePanel() {
  const modal = document.getElementById('earningsByDateModal');
  modal.style.display = 'flex';
  renderEarningsByDateChart();
}

function closeEarningsByDatePanel() {
  const modal = document.getElementById('earningsByDateModal');
  modal.style.display = 'none';
}

async function renderEarningsByDateChart() {
  let earningsByDate = {};
  
  // Try to fetch from API first
  try {
    const response = await fetch(`${API_BASE}/dashboard/earnings-by-date`);
    if (response.ok) {
      const data = await response.json();
      if (data.success && Array.isArray(data.earnings)) {
        // Convert API data to earningsByDate format
        data.earnings.forEach(item => {
          if (item.order_date) {
            earningsByDate[item.order_date] = item.daily_earnings;
          }
        });
      }
    }
  } catch (e) {
    console.warn('Failed to fetch earnings from API, falling back to local data:', e);
    
    // Fallback to local orderHistory if API fails
    let filteredOrders = orderHistory;
    
    // Filter orders based on creator chain
    if (currentUser) {
      const creatorChain = getMyCreatorChain();
      const chainUsernames = creatorChain.map(u => u.username);
      filteredOrders = orderHistory.filter(o => 
        chainUsernames.includes(o.staffUsername) || 
        chainUsernames.includes(o.createdBy || o.staffUsername)
      );
    }
    
    // Group orders by date and calculate earnings
    filteredOrders.forEach(order => {
      if (order.paid && order.date) {
        if (!earningsByDate[order.date]) {
          earningsByDate[order.date] = 0;
        }
        earningsByDate[order.date] += order.total;
      }
    });
  }
  
  // Sort dates
  const sortedDates = Object.keys(earningsByDate).sort();
  
  // Find top earning day
  let topEarningDate = 'No data';
  let topEarningAmount = 0;
  
  Object.keys(earningsByDate).forEach(date => {
    if (earningsByDate[date] > topEarningAmount) {
      topEarningAmount = earningsByDate[date];
      topEarningDate = date;
    }
  });
  
  // Update top earning day display
  const topEarningDisplay = document.getElementById('topEarningDay');
  if (topEarningAmount > 0) {
    topEarningDisplay.textContent = `${topEarningDate} - ₱${topEarningAmount.toLocaleString()}`;
  } else {
    topEarningDisplay.textContent = 'No earnings yet';
  }
  
  // Render chart
  const chartContainer = document.getElementById('earningsByDateChart');
  chartContainer.innerHTML = '';
  
  if (sortedDates.length === 0) {
    chartContainer.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#7f8c8d;padding:20px;">No earnings data available</div>';
  } else {
    // Find max earnings for scaling
    const maxEarnings = Math.max(...sortedDates.map(d => earningsByDate[d]));
    
    // Create bars for each date
    sortedDates.forEach(date => {
      const earnings = earningsByDate[date];
      const percentage = (earnings / maxEarnings) * 100;
      
      const barContainer = document.createElement('div');
      barContainer.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:5px;flex:1;';
      
      const bar = document.createElement('div');
      bar.style.cssText = `width:100%;background:linear-gradient(180deg,#e74c3c 0%,#c0392b 100%);border-radius:4px;height:${percentage}%;transition:all .2s;min-height:5px;cursor:pointer;`;
      bar.title = `${date}: ₱${earnings.toLocaleString()}`;
      bar.onmouseover = () => {
        bar.style.background = 'linear-gradient(180deg,#ff6347 0%,#e74c3c 100%)';
        bar.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
      };
      bar.onmouseout = () => {
        bar.style.background = 'linear-gradient(180deg,#e74c3c 0%,#c0392b 100%)';
        bar.style.boxShadow = 'none';
      };
      
      const label = document.createElement('div');
      label.style.cssText = 'font-size:0.75em;color:#7f8c8d;text-align:center;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      label.textContent = date;
      
      const amount = document.createElement('div');
      amount.style.cssText = 'font-size:0.7em;color:#e74c3c;font-weight:600;';
      amount.textContent = `₱${earnings.toLocaleString()}`;
      
      barContainer.appendChild(bar);
      barContainer.appendChild(amount);
      barContainer.appendChild(label);
      chartContainer.appendChild(barContainer);
    });
  }
  
  // Render daily breakdown table
  const tableContainer = document.getElementById('earningsByDateTable');
  tableContainer.innerHTML = '';
  
  if (sortedDates.length === 0) {
    tableContainer.innerHTML = '<div style="text-align:center;color:#7f8c8d;padding:20px;">No earnings data available</div>';
  } else {
    sortedDates.forEach((date, index) => {
      const earnings = earningsByDate[date];
      const row = document.createElement('div');
      row.style.cssText = `display:flex;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #ecf0f1;${index % 2 === 0 ? 'background:#f9f9f9;' : ''}`;
      
      const dateSpan = document.createElement('span');
      dateSpan.style.cssText = 'color:#2c3e50;font-weight:600;';
      dateSpan.textContent = date;
      
      const amountSpan = document.createElement('span');
      amountSpan.style.cssText = 'color:#e74c3c;font-weight:700;font-size:1.05em;';
      amountSpan.textContent = `₱${earnings.toLocaleString()}`;
      
      row.appendChild(dateSpan);
      row.appendChild(amountSpan);
      tableContainer.appendChild(row);
    });
  }
}

function moveQueueToTable(order, queueIndex, table) {
  if(table.occupied) {
    alert('Table is now occupied. Please select another table.');
    return;
  }
  
  // Update table in database first
  try {
    fetch(`http://localhost:5000/api/tables/${table.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        is_occupied: true,
        current_order_id: null
      })
    });
  } catch (e) {
    console.warn('Failed to update table in database:', e.message);
  }
  
  // Assign customer to table
  table.occupied = true;
  table.customerName = order.receiptId;
  table.partySize = order.partySize;
  
  // Update order status
  order.status = 'Seated from Queue';
  order.tableId = table.id;
  
  // Remove from queue
  queue.splice(queueIndex, 1);
  
  // Save changes
  saveQueueToStorage();
  saveTablesToStorage();
  saveOrderHistoryToStorage();
  
  // Update UI
  updateTables();
  renderQueue();
  updateDashboard();
  closeTableSelectionModal();
  
  alert(`Customer from Receipt ${order.receiptId} assigned to Table ${table.id}`);
}

function cancelQueueOrder(queueIndex) {
  const order = queue[queueIndex];
  const confirmed = confirm(`Cancel order for Receipt ${order.receiptId} (Party: ${order.partySize})?\n\nThis will remove them from the queue.`);
  
  if(!confirmed) return;
  
  // Remove from queue
  queue.splice(queueIndex, 1);
  
  // Update order status to canceled
  order.status = 'Canceled';
  order.paid = true;
  
  // Save changes
  saveQueueToStorage();
  saveOrderHistoryToStorage();
  
  // Update UI
  renderQueue();
  updateDashboard();
  
  alert(`Order ${order.receiptId} has been canceled and customer removed from queue.`);
}

function assignQueue(){
  if(queue.length===0) return;

  let availableTable = tables.find(t=>!t.occupied);
  if(!availableTable) return;

  const next = queue.shift();
  availableTable.occupied = true;
  availableTable.customerName = next.customerName;
  availableTable.partySize = next.partySize;
  next.status = 'Seated from Queue';
  next.tableId = availableTable.id;

  saveQueueToStorage();
  saveTablesToStorage();
  saveOrderHistoryToStorage();
  updateTables();
  renderQueue();
  updateDashboard();

  alert('Queued customer assigned to Table '+availableTable.id);
}

// CHECKOUT LOGIC
async function checkout(){
  if(cart.length===0){ alert('No items'); return; }

  const receiptId = currentReceiptId || createNewReceiptId();
  const partySize = Number(document.getElementById('partySize').value);

  if(!receiptId){ alert('Receipt ID generation failed'); return; }
  if(!partySize || partySize < 1){ alert('Enter party size'); return; }

  let total = cart.reduce((sum,i)=>sum+i.price*i.qty,0);

  const now = new Date();
  const order = {
    customerId: nextCustomerId++,
    receiptId: receiptId,
    partySize,
    items:[...cart],
    total,
    date: now.toLocaleDateString(),
    time: now.toLocaleTimeString(),
    timestamp: now.toISOString(),
    status:'Waiting',
    paid:false,
    staffUsername: currentUser ? currentUser.username : null,
    createdBy: currentUser ? currentUser.username : null,
    tableId: selectedTableForOrder ? selectedTableForOrder.id : null
  };

  saveCustomerIdToStorage();
  createNewReceiptId();

  // Try API first for order creation
  let apiSuccess = false;
  try {
    const orderData = {
      receipt_id: receiptId,
      table_id: selectedTableForOrder ? selectedTableForOrder.id : null,
      party_size: partySize,
      subtotal: total,
      total: total,
      status: 'Seated',
      payment_method: 'cash',
      items: cart.map(item => ({
        item_id: item.item_id || item.id || null,
        name: item.name,
        quantity: item.qty,
        qty: item.qty,
        price: item.price,
        size: item.size,
        flavor: item.flavor
      }))
    };
    
    const response = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(orderData)
    });
    
    const data = await response.json();
    if (data.success) {
      apiSuccess = true;
      order.order_id = data.order_id;
      order.receiptId = data.receipt_id || order.receiptId;
      console.log('Order created via API:', data);
    } else {
      console.warn('Order API returned failure:', data.message);
    }
  } catch (e) {
    console.warn('API order creation failed, using localStorage:', e.message);
  }

  if(queue.length>0){
    let wait = confirm('There are customers waiting. Add this order to queue?');

    if(wait){
      queue.push(order);
      recordOrder(order);
      saveQueueToStorage();
      renderQueue();
      cart=[];
      saveCartToStorage();
      renderCart();
      loadMenu();
      document.getElementById('partySize').value='1';
      return;
    } else {
      alert('Order cancelled');
      cart=[];
      saveCartToStorage();
      renderCart();
      loadMenu();
      createNewReceiptId();
      return;
    }
  }

  // Check if a table was pre-selected in the cart
  if(selectedTableForOrder) {
    if(selectedTableForOrder.occupied) {
      alert(`Table ${selectedTableForOrder.id} is now occupied. Please select another table.`);
      return;
    }
    
    // Update table in database
    try {
      await fetch(`http://localhost:5000/api/tables/${selectedTableForOrder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          is_occupied: true,
          current_order_id: null
        })
      });
    } catch (e) {
      console.warn('Failed to update table in database:', e.message);
    }
    
    selectedTableForOrder.occupied = true;
    selectedTableForOrder.customerName = receiptId;
    selectedTableForOrder.partySize = partySize;
    saveTablesToStorage();
    updateTables();
    alert(`Order assigned to Table ${selectedTableForOrder.id}`);
    order.status = 'Seated';
    order.tableId = selectedTableForOrder.id;
    recordOrder(order);
    clearSelectedTable();
  } else {
    const choice = confirm('No table selected. Click OK to add to waiting queue, or Cancel to select a table first.');
    
    if(choice) {
      queue.push(order);
      recordOrder(order);
      saveQueueToStorage();
      renderQueue();
      alert('Added to waiting queue. Please select a table from the Cart section first.');
    } else {
      alert('Please select a table from the Cart section, then checkout again.');
      return;
    }
  }

  cart=[];
  saveCartToStorage();
  renderCart();
  loadMenu();
  document.getElementById('partySize').value='1';
}

// ============ STAFF MANAGEMENT ============
function initializeStaffManagement() {
  if (currentUser && currentUser.role === 'admin') {
    document.getElementById('staffMenuItem').style.display = 'block';
    document.getElementById('menuMenuItem').style.display = 'block';
    document.getElementById('tablesMenuItem').style.display = 'block';
  } else if (currentUser && currentUser.role === 'staff') {
    // Staff can access tables but not staff management.
    document.getElementById('staffMenuItem').style.display = 'none';
    document.getElementById('menuMenuItem').style.display = 'none';
    document.getElementById('tablesMenuItem').style.display = 'block';
  } else {
    document.getElementById('staffMenuItem').style.display = 'none';
    document.getElementById('menuMenuItem').style.display = 'none';
    document.getElementById('tablesMenuItem').style.display = 'none';
  }

  if (currentUser && currentUser.role === 'admin') {
    renderStaffManagement();
  }
}

// Create staff account
async function createStaffAccount(username, password, creatorAdmin, f_name, l_name) {
  try {
    const result = await StaffAPI.create({ username, password, f_name, l_name });
    return {
      success: result.success,
      message: result.message || 'Staff account creation failed'
    };
  } catch (error) {
    return { success: false, message: error.message || 'Staff creation failed' };
  }
}

// Create admin account
async function createAdminAccount(username, password, f_name, l_name) {
  try {
    const result = await AdminAPI.create({ username, password, f_name, l_name });
    return {
      success: result.success,
      message: result.message || 'Admin account creation failed'
    };
  } catch (error) {
    return { success: false, message: error.message || 'Admin creation failed' };
  }
}

function renderStaffManagement() {
  console.log('renderStaffManagement called');
  console.log('currentUser:', currentUser);

  const staffContent = document.getElementById('staffContent');
  if (!staffContent) {
    console.error('staffContent element not found');
    return;
  }

  staffContent.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-bottom:20px;">
      <div style="background:#fff;padding:20px;border-radius:8px;border:1px solid #ddd;">
        <h3>Create New Staff Account</h3>
        <input type="text" id="staffFirstName" placeholder="First name" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="text" id="staffLastName" placeholder="Last name" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="text" id="staffUsername" placeholder="Staff username" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="password" id="staffPassword" placeholder="Staff password" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="password" id="staffConfirmPassword" placeholder="Confirm password" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <button class="add" onclick="createStaff()" style="width:100%;padding:12px;background:#27ae60;color:white;border:none;border-radius:5px;cursor:pointer;font-weight:bold;">Create Staff Account</button>
        <p id="staffError" style="color:#e74c3c;margin-top:10px;"></p>
      </div>

      <div style="background:#fff;padding:20px;border-radius:8px;border:1px solid #ddd;">
        <h3>Create New Admin Account</h3>
        <input type="text" id="adminFirstName" placeholder="First name" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="text" id="adminLastName" placeholder="Last name" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="text" id="adminUsername" placeholder="Admin username" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="password" id="adminPassword" placeholder="Admin password" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <input type="password" id="adminConfirmPassword" placeholder="Confirm password" style="display:block;margin:10px 0;padding:10px;width:100%;border:1px solid #ddd;border-radius:5px;">
        <button class="add" onclick="createAdmin()" style="width:100%;padding:12px;background:#3498db;color:white;border:none;border-radius:5px;cursor:pointer;font-weight:bold;">Create Admin Account</button>
        <p id="adminError" style="color:#e74c3c;margin-top:10px;"></p>
      </div>
    </div>

    <div style="background:#fff;padding:20px;border-radius:8px;border:1px solid #ddd;">
      <h3>All Accounts</h3>
      <div id="staffList"></div>
    </div>
  `;

  renderStaffList();
}

async function createStaff() {
  console.log('createStaff called');
  console.log('currentUser:', currentUser);

  if (!currentUser || currentUser.role !== 'admin') {
    console.error('No admin user logged in');
    document.getElementById('staffError').textContent = 'You must be logged in as an admin to create staff accounts.';
    return;
  }

  const firstName = document.getElementById('staffFirstName').value.trim();
  const lastName = document.getElementById('staffLastName').value.trim();
  const username = document.getElementById('staffUsername').value.trim();
  const password = document.getElementById('staffPassword').value;
  const confirmPassword = document.getElementById('staffConfirmPassword').value;
  const errorField = document.getElementById('staffError');

  console.log('Form values:', { firstName, lastName, username, password, confirmPassword });

  errorField.textContent = '';

  if (!firstName || !lastName) {
    errorField.textContent = 'First name and last name are required.';
    return;
  }

  if (!username || !password) {
    errorField.textContent = 'Username and password are required.';
    return;
  }

  if (password !== confirmPassword) {
    errorField.textContent = 'Passwords do not match.';
    return;
  }

  const result = await createStaffAccount(username, password, currentUser.username, firstName, lastName);

  if (result.success) {
    document.getElementById('staffFirstName').value = '';
    document.getElementById('staffLastName').value = '';
    document.getElementById('staffUsername').value = '';
    document.getElementById('staffPassword').value = '';
    document.getElementById('staffConfirmPassword').value = '';
    errorField.textContent = result.message;
    errorField.style.color = '#27ae60';
    renderStaffList();
  } else {
    errorField.textContent = result.message;
  }
}

async function createAdmin() {
  const firstName = document.getElementById('adminFirstName').value.trim();
  const lastName = document.getElementById('adminLastName').value.trim();
  const username = document.getElementById('adminUsername').value.trim();
  const password = document.getElementById('adminPassword').value;
  const confirmPassword = document.getElementById('adminConfirmPassword').value;
  const errorField = document.getElementById('adminError');

  errorField.textContent = '';
  errorField.style.color = '#e74c3c';

  if (!firstName || !lastName) {
    errorField.textContent = 'First name and last name are required.';
    return;
  }

  if (!username || !password) {
    errorField.textContent = 'Username and password are required.';
    return;
  }

  if (password !== confirmPassword) {
    errorField.textContent = 'Passwords do not match.';
    return;
  }

  if (password.length < 6) {
    errorField.textContent = 'Password must be at least 6 characters.';
    return;
  }

  const result = await createAdminAccount(username, password, firstName, lastName);

  if (result.success) {
    document.getElementById('adminFirstName').value = '';
    document.getElementById('adminLastName').value = '';
    document.getElementById('adminUsername').value = '';
    document.getElementById('adminPassword').value = '';
    document.getElementById('adminConfirmPassword').value = '';
    errorField.textContent = result.message;
    errorField.style.color = '#27ae60';
    renderStaffList();
  } else {
    errorField.textContent = result.message;
  }
}

async function renderStaffList() {
  const staffList = document.getElementById('staffList');
  if (!staffList) return;

  let myStaff = [];
  try {
    const result = await StaffAPI.getAll();
    if (result.success && Array.isArray(result.accounts)) {
      myStaff = result.accounts;
    } else if (result.success && Array.isArray(result.staff)) {
      myStaff = result.staff;
    } else {
      staffList.innerHTML = `<p style="color:#e74c3c;text-align:center;padding:20px;">${result.message || 'Failed to load accounts from database.'}</p>`;
      return;
    }
  } catch (error) {
    console.error('Failed to load accounts from database:', error);
    staffList.innerHTML = '<p style="color:#e74c3c;text-align:center;padding:20px;">Failed to load accounts from database.</p>';
    return;
  }

  if (myStaff.length === 0) {
    staffList.innerHTML = '<p style="color:#7f8c8d;text-align:center;padding:20px;">No accounts found.</p>';
    return;
  }

  staffList.innerHTML = '';
  
  // Fetch stats for all staff members from API
  myStaff.forEach(async (staff) => {
    let staffStats = { totalEarnings: 0, totalCustomers: 0 };
    
    try {
      const response = await fetch(`${API_BASE}/staff/${staff.username}/stats`, {
        credentials: 'include'
      });
      const data = await response.json();
      if (data.success) {
        staffStats = {
          totalEarnings: data.total_earnings || 0,
          totalCustomers: data.total_customers || 0
        };
      }
    } catch (e) {
      console.warn(`Failed to load stats for ${staff.username}:`, e);
      // Use local data as fallback
      staffStats = getStaffStats(staff.username);
    }
    
    const div = document.createElement('div');
    div.style.cssText = 'background:#f9f9f9;padding:15px;margin-bottom:10px;border-radius:8px;border:1px solid #ececec;';
    
    // Format the created_at date properly
    let createdDate = 'Unknown';
    if (staff.created_at) {
      try {
        createdDate = new Date(staff.created_at).toLocaleDateString();
      } catch (e) {
        createdDate = 'Unknown';
      }
    }
    
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong>${staff.f_name && staff.l_name ? staff.f_name + ' ' + staff.l_name : staff.username}</strong> <span style="color:#7f8c8d;font-size:0.9em;">(${staff.role || 'staff'})</span>
          <br><small style="color:#7f8c8d;">@${staff.username} • Created: ${createdDate}</small>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:bold;color:#27ae60;">₱${staffStats.totalEarnings.toLocaleString()}</div>
          <div style="font-size:0.9em;color:#7f8c8d;">${staffStats.totalCustomers} customers</div>
        </div>
      </div>
      <div style="margin-top:10px;">
        <button class="edit" onclick="viewStaffDetails('${staff.username}')" style="padding:6px 12px;border:none;border-radius:4px;cursor:pointer;background:#3498db;color:white;">View Details</button>
        <button class="delete" onclick="deleteStaff('${staff.username}')" style="padding:6px 12px;border:none;border-radius:4px;cursor:pointer;background:#e74c3c;color:white;margin-left:8px;">Delete</button>
      </div>
    `;
    staffList.appendChild(div);
  });
}

function getStaffStats(staffUsername) {
  // Fallback: Get orders associated with this staff from local data
  const staffOrders = orderHistory.filter(order => order.staffUsername === staffUsername);
  const totalEarnings = staffOrders.reduce((sum, order) => sum + (order.paid ? order.total : 0), 0);
  const totalCustomers = staffOrders.length;

  return { totalEarnings, totalCustomers, orders: staffOrders };
}

async function viewStaffDetails(staffUsername) {
  // Fetch staff details and stats from API
  try {
    const response = await fetch(`${API_BASE}/staff/${staffUsername}/stats`, {
      credentials: 'include'
    });
    const data = await response.json();
    
    if (!data.success) {
      alert('Failed to load staff details');
      return;
    }
    
    const fullName = (data.f_name && data.l_name) ? `${data.f_name} ${data.l_name}` : staffUsername;
    const createdDate = data.created_at ? new Date(data.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Unknown';
    
    // Create modal overlay
    const overlay = document.createElement('div');
    overlay.id = 'staffDetailsModal';
    overlay.style.cssText = `
      position:fixed;
      top:0;
      left:0;
      width:100%;
      height:100%;
      background:rgba(0,0,0,0.5);
      display:flex;
      justify-content:center;
      align-items:center;
      z-index:10000;
    `;
    
    // Create modal content
    const modal = document.createElement('div');
    modal.style.cssText = `
      background:white;
      padding:30px;
      border-radius:10px;
      box-shadow:0 4px 20px rgba(0,0,0,0.3);
      max-width:500px;
      width:90%;
      position:relative;
    `;
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.cssText = `
      position:absolute;
      top:10px;
      right:15px;
      background:none;
      border:none;
      font-size:28px;
      cursor:pointer;
      color:#7f8c8d;
    `;
    closeBtn.onclick = () => overlay.remove();
    
    const title = document.createElement('h2');
    title.textContent = 'Staff Member Details';
    title.style.cssText = 'color:#2c3e50;margin-bottom:20px;border-bottom:2px solid #3498db;padding-bottom:10px;';
    
    const detailsDiv = document.createElement('div');
    detailsDiv.style.cssText = 'margin-bottom:20px;';
    
    detailsDiv.innerHTML = `
      <div style="margin-bottom:15px;">
        <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Full Name</label>
        <div style="font-size:1.1em;font-weight:bold;color:#2c3e50;">${fullName}</div>
      </div>
      
      <div style="margin-bottom:15px;">
        <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Username</label>
        <div style="font-family:monospace;color:#2c3e50;">@${staffUsername}</div>
      </div>
      
      <div style="margin-bottom:15px;">
        <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Role</label>
        <div style="display:inline-block;padding:5px 12px;background:${data.role === 'admin' ? '#3498db' : '#27ae60'};color:white;border-radius:20px;font-size:0.9em;font-weight:bold;">${data.role || 'Staff'}</div>
      </div>
      
      <div style="margin-bottom:15px;">
        <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Date Created</label>
        <div style="color:#2c3e50;">${createdDate}</div>
      </div>
      
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:25px;padding-top:15px;border-top:1px solid #ecf0f1;">
        <div>
          <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Total Earned (Today)</label>
          <div style="font-size:1.5em;font-weight:bold;color:#27ae60;">₱${parseFloat(data.total_earnings).toLocaleString('en-US', {minimumFractionDigits: 2})}</div>
        </div>
        
        <div>
          <label style="display:block;color:#7f8c8d;font-size:0.9em;margin-bottom:5px;">Total Customers (Today)</label>
          <div style="font-size:1.5em;font-weight:bold;color:#3498db;">${parseInt(data.total_customers)}</div>
        </div>
      </div>
    `;
    
    const closeModalBtn = document.createElement('button');
    closeModalBtn.textContent = 'Close';
    closeModalBtn.style.cssText = `
      width:100%;
      padding:12px;
      margin-top:20px;
      background:#95a5a6;
      color:white;
      border:none;
      border-radius:5px;
      cursor:pointer;
      font-weight:bold;
      font-size:1em;
    `;
    closeModalBtn.onmouseover = () => closeModalBtn.style.background = '#7f8c8d';
    closeModalBtn.onmouseout = () => closeModalBtn.style.background = '#95a5a6';
    closeModalBtn.onclick = () => overlay.remove();
    
    modal.appendChild(closeBtn);
    modal.appendChild(title);
    modal.appendChild(detailsDiv);
    modal.appendChild(closeModalBtn);
    overlay.appendChild(modal);
    
    // Close modal when clicking overlay
    overlay.onclick = (e) => {
      if (e.target === overlay) {
        overlay.remove();
      }
    };
    
    document.body.appendChild(overlay);
  } catch (error) {
    console.error('Error fetching staff details:', error);
    alert('Failed to load staff details');
  }
}

function deleteStaff(staffUsername) {
  if (!confirm(`Are you sure you want to delete staff account "${staffUsername}"? This action cannot be undone.`)) {
    return;
  }

  // Call backend API to delete the staff member from database
  fetch(`${API_BASE}/staff/${staffUsername}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-User-ID': localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser')).user_id : '',
      'X-Username': localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser')).username : ''
    }
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      alert(`Staff account "${staffUsername}" deleted successfully.`);
      renderStaffList();
    } else {
      alert(`Error deleting staff account: ${data.message}`);
    }
  })
  .catch(error => {
    console.error('Error deleting staff:', error);
    alert('Failed to delete staff account. Please try again.');
  });
}

// ============ END STAFF MANAGEMENT ============

// ============ STARTUP ============
window.onload = async function() {
  // Double-check authentication - if not logged in, force redirect to loginUI
  if (!enforceAuthenticationOrRedirect()) {
    // This should not execute due to redirect, but as safety measure
    throw new Error('Access denied: Authentication required');
  }

  // Add automatic logout when tab is closed (but not on refresh)
  let logoutTimeout;

  // Detect page refresh vs tab close using pagehide/pageshow
  window.addEventListener('pagehide', function(event) {
    // pagehide fires when page is being hidden/unloaded
    // Start a timeout to logout, assuming this is a tab close
    logoutTimeout = setTimeout(function() {
      // Call logout API to clear server session
      navigator.sendBeacon(`${API_BASE}/auth/logout`);
      // Clear session storage (automatically cleared when tab closes, but this is for safety)
      sessionStorage.removeItem('currentSession');
    }, 10); // Very short delay
  });

  window.addEventListener('pageshow', function(event) {
    // pageshow fires after refresh or back/forward navigation
    // Cancel the logout timeout since this is a refresh
    if (logoutTimeout) {
      clearTimeout(logoutTimeout);
      logoutTimeout = null;
    }
  });

  // Initialize other data
  loadCartFromStorage();
  loadQueueFromStorage();
  loadOrderHistoryFromStorage();
  loadEarningsFromStorage();
  loadCustomerIdFromStorage();

  // Initialize tables and UI
  if (typeof initializeTables === 'function') initializeTables();
  if (typeof loadTablesFromStorage === 'function') loadTablesFromStorage();
  if (typeof updateTables === 'function') updateTables();
  // Menu will be loaded from API below, don't render yet
  if (typeof renderCart === 'function') renderCart();
  if (typeof renderQueue === 'function') renderQueue();
  if (typeof createNewReceiptId === 'function') createNewReceiptId();
  if (typeof updateDashboard === 'function') updateDashboard();
  if (typeof initializeStaffManagement === 'function') initializeStaffManagement();

  // Show UI
  const mainBody = document.getElementById('mainBody');
  if (mainBody) {
    mainBody.style.display = 'block';
  }
  const appContainer = document.getElementById('appContainer');
  if (appContainer) {
    appContainer.style.visibility = 'visible';
  }

  // Load menu from API (database-only)
  loadMenuFromAPI().then(() => {
    console.log('Menu loaded from database');
    if (typeof loadMenu === 'function') loadMenu();
    if (typeof renderMenuList === 'function') renderMenuList();
  }).catch(error => {
    console.error('Failed to load menu from database:', error);
  });

  console.log('App initialization complete');
};
// ============ END STARTUP ============
// ============ END STARTUP ============

