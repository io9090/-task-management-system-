/**
 * Task Repository - Mengelola penyimpanan dan pengambilan data Task
 */
var TaskModel;
if (typeof require !== 'undefined') {
    try {
        // Menggunakan require untuk lingkungan Jest/Node
        TaskModel = require('../models/EnhancedTask');
    } catch (e) {
        TaskModel = window.EnhancedTask;
    }
} else {
    // Menggunakan window untuk lingkungan Browser
    TaskModel = window.EnhancedTask;
}

class TaskRepository {
    constructor(storageManager) {
        this.storage = storageManager;
        this.tasks = new Map(); // Cache in-memory
        this.storageKey = 'tasks';
        
        // Load existing tasks dari storage
        this._loadTasksFromStorage();
    }
    
    /**
     * Buat task baru
     */
    create(taskData) {
        try {
            // PENTING: Gunakan TaskModel (bukan EnhancedTask langsung)
            const task = new TaskModel(
                taskData.title,
                taskData.description || '',
                taskData.ownerId,
                taskData
            );
            
            this.tasks.set(task.id, task);
            this._saveTasksToStorage();
            
            return task;
        } catch (error) {
            console.error('Error creating task:', error);
            throw error;
        }
    }
    
    findById(id) {
        return this.tasks.get(id) || null;
    }
    
    findAll() {
        return Array.from(this.tasks.values());
    }
    
    findByOwner(ownerId) {
        return this.findAll().filter(task => task.ownerId === ownerId);
    }
    
    findByAssignee(assigneeId) {
        return this.findAll().filter(task => task.assigneeId === assigneeId);
    }
    
    findByCategory(category) {
        return this.findAll().filter(task => task.category === category);
    }
    
    findByStatus(status) {
        return this.findAll().filter(task => task.status === status);
    }
    
    findByPriority(priority) {
        return this.findAll().filter(task => task.priority === priority);
    }
    
    findOverdue() {
        return this.findAll().filter(task => task.isOverdue);
    }
    
    findDueSoon(days = 3) {
        return this.findAll().filter(task => {
            const daysUntilDue = task.daysUntilDue;
            return daysUntilDue !== null && daysUntilDue <= days && daysUntilDue >= 0;
        });
    }
    
    findByTag(tag) {
        return this.findAll().filter(task => task.tags && task.tags.includes(tag));
    }
    
    update(id, updates) {
        const task = this.findById(id);
        if (!task) return null;
        
        try {
            // Mapping updates ke method model
            if (updates.title !== undefined) task.updateTitle(updates.title);
            if (updates.description !== undefined) task.updateDescription(updates.description);
            if (updates.category !== undefined) task.category = updates.category;
            if (updates.priority !== undefined) task.updatePriority(updates.priority);
            if (updates.status !== undefined) task.updateStatus(updates.status);
            if (updates.dueDate !== undefined) task.setDueDate(updates.dueDate);
            if (updates.assigneeId !== undefined) task.assignTo(updates.assigneeId);
            
            // Simpan perubahan
            this._saveTasksToStorage();
            return task;
        } catch (error) {
            console.error('Error updating task:', error);
            throw error;
        }
    }
    
    delete(id) {
        if (this.tasks.has(id)) {
            this.tasks.delete(id);
            this._saveTasksToStorage();
            return true;
        }
        return false;
    }
    
    search(query) {
        if (!query) return this.findAll();
        const searchTerm = query.toLowerCase();
        return this.findAll().filter(task =>
            (task.title && task.title.toLowerCase().includes(searchTerm)) ||
            (task.description && task.description.toLowerCase().includes(searchTerm)) ||
            (task.tags && task.tags.some(tag => tag.toLowerCase().includes(searchTerm)))
        );
    }
    
    filter(filters = {}) {
        let results = this.findAll();
        
        if (filters.ownerId) results = results.filter(t => t.ownerId === filters.ownerId);
        if (filters.assigneeId) results = results.filter(t => t.assigneeId === filters.assigneeId);
        if (filters.category) results = results.filter(t => t.category === filters.category);
        if (filters.status) results = results.filter(t => t.status === filters.status);
        if (filters.priority) results = results.filter(t => t.priority === filters.priority);
        if (filters.overdue) results = results.filter(t => t.isOverdue);
        
        return results;
    }
    
