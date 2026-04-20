/* ============================================
   FINPLAN - Financial Planner Application
   ============================================ */

// ============ DATA LAYER ============
const STORAGE_KEY = 'finplan_data';

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading data:', e);
  }
  return { transactions: [], recurring: [] };
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Error saving data:', e);
  }
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// ============ STATE ============
let appData = loadData();
// Ensure recurring array exists (migration from old data)
if (!appData.recurring) appData.recurring = [];

let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let calendarYear = 2026; // default year for calendar view
let selectedCalDay = null; // { day, month, year }
let currentChartType = 'pie';
let currentFilter = 'all';
let chartInstance = null;

// ============ DOM REFERENCES ============
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
  // Navigation
  navBtns: $$('.nav-btn'),
  tabContents: $$('.tab-content'),
  pageTitle: $('#pageTitle'),
  menuToggle: $('#menuToggle'),
  sidebar: $('#sidebar'),

  // Month selector (top bar)
  monthDisplay: $('#monthDisplay'),
  prevMonth: $('#prevMonth'),
  nextMonth: $('#nextMonth'),
  currentMonthLabel: $('#currentMonthLabel'),

  // Home - Summary
  todayFull: $('#todayFull'),
  totalIncome: $('#totalIncome'),
  totalFixed: $('#totalFixed'),
  totalOther: $('#totalOther'),
  totalBalance: $('#totalBalance'),
  carryOverLabel: $('#carryOverLabel'),
  totalExpensesLabel: $('#totalExpensesLabel'),
  recentTransactions: $('#recentTransactions'),
  futureSection: $('#futureSection'),
  futureList: $('#futureList'),

  // Chart
  chartCanvas: $('#mainChart'),
  chartBtns: $$('.chart-btn'),

  // Add Modal
  addModal: $('#addModal'),
  btnAddExpense: $('#btnAddExpense'),
  modalClose: $('#modalClose'),
  addForm: $('#addForm'),
  typeBtns: $$('.type-btn'),
  inputDescription: $('#inputDescription'),
  inputValue: $('#inputValue'),
  inputDate: $('#inputDate'),
  inputNote: $('#inputNote'),
  dateGroup: $('#dateGroup'),
  categoryGroup: $('#categoryGroup'),
  inputCategory: $('#inputCategory'),
  recurringDayGroup: $('#recurringDayGroup'),
  inputRecurringDay: $('#inputRecurringDay'),
  btnSubmit: $('#btnSubmit'),

  // Edit Modal
  editModal: $('#editModal'),
  editModalClose: $('#editModalClose'),
  editForm: $('#editForm'),
  editId: $('#editId'),
  editDescription: $('#editDescription'),
  editValue: $('#editValue'),
  editDate: $('#editDate'),
  editNote: $('#editNote'),
  editDateGroup: $('#editDateGroup'),
  editCategoryGroup: $('#editCategoryGroup'),
  editCategory: $('#editCategory'),
  editRecurringDayGroup: $('#editRecurringDayGroup'),
  editRecurringDay: $('#editRecurringDay'),
  btnDelete: $('#btnDelete'),

  // Wallet
  walletList: $('#walletList'),
  filterBtns: $$('.filter-btn'),

  // Calendar (yearly)
  monthsGrid: $('#monthsGrid'),
  yearTabBtns: $$('.year-tab-btn'),
  selectedDayTitle: $('#selectedDayTitle'),
  dayDetailContent: $('#dayDetailContent'),
  dayDetailSummary: $('#dayDetailSummary'),
  daySummaryIncome: $('#daySummaryIncome'),
  daySummaryExpense: $('#daySummaryExpense'),
  daySummaryBalance: $('#daySummaryBalance'),

  // Edit buttons on cards
  editBtns: $$('.edit-btn'),

  // Toast
  toast: $('#toast'),
  toastMessage: $('#toastMessage'),
};

// ============ UTILITIES ============
const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const MONTHS_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

const WEEKDAYS_MINI = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const WEEKDAYS_FULL = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
  'Quinta-feira', 'Sexta-feira', 'Sábado'
];

const CATEGORIES = {
  alimentacao: '🍽️ Alimentação',
  moradia: '🏠 Moradia',
  investimento: '📈 Investimento',
  cofre: '🔒 Cofre',
  educacao: '📚 Educação',
  streamings: '📺 Streamings',
  assinaturas: '📝 Assinaturas',
  banco: '🏦 Banco',
  lazer: '🎮 Lazer',
  locomocao: '🚗 Locomoção',
  vestimentas: '👕 Vestimentas',
  equipamentos: '🖥️ Equipamentos',
  emprestimo: '💳 Empréstimo',
  pessoal: '👤 Pessoal',
};

function getCategoryLabel(catId) {
  return CATEGORIES[catId] || '';
}

