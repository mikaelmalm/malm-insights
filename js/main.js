// Main Application Orchestrator & Bootstrapper for Mikael Malm AB
// Uses native Dynamic Imports (Lazy Loading) to load view modules on demand!
import { getFiscalYear, getFiscalYearRange } from './utils.js';

// Global Application State (kept at module level, safe from window collisions)
let allTransactions = [];
let fiscalYears = [];
let activeTab = "dashboard";
let selectedYear = "all";
let searchQuery = "";
let activeLedgerFilter = "all";
let activeSubTab = "pension";
let pendingInitialState = null;
const savedStartMonth = localStorage.getItem("mikael_fiscal_start_month");
let fiscalYearStartMonth = savedStartMonth !== null ? parseInt(savedStartMonth) : 3;

// DOM Elements
let loadingOverlay = null;
let selectFiscalYear = null;
let inputSearch = null;
let tabTitle = null;
let tabDesc = null;

// Init application when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  loadingOverlay = document.getElementById("loading-overlay");
  selectFiscalYear = document.getElementById("fiscal-year-select");
  inputSearch = document.getElementById("global-search");
  tabTitle = document.getElementById("current-tab-title");
  tabDesc = document.getElementById("current-tab-desc");

  initEventListeners();
  fetchData();
});

// Event Listeners Initialization
function initEventListeners() {
  // Navigation tabs
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const targetBtn = e.currentTarget;
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      targetBtn.classList.add("active");

      activeTab = targetBtn.dataset.tab;
      pushHistoryState();
      switchTab(activeTab);
    });
  });

  // Browser back/forward navigation
  window.addEventListener("popstate", (e) => {
    if (e.state) {
      navigateToState(e.state.tab, e.state.subtab, false);
    } else {
      // Fallback: parse hash
      const parsed = parseHash();
      navigateToState(parsed.tab, parsed.subtab, false);
    }
  });

  // Restore initial state from URL hash on first load
  const initialState = parseHash();
  if (initialState.tab !== "dashboard" || initialState.subtab !== "pension") {
    // Defer to after data is loaded — handled in fetchData's finally block
    pendingInitialState = initialState;
  }
  // Replace the current history entry with the proper state
  history.replaceState({ tab: initialState.tab, subtab: initialState.subtab }, "", buildHash(initialState.tab, initialState.subtab));

  // Global filters
  const selectFiscalStartMonth = document.getElementById("fiscal-start-month");
  if (selectFiscalStartMonth) {
    selectFiscalStartMonth.value = fiscalYearStartMonth;
    selectFiscalStartMonth.addEventListener("change", (e) => {
      fiscalYearStartMonth = parseInt(e.target.value);
      localStorage.setItem("mikael_fiscal_start_month", fiscalYearStartMonth);
      detectFiscalYears();
      updateView();
    });
  }

  if (selectFiscalYear) {
    selectFiscalYear.addEventListener("change", (e) => {
      selectedYear = e.target.value;
      updateView();
    });
  }

  if (inputSearch) {
    inputSearch.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      updateView();
    });
  }

  // General Ledger category chips
  document.querySelectorAll("#tab-ledger .filter-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#tab-ledger .filter-chip").forEach((c) => c.classList.remove("active"));
      e.target.classList.add("active");
      activeLedgerFilter = e.target.dataset.type;

      // Lazy load ledger module
      import('./ledger.js').then((m) => {
        m.renderLedger(getFilteredTransactions(), activeLedgerFilter);
      });
    });
  });

  // Modal close
  const modal = document.getElementById("account-detail-modal");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  if (modalCloseBtn && modal) {
    modalCloseBtn.addEventListener("click", () => {
      modal.classList.remove("active");
    });

    window.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.classList.remove("active");
      }
    });
  }

  // Tax planning calculator inputs
  const planInputs = ["plan-amount", "plan-years", "plan-return", "plan-tax-pension", "plan-tax-salary", "plan-tax-div"];
  planInputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", renderPlanning);
      el.addEventListener("change", renderPlanning);
    }
  });

  // Tax planning sub-tab chips
  document.querySelectorAll("#tab-planning .filter-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#tab-planning .filter-chip").forEach((c) => c.classList.remove("active"));
      e.target.classList.add("active");

      activeSubTab = e.target.dataset.subtab;
      pushHistoryState();

      // Hide all subtab views and show active
      document.querySelectorAll(".subtab-view-container").forEach((view) => {
        view.style.display = "none";
        view.classList.remove("active-subtab");
      });
      const activeView = document.getElementById(`subtab-${activeSubTab}`);
      if (activeView) {
        activeView.style.display = "flex";
        activeView.classList.add("active-subtab");
      }

      renderPlanning();
    });
  });

  // Company car inputs
  const carInputs = ["car-price-ex-vat", "car-first-rental-pct", "car-spread-first-rental", "car-leasing-ex-vat", "car-benefit", "car-other-ex-vat"];
  carInputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", renderPlanning);
      el.addEventListener("change", renderPlanning);
    }
  });

  // Consultant calculator inputs
  const conInputs = ["con-rate", "con-hours", "con-months", "con-expenses", "con-salary", "con-dividend", "con-pension"];
  conInputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", renderPlanning);
      el.addEventListener("change", renderPlanning);
    }
  });

  // Change file / Upload CSV
  const uploadBtn = document.getElementById("upload-csv-btn");
  const resetBtn = document.getElementById("reset-csv-btn");
  const fileInput = document.getElementById("csv-file-input");

  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (loadingOverlay) loadingOverlay.classList.remove("hidden");

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const text = event.target.result;
          const transactions = parseCSVText(text);

          if (transactions.length === 0) {
            alert("⚠️ Kunde inte hitta några giltiga transaktionsrader i filen. Kontrollera formatet.");
            if (loadingOverlay) loadingOverlay.classList.add("hidden");
            return;
          }

          // Save to LocalStorage
          localStorage.setItem("mikael_transactions", JSON.stringify(transactions));
          localStorage.setItem("mikael_filename", file.name);

          allTransactions = transactions;
          allTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

          detectFiscalYears();

          const badgeElement = document.getElementById("active-csv-name");
          if (badgeElement) {
            badgeElement.textContent = `${file.name} (Webbläsare)`;
          }

          if (resetBtn) resetBtn.style.display = "inline-block";

          updateView();

          if (fiscalYears.length > 0 && selectFiscalYear) {
            selectedYear = fiscalYears[0];
            selectFiscalYear.value = selectedYear;
            updateView();
          }


          setTimeout(() => {
            alert(`✓ Framgångsrikt läst in och sparat ny bokföringsdata i din webbläsare!\nHittade ${allTransactions.length} transaktioner i: ${file.name}`);
          }, 100);
        } catch (err) {
          console.error("Fel vid lokal parsing:", err);
          alert("Kunde inte tolka eller ladda in CSV-filen lokalt.");
        } finally {
          if (loadingOverlay) loadingOverlay.classList.add("hidden");
          fileInput.value = "";
        }
      };

      reader.readAsText(file);
    });
  }

  // Reset to default data
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (confirm("Vill du återställa till demo-bokföringen?\nDitt uppladdade data tas bort från webbläsaren.")) {
        localStorage.removeItem("mikael_transactions");
        localStorage.removeItem("mikael_filename");
        resetBtn.style.display = "none";
        if (loadingOverlay) loadingOverlay.classList.remove("hidden");
        fetchData();
      }
    });
  }

  // Mobile side menu (Drawer) toggle
  const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
  const sidebar = document.querySelector(".sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");

  if (mobileMenuToggle && sidebar) {
    mobileMenuToggle.addEventListener("click", () => {
      sidebar.classList.add("open");
      if (sidebarOverlay) sidebarOverlay.classList.add("active");
    });
  }

  if (sidebarOverlay && sidebar) {
    sidebarOverlay.addEventListener("click", () => {
      sidebar.classList.remove("open");
      sidebarOverlay.classList.remove("active");
    });
  }

  // Automatically close side menu when changing tabs on mobile
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (window.innerWidth <= 768 && sidebar) {
        sidebar.classList.remove("open");
        if (sidebarOverlay) sidebarOverlay.classList.remove("active");
      }
    });
  });
}

