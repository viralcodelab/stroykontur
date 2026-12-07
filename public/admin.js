let csrfToken = '';
let content = null;
const root = document.querySelector('#admin-root');
const loginPanel = document.querySelector('#admin-login');
const adminPanel = document.querySelector('#admin-panel');
const sectionsRoot = document.querySelector('#admin-sections');

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const getAtPath = (object, path) => path.split('.').reduce((value, part) => value?.[part], object);
function setAtPath(object, path, value) {
  const parts = path.split('.');
  const last = parts.pop();
  const parent = parts.reduce((node, part) => node[part], object);
  parent[last] = value;
}

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Не удалось выполнить действие.');
  return result;
}

function inputField(label, path, { multiline = false, full = false, upload = false } = {}) {
  const value = getAtPath(content, path) ?? '';
  const controlId = `field-${path.replaceAll('.', '-')}`;
  const klass = `admin-field${full ? ' admin-field-full' : ''}`;
  const control = multiline
    ? `<textarea id="${esc(controlId)}" class="admin-textarea" data-path="${esc(path)}" rows="4">${esc(value)}</textarea>`
    : `<input id="${esc(controlId)}" class="admin-input" type="text" data-path="${esc(path)}" value="${esc(value)}">`;
  const uploadControl = upload ? `<div class="upload-row"><label class="upload-label">Загрузить с компьютера <input type="file" accept="image/jpeg,image/png,image/webp" data-upload-path="${esc(path)}"></label><span class="upload-status" aria-live="polite"></span></div>` : '';
  return `<div class="${klass}"><label class="admin-label" for="${esc(controlId)}">${esc(label)}</label>${control}${uploadControl}</div>`;
}

const schemas = {
  benefits: [
    { key: 'title', label: 'Заголовок' }, { key: 'text', label: 'Описание', multiline: true, full: true }
  ],
  services: [
    { key: 'title', label: 'Название' }, { key: 'price', label: 'Цена «от»' }, { key: 'duration', label: 'Сроки' },
    { key: 'description', label: 'Описание', multiline: true, full: true }, { key: 'image', label: 'Фотография', upload: true, full: true }, { key: 'alt', label: 'Описание фото для доступности', full: true }
  ],
  projects: [
    { key: 'title', label: 'Название объекта' }, { key: 'location', label: 'Место' }, { key: 'year', label: 'Год' },
    { key: 'area', label: 'Площадь' }, { key: 'cost', label: 'Стоимость' }, { key: 'description', label: 'Что сделали', multiline: true, full: true },
    { key: 'image', label: 'Фотография', upload: true, full: true }, { key: 'alt', label: 'Описание фото для доступности', full: true }
  ],
  team: [
    { key: 'name', label: 'Имя' }, { key: 'role', label: 'Должность' }, { key: 'image', label: 'Фотография', upload: true, full: true }
  ],
  licenses: [
    { key: 'name', label: 'Документ' }, { key: 'details', label: 'Сведения', multiline: true, full: true }, { key: 'file', label: 'Ссылка на документ', full: true }
  ],
  news: [
    { key: 'title', label: 'Заголовок' }, { key: 'date', label: 'Дата' }, { key: 'summary', label: 'Текст новости', multiline: true, full: true },
    { key: 'image', label: 'Фотография', upload: true, full: true }
  ]
};

function collectionEditor(key, title, defaults) {
  const items = content[key] || [];
  const cards = items.map((item, index) => {
    const fields = schemas[key].map((schema) => inputField(schema.label, `${key}.${index}.${schema.key}`, schema)).join('');
    return `<article class="admin-card"><div class="admin-card-heading"><h3>${esc(item.title || item.name || `${title}: ${index + 1}`)}</h3><button class="button button-outline" type="button" data-remove="${key}" data-index="${index}">Удалить</button></div>${fields}</article>`;
  }).join('');
  return `<details class="admin-section" ${key === 'services' || key === 'projects' ? 'open' : ''}><summary>${esc(title)} <span class="muted">${items.length}</span></summary><div class="admin-section-content"><div class="admin-collection">${cards || '<p class="muted">Пока нет записей. Добавьте первую карточку.</p>'}</div><button class="button button-outline admin-add" type="button" data-add="${key}" data-defaults="${esc(JSON.stringify(defaults))}">Добавить запись</button></div></details>`;
}

