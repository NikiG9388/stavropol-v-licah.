const $ = selector => document.querySelector(selector);
const story = $('#story');
const lightbox = $('#lightbox');
const preview = $('#preview');
const markers = [];
const routes = [];
let chosen = 1;
let opened = 1;
let photoIndex = 0;
let map;
let allBounds;
const draft = typeof editorialNotes !== 'undefined';
if (draft) $('.draft').hidden = false;

const external = (url, label) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
const sourceLinks = sources => `<ul>${sources.map(([label, url]) => `<li>${external(url, label)}</li>`).join('')}</ul>`;
const streetName = i => (i === 7 ? 'Проспект ' : 'Улица ') + streets[i].street;
const normalize = text => text.toLowerCase().replaceAll('ё', 'е').trim();
const photos = i => streets[i].photos ?? [];

function choose(i, move = false) {
  chosen = i;
  const entry = streets[i];
  const portrait = photos(i)[0];
  const cover = portrait
    ? `<img class="cover" src="${portrait.src}" alt="${portrait.title}">`
    : `<div class="cover-placeholder" aria-hidden="true">${entry.icon}</div>`;
  preview.innerHTML = `${cover}<p class="street-type">${streetName(i)}</p><h3>${entry.name}</h3>
    <p class="subtle">${entry.years}</p><p>${entry.summary}</p><button class="archive-link" type="button">Читать историю</button>`;
  preview.querySelector('button').addEventListener('click', () => openStory(i));
  for (const button of $('#streets').children) {
    button.setAttribute('aria-pressed', Number(button.dataset.index) === i);
  }
  routes.forEach((route, n) => route.setStyle({ color: n === i ? '#842b38' : '#a0683c', weight: n === i ? 6 : 4 }));
  markers.forEach((marker, n) => marker.getElement()?.classList.toggle('selected', n === i));
  if (move && routes[i]) map.fitBounds(routes[i].getBounds(), { padding: [28, 28], maxZoom: 16 });
}

function updateList() {
  const tokens = normalize($('#search').value).split(/\s+/).filter(Boolean);
  let total = 0;
  [...$('#streets').children].forEach((button, i) => {
    const target = normalize([streetName(i), streets[i].name, streets[i].former].join(' '));
    const visible = tokens.every(token => target.includes(token));
    button.hidden = !visible;
    if (visible) total++;
  });
  $('#count').textContent = total ? `Улиц в списке: ${total}` : 'Улицы не найдены';
}

function renderGallery() {
  const collection = photos(opened);
  if (!collection.length) return;
  const photo = collection[photoIndex];
  const caption = `${photo.title}. ${photo.credit}. ${external(photo.page, 'Источник и условия использования')}`;
  const controls = collection.length > 1 ? `<div class="gallery-controls"><button type="button" data-step="-1">Назад</button><span>${photoIndex + 1} / ${collection.length}</span><button type="button" data-step="1">Далее</button></div>` : '';
  const gallery = $('#gallery');
  gallery.innerHTML = `<figure><button class="photo-button" type="button" aria-label="Увеличить изображение"><img src="${photo.src}" alt="${photo.title}"></button><figcaption>${caption}</figcaption></figure>${controls}`;
  gallery.querySelector('.photo-button').onclick = () => {
    renderLightbox();
    lightbox.showModal();
  };
  bindGalleryNavigation(gallery, collection.length);
  if (lightbox.open) renderLightbox();
}

function renderLightbox() {
  const photo = photos(opened)[photoIndex];
  const collection = photos(opened);
  const container = $('#large-photo');
  const controls = collection.length > 1 ? `<div class="gallery-controls"><button type="button" data-step="-1">Назад</button><span>${photoIndex + 1} / ${collection.length}</span><button type="button" data-step="1">Далее</button></div>` : '';
  container.innerHTML = `<figure><img src="${photo.src}" alt="${photo.title}"><figcaption>${photo.title}. ${photo.credit}. ${external(photo.page, 'Источник и условия использования')}</figcaption></figure>${controls}`;
  bindGalleryNavigation(container, collection.length);
}

function bindGalleryNavigation(container, length) {
  container.querySelectorAll('[data-step]').forEach(button => button.onclick = () => {
    photoIndex = (photoIndex + Number(button.dataset.step) + length) % length;
    renderGallery();
    container.querySelector(`[data-step="${button.dataset.step}"]`)?.focus();
  });
}