// Read and parse an entire CSV text in the client
function parseCSVText(content) {
  const lines = content.split(/\r?\n/);
  if (lines.length === 0) return [];
  const transactions = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const columns = parseCSVLineClient(line);
    if (columns.length < 7) continue;

    const debet = parseAmountClient(columns[10]);
    const kredit = parseAmountClient(columns[11]);

    transactions.push({
      serie: columns[0] || "",
      verNum: parseInt(columns[1]) || 0,
      date: columns[2] || "",
      recipient: columns[3] || "",
      text: columns[4] || "",
      account: columns[5] || "",
      accountName: columns[6] || "",
      employee: columns[7] || "",
      customer: columns[8] || "",
      vendor: columns[9] || "",
      debit: debet,
      credit: kredit,
    });
  }

  return transactions;
}

function parseCSVLineClient(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseAmountClient(val) {
  if (!val) return 0;
  const clean = val.replace(/SEK/g, "").replace(/\s/g, "");
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

// Fetch transactions data from LocalStorage or the bundled CSV file
async function fetchData() {
  try {
    const localData = localStorage.getItem("mikael_transactions");
    const localFileName = localStorage.getItem("mikael_filename");

    if (localData && localFileName) {
      console.log(`[Local] Laddar ${JSON.parse(localData).length} rader från LocalStorage: ${localFileName}`);
      allTransactions = JSON.parse(localData);
      allTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      const badgeElement = document.getElementById("active-csv-name");
      if (badgeElement) {
        badgeElement.textContent = `${localFileName} (Sparad)`;
      }

      const resetBtn = document.getElementById("reset-csv-btn");
      if (resetBtn) resetBtn.style.display = "inline-block";

      detectFiscalYears();
      if (loadingOverlay) loadingOverlay.classList.add("hidden");
      applyPendingState();
      updateView();
      return;
    }

    const resetBtn = document.getElementById("reset-csv-btn");
    if (resetBtn) resetBtn.style.display = "none";

    // Fetch the embedded demo CSV directly
    const res = await fetch("data/mock-data.csv");
    if (!res.ok) throw new Error(`Kunde inte hämta CSV-fil: ${res.status}`);
    const csvText = await res.text();
    allTransactions = parseCSVText(csvText);
    allTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const activeFileName = "Demo Konsult AB (inbäddad)";
    const badgeElement = document.getElementById("active-csv-name");
    if (badgeElement) {
      badgeElement.textContent = activeFileName;
    }

    detectFiscalYears();
    if (loadingOverlay) loadingOverlay.classList.add("hidden");
    applyPendingState();
    updateView();
  } catch (err) {
    console.error("Kunde inte hämta bokföringsdata:", err);
    if (loadingOverlay) loadingOverlay.classList.add("hidden");
    alert("Kunde inte läsa in transaktionsdata. Kontrollera att filen data/mock-data.csv är tillgänglig.");
  }
}

// Discover all available fiscal years
function detectFiscalYears() {
  const yearsSet = new Set();
  allTransactions.forEach((t) => {
    if (t.date) {
      yearsSet.add(getFiscalYear(t.date, fiscalYearStartMonth));
    }
  });

  fiscalYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));

  if (selectFiscalYear) {
    selectFiscalYear.innerHTML = '<option value="all">Alla tillgängliga år</option>';
    fiscalYears.forEach((year) => {
      const option = document.createElement("option");
      option.value = year;
      option.textContent = `Räkneskapsår ${year}`;
      selectFiscalYear.appendChild(option);
    });

    if (fiscalYears.length > 0) {
      selectedYear = fiscalYears[0];
      selectFiscalYear.value = selectedYear;
    }
  }
}

