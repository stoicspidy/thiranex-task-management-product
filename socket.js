const socketManager = {
  socket: null,
  callbacks: [],

  connect() {
    if (this.socket) return;
    
    const token = window.api.getToken();
    if (!token) return;

    // Initialize socket connection using the global io script loaded from express server
    this.socket = io(window.location.origin, {
      auth: { token }
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected. Real-time updates active.');
    });

    this.socket.on('task:created', (task) => {
      this.trigger('created', task);
    });

    this.socket.on('task:updated', (task) => {
      this.trigger('updated', task);
    });

    this.socket.on('task:deleted', (data) => {
      this.trigger('deleted', data);
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error.message);
    });
  },

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      console.log('WebSocket disconnected.');
    }
  },

  onTaskEvent(callback) {
    this.callbacks.push(callback);
  },

  trigger(event, data) {
    this.callbacks.forEach(cb => {
      try {
        cb(event, data);
      } catch (err) {
        console.error('Error executing task event callback:', err);
      }
    });
  }
};

window.socketManager = socketManager;
