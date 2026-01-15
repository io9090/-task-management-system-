var UserModel;
if (typeof require !== 'undefined') {
    try {
        UserModel = require('../models/User');
    } catch (e) {
        UserModel = window.User;
    }
} else {
    UserModel = window.User;
}

class UserRepository {
    constructor(storageManager) {
        this.storage = storageManager;
        this.users = new Map();
        this.storageKey = 'users';
        this._loadUsersFromStorage();
    }

    create(userData) {
        if (this.findByUsername(userData.username)) {
            throw new Error(`Username '${userData.username}' sudah digunakan`);
        }
        if (this.findByEmail(userData.email)) {
            throw new Error(`Email '${userData.email}' sudah digunakan`);
        }
        
        const user = new UserModel(userData.username, userData.email, userData.fullName);
        this.users.set(user.id, user);
        this._saveUsersToStorage();
        return user;
    }

    findById(id) { 
        return this.users.get(id) || null; 
    }

    findByUsername(username) {
        if (!username) return null;
        const normalized = username.toLowerCase();
        for (const user of this.users.values()) {
            if (user.username && user.username.toLowerCase() === normalized) return user;
        }
        return null;
    }

    findByEmail(email) {
        if (!email) return null;
        const normalized = email.toLowerCase();
        for (const user of this.users.values()) {
            if (user.email && user.email.toLowerCase() === normalized) return user;
        }
        return null;
    }

    findAll() { 
        return Array.from(this.users.values()); 
    }
    
    findActive() { 
        return this.findAll().filter(user => user.isActive); 
    }

    update(id, updates) {
        const user = this.findById(id);
        if (!user) return null;
        
        if (updates.fullName !== undefined || updates.email !== undefined) {
            user.updateProfile(updates.fullName, updates.email);
        }
        if (updates.preferences) {
            user.updatePreferences(updates.preferences);
        }
        if (updates.isActive !== undefined) {
            updates.isActive ? user.activate() : user.deactivate();
        }
        
        this._saveUsersToStorage();
        return user;
    }

    delete(id) {
        const user = this.findById(id);
        if (!user) return false;
        user.deactivate();
        this._saveUsersToStorage();
        return true;
    }

    hardDelete(id) {
        if (this.users.has(id)) {
            this.users.delete(id);
            this._saveUsersToStorage();
            return true;
        }
        return false;
    }

    recordLogin(id) {
        const user = this.findById(id);
        if (user) {
            user.recordLogin();
            this._saveUsersToStorage();
        }
        return user;
    }

    // Perbaikan Search: Case-insensitive dan aman terhadap nilai null/undefined
    search(query) {
        if (!query) return this.findAll();
        const term = query.toLowerCase();
        return this.findAll().filter(u => 
            (u.username && u.username.toLowerCase().includes(term)) || 
            (u.email && u.email.toLowerCase().includes(term)) || 
            (u.fullName && u.fullName.toLowerCase().includes(term))
        );
    }

    getStats() {
        const all = this.findAll();
        const active = this.findActive();
        return {
            total: all.length,
            active: active.length,
            inactive: all.length - active.length
        };
    }

    _loadUsersFromStorage() {
        try {
            const data = this.storage.load(this.storageKey, []);
            if (Array.isArray(data)) {
                data.forEach(d => {
                    if (d && typeof UserModel.fromJSON === 'function') {
                        const user = UserModel.fromJSON(d);
                        this.users.set(user.id, user);
                    }
                });
            }
        } catch (e) { 
            console.error("User storage load failed", e); 
        }
    }

    _saveUsersToStorage() {
        try {
            const data = Array.from(this.users.values()).map(u => u.toJSON());
            this.storage.save(this.storageKey, data);
        } catch (e) {
            console.error("User storage save failed", e);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = UserRepository;
} else {
    window.UserRepository = UserRepository;
}