// Switch active tab in the UI
function switchTab(tabId) {
  document.querySelectorAll(".nav-btn").forEach((view) => view.classList.remove("active"));
  document.querySelectorAll(".tab-view").forEach((view) => view.classList.remove("active"));
  const targetTab = document.getElementById(`tab-${tabId}`);
  if (targetTab) targetTab.classList.add("active");

  const titles = {
    dashboard: { title: "Översikt", desc: "Finansiell status och nyckeltal för bolaget" },
    vouchers: { title: "Verifikationsutforskare", desc: "Genomgång av enskilda verifikat och konteringar" },
    ledger: { title: "Huvudbok", desc: "Löpande saldon och transaktionsdetaljer för samtliga konton" },
    reports: { title: "Finansiella Rapporter", desc: "Automatgenererad resultat- och balansräkning" },
    planning: { title: "Skatte- & Pensionsplanering", desc: "Interaktiv kalkylator för att räkna på tjänstepension vs kapitalförsäkring och seniorlön" },
  };

  if (tabTitle) tabTitle.textContent = titles[tabId].title;
  if (tabDesc) tabDesc.textContent = titles[tabId].desc;

  // Clean charts on tab switch to prevent leaks (lazy loaded without blocking)
  if (activeTab !== "dashboard") {
    import('./dashboard.js').then(m => m.destroyDashboardCharts());
  }
  if (activeTab !== "planning" || activeSubTab !== "pension") {
    import('./pension.js').then(m => m.destroyPensionCharts());
  }

  updateView();
}