    sort(tasks, sortBy = 'createdAt', order = 'desc') {
        const sorted = [...tasks];
        return sorted.sort((a, b) => {
            let valueA, valueB;
            
            switch (sortBy) {
                case 'priority':
                    const pOrder = { 'low': 1, 'medium': 2, 'high': 3, 'urgent': 4 };
                    valueA = pOrder[String(a.priority).toLowerCase()] || 0;
                    valueB = pOrder[String(b.priority).toLowerCase()] || 0;
                    break;
                case 'dueDate':
                    valueA = a.dueDate ? new Date(a.dueDate).getTime() : 253402214400000;
                    valueB = b.dueDate ? new Date(b.dueDate).getTime() : 253402214400000;
                    break;
                default:
                    valueA = a[sortBy];
                    valueB = b[sortBy];
            }
            
            if (valueA === valueB) return 0;
            const res = valueA < valueB ? -1 : 1;
            return order === 'asc' ? res : -res;
        });
    }
    
    /**
     * getStats yang diperbaiki untuk Dashboard
     */
    getStats(userId = null) {
        const tasks = userId ? this.findByOwner(userId) : this.findAll();
        
        const stats = {
            total: tasks.length || 0,
            overdue: tasks.filter(t => t.isOverdue).length || 0,
            completed: tasks.filter(t => t.status === 'completed' || t.isCompleted).length || 0,
            pending: tasks.filter(t => t.status === 'pending' || t.status === 'in-progress').length || 0,
            highPriority: tasks.filter(t => String(t.priority).toLowerCase() === 'high' || String(t.priority).toLowerCase() === 'urgent').length || 0,
            // Tambahkan field dueSoon di sini agar Dashboard tidak menampilkan undefined
            dueSoon: tasks.filter(t => {
                const d = t.daysUntilDue;
                return d !== null && d <= 3 && d >= 0;
            }).length || 0,
            byStatus: {},
            byPriority: {},
            byCategory: {}
        };
        
        // Fill breakdown stats
        ['pending', 'in-progress', 'blocked', 'completed'].forEach(s => {
            stats.byStatus[s] = tasks.filter(t => t.status === s).length || 0;
        });
        
        ['low', 'medium', 'high', 'urgent'].forEach(p => {
            stats.byPriority[p] = tasks.filter(t => t.priority === p).length || 0;
        });

        return stats;
    }
 
// Tambahkan method ini di class TaskRepository

/**
 * Find tasks by category
 * @param {string} category - Category to filter by
 * @returns {EnhancedTask[]} - Array of tasks in category
 */
findByCategory(category) {
    return this.findAll().filter(task => task.category === category);
}

/**
 * Get task statistics by category
 * @param {string} userId - User ID (optional)
 * @returns {Object} - Statistics grouped by category
 */
getCategoryStats(userId = null) {
    let tasks = userId ? this.findByOwner(userId) : this.findAll();
    
    const stats = {};
    const categories = EnhancedTask.getAvailableCategories();
    
    // Initialize all categories with 0
    categories.forEach(category => {
        stats[category] = {
            total: 0,
            completed: 0,
            pending: 0,
            overdue: 0
        };
    });
    
    // Count tasks in each category
    tasks.forEach(task => {
        const category = task.category;
        if (stats[category]) {
            stats[category].total++;
            
            if (task.isCompleted) {
                stats[category].completed++;
            } else {
                stats[category].pending++;
            }
            
            if (task.isOverdue) {
                stats[category].overdue++;
            }
        }
    });
    
    return stats;
}

/**
 * Get most used categories
 * @param {string} userId - User ID (optional)
 * @param {number} limit - Number of categories to return
 * @returns {Array} - Array of categories sorted by usage
 */
getMostUsedCategories(userId = null, limit = 5) {
    const stats = this.getCategoryStats(userId);
    
    return Object.entries(stats)
        .sort(([,a], [,b]) => b.total - a.total)
        .slice(0, limit)
        .map(([category, data]) => ({
            category,
            count: data.total,
            displayName: EnhancedTask.prototype.getCategoryDisplayName.call({ _category: category })
        }));
}    

    _loadTasksFromStorage() {
        try {
            const tasksData = this.storage.load(this.storageKey, []);
            tasksData.forEach(data => {
                const task = TaskModel.fromJSON(data);
                this.tasks.set(task.id, task);
            });
        } catch (error) {
            console.error('Error loading tasks:', error);
        }
    }
    
    _saveTasksToStorage() {
        const tasksData = Array.from(this.tasks.values()).map(task => task.toJSON());
        this.storage.save(this.storageKey, tasksData);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskRepository;
} else {
    window.TaskRepository = TaskRepository;
}