const tasks = {
  tasksList: [],
  currentFilters: {
    priority: '',
    search: ''
  },
  draggedTaskId: null,

  init() {
    this.boardTodo = document.getElementById('board-todo');
    this.boardInProgress = document.getElementById('board-in-progress');
    this.boardDone = document.getElementById('board-done');
    
    this.filterPriority = document.getElementById('filter-priority');
    this.searchQuery = document.getElementById('search-query');
    this.btnCreateTask = document.getElementById('btn-create-task');
    
    // Modal elements
    this.taskModal = document.getElementById('task-modal');
    this.modalTitle = document.getElementById('modal-title');
    this.taskForm = document.getElementById('task-form');
    this.modalClose = document.getElementById('modal-close');
    this.modalCancel = document.getElementById('modal-cancel');
    this.modalTaskId = document.getElementById('modal-task-id');
    this.modalTaskStatus = document.getElementById('modal-task-status');

    this.bindEvents();
    this.setupDragAndDrop();
    this.listenToWebSockets();
  },

  bindEvents() {
    // Filters
    if (this.filterPriority) {
      this.filterPriority.addEventListener('change', () => {
        this.currentFilters.priority = this.filterPriority.value;
        this.renderBoard();
      });
    }

    if (this.searchQuery) {
      this.searchQuery.addEventListener('input', () => {
        this.currentFilters.search = this.searchQuery.value.toLowerCase().trim();
        this.renderBoard();
      });
    }

    // Modal Actions
    if (this.btnCreateTask) {
      this.btnCreateTask.addEventListener('click', () => this.openModal());
    }

    if (this.modalClose) {
      this.modalClose.addEventListener('click', () => this.closeModal());
    }

    if (this.modalCancel) {
      this.modalCancel.addEventListener('click', () => this.closeModal());
    }

    if (this.taskForm) {
      this.taskForm.addEventListener('submit', (e) => this.handleFormSubmit(e));
    }

    // Close modal on background click
    window.addEventListener('click', (e) => {
      if (e.target === this.taskModal) {
        this.closeModal();
      }
    });
  },

  async loadTasks() {
    try {
      this.tasksList = await window.api.get('/tasks');
      this.renderBoard();
    } catch (err) {
      this.showToast('Failed to load tasks', 'error');
    }
  },

  setupDragAndDrop() {
    const columns = [this.boardTodo, this.boardInProgress, this.boardDone];

    columns.forEach(col => {
      if (!col) return;

      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.closest('.board-column').classList.add('drag-over');
      });

      col.addEventListener('dragleave', () => {
        col.closest('.board-column').classList.remove('drag-over');
      });

      col.addEventListener('drop', async (e) => {
        e.preventDefault();
        const columnEl = col.closest('.board-column');
        columnEl.classList.remove('drag-over');

        const newStatus = columnEl.dataset.status;
        const taskId = this.draggedTaskId;

        if (taskId && newStatus) {
          await this.updateTaskStatus(taskId, newStatus);
        }
      });
    });
  },

  async updateTaskStatus(taskId, newStatus) {
    // Find task locally to verify if it changed
    const task = this.tasksList.find(t => t.id === Number(taskId));
    if (!task || task.status === newStatus) return;

    // Optimistic UI update
    const oldStatus = task.status;
    task.status = newStatus;
    task.updated_at = new Date().toISOString();
    this.renderBoard();

    try {
      await window.api.put(`/tasks/${taskId}`, { status: newStatus });
    } catch (err) {
      // Revert if error
      task.status = oldStatus;
      this.renderBoard();
      this.showToast('Failed to update task status', 'error');
    }
  },

  listenToWebSockets() {
    window.socketManager.onTaskEvent((event, data) => {
      if (event === 'created') {
        // Prevent duplicate if already added
        if (!this.tasksList.some(t => t.id === data.id)) {
          this.tasksList.unshift(data);
          this.renderBoard();
          this.showToast(`Task "${data.title}" created`);
        }
      } else if (event === 'updated') {
        const index = this.tasksList.findIndex(t => t.id === data.id);
        if (index !== -1) {
          this.tasksList[index] = data;
          this.renderBoard();
          this.showToast(`Task "${data.title}" updated`);
        } else {
          // If not found (e.g. status was different before loading), append it
          this.tasksList.push(data);
          this.renderBoard();
        }
      } else if (event === 'deleted') {
        const index = this.tasksList.findIndex(t => t.id === data.id);
        if (index !== -1) {
          const title = this.tasksList[index].title;
          this.tasksList.splice(index, 1);
          this.renderBoard();
          this.showToast(`Task "${title}" deleted`, 'warning');
        }
      }
    });
  },

  renderBoard() {
    if (!this.boardTodo || !this.boardInProgress || !this.boardDone) return;

    // Clear lists
    this.boardTodo.innerHTML = '';
    this.boardInProgress.innerHTML = '';
    this.boardDone.innerHTML = '';

    // Filter tasks
    const filteredTasks = this.tasksList.filter(task => {
      const matchPriority = !this.currentFilters.priority || task.priority === this.currentFilters.priority;
      const matchSearch = !this.currentFilters.search || 
        task.title.toLowerCase().includes(this.currentFilters.search) ||
        (task.description && task.description.toLowerCase().includes(this.currentFilters.search));
      
      return matchPriority && matchSearch;
    });

    // Populate columns
    filteredTasks.forEach(task => {
      const card = this.createTaskCard(task);
      if (task.status === 'todo') {
        this.boardTodo.appendChild(card);
      } else if (task.status === 'in-progress') {
        this.boardInProgress.appendChild(card);
      } else if (task.status === 'done') {
        this.boardDone.appendChild(card);
      }
    });

    // Show empty states if column has no tasks
    this.renderEmptyStates();
  },

  renderEmptyStates() {
    const checkAndRenderEmpty = (listEl, text) => {
      if (listEl.children.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-column-state';
        empty.textContent = text;
        listEl.appendChild(empty);
      }
    };

    checkAndRenderEmpty(this.boardTodo, 'No tasks to do');
    checkAndRenderEmpty(this.boardInProgress, 'No tasks in progress');
    checkAndRenderEmpty(this.boardDone, 'Completed tasks will show here');
  },

  createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card border-priority-${task.priority}`;
    card.draggable = true;
    card.dataset.id = task.id;

    // Format date
    let dateStr = '';
    if (task.due_date) {
      const date = new Date(task.due_date);
      dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      
      // Highlight overdue tasks
      const today = new Date();
      today.setHours(0,0,0,0);
      if (date < today && task.status !== 'done') {
        dateStr = `<span class="overdue-tag">Overdue: ${dateStr}</span>`;
      }
    }

    card.innerHTML = `
      <div class="task-card-header">
        <span class="priority-badge badge-${task.priority}">${task.priority}</span>
        <div class="task-card-actions">
          <button class="btn-card-action edit-task-btn" title="Edit Task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="btn-card-action delete-task-btn" title="Delete Task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
      <h4 class="task-card-title">${this.escapeHTML(task.title)}</h4>
      ${task.description ? `<p class="task-card-desc">${this.escapeHTML(task.description)}</p>` : ''}
      <div class="task-card-footer">
        <span class="task-card-date">${dateStr}</span>
      </div>
    `;

    // Event listeners
    card.addEventListener('dragstart', (e) => {
      this.draggedTaskId = task.id;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      this.draggedTaskId = null;
    });

    card.querySelector('.edit-task-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openModal(task);
    });

    card.querySelector('.delete-task-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleDeleteTask(task.id);
    });

    return card;
  },

  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  },

  openModal(task = null) {
    if (!this.taskModal) return;

    this.taskForm.reset();
    this.clearFormErrors();

    if (task) {
      // Edit mode
      this.modalTitle.textContent = 'Edit Task';
      this.modalTaskId.value = task.id;
      this.modalTaskStatus.value = task.status;
      
      document.getElementById('task-title').value = task.title;
      document.getElementById('task-desc').value = task.description || '';
      document.getElementById('task-priority').value = task.priority;
      document.getElementById('task-due-date').value = task.due_date || '';
    } else {
      // Create mode
      this.modalTitle.textContent = 'New Task';
      this.modalTaskId.value = '';
      this.modalTaskStatus.value = 'todo'; // default status
      
      document.getElementById('task-priority').value = 'medium';
      document.getElementById('task-due-date').value = '';
    }

    this.taskModal.classList.remove('hidden');
    document.getElementById('task-title').focus();
  },

  closeModal() {
    if (this.taskModal) {
      this.taskModal.classList.add('hidden');
      this.taskForm.reset();
    }
  },

  clearFormErrors() {
    const errorEl = this.taskForm.querySelector('.error-message');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
  },

  showFormError(message) {
    const errorEl = this.taskForm.querySelector('.error-message');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    } else {
      alert(message);
    }
  },

  async handleFormSubmit(e) {
    e.preventDefault();
    this.clearFormErrors();

    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    const priority = document.getElementById('task-priority').value;
    const due_date = document.getElementById('task-due-date').value;
    const taskId = this.modalTaskId.value;
    const status = this.modalTaskStatus.value;

    if (!title) {
      return this.showFormError('Task title is required');
    }

    const payload = {
      title,
      description,
      priority,
      due_date: due_date || null
    };

    const submitBtn = this.taskForm.querySelector('button[type="submit"]');

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      if (taskId) {
        // Edit task
        payload.status = status;
        await window.api.put(`/tasks/${taskId}`, payload);
      } else {
        // Create task
        payload.status = 'todo';
        await window.api.post('/tasks', payload);
      }

      this.closeModal();
    } catch (err) {
      this.showFormError(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save Task';
    }
  },

  async handleDeleteTask(id) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      await window.api.delete(`/tasks/${id}`);
    } catch (err) {
      this.showToast('Failed to delete task', 'error');
    }
  },

  showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    // Fade in, then fade out and remove
    setTimeout(() => {
      toast.classList.add('show');
    }, 10);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 3000);
  }
};

window.tasks = tasks;