function formatCurrency(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function formatDateShort(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`;
}

function getTypeLabel(type) {
  const labels = {
    income: 'Entrada',
    fixed_income: 'Entrada Fixa',
    expense: 'Saída',
    fixed: 'Gasto Fixo',
    planned: 'Planejado'
  };
  return labels[type] || type;
}

function getTypeIcon(type) {
  const icons = {
    income: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
    fixed_income: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    expense: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>',
    fixed: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    planned: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
  };
  return icons[type] || '';
}

function isIncomeType(type) {
  return type === 'income' || type === 'fixed_income';
}

function showToast(message) {
  DOM.toastMessage.textContent = message;
  DOM.toast.classList.add('show');
  setTimeout(() => DOM.toast.classList.remove('show'), 3000);
}

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ============ RECURRING ITEMS ============
// Recurring items (fixed_income and fixed expenses) are stored in appData.recurring
// They have: id, type, description, value, recurringDay, note
// Each month, they "appear" as virtual transactions on their recurringDay

function getRecurringForMonth(month, year) {
  // Generate virtual transactions from recurring items
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const virtual = [];

  appData.recurring.forEach(rec => {
    // Clamp recurringDay to max days in this month
    let day = rec.recurringDay;
    if (day > daysInMonth) day = daysInMonth;

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    virtual.push({
      id: `rec_${rec.id}_${year}_${month}`,
      recurringId: rec.id,
      type: rec.type,
      description: rec.description,
      value: rec.value,
      date: dateStr,
      note: rec.note || '',
      isRecurring: true,
      recurringDay: rec.recurringDay,
    });
  });

  return virtual;
}

function getRecurringForDay(day, month, year) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return appData.recurring.filter(rec => {
    let d = rec.recurringDay;
    if (d > daysInMonth) d = daysInMonth;
    return d === day;
  }).map(rec => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      id: `rec_${rec.id}_${year}_${month}`,
      recurringId: rec.id,
      type: rec.type,
      description: rec.description,
      value: rec.value,
      date: dateStr,
      note: rec.note || '',
      isRecurring: true,
      recurringDay: rec.recurringDay,
    };
  });
}

// ============ TRANSACTION HELPERS ============
function getAllTransactionsForMonth(month, year) {
  // Normal transactions for this month
  const normal = appData.transactions.filter(tx => {
    const d = new Date(tx.date + 'T00:00:00');
    return d.getMonth() === month && d.getFullYear() === year;
  });
  // Plus recurring virtual transactions
  const recurring = getRecurringForMonth(month, year);
  return [...normal, ...recurring];
}

function getTransactionsForDay(day, month, year) {
  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const normal = appData.transactions.filter(tx => tx.date === dateStr);
  const recurring = getRecurringForDay(day, month, year);
  return [...normal, ...recurring];
}

function addTransaction(tx) {
  tx.id = generateId();
  if (!tx.date) {
    tx.date = getTodayStr();
  }
  appData.transactions.push(tx);
  saveData(appData);
}

function addRecurring(rec) {
  rec.id = generateId();
  appData.recurring.push(rec);
  saveData(appData);
}

function updateTransaction(id, updates) {
  // Check if it's a recurring item
  if (id.startsWith('rec_')) {
    const recurringId = id.split('_')[1];
    const idx = appData.recurring.findIndex(r => r.id === recurringId);
    if (idx !== -1) {
      appData.recurring[idx] = { ...appData.recurring[idx], ...updates };
      saveData(appData);
    }
    return;
  }
  const idx = appData.transactions.findIndex(tx => tx.id === id);
  if (idx !== -1) {
    appData.transactions[idx] = { ...appData.transactions[idx], ...updates };
    saveData(appData);
  }
}

function deleteTransaction(id) {
  if (id.startsWith('rec_')) {
    const recurringId = id.split('_')[1];
    appData.recurring = appData.recurring.filter(r => r.id !== recurringId);
    saveData(appData);
    return;
  }
  appData.transactions = appData.transactions.filter(tx => tx.id !== id);
  saveData(appData);
}

// ============ NAVIGATION ============
function switchTab(tabName) {
  DOM.navBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
  DOM.tabContents.forEach(tc => tc.classList.toggle('active', tc.id === `tab-${tabName}`));

  const titles = { home: 'Visão Geral', wallet: 'Minha Carteira', calendar: 'Calendário' };
  DOM.pageTitle.textContent = titles[tabName] || '';

  // Close mobile sidebar
  DOM.sidebar.classList.remove('open');
  const backdrop = document.querySelector('.sidebar-backdrop');
  if (backdrop) backdrop.classList.remove('show');

  if (tabName === 'home') refreshHome();
  if (tabName === 'wallet') refreshWallet();
  if (tabName === 'calendar') refreshCalendar();
}

// ============ MONTH SELECTOR ============
function updateMonthDisplay() {
  DOM.monthDisplay.textContent = `${MONTHS[currentMonth]} ${currentYear}`;
  DOM.currentMonthLabel.textContent = `${MONTHS[currentMonth]} ${currentYear}`;
}

function changeMonth(delta) {
  currentMonth += delta;
  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
  if (currentMonth < 0) { currentMonth = 11; currentYear--; }
  updateMonthDisplay();
  refreshHome();
  refreshWallet();
}

// ============ HOME TAB ============
function monthKey(month, year) {
  return year * 12 + month;
}

function getMinMonthKey() {
  // Default: current month
  let minKey = monthKey(currentMonth, currentYear);

  // From normal transactions
  appData.transactions.forEach(tx => {
    const d = new Date(tx.date + 'T00:00:00');
    const k = monthKey(d.getMonth(), d.getFullYear());
    if (k < minKey) minKey = k;
  });

  // If there are recurring items but no historical transactions, go back 12 months so carry-over works.
  if (appData.recurring && appData.recurring.length > 0) {
    const fallback = monthKey(currentMonth, currentYear) - 12;
    if (fallback < minKey) minKey = fallback;
  }

  return minKey;
}

function computeMonthTotals(month, year) {
  const txs = getAllTransactionsForMonth(month, year);
  const income = txs.filter(t => isIncomeType(t.type)).reduce((s, t) => s + t.value, 0);
  const fixed = txs.filter(t => t.type === 'fixed').reduce((s, t) => s + t.value, 0);
  const otherExpenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.value, 0);
  const planned = txs.filter(t => t.type === 'planned').reduce((s, t) => s + t.value, 0);
  const totalExpenses = fixed + otherExpenses + planned;
  return { income, fixed, otherExpenses, planned, totalExpenses };
}

function computeEndBalance(month, year) {
  const targetKey = monthKey(month, year);
  const startKey = getMinMonthKey();

  let carry = 0;
  for (let k = startKey; k <= targetKey; k++) {
    const y = Math.floor(k / 12);
    const m = k % 12;
    const totals = computeMonthTotals(m, y);
    const net = totals.income - totals.totalExpenses;
    const end = carry + net;
    carry = end > 0 ? end : 0;
  }
  return carry;
}

function computeCarryOverFromPreviousMonth(month, year) {
  const prevKey = monthKey(month, year) - 1;
  const prevYear = Math.floor(prevKey / 12);
  const prevMonth = prevKey % 12;
  return computeEndBalance(prevMonth, prevYear);
}

function refreshHome() {
  const allTransactions = getAllTransactionsForMonth(currentMonth, currentYear);

  const now = new Date();
  const today = now.getDate();
  const isCurrentMonth = currentMonth === now.getMonth() && currentYear === now.getFullYear();
  const isFutureMonth = (currentYear > now.getFullYear()) ||
    (currentYear === now.getFullYear() && currentMonth > now.getMonth());

  // For monthly totals, recurring items count immediately within the month
  const effectiveTransactions = allTransactions;

  // Pending recurring items (scheduled but not yet arrived this month)
  const pendingTransactions = isCurrentMonth ? allTransactions.filter(tx => {
    return tx.isRecurring && tx.recurringDay > today;
  }) : [];

  // Calculate effective (realized) totals
  const income = effectiveTransactions.filter(t => isIncomeType(t.type)).reduce((s, t) => s + t.value, 0);
  const fixed = effectiveTransactions.filter(t => t.type === 'fixed').reduce((s, t) => s + t.value, 0);
  const otherExpenses = effectiveTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.value, 0);
  const planned = effectiveTransactions.filter(t => t.type === 'planned').reduce((s, t) => s + t.value, 0);
  const totalExpenses = fixed + otherExpenses + planned;
  
  let carryOver = 0;

  // Carry-over: only from the previous month, and only if positive
  carryOver = computeCarryOverFromPreviousMonth(currentMonth, currentYear);
  if (carryOver > 0) {
    DOM.carryOverLabel.textContent = `+ ${formatCurrency(carryOver)} do mês anterior`;
    DOM.carryOverLabel.style.display = 'block';
  } else {
    DOM.carryOverLabel.style.display = 'none';
  }

  // Calculate pending totals
  const pendingIncome = pendingTransactions.filter(t => isIncomeType(t.type)).reduce((s, t) => s + t.value, 0);
  const pendingExpense = pendingTransactions.filter(t => !isIncomeType(t.type)).reduce((s, t) => s + t.value, 0);

  DOM.totalIncome.textContent = formatCurrency(income);
  DOM.totalFixed.textContent = formatCurrency(fixed);
  DOM.totalOther.textContent = formatCurrency(otherExpenses + planned);
  // Saldo atual do mês (com carry-over mensal)
  const endBalance = computeEndBalance(currentMonth, currentYear);
  DOM.totalBalance.textContent = formatCurrency(endBalance);

  // Show pending info
  let expenseLabel = `Total despesas: ${formatCurrency(totalExpenses)}`;
  if (pendingIncome > 0 || pendingExpense > 0) {
    const parts = [];
    if (pendingIncome > 0) parts.push(`+${formatCurrency(pendingIncome)} a receber`);
    if (pendingExpense > 0) parts.push(`-${formatCurrency(pendingExpense)} a pagar`);
    expenseLabel += ` · Pendente: ${parts.join(', ')}`;
  }
  DOM.totalExpensesLabel.textContent = expenseLabel;

  // Color balance
  DOM.totalBalance.style.color = endBalance >= 0 ? '#10b981' : '#ef4444';

  renderFutureTransactions(pendingTransactions);
  renderRecentTransactions(allTransactions);
  renderChart(income, fixed, otherExpenses + planned);
}

function renderFutureTransactions(pending) {
  if (pending.length === 0) {
    DOM.futureSection.style.display = 'none';
    return;
  }
  
  DOM.futureSection.style.display = 'block';
  
  const sorted = [...pending].sort((a, b) => a.recurringDay - b.recurringDay);
  
  DOM.futureList.innerHTML = sorted.map((tx, i) => {
    const isIncome = isIncomeType(tx.type);
    const valueClass = isIncome ? 'positive' : 'negative';
    const prefix = isIncome ? '+' : '-';
    const cat = tx.category ? getCategoryLabel(tx.category) : '';
    
    return `
      <div class="transaction-item" style="animation-delay: ${i * 0.05}s">
        <div class="tx-icon ${tx.type}">${getTypeIcon(tx.type)}</div>
        <div class="tx-info">
          <div class="tx-desc">${escapeHtml(tx.description)}</div>
          <div class="tx-meta">
            <span>Para o dia ${tx.recurringDay}</span>
            <span>•</span>
            <span>${getTypeLabel(tx.type)}</span>
            ${cat ? `<span>•</span><span class="tx-category-badge">${escapeHtml(cat)}</span>` : ''}
          </div>
        </div>
        <span class="tx-value ${valueClass}">${prefix} ${formatCurrency(tx.value)}</span>
      </div>`;
  }).join('');
}

function renderRecentTransactions(transactions) {
  if (transactions.length === 0) {
    DOM.recentTransactions.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        <p>Nenhuma transação neste mês</p>
        <span>Clique no botão <strong>+</strong> para começar</span>
      </div>`;
    return;
  }

  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || (b.id || '').localeCompare(a.id || ''));
  const recent = sorted.slice(0, 10);

  DOM.recentTransactions.innerHTML = recent.map((tx, i) => {
    const isIncome = isIncomeType(tx.type);
    const valueClass = isIncome ? 'positive' : 'negative';
    const prefix = isIncome ? '+' : '-';
    const iconClass = tx.type;
    const recurringBadge = tx.isRecurring ? `<span class="tx-recurring-badge">Recorrente (dia ${tx.recurringDay})</span>` : '';
    const cat = tx.category ? getCategoryLabel(tx.category) : '';

    return `
      <div class="transaction-item" style="animation-delay: ${i * 0.05}s" data-id="${tx.id}">
        <div class="tx-icon ${iconClass}">${getTypeIcon(tx.type)}</div>
        <div class="tx-info">
          <div class="tx-desc">${escapeHtml(tx.description)}</div>
          <div class="tx-meta">
            <span>${formatDateShort(tx.date)}</span>
            <span>•</span>
            <span>${getTypeLabel(tx.type)}</span>
            ${recurringBadge}
            ${cat ? `<span>•</span><span class="tx-category-badge">${escapeHtml(cat)}</span>` : ''}
            ${tx.note ? `<span>•</span><span class="tx-note">${escapeHtml(tx.note.substring(0, 30))}${tx.note.length > 30 ? '...' : ''}</span>` : ''}
          </div>
        </div>
        <span class="tx-value ${valueClass}">${prefix} ${formatCurrency(tx.value)}</span>
        <button class="tx-edit-btn" data-id="${tx.id}" data-recurring="${tx.isRecurring ? '1' : '0'}" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
      </div>`;
  }).join('');

  DOM.recentTransactions.querySelectorAll('.tx-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(btn.dataset.id);
    });
  });
}

