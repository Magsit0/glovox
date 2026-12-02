import { areas } from './catalog.js';
import { icon } from './icons.js';

const items = areas.flatMap((area) => area.items.map((item) => ({ ...item, area })));
const itemById = new Map(items.map((item) => [item.id, item]));
const storageKey = 'glovox-home-proposal-02';
const seedFavorites = ['marketing.weekly', 'paid-media', 'cierre-mensual'];
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
const favorites = new Set((Array.isArray(saved?.favorites) ? saved.favorites : seedFavorites).filter((id) => itemById.has(id)));
const input = document.querySelector('#search-input');
const dialog = document.querySelector('#destination-dialog');
const areaRoot = document.querySelector('#areas');
const favoritesGroup = document.querySelector('#favorites');
const favoritesList = document.querySelector('#favorites-list');
let query = '';
let resultItems = items;
let enterTarget = null;
let dialogTrigger = null;
let statusTimer;
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function searchable(text) {
  const plain = normalize(text);
  return [plain.replace(/[^a-z0-9]+/g, ' '), plain.replace(/[^a-z0-9\s]+/g, '')];
}
function matches(text, tokens) {
  const [spaced, joined] = searchable(text);
  return tokens.every((token) => spaced.includes(token) || joined.includes(token));
}
function queryTokens() { return searchable(query.trim())[0].split(/\s+/).filter(Boolean); }
function saveFavorites() {
  try { localStorage.setItem(storageKey, JSON.stringify({ favorites: [...favorites] })); } catch { /* Continue in memory when storage is unavailable. */ }
}
function row(item, isFavoriteRow = false) {
  return `<li class="dashboard-row" data-item="${item.id}"><a class="entry-link" data-dashboard="${item.id}" href="?dashboard=${encodeURIComponent(item.path)}"><span class="entry-name">${escapeHtml(item.name)}</span><span class="entry-description">${escapeHtml(item.description)}</span>${isFavoriteRow ? `<span class="entry-context">${item.area.name}</span>` : '<kbd class="enter-hint" aria-hidden="true">↵</kbd>'}</a><button class="star-button" type="button" data-favorite="${item.id}" aria-label="Favorito: ${escapeHtml(item.name)}" aria-pressed="false">${icon('star')}</button></li>`;
}

document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
const railLabels = ['Marketing', 'Finanzas', 'Operación', 'Club', 'Cierres', 'Reportes'];
document.querySelector('#area-rail').innerHTML = areas.map((area, index) => `<a href="#area-${area.id}">${railLabels[index]}</a>`).join('');
areaRoot.innerHTML = areas.map((area) => `<section class="area" id="area-${area.id}" aria-labelledby="heading-${area.id}"><div class="area-heading"><div class="heading-content"><h2 id="heading-${area.id}" tabindex="-1">${area.name}<span class="group-count" data-count="${area.id}">${area.items.length}</span></h2><p class="area-description">${area.description}</p></div></div><div class="area-content"><ul class="dashboard-list">${area.items.map((item) => row(itemById.get(item.id))).join('')}</ul></div></section>`).join('');
// Keep nodes stable when filtering and starring so keyboard focus is preserved.
favoritesList.innerHTML = items.map((item) => row(item, true)).join('');

function markLastVisibleRows() {
  document.querySelectorAll('.dashboard-list').forEach((list) => {
    list.querySelectorAll('.last-visible').forEach((element) => element.classList.remove('last-visible'));
    [...list.children].filter((element) => !element.hidden).at(-1)?.classList.add('last-visible');
  });
}
function updateFavorites() {
  document.querySelectorAll('[data-favorite]').forEach((button) => {
    const pressed = favorites.has(button.dataset.favorite);
    button.setAttribute('aria-pressed', String(pressed));
    button.title = pressed ? 'Quitar de favoritos' : 'Agregar a favoritos';
  });
  [...favoritesList.children].forEach((element) => { element.hidden = !favorites.has(element.dataset.item); });
  document.querySelector('#favorites-count').textContent = favorites.size;
  document.querySelector('#favorites-count').setAttribute('aria-label', `${favorites.size} dashboards`);
  document.querySelector('#favorites-empty').hidden = favorites.size > 0;
  markLastVisibleRows();
}
function updateStatus() {
  const status = document.querySelector('#search-status');
  const text = !query.trim() ? '29 dashboards en 6 áreas.' : resultItems.length === 0 ? `Sin resultados para «${query}»` : `${resultItems.length} ${resultItems.length === 1 ? 'resultado' : 'resultados'} para «${query}»`;
  status.textContent = text;
  if (enterTarget) {
    const hint = document.createElement('span'); hint.className = 'sr-only';
    hint.textContent = ` Enter abre ${itemById.get(enterTarget.dataset.dashboard).name}.`;
    status.append(hint);
  }
}
function filter() {
  const tokens = queryTokens();
  const searching = query.trim().length > 0;
  resultItems = items.filter((item) => matches(`${item.area.name} ${item.name} ${item.description} ${item.aliases || ''} ${item.path}`, tokens));
  const visibleIds = new Set(resultItems.map((item) => item.id));
  document.body.dataset.searching = String(searching);
  favoritesGroup.hidden = searching;
  document.querySelector('#area-rail').hidden = searching;
  document.querySelector('#clear-search').hidden = !query;
  document.querySelector('.search-shortcut').hidden = !!query;
  for (const area of areas) {
    const section = document.querySelector(`#area-${area.id}`);
    const count = area.items.filter((item) => visibleIds.has(item.id)).length;
    section.hidden = count === 0;
    const counter = section.querySelector('[data-count]');
    counter.textContent = count;
    counter.setAttribute('aria-label', `${count} ${count === 1 ? 'dashboard' : 'dashboards'}`);
    section.querySelectorAll('[data-item]').forEach((element) => { element.hidden = !visibleIds.has(element.dataset.item); });
  }
  areaRoot.querySelectorAll('.enter-target').forEach((link) => link.classList.remove('enter-target'));
  enterTarget = null;
  if (searching && resultItems.length) {
    const item = resultItems.find((item) => matches(item.name, tokens)) || resultItems[0];
    enterTarget = [...areaRoot.querySelectorAll('[data-dashboard]')].find((link) => link.dataset.dashboard === item.id);
    enterTarget.classList.add('enter-target');
  }
  document.querySelector('#empty-state').hidden = resultItems.length > 0;
  document.querySelector('#empty-copy').textContent = `No hay dashboards que coincidan con «${query}». Prueba con el nombre del área o del evento.`;
  markLastVisibleRows();
  clearTimeout(statusTimer);
  statusTimer = setTimeout(updateStatus, searching ? 400 : 0);
}
function clearSearch() { query = ''; input.value = ''; filter(); input.focus({ preventScroll: true }); }
function visibleLinks() { return [...document.querySelectorAll('.entry-link')].filter((link) => !link.closest('[hidden]')); }
function focusRow(link) { link.focus({ preventScroll: true }); link.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }
function openDestination(item, trigger) {
  dialogTrigger = trigger;
  document.querySelector('#destination-title').textContent = item.name;
  document.querySelector('#destination-area').textContent = item.area.name;
  document.querySelector('#destination-description').textContent = item.description;
  document.querySelector('#destination-route').textContent = item.path;
  dialog.showModal();
  document.querySelector('#back-to-list').focus();
}

