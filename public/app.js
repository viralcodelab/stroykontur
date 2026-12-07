const page = document.body.dataset.page || 'home';
let leadProvider = 'node';
const navItems = [
  ['index.html', 'Главная', 'home'], ['services.html', 'Услуги', 'services'], ['projects.html', 'Наши работы', 'projects'],
  ['about.html', 'О нас и новости', 'about'], ['contacts.html', 'Контакты', 'contacts']
];

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const safePhone = (value = '') => String(value).replace(/[^+\d]/g, '');
const mediaUrl = (value = '') => {
  const src = String(value).trim();
  if ((src.startsWith('/uploads/') || src.startsWith('/cms-media/')) && !src.includes('..')) return src;
  try {
    const url = new URL(src);
    if (url.protocol === 'https:' && url.hostname === 'images.unsplash.com') return url.href;
  } catch { /* use the empty fallback below */ }
  return '';
};
const externalUrl = (value = '') => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
};

const pageTitle = {
  home: 'Строительная компания с полным циклом работ', services: 'Строительные услуги', projects: 'Выполненные работы',
  about: 'О компании и новости', contacts: 'Контакты компании'
};

function renderHeader(data) {
  const c = data.company || {};
  const currentLinks = navItems.map(([href, label, key]) => `<li><a href="/${href}"${page === key ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
  document.querySelector('#site-header').innerHTML = `
    <header class="site-header">
      <div class="contact-strip"><div class="wrap contact-strip-inner"><span class="strip-note">Строим и ремонтируем по договору</span><div class="strip-actions"><a class="phone-link" href="tel:${esc(safePhone(c.phone))}">${esc(c.phone || 'Добавьте телефон')}</a><a class="button button-small" href="#request">Заказать звонок</a></div></div></div>
      <div class="wrap nav-row">
        <a class="brand" href="/index.html" aria-label="${esc(c.name || 'Строительная компания')} — главная"><span class="brand-mark" aria-hidden="true">СК</span><span class="brand-name">${esc(c.name || 'СтройКонтур')}<small>строительная компания</small></span></a>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav"><span class="menu-lines" aria-hidden="true"><i></i><i></i><i></i></span><span>Меню</span></button>
        <nav class="primary-nav" id="primary-nav" aria-label="Основная навигация"><ul>${currentLinks}</ul></nav>
      </div>
    </header>`;

  const menu = document.querySelector('#primary-nav');
  const toggle = document.querySelector('.menu-toggle');
  const wide = window.matchMedia('(min-width: 1000px)');
  const syncMenu = () => {
    menu.hidden = !wide.matches && toggle.getAttribute('aria-expanded') !== 'true';
    if (wide.matches) toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    menu.hidden = open;
  });
  wide.addEventListener('change', syncMenu);
  syncMenu();
}

function sectionTitle(title, copy = '', link = '') {
  return `<div class="section-heading"><div><h2>${esc(title)}</h2>${copy ? `<p>${esc(copy)}</p>` : ''}</div>${link}</div>`;
}

function imageTag(url, alt, className = '', lazy = true, width = 900, height = 620) {
  const src = mediaUrl(url);
  if (!src) return `<div class="image-placeholder ${className}" role="img" aria-label="Фотография не добавлена"><span>Добавьте фотографию</span></div>`;
  return `<img class="${className}" src="${esc(src)}" alt="${esc(alt || '')}" width="${width}" height="${height}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high" decoding="async"'}>`;
}

function serviceCard(item, index) {
  return `<article class="service-card">
    <a class="card-image-link" href="/services.html" aria-label="Подробнее: ${esc(item.title)}">${imageTag(item.image, item.alt || item.title)}</a>
    <div class="service-card-body"><span class="card-index">${String(index + 1).padStart(2, '0')}</span><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>
      <div class="service-meta"><span><small>Стоимость</small><strong>${esc(item.price)}</strong></span><span><small>Сроки</small><strong>${esc(item.duration)}</strong></span></div>
      <a class="text-link" href="#request">Обсудить проект <span aria-hidden="true">↗</span></a>
    </div>
  </article>`;
}

function projectCard(item) {
  return `<article class="project-card">
    <a class="project-image" href="/projects.html" aria-label="Подробнее о проекте ${esc(item.title)}">${imageTag(item.image, item.alt || item.title)}</a>
    <div class="project-body"><p class="project-location">${esc(item.location)} <span>${esc(item.year)}</span></p><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>
      <dl class="project-facts"><div><dt>Площадь</dt><dd>${esc(item.area)}</dd></div><div><dt>Стоимость</dt><dd>${esc(item.cost)}</dd></div></dl>
    </div>
  </article>`;
}

function newsCard(item) {
  return `<article class="news-card">${imageTag(item.image, item.title)}<div class="news-card-body"><time>${esc(item.date)}</time><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p></div></article>`;
}

function leadSection(title = 'Расскажите о задаче', copy = 'Оставьте контакты — обсудим проект и подготовим следующий шаг.') {
  return `<section class="lead-section" id="request" aria-labelledby="lead-title"><div class="wrap lead-grid">
    <div class="lead-copy"><p class="eyebrow eyebrow-light">Начнём с разговора</p><h2 id="lead-title">${esc(title)}</h2><p>${esc(copy)}</p><ul class="lead-notes"><li>Уточним объём и сроки</li><li>Сориентируем по стоимости</li><li>Согласуем удобное время звонка</li></ul></div>
    <form class="lead-form" action="${leadProvider === 'netlify' ? '/' : '/api/leads'}" method="post"${leadProvider === 'netlify' ? ' data-netlify="true"' : ''} aria-labelledby="lead-form-title">
      <input type="hidden" name="form-name" value="lead">
      <h3 id="lead-form-title">Заказать расчёт</h3><p class="form-intro">Имя и телефон — и мы свяжемся с вами.</p>
      <div class="field"><label for="lead-name">Ваше имя <span aria-hidden="true">*</span></label><input id="lead-name" name="name" type="text" autocomplete="name" minlength="2" maxlength="100" required></div>
      <div class="field"><label for="lead-phone">Номер телефона <span aria-hidden="true">*</span></label><input id="lead-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" enterkeyhint="done" pattern="[+0-9() .-]{7,24}" aria-describedby="phone-hint" required><small id="phone-hint">Например: +7 900 000-00-00</small></div>
      <div class="honey-field" aria-hidden="true"><label for="company-website">Оставьте это поле пустым</label><input id="company-website" name="company_website" tabindex="-1" autocomplete="off"></div>
      <p class="consent-copy">Отправляя форму, вы соглашаетесь на обработку данных для связи по заявке. <a href="/privacy.html">Подробнее</a>.</p>
      <button class="button button-primary button-submit" type="submit">Отправить заявку</button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>
  </div></section>`;
}

function pageHero(eyebrow, title, copy, image = '') {
  return `<section class="page-hero"><div class="wrap page-hero-inner"><div class="page-hero-copy"><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1><p>${esc(copy)}</p></div>${image ? `<div class="page-hero-image">${imageTag(image, title)}</div>` : '<span class="page-hero-rule" aria-hidden="true"></span>'}</div></section>`;
}

function homePage(data) {
  const h = data.hero || {};
  const benefits = (data.benefits || []).slice(0, 5);
  const services = (data.services || []).slice(0, 3);
  const projects = (data.projects || []).slice(0, 3);
  return `<section class="home-hero"><div class="wrap home-hero-grid"><div class="home-hero-copy"><p class="eyebrow eyebrow-light">${esc(h.eyebrow)}</p><h1>${esc(h.title)}</h1><p class="hero-description">${esc(h.description)}</p><div class="hero-actions"><a class="button button-primary" href="#request">Рассчитать стоимость</a><a class="hero-secondary" href="/projects.html">Посмотреть работы <span aria-hidden="true">↗</span></a></div><div class="hero-assurance"><span class="assurance-icon" aria-hidden="true">✓</span><p>Предварительная консультация<br><strong>без обязательств</strong></p></div></div>
    <div class="home-hero-visual">${imageTag(h.image, h.imageAlt, 'hero-image', false, 1500, 1100)}<div class="hero-image-caption"><span>От первой сметы до сдачи объекта</span><span class="caption-line" aria-hidden="true"></span></div><div class="hero-corner" aria-hidden="true">СК</div></div></div><div class="hero-bottomline"><div class="wrap"><span>Строительство</span><span>Ремонт</span><span>Инженерные системы</span><span>Контроль качества</span></div></div></section>
    <section class="intro-section section-pad"><div class="wrap intro-grid"><div><p class="eyebrow">${esc(data.company?.name || 'Строительная компания')}</p><h2>Порядок на стройке начинается с понятного плана</h2></div><div><p class="intro-copy">${esc(data.about?.history || '')}</p><a class="text-link" href="/about.html">Познакомиться с компанией <span aria-hidden="true">↗</span></a></div></div></section>
    <section class="benefits-section"><div class="wrap">${sectionTitle('Работаем прозрачно на каждом этапе', 'Решения, сроки и ответственность понятны ещё до начала работ.')}
      <div class="benefit-grid">${benefits.map((item, index) => `<article class="benefit-item"><span class="benefit-check" aria-hidden="true">✓</span><div><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div></article>`).join('')}</div>
    </div></section>
    <section class="services-section section-pad"><div class="wrap">${sectionTitle('Что мы строим и ремонтируем', 'Основные направления работ. Состав и стоимость уточняются после осмотра объекта.', '<a class="text-link" href="/services.html">Все услуги <span aria-hidden="true">↗</span></a>')}
      <div class="service-grid">${services.map(serviceCard).join('')}</div>
    </div></section>
    <section class="projects-section section-pad"><div class="wrap">${sectionTitle('Объекты и проекты', 'Примеры выполненных работ и подхода к деталям.', '<a class="text-link" href="/projects.html">Все работы <span aria-hidden="true">↗</span></a>')}
      <div class="project-grid">${projects.map(projectCard).join('')}</div>
    </div></section>
    ${leadSection('Обсудим ваш проект?', 'Оставьте номер — уточним детали, расскажем о вариантах и договоримся о следующем шаге.')}`;
}

function servicesPage(data) {
  const rows = (data.services || []).map((item, index) => `<article class="service-detail"><div class="service-detail-image">${imageTag(item.image, item.alt || item.title)}</div><div class="service-detail-copy"><p class="eyebrow">Направление ${String(index + 1).padStart(2, '0')}</p><h2>${esc(item.title)}</h2><p>${esc(item.description)}</p><div class="detail-stats"><div><span>Стоимость</span><strong>${esc(item.price)}</strong></div><div><span>Сроки</span><strong>${esc(item.duration)}</strong></div></div><a class="button button-primary" href="#request">Заказать расчёт</a></div></article>`).join('');
  return `${pageHero('Наши услуги', pageTitle.services, 'Собираем решение под задачу, согласуем состав работ и заранее объясняем, от чего зависит цена.')}<section class="services-list section-pad"><div class="wrap">${rows || '<p>Добавьте услуги в панели управления.</p>'}</div></section>${leadSection('Нужна точная смета?', 'Оставьте телефон. Уточним объект и подскажем, как рассчитать стоимость.')}`;
}

function projectsPage(data) {
  return `${pageHero('Портфолио', pageTitle.projects, 'Показываем состав работ, адрес объекта, площадь и ориентировочную стоимость.')}<section class="section-pad portfolio-section"><div class="wrap"><div class="project-grid project-grid-full">${(data.projects || []).map(projectCard).join('') || '<p>Добавьте проекты в панели управления.</p>'}</div></div></section>${leadSection('Есть похожая задача?', 'Расскажите, что нужно построить или обновить — подготовим план работ.')}`;
}

function aboutPage(data) {
  const team = (data.team || []).map((person) => `<article class="team-card">${imageTag(person.image, person.name)}<div><h3>${esc(person.name)}</h3><p>${esc(person.role)}</p></div></article>`).join('');
  const licenses = (data.licenses || []).map((item) => `<article class="license-item"><span class="license-icon" aria-hidden="true">PDF</span><div><h3>${esc(item.name)}</h3><p>${esc(item.details)}</p>${externalUrl(item.file) || (String(item.file || '').startsWith('/uploads/') ? esc(item.file) : '') ? `<a class="text-link" href="${esc(externalUrl(item.file) || item.file)}" target="_blank" rel="noopener">Открыть документ <span aria-hidden="true">↗</span></a>` : ''}</div></article>`).join('');
  const news = (data.news || []).map(newsCard).join('');
  return `${pageHero('О компании', pageTitle.about, data.about?.mission || '', data.hero?.image)}
    <section class="about-story section-pad"><div class="wrap story-grid"><p class="eyebrow">Наш подход</p><div><h2>Решаем строительные задачи по шагам и с ответственностью</h2><p>${esc(data.about?.history || '')}</p></div></div></section>
    <section class="team-section"><div class="wrap">${sectionTitle('Команда проекта', data.about?.teamIntro || '')}<div class="team-grid">${team}</div></div></section>
    <section class="licenses-section section-pad"><div class="wrap">${sectionTitle('Документы и квалификация', 'Загрузите сканы действующих документов и добавьте реквизиты компании.')}
      <div class="license-list">${licenses || '<p>Добавьте документы в панели управления.</p>'}</div></div></section>
    <section class="news-section section-pad"><div class="wrap">${sectionTitle('Новости компании', 'Обновления о ходе работ и новых проектах.')}<div class="news-grid">${news || '<p>Добавьте новости в панели управления.</p>'}</div></div></section>
    ${leadSection()}`;
}

function contactsPage(data) {
  const c = data.company || {};
  const telegram = externalUrl(c.telegram);
  const whatsapp = externalUrl(c.whatsapp);
  const addressIsPlaceholder = !c.address || /укажите|добавьте/i.test(c.address);
  const mapQuery = data.mapQuery || (!addressIsPlaceholder ? c.address : '');
  const mapUrl = mapQuery ? `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed` : '';
  return `${pageHero('Как нас найти', pageTitle.contacts, 'Позвоните, напишите или оставьте заявку. Подскажем, с чего начать работу над объектом.')}<section class="contacts-section section-pad"><div class="wrap contacts-grid">
    <div class="contact-details"><article class="contact-block"><span class="contact-label">Телефон</span><a class="contact-value" href="tel:${esc(safePhone(c.phone))}">${esc(c.phone || 'Добавьте телефон')}</a><span>${esc(c.workingHours || '')}</span></article>
      <article class="contact-block"><span class="contact-label">Электронная почта</span><a class="contact-value" href="mailto:${esc(c.email || '')}">${esc(c.email || 'Добавьте адрес')}</a></article>
      <article class="contact-block"><span class="contact-label">Мессенджеры</span><div class="social-links">${telegram ? `<a href="${esc(telegram)}" target="_blank" rel="noopener">Telegram <span aria-hidden="true">↗</span></a>` : ''}${whatsapp ? `<a href="${esc(whatsapp)}" target="_blank" rel="noopener">WhatsApp <span aria-hidden="true">↗</span></a>` : ''}${!telegram && !whatsapp ? '<span>Добавьте ссылки в панели управления.</span>' : ''}</div></article>
      <article class="contact-block"><span class="contact-label">Адрес офиса</span><span class="contact-value">${esc(c.address || 'Добавьте адрес')}</span></article>
    </div>
    <div class="map-panel">${mapUrl ? `<iframe title="Карта проезда к офису" src="${esc(mapUrl)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>` : '<div class="map-placeholder"><span class="map-pin" aria-hidden="true">●</span><strong>Добавьте адрес офиса</strong><p>Карта появится автоматически после заполнения адреса в панели управления.</p></div>'}</div>
  </div></section>
  <section class="requisites-section"><div class="wrap requisites-box"><div><p class="eyebrow">Документы</p><h2>Реквизиты компании</h2></div><p>${esc(c.requisites || 'Добавьте реквизиты компании в панели управления.')}</p></div></section>
  ${leadSection('Остались вопросы?', 'Оставьте номер телефона — мы свяжемся с вами в рабочее время.')}`;
}

function renderFooter(data) {
  const c = data.company || {};
  document.querySelector('#site-footer').innerHTML = `<footer class="site-footer"><div class="wrap footer-top"><a class="brand brand-footer" href="/index.html"><span class="brand-mark" aria-hidden="true">СК</span><span class="brand-name">${esc(c.name || 'СтройКонтур')}<small>строительная компания</small></span></a><p>Строительство, ремонт и инженерные работы с понятной сметой.</p><a class="footer-phone" href="tel:${esc(safePhone(c.phone))}">${esc(c.phone || '')}</a></div><div class="wrap footer-bottom"><span>© ${new Date().getFullYear()} ${esc(c.name || 'СтройКонтур')}</span><div><a href="/privacy.html">Обработка данных</a><a href="/admin.html">Панель управления</a></div></div></footer>`;
}

function connectForms() {
  document.querySelectorAll('.lead-form').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('[type="submit"]');
    const status = form.querySelector('.form-status');
    button.disabled = true;
    button.textContent = 'Отправляем…';
    status.textContent = 'Передаём заявку. Это может занять несколько секунд.';
    try {
      let response;
      let result = {};
      if (leadProvider === 'netlify') {
        const body = new URLSearchParams(new FormData(form)).toString();
        response = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
        if (!response.ok) throw new Error('Netlify не принял заявку. Попробуйте ещё раз.');
      } else {
        const body = Object.fromEntries(new FormData(form).entries());
        response = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Не удалось отправить заявку.');
      }
      form.reset();
      status.textContent = result.message || 'Заявка отправлена. Мы свяжемся с вами.';
      status.classList.add('status-success');
    } catch (error) {
      status.textContent = error.message || 'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.';
      status.classList.remove('status-success');
    } finally {
      button.disabled = false;
      button.textContent = 'Отправить заявку';
    }
  }));
}

async function initialize() {
  try {
    let response = await fetch('/api/content', { headers: { Accept: 'application/json' } });
    if (response.ok) {
      leadProvider = 'node';
    } else {
      response = await fetch('/data/site-content.json', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Не удалось загрузить содержимое.');
      leadProvider = 'netlify';
    }
    const data = await response.json();
    renderHeader(data);
    renderFooter(data);
    const renderers = { home: homePage, services: servicesPage, projects: projectsPage, about: aboutPage, contacts: contactsPage };
    document.querySelector('#main').innerHTML = (renderers[page] || homePage)(data);
    connectForms();
  } catch {
    document.querySelector('#main').innerHTML = '<section class="error-section"><h1>Не удалось загрузить сайт</h1><p>Для локального просмотра запустите <code>npm start</code>. Для Netlify выполните <code>npm run build</code> перед публикацией.</p></section>';
  }
}

initialize();
