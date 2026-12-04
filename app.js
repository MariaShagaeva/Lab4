// Ключи для хранения данных в Web Storage
const STORAGE_KEYS = {
  BOOKS: 'readingList_books',
  FILTER: 'readingList_filter',
  DRAFT: 'readingList_draft',
};

// Состояние приложения в памяти
let books = [];
let currentFilter = 'all'; // Возможные значения: 'all' | 'unread' | 'read'

// Ссылки на DOM-элементы
const warningBox = document.getElementById('warning-box');
const bookForm = document.getElementById('book-form');
const bookInput = document.getElementById('book-input');
const filterButtons = document.querySelectorAll('.filter-btn');
const emptyMessage = document.getElementById('empty-message');
const bookList = document.getElementById('book-list');

// Показ предупреждения пользователю
function showWarning(message) {
  warningBox.textContent = message;
  warningBox.classList.remove('hidden');
}

// Скрытие предупреждения
function hideWarning() {
  warningBox.textContent = '';
  warningBox.classList.add('hidden');
}

// Проверка корректности структуры одной записи после разбора JSON
function isValidBook(item) {
  return (
    typeof item === 'object' &&
    item !== null &&
    (typeof item.id === 'string' || typeof item.id === 'number') &&
    typeof item.title === 'string' &&
    item.title.trim().length > 0 &&
    (item.status === 'unread' || item.status === 'read')
  );
}

// 1. Загрузка списка и выбранного фильтра из localStorage при старте
function loadStateFromStorage() {
  // Восстановление списка книг
  try {
    const rawBooks = localStorage.getItem(STORAGE_KEYS.BOOKS);
    if (rawBooks !== null) {
      const parsed = JSON.parse(rawBooks);
      // Проверяем, что это массив и каждый элемент содержит нужные поля
      if (Array.isArray(parsed) && parsed.every(isValidBook)) {
        books = parsed;
      } else {
        books = [];
        showWarning('Данные списка в localStorage повреждены (неверный формат). Открыт пустой список.');
      }
    }
  } catch (error) {
    books = [];
    showWarning('Ошибка чтения списка из localStorage (повреждённый JSON). Открыт пустой список.');
  }

  // Восстановление активного фильтра
  try {
    const savedFilter = localStorage.getItem(STORAGE_KEYS.FILTER);
    if (savedFilter === 'all' || savedFilter === 'unread' || savedFilter === 'read') {
      currentFilter = savedFilter;
    } else {
      currentFilter = 'all';
    }
  } catch (error) {
    currentFilter = 'all';
  }
}

// Сохранение массива записей в localStorage
function saveBooksToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
  } catch (error) {
    showWarning('Не удалось сохранить список в localStorage. Изменения доступны только в памяти.');
  }
}

// Сохранение выбранного фильтра в localStorage
function saveFilterToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.FILTER, currentFilter);
  } catch (error) {
    showWarning('Не удалось сохранить выбранный фильтр в localStorage.');
  }
}

// 2. Работа с черновиком в sessionStorage
function loadDraftFromSession() {
  try {
    const savedDraft = sessionStorage.getItem(STORAGE_KEYS.DRAFT);
    if (savedDraft !== null) {
      bookInput.value = savedDraft;
    }
  } catch (error) {
    // Игнорируем ошибку доступа к sessionStorage, если хранилище заблокировано
  }
}

// Сохраняем незавершённый ввод при каждом изменении поля
bookInput.addEventListener('input', () => {
  try {
    sessionStorage.setItem(STORAGE_KEYS.DRAFT, bookInput.value);
  } catch (error) {
    // Продолжаем работу без сохранения черновика
  }
});

// 3. Отрисовка интерфейса по данным массива
function render() {
  // Обновляем активную кнопку фильтра
  filterButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === currentFilter);
  });

  // Фильтруем записи для отображения (исходный массив books остаётся целым)
  const filteredBooks = books.filter((book) => {
    if (currentFilter === 'unread') return book.status === 'unread';
    if (currentFilter === 'read') return book.status === 'read';
    return true;
  });

  // Очищаем текущий список в DOM
  bookList.innerHTML = '';

  // Если в текущем режиме нет записей, выводим подсказку
  if (filteredBooks.length === 0) {
    emptyMessage.classList.remove('hidden');
    if (currentFilter === 'unread') {
      emptyMessage.textContent = 'Нет записей в разделе «К прочтению».';
    } else if (currentFilter === 'read') {
      emptyMessage.textContent = 'Нет записей в разделе «Прочитано».';
    } else {
      emptyMessage.textContent = 'Список для чтения пуст. Добавьте первую запись!';
    }
    return;
  }

  emptyMessage.classList.add('hidden');

  // Создаём DOM-элементы для каждой отфильтрованной записи
  filteredBooks.forEach((book) => {
    const li = document.createElement('li');
    li.className = `book-item ${book.status === 'read' ? 'read' : ''}`;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'book-title';
    // Используем textContent для защиты от XSS
    titleSpan.textContent = book.title;

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'book-actions';

    // Кнопка смены статуса
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'status-btn';
    toggleBtn.textContent = book.status === 'read' ? 'Вернуть в план' : 'Прочитано';
    toggleBtn.addEventListener('click', () => toggleBookStatus(book.id));

    // Кнопка удаления записи
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = 'Удалить';
    deleteBtn.addEventListener('click', () => deleteBook(book.id));

    actionsDiv.append(toggleBtn, deleteBtn);
    li.append(titleSpan, actionsDiv);
    bookList.appendChild(li);
  });
}

// Добавление новой записи
bookForm.addEventListener('submit', (event) => {
  event.preventDefault();

  // Убираем пробелы по краям и отклоняем пустой ввод
  const cleanTitle = bookInput.value.trim();
  if (!cleanTitle) {
    bookInput.focus();
    return;
  }

  const newBook = {
    id: Date.now().toString() + Math.random().toString(16).slice(2, 6),
    title: cleanTitle,
    status: 'unread',
  };

  books.push(newBook);
  hideWarning();
  saveBooksToStorage();

  // Очищаем поле и удаляем ключ черновика из sessionStorage
  bookInput.value = '';
  try {
    sessionStorage.removeItem(STORAGE_KEYS.DRAFT);
  } catch (error) {
    // Игнорируем ошибку, если sessionStorage недоступен
  }

  render();
});

// Переключение статуса записи ('unread' <-> 'read')
function toggleBookStatus(id) {
  books = books.map((book) =>
    book.id === id
      ? { ...book, status: book.status === 'unread' ? 'read' : 'unread' }
      : book
  );
  saveBooksToStorage();
  render();
}

// Удаление выбранной записи
function deleteBook(id) {
  books = books.filter((book) => book.id !== id);
  saveBooksToStorage();
  render();
}

// Переключение фильтров
filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    saveFilterToStorage();
    render();
  });
});

// Инициализация приложения при загрузке страницы
loadStateFromStorage();
loadDraftFromSession();
render();