input.addEventListener('input', () => {
  const wasSearching = !!query.trim(); query = input.value;
  filter();
  if (!wasSearching && query.trim()) window.scrollTo({ top: 0, behavior: 'instant' });
});
document.querySelector('.search').addEventListener('submit', (event) => { event.preventDefault(); });
document.querySelector('#clear-search').addEventListener('click', clearSearch);
document.querySelector('#reset-search').addEventListener('click', clearSearch);
document.querySelector('#directory').addEventListener('click', (event) => {
  const button = event.target.closest('[data-favorite]');
  if (button) {
    const id = button.dataset.favorite;
    const inFavorites = favoritesList.contains(button);
    const previousButtons = [...favoritesList.querySelectorAll('[data-favorite]')].filter((node) => !node.closest('[hidden]'));
    const previousIndex = previousButtons.indexOf(button);
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    updateFavorites(); saveFavorites();
    if (inFavorites && !favorites.has(id)) {
      const nextButtons = [...favoritesList.querySelectorAll('[data-favorite]')].filter((node) => !node.closest('[hidden]'));
      (nextButtons[previousIndex] || nextButtons.at(-1) || document.querySelector('#heading-favorites')).focus({ preventScroll: true });
    } else button.focus({ preventScroll: true });
    document.querySelector('#announcement').textContent = `${itemById.get(id).name}: ${favorites.has(id) ? 'agregado a' : 'quitado de'} favoritos.`;
    return;
  }
  const link = event.target.closest('[data-dashboard]');
  if (link && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
    event.preventDefault(); openDestination(itemById.get(link.dataset.dashboard), link);
  }
});
document.addEventListener('keydown', (event) => {
  if (dialog.open || event.isComposing || event.keyCode === 229) return;
  const target = event.target;
  const inField = target.matches('input,textarea,select') || target.isContentEditable;
  if ((!inField && event.key === '/') || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault(); input.focus(); input.select(); return;
  }
  if (target === input) {
    if (event.key === 'Escape' && query) { event.preventDefault(); clearSearch(); }
    if (event.key === 'Enter' && enterTarget) { event.preventDefault(); openDestination(itemById.get(enterTarget.dataset.dashboard), input); }
    if (event.key === 'ArrowDown') { const first = visibleLinks()[0]; if (first) { event.preventDefault(); focusRow(first); } }
  } else if (target.matches('.entry-link') && ['ArrowDown','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const links = visibleLinks(); const position = links.indexOf(target);
    if (event.key === 'ArrowUp' && position === 0) input.focus();
    else { const next = links[position + (event.key === 'ArrowDown' ? 1 : -1)]; if (next) focusRow(next); }
  }
});
for (const id of ['close-dialog','back-to-list']) document.querySelector(`#${id}`).addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  const box = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
});
dialog.addEventListener('close', () => {
  (dialogTrigger?.isConnected && !dialogTrigger.closest('[hidden]') ? dialogTrigger : input).focus({ preventScroll: true });
  if (new URLSearchParams(location.search).has('dashboard')) history.replaceState({}, '', location.pathname);
});
updateFavorites(); filter(); updateStatus();
const destination = new URLSearchParams(location.search).get('dashboard');
const requestedItem = items.find((item) => item.path === destination);
if (requestedItem) openDestination(requestedItem, input);
