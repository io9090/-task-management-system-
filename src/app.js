/**
 * Main Application - Day 2 MVC Implementation
 */

// State aplikasi global
let app = {
    storage: null,
    userRepository: null,
    taskRepository: null,
    userController: null,
    taskController: null,
    taskView: null,
    currentUser: null
};

/**
 * 1. FUNGSI INISIALISASI
 */
function initializeApp() {
    console.log('🚀 Initializing Day 2 Task Management System...');
    try {
        if (typeof StorageManager !== 'undefined') {
            app.storage = new StorageManager('taskAppDay2', '2.0');
        } else if (typeof EnhancedStorageManager !== 'undefined') {
            app.storage = new EnhancedStorageManager('taskAppDay2', '2.0');
        } else {
            throw new Error("Storage Manager tidak ditemukan.");
        }
        
        app.userRepository = new UserRepository(app.storage);
        app.taskRepository = new TaskRepository(app.storage);
        app.userController = new UserController(app.userRepository);
        app.taskController = new TaskController(app.taskRepository, app.userRepository);
        
        if (typeof TaskView !== 'undefined') {
            app.taskView = new TaskView(app.taskController, app.userController);
        }
        
        setupAuthEventListeners();
        createDemoUserIfNeeded();
        showLoginSection();
        
        console.log('✅ Application initialized!');
    } catch (error) {
        console.error('❌ failed:', error);
    }
}

/**
 * 2. EVENT LISTENERS (Tempat naruh klik tombol)
 */
function setupAuthEventListeners() {
    // Auth & Basic
    document.getElementById('loginBtn')?.addEventListener('click', handleLogin);
    document.getElementById('logoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('registerBtn')?.addEventListener('click', showRegisterModal);
    document.getElementById('refreshTasks')?.addEventListener('click', () => {
        app.taskView?.refresh();
        renderCategoryStats();
    });

    // --- POSISI BENAR UNTUK CATEGORY BUTTONS (Instruksi 3.6) ---
    const categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.addEventListener('click', handleCategoryFilter);
    });

    // Modal controls
    document.getElementById('closeRegisterModal')?.addEventListener('click', hideRegisterModal);
    document.getElementById('exportDataBtn')?.addEventListener('click', exportAppData);
}

/**
 * 3. LOGIKA CATEGORY (Instruksi 3.6 - Disesuaikan agar tidak error)
 */
function handleCategoryFilter(event) {
    const category = event.target.dataset.category;
    
    // UI Update
    document.querySelectorAll('.category-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // Panggil View (MVC Style)
    if (app.taskView) {
        app.taskView.refresh('category', category);
    }
}

function renderCategoryStats() {
    const statsContainer = document.getElementById('categoryStats');
    if (!statsContainer || !app.taskController || !app.currentUser) return;
    
    const response = app.taskController.getTasks();
    if (!response.success) return;

    const tasks = response.data;
    const categories = ['work', 'personal', 'study', 'health', 'finance', 'shopping', 'other'];
    
    const statsHTML = categories.map(cat => {
        const count = tasks.filter(t => t.category === cat).length;
        return count > 0 ? `<div class="stat-item"><b>${cat}:</b> ${count}</div>` : '';
    }).join('');

    statsContainer.innerHTML = `<h3>Stats</h3><div class="stats-grid">${statsHTML}</div>`;
}

/**
 * 4. FUNGSI LOGIKA AUTH & UI (Sisa kode kamu)
 */
function handleLogin() {
    const username = document.getElementById('usernameInput').value.trim();
    if (!username) return showMessage('Username kosong', 'error');
    
    const response = app.userController.login(username);
    if (response.success) {
        app.currentUser = response.data;
        app.taskController.setCurrentUser(app.currentUser.id);
        showMainContent();
        loadUserListForAssign();
        app.taskView?.refresh();
        renderCategoryStats(); // Render stats saat masuk
        showMessage(response.message, 'success');
    }
}

function handleLogout() {
    app.userController.logout();
    app.currentUser = null;
    hideMainContent();
    showLoginSection();
}

function showLoginSection() {
    toggleElement('loginSection', true, 'flex');
    toggleElement('mainContent', false);
}

function showMainContent() {
    toggleElement('loginSection', false);
    toggleElement('mainContent', true, 'block');
    const welcome = document.getElementById('welcomeMessage');
    if (welcome && app.currentUser) welcome.textContent = `Halo, ${app.currentUser.username}`;
}

function toggleElement(id, isShow, displayType = 'block') {
    const el = document.getElementById(id);
    if (el) el.style.display = isShow ? displayType : 'none';
}

function showRegisterModal() { toggleElement('registerModal', true, 'flex'); }
function hideRegisterModal() { toggleElement('registerModal', false); }

function loadUserListForAssign() {
    const response = app.userController.getAllUsers();
    const select = document.getElementById('taskAssignee');
    if (response.success && select) {
        select.innerHTML = '<option value="self">Diri Sendiri</option>';
        response.data.forEach(user => {
            if (user.id !== app.currentUser.id) {
                const opt = document.createElement('option');
                opt.value = user.id;
                opt.textContent = user.username;
                select.appendChild(opt);
            }
        });
    }
}

function createDemoUserIfNeeded() {
    const users = app.userRepository.findAll();
    if (users.length === 0) app.userRepository.create({ username: 'demo' });
}

function showMessage(msg, type = 'info') {
    if (app.taskView) app.taskView.showMessage(msg, type); else alert(msg);
}

function exportAppData() {
    const data = app.storage.exportData();
    if (data) {
        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `backup.json`;
        a.click();
    }
}

// Jalankan aplikasi
document.addEventListener('DOMContentLoaded', initializeApp);