function openStory(i) {
  opened = i;
  photoIndex = 0;
  const entry = streets[i];
  const note = draft ? editorialNotes[i] : null;
  $('#story-content').innerHTML = `<p class="eyebrow"><span></span>${streetName(i)}</p><h2 id="story-title">${entry.name}</h2><p class="subtle">${entry.years}</p>
    <div id="gallery">${photos(i).length ? '' : '<p class="subtle">Изображения с подтверждёнными правами для этой карточки пока не опубликованы.</p>'}</div>
    <h3>Биография</h3>${entry.bio.map(p => `<p>${p}</p>`).join('')}
    <h3>История улицы</h3><p>${entry.history}</p>
    <p><strong>Прежние названия</strong><br>${entry.former || 'В использованных источниках не установлены.'}</p>
    ${note ? `<aside class="editorial"><h3>Редакционная проверка</h3><p>${note[0]}</p>${note[1] ? sourceLinks(note[1]) : ''}</aside>` : ''}
    <h3>Источники</h3>${sourceLinks(entry.sources)}`;
  renderGallery();
  if (!story.open) story.showModal();
  story.scrollTop = 0;
}

for (const dialog of [story, lightbox]) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    const length = photos(opened).length;
    if (length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    if (lightbox.open && dialog === story) return;
    event.preventDefault();
    photoIndex = (photoIndex + (event.key === 'ArrowRight' ? 1 : -1) + length) % length;
    renderGallery();
  });
}

streets.forEach((entry, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'street';
  button.dataset.index = i;
  button.innerHTML = `<span aria-hidden="true" class="symbol">${entry.icon}</span><span>${i === 7 ? 'Проспект ' : ''}${entry.street}</span>`;
  button.onclick = () => { choose(i, true); openStory(i); };
  $('#streets').append(button);
});
$('#search').addEventListener('input', updateList);
$('#search').addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    $('#streets button:not([hidden])')?.click();
  }
});
$('#source-list').innerHTML = streets.map((entry, i) => `<details><summary>${streetName(i)}</summary>${sourceLinks(entry.sources)}</details>`).join('');
updateList();
choose(chosen);

function mapMessage(message) {
  const status = $('#map-status');
  status.textContent = message;
  status.hidden = !message;
}
if (window.L && typeof streetGeometry !== 'undefined') {
  map = L.map('map', { scrollWheelZoom: false, zoomControl: false }).setView([45.035, 41.966], 12);
  map.attributionControl.setPrefix(false);
  L.control.zoom({ zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(map);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  let hasTile = false;
  tiles.on('tileload', () => { hasTile = true; mapMessage(''); });
  tiles.on('tileerror', () => { if (!hasTile) mapMessage('Подложка временно недоступна. Улицы и карточки доступны.'); });
  allBounds = L.latLngBounds([]);
  streetGeometry.forEach((segments, i) => {
    const route = L.polyline(segments, { color: '#a0683c', weight: 4, opacity: .8 }).addTo(map);
    allBounds.extend(route.getBounds());
    const center = route.getBounds().getCenter();
    const points = segments.flat().map(p => L.latLng(p));
    const position = points.reduce((a, b) => center.distanceTo(a) < center.distanceTo(b) ? a : b);
    const marker = L.marker(position, {
      icon: L.divIcon({ className: 'medal', html: streets[i].icon, iconSize: [38, 38] }),
      title: streetName(i)
    }).addTo(map).bindTooltip(streetName(i), { direction: 'top', offset: [0, -16] });
    for (const layer of [route, marker]) {
      layer.on('mouseover', () => { if (matchMedia('(hover: hover)').matches) choose(i); });
      layer.on('click', () => { choose(i); openStory(i); });
    }
    marker.getElement().setAttribute('aria-label', streetName(i));
    marker.getElement().addEventListener('focus', () => choose(i));
    routes.push(route);
    markers.push(marker);
  });
  const reset = () => map.fitBounds(allBounds, { padding: [23, 23], maxZoom: 14 });
  $('#reset').onclick = reset;
  reset();
  choose(chosen);
} else {
  $('#reset').hidden = true;
  mapMessage('Карта недоступна. Истории можно открыть через список улиц.');
}