// Filter transactions
function getFilteredTransactions() {
  let filtered = allTransactions;

  if (selectedYear !== "all") {
    filtered = filtered.filter((t) => getFiscalYear(t.date, fiscalYearStartMonth) === selectedYear);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter((t) => {
      return (
        t.text.toLowerCase().includes(q) ||
        t.account.toLowerCase().includes(q) ||
        t.accountName.toLowerCase().includes(q) ||
        t.recipient.toLowerCase().includes(q) ||
        t.customer.toLowerCase().includes(q) ||
        t.vendor.toLowerCase().includes(q) ||
        t.debit.toString().includes(q) ||
        t.credit.toString().includes(q) ||
        `${t.serie}${t.verNum}`.toLowerCase().includes(q)
      );
    });
  }

  return filtered;
}

// Update view using dynamic lazy imports
async function updateView() {
  const filtered = getFilteredTransactions();

  if (activeTab === "dashboard") {
    const { renderDashboard } = await import('./dashboard.js');
    renderDashboard(filtered, allTransactions, selectedYear, fiscalYearStartMonth);
  } else if (activeTab === "vouchers") {
    const { renderVouchers } = await import('./vouchers.js');
    renderVouchers(filtered);
  } else if (activeTab === "ledger") {
    const { renderLedger } = await import('./ledger.js');
    renderLedger(filtered, activeLedgerFilter);
  } else if (activeTab === "reports") {
    const { renderReports } = await import('./reports.js');
    renderReports(filtered, allTransactions, selectedYear, fiscalYearStartMonth);
  } else if (activeTab === "planning") {
    await renderPlanning();
  }
}

async function renderPlanning() {
  if (activeSubTab === "pension") {
    const { renderPensionPlanning } = await import('./pension.js');
    renderPensionPlanning();
  } else if (activeSubTab === "car") {
    const { renderCarPlanning } = await import('./car.js');
    renderCarPlanning();
  } else if (activeSubTab === "consultant") {
    const { renderConsultantPlanning } = await import('./consultant.js');
    renderConsultantPlanning();
  }
}

// ─── HTML5 History API: Back/forward navigation ───

function parseHash() {
  const hash = window.location.hash.replace('#', '');
  const parts = hash.split('/');
  const validTabs = ['dashboard', 'vouchers', 'ledger', 'reports', 'planning'];
  const validSubTabs = ['pension', 'car', 'consultant'];

  const tab = validTabs.includes(parts[0]) ? parts[0] : 'dashboard';
  const subtab = (tab === 'planning' && validSubTabs.includes(parts[1])) ? parts[1] : 'pension';
  return { tab, subtab };
}

function buildHash(tab, subtab) {
  if (tab === 'planning' && subtab && subtab !== 'pension') {
    return `#${tab}/${subtab}`;
  }
  return tab === 'dashboard' ? '#' : `#${tab}`;
}

function pushHistoryState() {
  const hash = buildHash(activeTab, activeSubTab);
  history.pushState({ tab: activeTab, subtab: activeSubTab }, '', hash);
}

function navigateToState(tab, subtab, pushState = false) {
  activeTab = tab || 'dashboard';
  activeSubTab = subtab || 'pension';

  // Update nav button highlights
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  const targetNavBtn = document.querySelector(`.nav-btn[data-tab="${activeTab}"]`);
  if (targetNavBtn) targetNavBtn.classList.add('active');

  // If planning tab, update subtab chips and views
  if (activeTab === 'planning') {
    document.querySelectorAll('#tab-planning .filter-chip').forEach((c) => c.classList.remove('active'));
    const targetChip = document.querySelector(`#tab-planning .filter-chip[data-subtab="${activeSubTab}"]`);
    if (targetChip) targetChip.classList.add('active');

    document.querySelectorAll('.subtab-view-container').forEach((view) => {
      view.style.display = 'none';
      view.classList.remove('active-subtab');
    });
    const activeView = document.getElementById(`subtab-${activeSubTab}`);
    if (activeView) {
      activeView.style.display = 'flex';
      activeView.classList.add('active-subtab');
    }
  }

  if (pushState) pushHistoryState();
  switchTab(activeTab);
}

function applyPendingState() {
  if (pendingInitialState) {
    const state = pendingInitialState;
    pendingInitialState = null;
    navigateToState(state.tab, state.subtab, false);
  }
}