// ============ CHART ============
function renderChart(income, fixed, other) {
  if (chartInstance) {
    chartInstance.destroy();
  }

  const ctx = DOM.chartCanvas.getContext('2d');
  const labels = ['Entradas', 'Gastos Fixos', 'Outros Gastos'];
  const data = [income, fixed, other];
  const colors = ['#10b981', '#f59e0b', '#ec4899'];
  const borderColors = ['#059669', '#d97706', '#db2777'];

  const tooltipConfig = {
    backgroundColor: '#1a1f35',
    titleColor: '#f1f5f9',
    bodyColor: '#94a3b8',
    borderColor: 'rgba(148,163,184,0.1)',
    borderWidth: 1,
    padding: 12,
    titleFont: { family: 'Inter', weight: '600' },
    bodyFont: { family: 'Inter' },
  };

  const chartConfig = {
    pie: {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors.map(c => c + 'cc'),
          borderColor: borderColors,
          borderWidth: 2,
          hoverOffset: 12,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', padding: 20, font: { family: 'Inter', size: 13 }, usePointStyle: true, pointStyleWidth: 10 }
          },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.parsed)}` }, ...tooltipConfig }
        }
      }
    },
    bar: {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'Valor (R$)', data, backgroundColor: colors.map(c => c + '99'), borderColor: borderColors, borderWidth: 2, borderRadius: 8, borderSkipped: false }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, indexAxis: 'y',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => formatCurrency(ctx.parsed.x) }, ...tooltipConfig } },
        scales: {
          x: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { color: '#64748b', font: { family: 'Inter' }, callback: (v) => formatCurrency(v) } },
          y: { grid: { display: false }, ticks: { color: '#94a3b8', font: { family: 'Inter', weight: '500' } } }
        }
      }
    },
    column: {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'Valor (R$)', data, backgroundColor: colors.map(c => c + '99'), borderColor: borderColors, borderWidth: 2, borderRadius: 8, borderSkipped: false }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) }, ...tooltipConfig } },
        scales: {
          y: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { color: '#64748b', font: { family: 'Inter' }, callback: (v) => formatCurrency(v) } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { family: 'Inter', weight: '500' } } }
        }
      }
    },
    line: {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Valor (R$)', data, borderColor: '#7c3aed', backgroundColor: 'rgba(124, 58, 237, 0.1)',
          borderWidth: 3, pointBackgroundColor: colors, pointBorderColor: colors, pointRadius: 8, pointHoverRadius: 12, fill: true, tension: 0.4,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.parsed.y)}` }, ...tooltipConfig } },
        scales: {
          y: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { color: '#64748b', font: { family: 'Inter' }, callback: (v) => formatCurrency(v) } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { family: 'Inter', weight: '500' } } }
        }
      }
    }
  };

  const config = chartConfig[currentChartType];
  if (config) {
    chartInstance = new Chart(ctx, config);
  }
}

