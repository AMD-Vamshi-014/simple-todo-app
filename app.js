(() => {
  'use strict';

  const STORAGE_KEY = 'simple-todo-tasks-v1';
  const FILTER_KEY = 'simple-todo-filter-v1';
  const THEME_KEY = 'simple-todo-theme';

  const STARTER_TASKS = [
    {
      id: 'starter-1',
      text: 'Review today’s priorities',
      completed: true,
      priority: 'normal',
      createdAt: Date.now() - 3600 * 1000,
    },
    {
      id: 'starter-2',
      text: 'Ship the simple todo app to Vercel',
      completed: false,
      priority: 'high',
      createdAt: Date.now() - 1800 * 1000,
    },
    {
      id: 'starter-3',
      text: 'Double-click any task to edit it inline',
      completed: false,
      priority: 'normal',
      createdAt: Date.now() - 600 * 1000,
    },
  ];

  // State
  let tasks = loadTasks();
  let currentFilter = loadFilter();
  let newPriorityHigh = false;
  let editingId = null;
  let dragSourceId = null;
  let lastDeleted = null;
  let toastTimer = null;

  // DOM References
  const dateLabel = document.getElementById('date-label');
  const themeToggle = document.getElementById('theme-toggle');
  const progressText = document.getElementById('progress-text');
  const progressBarContainer = document.getElementById('progress-bar-container');
  const progressFill = document.getElementById('progress-fill');

  const todoForm = document.getElementById('todo-form');
  const todoInput = document.getElementById('todo-input');
  const priorityToggle = document.getElementById('priority-toggle');

  const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
  const countAll = document.getElementById('count-all');
  const countActive = document.getElementById('count-active');
  const countCompleted = document.getElementById('count-completed');

  const todoList = document.getElementById('todo-list');
  const emptyState = document.getElementById('empty-state');
  const emptyTitle = document.getElementById('empty-title');
  const emptySubtitle = document.getElementById('empty-subtitle');

  const remainingText = document.getElementById('remaining-text');
  const clearCompletedBtn = document.getElementById('clear-completed-btn');

  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');
  const toastUndo = document.getElementById('toast-undo');

  // Initialization
  initDate();
  syncThemeMeta();
  render();
  bindEvents();

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(STARTER_TASKS));
        return STARTER_TASKS.map((t) => ({ ...t }));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Storage full or unavailable
    }
  }

  function loadFilter() {
    try {
      const saved = localStorage.getItem(FILTER_KEY);
      if (saved === 'active' || saved === 'completed' || saved === 'all') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'all';
  }

  function saveFilter(filter) {
    try {
      localStorage.setItem(FILTER_KEY, filter);
    } catch {
      // Ignore
    }
  }

  function createId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function initDate() {
    const now = new Date();
    try {
      dateLabel.textContent = new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(now);
    } catch {
      dateLabel.textContent = now.toDateString();
    }
  }

  function syncThemeMeta() {
    const theme = document.documentElement.getAttribute('data-theme') || 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#151412' : '#F5F2EC');
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore
    }
    syncThemeMeta();
  }

  function bindEvents() {
    themeToggle.addEventListener('click', toggleTheme);

    todoForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = todoInput.value.trim();
      if (!text) {
        todoInput.focus();
        return;
      }
      addTask(text, newPriorityHigh ? 'high' : 'normal');
      todoInput.value = '';
      if (newPriorityHigh) {
        newPriorityHigh = false;
        updatePriorityToggleUI();
      }
      todoInput.focus();
    });

    priorityToggle.addEventListener('click', () => {
      newPriorityHigh = !newPriorityHigh;
      updatePriorityToggleUI();
      todoInput.focus();
    });

    filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const nextFilter = tab.dataset.filter;
        if (nextFilter && nextFilter !== currentFilter) {
          currentFilter = nextFilter;
          saveFilter(currentFilter);
          render();
        }
      });
    });

    clearCompletedBtn.addEventListener('click', clearCompleted);
    toastUndo.addEventListener('click', undoDelete);

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target.isContentEditable;

      if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        todoInput.focus();
      }
    });
  }

  function updatePriorityToggleUI() {
    priorityToggle.classList.toggle('is-high', newPriorityHigh);
    priorityToggle.setAttribute('aria-pressed', String(newPriorityHigh));
  }

  function addTask(text, priority) {
    const task = {
      id: createId(),
      text,
      completed: false,
      priority: priority === 'high' ? 'high' : 'normal',
      createdAt: Date.now(),
    };
    tasks.unshift(task);
    saveTasks();

    if (currentFilter === 'completed') {
      currentFilter = 'all';
      saveFilter(currentFilter);
    }
    render();
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    render();
  }

  function toggleTaskPriority(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.priority = task.priority === 'high' ? 'normal' : 'high';
    saveTasks();
    render();
  }

  function startEdit(id) {
    editingId = id;
    render();
    const input = todoList.querySelector(`.edit-input[data-id="${CSS.escape(id)}"]`);
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  function commitEdit(id, rawValue) {
    if (editingId !== id) return;
    const text = rawValue.trim();
    editingId = null;

    const task = tasks.find((t) => t.id === id);
    if (task && text) {
      task.text = text;
      saveTasks();
    }
    render();
  }

  function cancelEdit() {
    if (editingId === null) return;
    editingId = null;
    render();
  }

  function removeTask(id) {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const el = todoList.querySelector(`.todo-item[data-id="${CSS.escape(id)}"]`);
    const doRemove = () => {
      const currentIndex = tasks.findIndex((t) => t.id === id);
      if (currentIndex === -1) return;
      const [removed] = tasks.splice(currentIndex, 1);
      saveTasks();
      showUndoToast(`Removed "${truncate(removed.text, 34)}"`, [{ task: removed, index: currentIndex }]);
      render();
    };

    if (el) {
      el.classList.add('is-removing');
      window.setTimeout(doRemove, 180);
    } else {
      doRemove();
    }
  }

  function clearCompleted() {
    const removedItems = [];
    tasks.forEach((task, index) => {
      if (task.completed) {
        removedItems.push({ task, index });
      }
    });
    if (removedItems.length === 0) return;

    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
    const label =
      removedItems.length === 1
        ? 'Cleared 1 completed task'
        : `Cleared ${removedItems.length} completed tasks`;
    showUndoToast(label, removedItems);
    render();
  }

  function showUndoToast(message, items) {
    lastDeleted = items;
    toastMessage.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
      lastDeleted = null;
    }, 5000);
  }

  function undoDelete() {
    if (!lastDeleted || lastDeleted.length === 0) return;
    window.clearTimeout(toastTimer);

    const sorted = [...lastDeleted].sort((a, b) => a.index - b.index);
    sorted.forEach(({ task, index }) => {
      const safeIndex = Math.min(index, tasks.length);
      tasks.splice(safeIndex, 0, task);
    });

    lastDeleted = null;
    toast.hidden = true;
    saveTasks();
    render();
  }

  function reorderTasks(sourceId, targetId, insertBefore) {
    if (sourceId === targetId) return;
    const fromIndex = tasks.findIndex((t) => t.id === sourceId);
    const toIndex = tasks.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = tasks.splice(fromIndex, 1);
    let nextIndex = tasks.findIndex((t) => t.id === targetId);
    if (!insertBefore) {
      nextIndex += 1;
    }
    tasks.splice(nextIndex, 0, moved);
    saveTasks();
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === 'active') return tasks.filter((t) => !t.completed);
    if (currentFilter === 'completed') return tasks.filter((t) => t.completed);
    return tasks;
  }

  function truncate(str, max) {
    return str.length > max ? `${str.slice(0, max - 1)}…` : str;
  }

  function render() {
    const total = tasks.length;
    const completedCount = tasks.filter((t) => t.completed).length;
    const activeCount = total - completedCount;
    const percent = total === 0 ? 0 : Math.round((completedCount / total) * 100);

    // Header progress
    progressText.textContent =
      total === 0
        ? 'No tasks planned yet'
        : `${completedCount} of ${total} completed`;
    progressFill.style.width = `${percent}%`;
    progressBarContainer.setAttribute('aria-valuenow', String(percent));

    // Filter tabs & counts
    countAll.textContent = String(total);
    countActive.textContent = String(activeCount);
    countCompleted.textContent = String(completedCount);

    filterTabs.forEach((tab) => {
      const isActive = tab.dataset.filter === currentFilter;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });

    // Footer
    remainingText.textContent = `${activeCount} ${activeCount === 1 ? 'item' : 'items'} left`;
    clearCompletedBtn.hidden = completedCount === 0;
    if (completedCount > 0) {
      clearCompletedBtn.textContent = `Clear completed (${completedCount})`;
    }

    // List
    const visible = getFilteredTasks();
    todoList.innerHTML = '';

    if (visible.length === 0) {
      todoList.hidden = true;
      emptyState.hidden = false;
      if (currentFilter === 'active') {
        emptyTitle.textContent = total === 0 ? 'All clear' : 'Everything is done';
        emptySubtitle.textContent =
          total === 0
            ? 'Add a task above to start your list.'
            : 'Nice work. You have no remaining active tasks.';
      } else if (currentFilter === 'completed') {
        emptyTitle.textContent = 'Nothing completed yet';
        emptySubtitle.textContent = 'Check off a task and it will appear here.';
      } else {
        emptyTitle.textContent = 'No tasks yet';
        emptySubtitle.textContent = 'Add something above to get your day moving.';
      }
      return;
    }

    todoList.hidden = false;
    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    visible.forEach((task) => {
      fragment.appendChild(buildTaskElement(task));
    });
    todoList.appendChild(fragment);
  }

  function buildTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'todo-item';
    if (task.completed) li.classList.add('is-completed');
    li.dataset.id = task.id;
    li.draggable = editingId !== task.id;

    // Drag events
    li.addEventListener('dragstart', (event) => {
      if (editingId === task.id) {
        event.preventDefault();
        return;
      }
      dragSourceId = task.id;
      li.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', task.id);
    });

    li.addEventListener('dragend', () => {
      dragSourceId = null;
      li.classList.remove('is-dragging');
      clearDragIndicators();
    });

    li.addEventListener('dragover', (event) => {
      if (!dragSourceId || dragSourceId === task.id) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      const rect = li.getBoundingClientRect();
      const before = event.clientY < rect.top + rect.height / 2;
      clearDragIndicators();
      li.classList.add(before ? 'drag-over-top' : 'drag-over-bottom');
    });

    li.addEventListener('dragleave', () => {
      li.classList.remove('drag-over-top', 'drag-over-bottom');
    });

    li.addEventListener('drop', (event) => {
      event.preventDefault();
      const sourceId = dragSourceId || event.dataTransfer.getData('text/plain');
      if (!sourceId || sourceId === task.id) {
        clearDragIndicators();
        return;
      }
      const rect = li.getBoundingClientRect();
      const insertBefore = event.clientY < rect.top + rect.height / 2;
      clearDragIndicators();
      reorderTasks(sourceId, task.id, insertBefore);
    });

    // Drag handle
    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.title = 'Drag to reorder';
    handle.innerHTML =
      '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><circle cx="5" cy="4" r="1.2"/><circle cx="11" cy="4" r="1.2"/><circle cx="5" cy="8" r="1.2"/><circle cx="11" cy="8" r="1.2"/><circle cx="5" cy="12" r="1.2"/><circle cx="11" cy="12" r="1.2"/></svg>';
    li.appendChild(handle);

    // Checkbox
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'check-btn';
    checkBtn.setAttribute('role', 'checkbox');
    checkBtn.setAttribute('aria-checked', String(task.completed));
    checkBtn.setAttribute(
      'aria-label',
      task.completed ? `Mark "${task.text}" as incomplete` : `Mark "${task.text}" as complete`
    );
    checkBtn.innerHTML =
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
    checkBtn.addEventListener('click', () => toggleTask(task.id));
    li.appendChild(checkBtn);

    // Body (text or edit input)
    const body = document.createElement('div');
    body.className = 'task-body';

    if (editingId === task.id) {
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'edit-input';
      editInput.dataset.id = task.id;
      editInput.value = task.text;
      editInput.maxLength = 200;
      editInput.setAttribute('aria-label', 'Edit task text');

      editInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitEdit(task.id, editInput.value);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          cancelEdit();
        }
      });

      editInput.addEventListener('blur', () => {
        commitEdit(task.id, editInput.value);
      });

      body.appendChild(editInput);
    } else {
      if (task.priority === 'high') {
        const pip = document.createElement('span');
        pip.className = 'priority-pip';
        pip.title = 'High priority';
        pip.setAttribute('aria-label', 'High priority');
        body.appendChild(pip);
      }

      const textSpan = document.createElement('span');
      textSpan.className = 'task-text';
      textSpan.textContent = task.text;
      textSpan.title = 'Double-click to edit';
      textSpan.addEventListener('dblclick', () => startEdit(task.id));
      body.appendChild(textSpan);
    }

    li.appendChild(body);

    // Actions
    if (editingId !== task.id) {
      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const prioBtn = document.createElement('button');
      prioBtn.type = 'button';
      prioBtn.className = `icon-btn action-btn priority-item-btn${task.priority === 'high' ? ' is-high' : ''}`;
      prioBtn.setAttribute(
        'aria-label',
        task.priority === 'high' ? `Remove high priority from "${task.text}"` : `Mark "${task.text}" as high priority`
      );
      prioBtn.title = task.priority === 'high' ? 'Remove priority' : 'Mark as priority';
      prioBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
      prioBtn.addEventListener('click', () => toggleTaskPriority(task.id));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn action-btn';
      editBtn.setAttribute('aria-label', `Edit "${task.text}"`);
      editBtn.title = 'Edit task';
      editBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener('click', () => startEdit(task.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn action-btn delete-btn';
      delBtn.setAttribute('aria-label', `Delete "${task.text}"`);
      delBtn.title = 'Delete task';
      delBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';
      delBtn.addEventListener('click', () => removeTask(task.id));

      actions.appendChild(prioBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      li.appendChild(actions);
    }

    return li;
  }

  function clearDragIndicators() {
    todoList.querySelectorAll('.drag-over-top, .drag-over-bottom').forEach((el) => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
  }
})();
