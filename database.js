const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'db.json');

// Initialize database template
const defaultData = {
  users: [],
  tasks: []
};

// Load database from file
function loadDatabase() {
  try {
    if (!fs.existsSync(dbPath)) {
      saveDatabase(defaultData);
      return defaultData;
    }
    const rawData = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(rawData);
  } catch (err) {
    console.error('Error reading database file, resetting to default:', err);
    return defaultData;
  }
}

// Save database to file
function saveDatabase(data) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing to database file:', err);
  }
}

// In-memory data store
const state = loadDatabase();

// Database Operations
const db = {
  // --- USERS REGISTRY ---
  users: {
    find: (predicate) => {
      return state.users.find(predicate);
    },
    
    findOne: (query) => {
      return state.users.find(u => 
        (query.email && u.email === query.email) || 
        (query.username && u.username === query.username) ||
        (query.id && u.id === query.id) ||
        (query.usernameOrEmail && (u.username === query.usernameOrEmail || u.email === query.usernameOrEmail))
      );
    },

    insert: (user) => {
      const newUser = {
        id: state.users.length > 0 ? Math.max(...state.users.map(u => u.id)) + 1 : 1,
        username: user.username,
        email: user.email,
        password_hash: user.password_hash,
        created_at: new Date().toISOString()
      };
      state.users.push(newUser);
      saveDatabase(state);
      return newUser;
    }
  },

  // --- TASKS REGISTRY ---
  tasks: {
    findMany: (userId, filters = {}) => {
      let userTasks = state.tasks.filter(t => t.user_id === userId);

      if (filters.status) {
        userTasks = userTasks.filter(t => t.status === filters.status);
      }
      if (filters.priority) {
        userTasks = userTasks.filter(t => t.priority === filters.priority);
      }

      // Sort by created_at descending
      return userTasks.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    },

    findOne: (id, userId) => {
      return state.tasks.find(t => t.id === Number(id) && t.user_id === userId);
    },

    insert: (task) => {
      const newTask = {
        id: state.tasks.length > 0 ? Math.max(...state.tasks.map(t => t.id)) + 1 : 1,
        user_id: task.user_id,
        title: task.title,
        description: task.description || null,
        status: task.status || 'todo',
        priority: task.priority || 'medium',
        due_date: task.due_date || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      state.tasks.push(newTask);
      saveDatabase(state);
      return newTask;
    },

    update: (id, userId, updates) => {
      const taskIndex = state.tasks.findIndex(t => t.id === Number(id) && t.user_id === userId);
      if (taskIndex === -1) return null;

      const currentTask = state.tasks[taskIndex];
      const updatedTask = {
        ...currentTask,
        ...updates,
        id: currentTask.id, // Don't allow changing ID
        user_id: currentTask.user_id, // Don't allow changing user
        updated_at: new Date().toISOString()
      };

      state.tasks[taskIndex] = updatedTask;
      saveDatabase(state);
      return updatedTask;
    },

    delete: (id, userId) => {
      const initialLength = state.tasks.length;
      state.tasks = state.tasks.filter(t => !(t.id === Number(id) && t.user_id === userId));
      
      const deleted = state.tasks.length < initialLength;
      if (deleted) {
        saveDatabase(state);
      }
      return deleted;
    }
  }
};

console.log('JSON Database loaded successfully with', state.users.length, 'users and', state.tasks.length, 'tasks.');

module.exports = db;