// ============ WALLET TAB ============
function refreshWallet() {
  const transactions = getAllTransactionsForMonth(currentMonth, currentYear);
  let filtered = transactions;

  if (currentFilter !== 'all') {
    filtered = transactions.filter(tx => tx.type === currentFilter);
  }

  if (filtered.length === 0) {
    DOM.walletList.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>
        <p>${currentFilter === 'all' ? 'Nenhuma transação neste mês' : 'Nenhum item encontrado para este filtro'}</p>
        <span>Adicione entradas e despesas para começar</span>
      </div>`;
    return;
  }

  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date) || (b.id || '').localeCompare(a.id || ''));

  DOM.walletList.innerHTML = sorted.map((tx, i) => {
    const isIncome = isIncomeType(tx.type);
    const valueClass = isIncome ? 'positive' : 'negative';
    const prefix = isIncome ? '+' : '-';
    const iconClass = tx.type;
    const recurringBadge = tx.isRecurring ? `<span class="tx-recurring-badge">Recorrente (dia ${tx.recurringDay})</span>` : '';
    const cat = tx.category ? getCategoryLabel(tx.category) : '';

    return `
      <div class="wallet-item" style="animation-delay: ${i * 0.03}s">
        <div class="tx-icon ${iconClass}">${getTypeIcon(tx.type)}</div>
        <div class="tx-info">
          <div class="tx-desc">${escapeHtml(tx.description)}</div>
          <div class="tx-meta">
            <span>${formatDate(tx.date)}</span>
            <span>•</span>
            <span>${getTypeLabel(tx.type)}</span>
            ${recurringBadge}
            ${tx.type === 'planned' && tx.plannedDate ? `<span class="tx-date-badge">Planejado: ${formatDate(tx.plannedDate)}</span>` : ''}
            ${cat ? `<span class="tx-category-badge">${escapeHtml(cat)}</span>` : ''}
          </div>
          ${tx.note ? `<div class="tx-note-full">📝 ${escapeHtml(tx.note)}</div>` : ''}
        </div>
        <span class="tx-value ${valueClass}">${prefix} ${formatCurrency(tx.value)}</span>
        <button class="tx-edit-btn" data-id="${tx.id}" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
      </div>`;
  }).join('');

  DOM.walletList.querySelectorAll('.tx-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(btn.dataset.id);
    });
  });
}

// ============ CALENDAR TAB - YEARLY VIEW ============
function refreshCalendar() {
  const today = new Date();
  const todayDay = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear = today.getFullYear();

  let html = '';

  for (let month = 0; month < 12; month++) {
    const firstDay = new Date(calendarYear, month, 1).getDay();
    const daysInMonth = new Date(calendarYear, month + 1, 0).getDate();

    // Get transaction data for this month to show dots
    const monthTransactions = getAllTransactionsForMonth(month, calendarYear);
    const dayData = {};
    monthTransactions.forEach(tx => {
      const d = new Date(tx.date + 'T00:00:00').getDate();
      if (!dayData[d]) dayData[d] = { income: false, expense: false };
      if (isIncomeType(tx.type)) dayData[d].income = true;
      else dayData[d].expense = true;
    });

    html += `<div class="mini-month">`;
    html += `<div class="mini-month-title">${MONTHS[month]}</div>`;
    html += `<div class="mini-weekdays">${WEEKDAYS_MINI.map(w => `<span>${w}</span>`).join('')}</div>`;
    html += `<div class="mini-days">`;

    // Empty cells for days before the 1st
    for (let i = 0; i < firstDay; i++) {
      html += `<button class="mini-day empty" disabled></button>`;
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      let classes = 'mini-day';
      if (day === todayDay && month === todayMonth && calendarYear === todayYear) {
        classes += ' today';
      }
      if (selectedCalDay && selectedCalDay.day === day && selectedCalDay.month === month && selectedCalDay.year === calendarYear) {
        classes += ' selected';
      }

      if (dayData[day]) {
        if (dayData[day].income && dayData[day].expense) classes += ' has-both';
        else if (dayData[day].income) classes += ' has-income';
        else if (dayData[day].expense) classes += ' has-expense';
      }

      html += `<button class="${classes}" data-day="${day}" data-month="${month}" data-year="${calendarYear}">${day}</button>`;
    }

    html += `</div></div>`;
  }

  DOM.monthsGrid.innerHTML = html;

  // Add click handlers to all day buttons
  DOM.monthsGrid.querySelectorAll('.mini-day:not(.empty)').forEach(btn => {
    btn.addEventListener('click', () => {
      // Remove previous selection
      DOM.monthsGrid.querySelectorAll('.mini-day').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');

      const day = parseInt(btn.dataset.day);
      const month = parseInt(btn.dataset.month);
      const year = parseInt(btn.dataset.year);
      selectedCalDay = { day, month, year };
      showDayDetail(day, month, year);
    });
  });
}

function showDayDetail(day, month, year) {
  const dateStr = `${day} de ${MONTHS[month]} de ${year}`;
  DOM.selectedDayTitle.textContent = dateStr;

  const transactions = getTransactionsForDay(day, month, year);

  if (transactions.length === 0) {
    DOM.dayDetailContent.innerHTML = `
      <div class="empty-state small">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-3-3.87"/><path d="M4 21v-2a4 4 0 0 1 3-3.87"/><circle cx="12" cy="7" r="4"/></svg>
        <p>Nenhuma movimentação neste dia</p>
      </div>`;
    DOM.dayDetailSummary.style.display = 'none';
    return;
  }

  let incomeTotal = 0;
  let expenseTotal = 0;

  DOM.dayDetailContent.innerHTML = transactions.map(tx => {
    const isIncome = isIncomeType(tx.type);
    if (isIncome) incomeTotal += tx.value;
    else expenseTotal += tx.value;

    const valueClass = isIncome ? 'positive' : 'negative';
    const prefix = isIncome ? '+' : '-';
    const recurringBadge = tx.isRecurring ? `<span class="tx-recurring-badge">Recorrente</span>` : '';
    const cat = tx.category ? getCategoryLabel(tx.category) : '';

    return `
      <div class="transaction-item" data-id="${tx.id}">
        <div class="tx-icon ${tx.type}">${getTypeIcon(tx.type)}</div>
        <div class="tx-info">
          <div class="tx-desc">${escapeHtml(tx.description)}</div>
          <div class="tx-meta">
            <span>${getTypeLabel(tx.type)}</span>
            ${recurringBadge}
            ${cat ? `<span>•</span><span class="tx-category-badge">${escapeHtml(cat)}</span>` : ''}
            ${tx.note ? `<span>•</span><span class="tx-note">${escapeHtml(tx.note.substring(0, 20))}</span>` : ''}
          </div>
        </div>
        <span class="tx-value ${valueClass}">${prefix} ${formatCurrency(tx.value)}</span>
        <button class="tx-edit-btn" data-id="${tx.id}" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
      </div>`;
  }).join('');

  // Attach edit handlers
  DOM.dayDetailContent.querySelectorAll('.tx-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(btn.dataset.id);
    });
  });

  // Summary
  DOM.dayDetailSummary.style.display = 'block';
  DOM.daySummaryIncome.textContent = formatCurrency(incomeTotal);
  DOM.daySummaryExpense.textContent = formatCurrency(expenseTotal);
  DOM.daySummaryBalance.textContent = formatCurrency(incomeTotal - expenseTotal);
  DOM.daySummaryBalance.style.color = (incomeTotal - expenseTotal) >= 0 ? '#10b981' : '#ef4444';
}

// ============ ADD MODAL ============
let selectedType = 'income';

function openAddModal() {
  DOM.addModal.classList.add('show');
  DOM.addForm.reset();
  selectedType = 'income';
  updateTypeSelection();
  DOM.dateGroup.style.display = 'none';
  DOM.recurringDayGroup.style.display = 'none';
  DOM.inputDescription.focus();
}

function closeAddModal() {
  DOM.addModal.classList.remove('show');
}

function updateTypeSelection() {
  DOM.typeBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === selectedType);
  });
  // Show/hide conditional fields
  DOM.dateGroup.style.display = selectedType === 'planned' ? 'block' : 'none';
  DOM.recurringDayGroup.style.display = (selectedType === 'fixed_income' || selectedType === 'fixed') ? 'block' : 'none';
  DOM.categoryGroup.style.display = (selectedType === 'expense' || selectedType === 'fixed' || selectedType === 'planned') ? 'block' : 'none';
}

function handleAddSubmit(e) {
  e.preventDefault();

  const description = DOM.inputDescription.value.trim();
  const value = parseFloat(DOM.inputValue.value);
  const note = DOM.inputNote.value.trim();
  const plannedDate = DOM.inputDate.value;
  const recurringDay = parseInt(DOM.inputRecurringDay.value);
  const category = DOM.inputCategory.value;

  if (!description || isNaN(value) || value <= 0) {
    showToast('Preencha todos os campos obrigatórios');
    return;
  }

  if ((selectedType === 'expense' || selectedType === 'fixed' || selectedType === 'planned') && !category) {
    showToast('Selecione uma categoria para este gasto');
    return;
  }

  // For fixed_income and fixed: store as recurring item
  if (selectedType === 'fixed_income' || selectedType === 'fixed') {
    if (isNaN(recurringDay) || recurringDay < 1 || recurringDay > 31) {
      showToast('Informe um dia do mês válido (1-31)');
      return;
    }

    addRecurring({
      type: selectedType,
      description,
      value,
      recurringDay,
      category,
      note: note || '',
    });

    closeAddModal();
    showToast(`${getTypeLabel(selectedType)} adicionado(a) com sucesso! Aparecerá todo dia ${recurringDay} de cada mês.`);
    refreshAll();
    return;
  }

  // Normal transaction
  const tx = {
    type: selectedType,
    description,
    value,
    note: note || '',
    date: getTodayStr(),
    plannedDate: selectedType === 'planned' ? plannedDate : '',
    category,
  };

  addTransaction(tx);
  closeAddModal();
  showToast(`${getTypeLabel(selectedType)} adicionado(a) com sucesso!`);
  refreshAll();
}

// ============ EDIT MODAL ============
function openEditModal(id) {
  let tx;
  let isRecurring = false;

  if (id.startsWith('rec_')) {
    // It's a recurring item - find the original recurring record
    const recurringId = id.split('_')[1];
    const rec = appData.recurring.find(r => r.id === recurringId);
    if (!rec) return;
    tx = { ...rec, id: id };
    isRecurring = true;
  } else {
    tx = appData.transactions.find(t => t.id === id);
    if (!tx) return;
  }

  DOM.editId.value = id;
  DOM.editDescription.value = tx.description;
  DOM.editValue.value = tx.value;
  DOM.editNote.value = tx.note || '';
  DOM.editDate.value = tx.plannedDate || '';
  DOM.editCategory.value = tx.category || '';
  DOM.editDateGroup.style.display = tx.type === 'planned' ? 'block' : 'none';
  DOM.editCategoryGroup.style.display = (tx.type === 'expense' || tx.type === 'fixed' || tx.type === 'planned') ? 'block' : 'none';

  // Show recurring day field for recurring items
  if (isRecurring && DOM.editRecurringDayGroup) {
    DOM.editRecurringDayGroup.style.display = 'block';
    DOM.editRecurringDay.value = tx.recurringDay || '';
  } else if (DOM.editRecurringDayGroup) {
    DOM.editRecurringDayGroup.style.display = 'none';
  }

  DOM.editModal.classList.add('show');
}

function closeEditModal() {
  DOM.editModal.classList.remove('show');
}

function handleEditSubmit(e) {
  e.preventDefault();

  const id = DOM.editId.value;
  const description = DOM.editDescription.value.trim();
  const value = parseFloat(DOM.editValue.value);
  const note = DOM.editNote.value.trim();
  const plannedDate = DOM.editDate.value;
  const recurringDay = parseInt(DOM.editRecurringDay.value);
  const category = DOM.editCategory.value;

  if (!description || isNaN(value) || value <= 0) {
    showToast('Preencha todos os campos obrigatórios');
    return;
  }

  // Validate category for expenses
  const txType = id.startsWith('rec_')
    ? (appData.recurring.find(r => r.id === id.split('_')[1]) || {}).type
    : (appData.transactions.find(t => t.id === id) || {}).type;
  if ((txType === 'expense' || txType === 'fixed' || txType === 'planned') && !category) {
    showToast('Selecione uma categoria para este gasto');
    return;
  }

  const updates = { description, value, note, plannedDate, category };

  // If editing a recurring item, also update recurringDay
  if (id.startsWith('rec_') && !isNaN(recurringDay) && recurringDay >= 1 && recurringDay <= 31) {
    updates.recurringDay = recurringDay;
  }

  updateTransaction(id, updates);
  closeEditModal();
  showToast('Transação atualizada com sucesso!');
  refreshAll();
}

function handleDelete() {
  const id = DOM.editId.value;
  const isRecurring = id.startsWith('rec_');
  const message = isRecurring
    ? 'Tem certeza que deseja excluir este item recorrente? Ele será removido de todos os meses.'
    : 'Tem certeza que deseja excluir esta transação?';

  if (confirm(message)) {
    deleteTransaction(id);
    closeEditModal();
    showToast(isRecurring ? 'Item recorrente excluído de todos os meses' : 'Transação excluída');
    refreshAll();
  }
}

// ============ CARD EDIT BUTTONS ============
function handleCardEdit(editType) {
  let typeFilter;
  switch (editType) {
    case 'income': typeFilter = 'income'; break;
    case 'fixed': typeFilter = 'fixed'; break;
    case 'other': typeFilter = 'expense'; break;
    default: return;
  }

  currentFilter = typeFilter;
  DOM.filterBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.filter === typeFilter));
  switchTab('wallet');
}

// ============ REFRESH ALL ============
function refreshAll() {
  refreshHome();
  refreshWallet();
  refreshCalendar();
  if (selectedCalDay) {
    showDayDetail(selectedCalDay.day, selectedCalDay.month, selectedCalDay.year);
  }
}

// ============ EVENT LISTENERS ============
function initEventListeners() {
  // Navigation
  DOM.navBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Mobile menu
  DOM.menuToggle.addEventListener('click', () => {
    DOM.sidebar.classList.toggle('open');
    let backdrop = document.querySelector('.sidebar-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'sidebar-backdrop';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', () => {
        DOM.sidebar.classList.remove('open');
        backdrop.classList.remove('show');
      });
    }
    backdrop.classList.toggle('show');
  });

  // Month navigation
  DOM.prevMonth.addEventListener('click', () => changeMonth(-1));
  DOM.nextMonth.addEventListener('click', () => changeMonth(1));

  // Add modal
  DOM.btnAddExpense.addEventListener('click', openAddModal);
  DOM.modalClose.addEventListener('click', closeAddModal);
  DOM.addModal.addEventListener('click', (e) => {
    if (e.target === DOM.addModal) closeAddModal();
  });

  // Type buttons
  DOM.typeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedType = btn.dataset.type;
      updateTypeSelection();
    });
  });

  // Add form
  DOM.addForm.addEventListener('submit', handleAddSubmit);

  // Edit modal
  DOM.editModalClose.addEventListener('click', closeEditModal);
  DOM.editModal.addEventListener('click', (e) => {
    if (e.target === DOM.editModal) closeEditModal();
  });
  DOM.editForm.addEventListener('submit', handleEditSubmit);
  DOM.btnDelete.addEventListener('click', handleDelete);

  // Chart type buttons
  DOM.chartBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.chartBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentChartType = btn.dataset.chart;
      refreshHome();
    });
  });

  // Wallet filter buttons
  DOM.filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      refreshWallet();
    });
  });

  // Card edit buttons
  DOM.editBtns.forEach(btn => {
    btn.addEventListener('click', () => handleCardEdit(btn.dataset.edit));
  });

  // Calendar year tabs
  DOM.yearTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.yearTabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      calendarYear = parseInt(btn.dataset.year);
      selectedCalDay = null;
      refreshCalendar();
      // Reset detail panel
      DOM.selectedDayTitle.textContent = 'Selecione um dia';
      DOM.dayDetailContent.innerHTML = `
        <div class="empty-state small">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <p>Clique em um dia para ver os detalhes</p>
        </div>`;
      DOM.dayDetailSummary.style.display = 'none';
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAddModal();
      closeEditModal();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      openAddModal();
    }
  });
}

// ============ TODAY DISPLAY & AUTO-SYNC ============
function updateTodayBanner() {
  const now = new Date();
  const dayName = WEEKDAYS_FULL[now.getDay()];
  const day = now.getDate();
  const month = MONTHS[now.getMonth()];
  const year = now.getFullYear();
  DOM.todayFull.textContent = `${dayName}, ${day} de ${month} de ${year}`;
}

// Track the current date to detect changes
let lastKnownDate = getTodayStr();

function checkDateChange() {
  const today = getTodayStr();
  if (today !== lastKnownDate) {
    // The date has changed!
    lastKnownDate = today;
    const now = new Date();

    // Auto-update to current month
    currentMonth = now.getMonth();
    currentYear = now.getFullYear();
    updateMonthDisplay();
    updateTodayBanner();
    refreshAll();

    showToast(`Novo dia: ${now.getDate()} de ${MONTHS[now.getMonth()]}`);
  }
}

function startAutoSync() {
  // Check every 30 seconds for date changes
  setInterval(checkDateChange, 30000);
}

// ============ INITIALIZATION ============
function init() {
  // Always start on the current real month
  const now = new Date();
  currentMonth = now.getMonth();
  currentYear = now.getFullYear();

  updateMonthDisplay();
  updateTodayBanner();
  initEventListeners();
  refreshHome();
  refreshCalendar();
  startAutoSync();

  // Set initial date input to today
  DOM.inputDate.value = getTodayStr();
}

// Wait for DOM and Chart.js
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