function renderAdmin() {
  const general = `<details class="admin-section" open><summary>Основные контакты и информация</summary><div class="admin-section-content"><div class="admin-fields">
    ${inputField('Название компании', 'company.name')}${inputField('Телефон', 'company.phone')}
    ${inputField('Публичная почта', 'company.email')}${inputField('Режим работы', 'company.workingHours')}
    ${inputField('Адрес офиса', 'company.address', { full: true })}${inputField('Адрес/поисковый запрос для карты', 'mapQuery', { full: true })}
    ${inputField('Ссылка на Telegram', 'company.telegram')}${inputField('Ссылка на WhatsApp', 'company.whatsapp')}
    ${inputField('Юридические реквизиты', 'company.requisites', { multiline: true, full: true })}
    ${inputField('Заголовок первого экрана', 'hero.title', { full: true })}${inputField('Краткий текст первого экрана', 'hero.description', { multiline: true, full: true })}
    ${inputField('Основное фото первого экрана', 'hero.image', { upload: true, full: true })}${inputField('Описание основного фото', 'hero.imageAlt', { full: true })}
    ${inputField('История компании', 'about.history', { multiline: true, full: true })}${inputField('Миссия/краткое описание', 'about.mission', { multiline: true, full: true })}
    ${inputField('Текст о команде', 'about.teamIntro', { multiline: true, full: true })}
    </div></div></details>`;
  sectionsRoot.innerHTML = `${general}
    ${collectionEditor('benefits', 'Преимущества', { title: '', text: '' })}
    ${collectionEditor('services', 'Услуги и цены', { title: '', description: '', price: '', duration: '', image: '', alt: '' })}
    ${collectionEditor('projects', 'Выполненные работы', { title: '', location: '', year: '', area: '', cost: '', description: '', image: '', alt: '' })}
    ${collectionEditor('team', 'Команда', { name: '', role: '', image: '' })}
    ${collectionEditor('licenses', 'Документы', { name: '', details: '', file: '' })}
    ${collectionEditor('news', 'Новости', { title: '', date: '', summary: '', image: '' })}`;

  sectionsRoot.querySelectorAll('[data-path]').forEach((input) => {
    input.addEventListener('input', () => setAtPath(content, input.dataset.path, input.value));
  });
  sectionsRoot.querySelectorAll('[data-add]').forEach((button) => {
    button.addEventListener('click', () => {
      const defaults = JSON.parse(button.dataset.defaults || '{}');
      content[button.dataset.add].push(defaults);
      renderAdmin();
      const detail = [...sectionsRoot.querySelectorAll('.admin-section')].find((item) => item.querySelector(`[data-add="${button.dataset.add}"]`));
      detail?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  });
  sectionsRoot.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.remove;
      const index = Number(button.dataset.index);
      content[key].splice(index, 1);
      renderAdmin();
    });
  });
  sectionsRoot.querySelectorAll('[data-upload-path]').forEach((input) => {
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const status = input.closest('.upload-row').querySelector('.upload-status');
      status.textContent = 'Загружаем…';
      try {
        const result = await api('/api/admin/upload', {
          method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': csrfToken }, body: file
        });
        setAtPath(content, input.dataset.uploadPath, result.url);
        const related = input.closest('.admin-field').querySelector(`[data-path="${CSS.escape(input.dataset.uploadPath)}"]`);
        if (related) related.value = result.url;
        status.textContent = 'Фото загружено. Сохраните изменения.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        input.value = '';
      }
    });
  });
}

async function enterPanel() {
  const loaded = await api('/api/admin/content');
  content = loaded;
  renderAdmin();
  loginPanel.hidden = true;
  adminPanel.hidden = false;
}

document.querySelector('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = document.querySelector('#login-status');
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  status.textContent = 'Проверяем пароль…';
  try {
    const result = await api('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: new FormData(event.currentTarget).get('password') })
    });
    csrfToken = result.csrf;
    await enterPanel();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#save-button').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const status = document.querySelector('#save-status');
  button.disabled = true;
  status.textContent = 'Сохраняем изменения…';
  try {
    const result = await api('/api/admin/content', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken }, body: JSON.stringify(content)
    });
    status.textContent = result.message;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#logout-button').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrfToken } }); } catch { /* session can expire on its own */ }
  csrfToken = '';
  content = null;
  adminPanel.hidden = true;
  loginPanel.hidden = false;
  document.querySelector('#admin-password').value = '';
});

try {
  const session = await api('/api/admin/session');
  csrfToken = session.csrf;
  await enterPanel();
} catch { /* show the login panel */ }
