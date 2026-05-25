// Dashboard Module for Mikael Malm AB
import { formatSEK } from './utils.js';

// Chart instances (encapsulated at module level, avoiding window namespace pollution)
let trendChart = null;
let distributionChart = null;

// Destroys chart instances (e.g. when changing pages or reloading, to prevent memory leaks)
export function destroyDashboardCharts() {
  if (trendChart) {
    trendChart.destroy();
    trendChart = null;
  }
  if (distributionChart) {
    distributionChart.destroy();
    distributionChart = null;
  }
}

// Main Dashboard render entry point
export function renderDashboard(filtered, allTransactions, selectedYear, fiscalYearStartMonth) {
  // Calculate KPI values
  let revenue = 0;           // Class 3 (Revenue)
  let operatingExpenses = 0; // Class 4-7 (Operating Expenses)
  let salary = 0;            // Account 7220 & salary accounts
  let financials = 0;        // Class 8 excluding taxes/closing (89xx)
  let tax = 0;               // Tax accounts (89xx excluding 8999)

  filtered.forEach((t) => {
    const accClass = t.account.substring(0, 1);
    
    // Revenue (Class 3) - Credit increases, Debit decreases
    if (accClass === "3") {
      revenue += (t.credit - t.debit);
    }
    
    // Operating Expenses (Class 4-7) - Debit increases, Credit decreases
    if (["4", "5", "6", "7"].includes(accClass)) {
      operatingExpenses += (t.debit - t.credit);
    }

    // Salaries
    if (t.account.startsWith("72") || t.account.startsWith("70")) {
      salary += (t.debit - t.credit);
    }

    // Financial items
    if (accClass === "8" && !t.account.startsWith("89")) {
      financials += (t.credit - t.debit);
    }

    // Tax
    if (t.account.startsWith("89") && t.account !== "8999") {
      tax += (t.debit - t.credit);
    }
  });

  const operatingProfit = revenue - operatingExpenses;
  const netProfit = operatingProfit + financials - tax;

  // Update KPI in the UI
  document.getElementById("kpi-revenue").textContent = formatSEK(revenue);
  document.getElementById("kpi-expenses").textContent = formatSEK(operatingExpenses);
  document.getElementById("kpi-profit").textContent = formatSEK(operatingProfit);
  document.getElementById("kpi-salary").textContent = formatSEK(salary);

  // Show net/annual profit in the operating profit subtext
  document.getElementById("kpi-profit-sub").textContent = `Årets resultat: ${formatSEK(netProfit)}`;

  // Color coding for profit/loss
  const profitCard = document.querySelector(".kpi-card.profit");
  if (profitCard) {
    const profitVal = profitCard.querySelector(".kpi-value");
    if (profitVal) {
      if (operatingProfit >= 0) {
        profitVal.className = "kpi-value text-success";
      } else {
        profitVal.className = "kpi-value text-danger";
      }
    }
  }

  // Recent transactions in the table (show 8 most recent in reverse order)
  const sortedRecent = [...filtered].reverse().slice(0, 8);
  const recentTableBody = document.getElementById("dashboard-recent-table-body");
  if (recentTableBody) {
    recentTableBody.innerHTML = "";

    if (sortedRecent.length === 0) {
      recentTableBody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">Inga transaktioner hittades för det valda filtret</td></tr>';
    } else {
      sortedRecent.forEach((t) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><span class="voucher-badge">${t.serie} ${t.verNum}</span></td>
          <td style="font-variant-numeric: tabular-nums;">${t.date}</td>
          <td style="font-weight: 500;">${t.text}</td>
          <td><code>${t.account}</code></td>
          <td style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${t.accountName}</td>
          <td class="number text-success">${t.debit > 0 ? formatSEK(t.debit) : "-"}</td>
          <td class="number text-danger">${t.credit > 0 ? formatSEK(t.credit) : "-"}</td>
        `;
        recentTableBody.appendChild(tr);
      });
    }
  }

  // Render the charts
  renderTrendChart(filtered, selectedYear, allTransactions, fiscalYearStartMonth);
  renderDistributionChart(filtered);
}

// Calculate monthly revenues, expenses, and cash/liquid funds
function renderTrendChart(filtered, selectedYear, allTransactions, fiscalYearStartMonth) {
  const monthlyData = {};

  // Initialize months for the selected fiscal year (Apr -> Mar for broken year)
  let monthsOrdered = [];
  if (selectedYear !== "all") {
    const [startYearStr, endYearStr] = selectedYear.split("/");
    const startYear = parseInt(startYearStr);
    const endYear = parseInt(endYearStr);

    for (let m = 3; m <= 11; m++) {
      monthsOrdered.push(`${startYear}-${String(m + 1).padStart(2, "0")}`);
    }
    for (let m = 0; m <= 2; m++) {
      monthsOrdered.push(`${endYear}-${String(m + 1).padStart(2, "0")}`);
    }
  } else {
    // If "all years", collect unique months present in the transactions
    const monthsSet = new Set();
    filtered.forEach((t) => {
      if (t.date) {
        monthsSet.add(t.date.substring(0, 7));
      }
    });
    monthsOrdered = Array.from(monthsSet).sort();
  }

  monthsOrdered.forEach((m) => {
    monthlyData[m] = { revenue: 0, expenses: 0, cash: 0 };
  });

  // Cumulative bank account (1930) over time (must be computed from the very beginning)
  let runningCash = 0;
  const cashHistory = {};
  
  allTransactions.forEach((t) => {
    if (t.account === "1930") {
      runningCash += (t.debit - t.credit);
      const mStr = t.date.substring(0, 7);
      cashHistory[mStr] = runningCash;
    }
  });

  // Aggregate revenues and expenses per month
  filtered.forEach((t) => {
    const mStr = t.date.substring(0, 7);
    if (!monthlyData[mStr]) return;

    const accClass = t.account.substring(0, 1);
    if (accClass === "3") {
      monthlyData[mStr].revenue += (t.credit - t.debit);
    } else if (["4", "5", "6", "7"].includes(accClass)) {
      monthlyData[mStr].expenses += (t.debit - t.credit);
    }
  });

  // Populate cash flow (liquid funds) from our historical balance
  let lastKnownCash = 0;
  monthsOrdered.forEach((m) => {
    if (cashHistory[m] !== undefined) {
      monthlyData[m].cash = cashHistory[m];
      lastKnownCash = cashHistory[m];
    } else {
      monthlyData[m].cash = lastKnownCash;
    }
  });

  const categories = monthsOrdered.map((m) => {
    const [y, mNum] = m.split("-");
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];
    return `${monthNames[parseInt(mNum) - 1]} ${y.substring(2)}`;
  });

  const revenues = monthsOrdered.map((m) => Math.round(monthlyData[m].revenue));
  const expenses = monthsOrdered.map((m) => Math.round(monthlyData[m].expenses));
  const cashBalances = monthsOrdered.map((m) => Math.round(monthlyData[m].cash));

  const options = {
    series: [
      { name: "Intäkter", type: "column", data: revenues },
      { name: "Kostnader", type: "column", data: expenses },
      { name: "Likvida medel (Kassa)", type: "line", data: cashBalances },
    ],
    chart: {
      height: 350,
      type: "line",
      background: "transparent",
      fontFamily: "Outfit, sans-serif",
      toolbar: { show: false },
    },
    colors: ["#10b981", "#f43f5e", "#3b82f6"],
    stroke: {
      width: [0, 0, 3],
      curve: "smooth",
    },
    plotOptions: {
      bar: {
        columnWidth: "50%",
        borderRadius: 4,
      },
    },
    fill: {
      opacity: [0.85, 0.85, 1],
    },
    markers: {
      size: 4,
    },
    theme: {
      mode: "dark",
    },
    grid: {
      borderColor: "#1e293b",
      strokeDashArray: 4,
    },
    xaxis: {
      categories: categories,
      labels: { style: { colors: "#94a3b8" } },
    },
    yaxis: [
      {
        title: { text: "Rörelseposter (kr)", style: { color: "#94a3b8" } },
        labels: {
          style: { colors: "#94a3b8" },
          formatter: (v) => formatSEK(v),
        },
      },
      {
        opposite: true,
        title: { text: "Bankkonto 1930 (kr)", style: { color: "#3b82f6" } },
        labels: {
          style: { colors: "#3b82f6" },
          formatter: (v) => formatSEK(v),
        },
      },
    ],
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: (v) => formatSEK(v),
      },
    },
    legend: {
      position: "top",
      horizontalAlign: "left",
      labels: { colors: "#f8fafc" },
    },
  };

  if (trendChart) {
    trendChart.destroy();
  }
  
  const container = document.getElementById("trend-chart");
  if (container) {
    trendChart = new ApexCharts(container, options);
    trendChart.render();
  }
}

// Render pie chart for expenses
function renderDistributionChart(filtered) {
  const costDistribution = {};
  
  filtered.forEach((t) => {
    const accClass = t.account.substring(0, 1);
    if (["4", "5", "6", "7"].includes(accClass)) {
      const amt = t.debit - t.credit;
      if (amt > 0) {
        const key = `${t.account} ${t.accountName}`;
        costDistribution[key] = (costDistribution[key] || 0) + amt;
      }
    }
  });

  const sortedCosts = Object.entries(costDistribution).sort((a, b) => b[1] - a[1]);

  const labels = [];
  const series = [];

  let otherSum = 0;
  sortedCosts.forEach((item, index) => {
    if (index < 6) {
      labels.push(item[0]);
      series.push(Math.round(item[1]));
    } else {
      otherSum += item[1];
    }
  });

  if (otherSum > 0) {
    labels.push("Övriga rörelsekostnader");
    series.push(Math.round(otherSum));
  }

  const options = {
    series: series,
    labels: labels,
    chart: {
      type: "donut",
      height: 320,
      background: "transparent",
      fontFamily: "Outfit, sans-serif",
    },
    theme: {
      mode: "dark",
    },
    colors: ["#3b82f6", "#10b981", "#d97706", "#f43f5e", "#8b5cf6", "#ec4899", "#64748b"],
    stroke: { show: false },
    legend: {
      position: "bottom",
      labels: { colors: "#94a3b8" },
      fontSize: "12px",
    },
    plotOptions: {
      bar: {}, // unneeded
      pie: {
        donut: {
          size: "65%",
          labels: {
            show: true,
            name: { show: true, fontSize: "14px", color: "#94a3b8" },
            value: {
              show: true,
              fontSize: "18px",
              fontWeight: 700,
              color: "#f8fafc",
              formatter: (v) => formatSEK(v),
            },
            total: {
              show: true,
              label: "Totalt",
              color: "#94a3b8",
              formatter: (w) => formatSEK(w.globals.seriesTotals.reduce((a, b) => a + b, 0)),
            },
          },
        },
      },
    },
    tooltip: {
      y: { formatter: (v) => formatSEK(v) },
    },
  };

  if (distributionChart) {
    distributionChart.destroy();
  }
  
  const container = document.getElementById("distribution-chart");
  if (container) {
    if (series.length === 0) {
      container.innerHTML = '<div style="display: flex; justify-content: center; align-items: center; height: 100%; color: var(--text-muted);">Inga kostnader registrerade under perioden</div>';
      return;
    }

    distributionChart = new ApexCharts(container, options);
    distributionChart.render();
  }
}
