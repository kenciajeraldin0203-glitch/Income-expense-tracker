'use strict';

/* ===== Constants ===== */
const STORAGE_KEY = 'incomeExpenseTracker.transactions';
const THEME_KEY = 'incomeExpenseTracker.theme';
const BASE_CURRENCY = 'INR';
const CATEGORIES = ['Salary', 'Allowance', 'Freelance', 'Food', 'Transport', 'Shopping', 'Bills', 'Education', 'Entertainment', 'Other'];
const MAX_AMOUNT = 1000000000;

/* ===== DOM helpers ===== */
const $ = (selector) => document.querySelector(selector);
const els = {
  form: $('#transaction-form'),
  description: $('#description'),
  amount: $('#amount'),
  type: $('#type'),
  category: $('#category'),
  date: $('#date'),
  submitBtn: $('#submit-btn'),
  cancelBtn: $('#cancel-btn'),
  formTitle: $('#form-title'),
  balance: $('#balance'),
  totalIncome: $('#total-income'),
  totalExpense: $('#total-expense'),
  converted: $('#converted'),
  currency: $('#currency'),
  list: $('#transaction-list'),
  emptyState: $('#empty-state'),
  search: $('#search'),
  filterType: $('#filter-type'),
  filterCategory: $('#filter-category'),
  chart: $('#chart'),
  exportBtn: $('#export-btn'),
  themeToggle: $('#theme-toggle')
};

/* ===== State ===== */
let transactions = loadTransactions();
let editingId = null;
let convertRequest = 0;
const rateCache = {};

/* ===== Formatting & utilities ===== */
const moneyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: BASE_CURRENCY });
const formatMoney = (value) => moneyFormatter.format(value);

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const todayISO = () => {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now - offsetMs).toISOString().slice(0, 10);
};

const generateId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const fillSelect = (select, options, firstLabel, firstValue = '') => {
  select.innerHTML = [`<option value="${firstValue}">${firstLabel}</option>`]
    .concat(options.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`))
    .join('');
};

/* ===== Storage ===== */
function loadTransactions() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    console.warn('Could not save to localStorage:', error);
  }
}

/* ===== Calculations ===== */
const getTotals = (items = transactions) => {
  const sumOf = (type) =>
    items.filter((item) => item.type === type).reduce((sum, { amount }) => sum + amount, 0);
  const income = sumOf('income');
  const expense = sumOf('expense');
  return { income, expense, balance: income - expense };
};

const getExpenseByCategory = () => {
  const totals = transactions
    .filter(({ type }) => type === 'expense')
    .reduce((acc, { category, amount }) => ({ ...acc, [category]: (acc[category] || 0) + amount }), {});
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
};

const getVisibleTransactions = () => {
  const query = els.search.value.trim().toLowerCase();
  const type = els.filterType.value;
  const category = els.filterCategory.value;
  return transactions
    .filter((item) => type === 'all' || item.type === type)
    .filter((item) => category === 'all' || item.category === category)
    .filter((item) => item.description.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
};

/* ===== Validation ===== */
function validate({ description, amount, type, category, date }) {
  const errors = {};
  if (!description) errors.description = 'Enter a description.';
  if (amount === '') {
    errors.amount = 'Enter an amount.';
  } else if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    errors.amount = 'Amount must be a number greater than 0.';
  } else if (Number(amount) > MAX_AMOUNT) {
    errors.amount = 'Amount is too large.';
  }
  if (!type) errors.type = 'Choose income or expense.';
  if (!category) errors.category = 'Choose a category.';
  if (!date) errors.date = 'Choose a date.';
  return errors;
}

function showErrors(errors) {
  ['description', 'amount', 'type', 'category', 'date'].forEach((field) => {
    const message = errors[field] || '';
    $(`#${field}-error`).textContent = message;
    els[field].setAttribute('aria-invalid', message ? 'true' : 'false');
  });
}

/* ===== Rendering ===== */
const renderItem = ({ id, description, amount, type, category, date }) => `
  <li class="item ${type}" data-id="${id}">
    <div>
      <p class="item-desc">${escapeHtml(description)}</p>
      <p class="item-meta">${escapeHtml(category)} &bull; ${formatDate(date)}</p>
    </div>
    <p class="item-amount">${type === 'income' ? '+' : '&minus;'}${formatMoney(amount)}</p>
    <div class="item-actions">
      <button type="button" class="btn ghost small" data-action="edit" aria-label="Edit ${escapeHtml(description)}">Edit</button>
      <button type="button" class="btn danger small" data-action="delete" aria-label="Delete ${escapeHtml(description)}">Delete</button>
    </div>
  </li>`;

function renderSummary() {
  const { income, expense, balance } = getTotals();
  els.totalIncome.textContent = formatMoney(income);
  els.totalExpense.textContent = formatMoney(expense);
  els.balance.textContent = formatMoney(balance);
  els.balance.classList.toggle('negative', balance < 0);
  updateConverted(balance);
}

function renderList() {
  const visible = getVisibleTransactions();
  els.list.innerHTML = visible.map(renderItem).join('');
  const isEmpty = visible.length === 0;
  els.emptyState.hidden = !isEmpty;
  if (isEmpty) {
    els.emptyState.textContent = transactions.length === 0
      ? 'No transactions yet. Add your first income or expense using the form.'
      : 'No transactions match your filters.';
  }
  els.exportBtn.disabled = transactions.length === 0;
}

function renderChart() {
  const rows = getExpenseByCategory();
  if (rows.length === 0) {
    els.chart.innerHTML = '<p class="chart-empty">Add an expense to see where your money goes.</p>';
    return;
  }
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  els.chart.innerHTML = rows.map(([name, value]) => {
    const percent = Math.round((value / total) * 100);
    return `
      <div>
        <div class="bar-row-head"><span>${escapeHtml(name)}</span><span>${formatMoney(value)} (${percent}%)</span></div>
        <div class="bar-track" role="img" aria-label="${escapeHtml(name)}: ${percent} percent of expenses">
          <div class="bar-fill" style="width:${percent}%"></div>
        </div>
      </div>`;
  }).join('');
}

function render() {
  renderSummary();
  renderList();
  renderChart();
}

/* ===== Form handling ===== */
function resetForm() {
  editingId = null;
  els.form.reset();
  els.date.value = todayISO();
  els.formTitle.textContent = 'Add a transaction';
  els.submitBtn.textContent = 'Add transaction';
  els.cancelBtn.hidden = true;
  showErrors({});
}

function handleSubmit(event) {
  event.preventDefault();
  const data = {
    description: els.description.value.trim(),
    amount: els.amount.value.trim(),
    type: els.type.value,
    category: els.category.value,
    date: els.date.value
  };
  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    els[Object.keys(errors)[0]].focus();
    return;
  }

  const entry = { ...data, amount: Math.round(Number(data.amount) * 100) / 100 };
  if (editingId) {
    transactions = transactions.map((item) => (item.id === editingId ? { ...item, ...entry } : item));
  } else {
    transactions = [...transactions, { id: generateId(), ...entry }];
  }
  saveTransactions();
  resetForm();
  render();
}

function startEdit(id) {
  const item = transactions.find((t) => t.id === id);
  if (!item) return;
  editingId = id;
  const { description, amount, type, category, date } = item;
  els.description.value = description;
  els.amount.value = amount;
  els.type.value = type;
  els.category.value = category;
  els.date.value = date;
  els.formTitle.textContent = 'Edit transaction';
  els.submitBtn.textContent = 'Save changes';
  els.cancelBtn.hidden = false;
  showErrors({});
  els.form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  els.description.focus();
}

function deleteTransaction(id) {
  const item = transactions.find((t) => t.id === id);
  if (!item || !window.confirm(`Delete "${item.description}"?`)) return;
  transactions = transactions.filter((t) => t.id !== id);
  if (editingId === id) resetForm();
  saveTransactions();
  render();
}

function handleListClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { id } = button.closest('.item').dataset;
  if (button.dataset.action === 'edit') startEdit(id);
  if (button.dataset.action === 'delete') deleteTransaction(id);
}

/* ===== CSV export ===== */
function exportCsv() {
  const csvCell = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const header = ['Date', 'Description', 'Type', 'Category', 'Amount'];
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, description, type, category, amount }) => [date, description, type, category, amount.toFixed(2)]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'transactions.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ===== Currency conversion (fetch + async/await) ===== */
async function getRate(target) {
  if (rateCache[target]) return rateCache[target];
  const response = await fetch(`https://api.frankfurter.app/latest?from=${BASE_CURRENCY}&to=${target}`);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  const data = await response.json();
  const rate = data.rates && data.rates[target];
  if (typeof rate !== 'number') throw new Error('Rate not available');
  rateCache[target] = rate;
  return rate;
}

async function updateConverted(balance = getTotals().balance) {
  const target = els.currency.value;
  const requestId = ++convertRequest;
  if (!target) {
    els.converted.textContent = '';
    return;
  }
  els.converted.textContent = 'Loading exchange rate...';
  try {
    const rate = await getRate(target);
    if (requestId !== convertRequest) return;
    const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: target }).format(balance * rate);
    els.converted.textContent = `\u2248 ${formatted} (1 ${BASE_CURRENCY} = ${rate} ${target})`;
  } catch (error) {
    if (requestId !== convertRequest) return;
    els.converted.textContent = 'Could not load the exchange rate. Check your internet connection and try again.';
  }
}

/* ===== Theme ===== */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  els.themeToggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
}

function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (error) { /* ignore */ }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved || (prefersDark ? 'dark' : 'light'));
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch (error) { /* ignore */ }
}

/* ===== Init ===== */
function init() {
  fillSelect(els.category, CATEGORIES, 'Select category');
  fillSelect(els.filterCategory, CATEGORIES, 'All', 'all');
  initTheme();
  resetForm();
  render();

  els.form.addEventListener('submit', handleSubmit);
  els.cancelBtn.addEventListener('click', resetForm);
  els.list.addEventListener('click', handleListClick);
  [els.search, els.filterType, els.filterCategory].forEach((el) => el.addEventListener('input', renderList));
  els.currency.addEventListener('change', () => updateConverted());
  els.exportBtn.addEventListener('click', exportCsv);
  els.themeToggle.addEventListener('click', toggleTheme);
}

init();
