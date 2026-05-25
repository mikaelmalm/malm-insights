// Pension Planning Module for Mikael Malm AB
import { formatSEK } from './utils.js';

let planningChart = null;

export function destroyPensionCharts() {
  if (planningChart) {
    planningChart.destroy();
    planningChart = null;
  }
}

export function renderPensionPlanning() {
  const planAmtEl = document.getElementById("plan-amount");
  const planYearsEl = document.getElementById("plan-years");
  const planReturnEl = document.getElementById("plan-return");
  const planTaxPensionEl = document.getElementById("plan-tax-pension");
  const planTaxSalaryEl = document.getElementById("plan-tax-salary");
  const planTaxDivEl = document.getElementById("plan-tax-div");

  if (!planAmtEl) return;

  const monthlyAmount = parseFloat(planAmtEl.value) || 8000;
  const amount = monthlyAmount * 12; // Converted to annual savings for calculation
  const years = parseInt(planYearsEl.value) || 15;
  const yieldRate = (parseFloat(planReturnEl.value) || 7) / 100;
  const taxPension = (parseFloat(planTaxPensionEl.value) || 15) / 100;
  const taxSalary = (parseFloat(planTaxSalaryEl.value) || 15) / 100;
  const taxDiv = (parseFloat(planTaxDivEl.value) || 20) / 100;

  let pensionCapital = 0;
  let kfCapital = 0;

  const pensionYearlyDep = amount / 1.2426;
  const kfYearlyDep = amount * (1 - 0.206);

  const yearsData = [];
  
  for (let y = 1; y <= years; y++) {
    pensionCapital = (pensionCapital + pensionYearlyDep) * (1 + yieldRate);
    kfCapital = (kfCapital + kfYearlyDep) * (1 + yieldRate);

    const netPension = pensionCapital * (1 - taxPension);
    const netDiv = kfCapital * (1 - taxDiv);
    const netSalary = (kfCapital / 1.1021) * (1 - taxSalary);

    yearsData.push({
      year: y,
      pension: Math.round(netPension),
      dividend: Math.round(netDiv),
      salary: Math.round(netSalary),
      pensionBrutto: Math.round(pensionCapital),
      kfBrutto: Math.round(kfCapital)
    });
  }

  const finalYear = yearsData[years - 1];
  
  // Render summary table
  const tableBody = document.getElementById("planning-table-body");
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td><span class="icon">💼</span> <strong>1. Tjänstepension</strong></td>
        <td class="number">${formatSEK(pensionYearlyDep * years)}</td>
        <td class="number">${formatSEK(finalYear.pensionBrutto)}</td>
        <td class="number text-success" style="font-weight: 700; font-size: 1rem;">${formatSEK(finalYear.pension)}</td>
      </tr>
      <tr>
        <td><span class="icon">💰</span> <strong>2. KF + Utdelning</strong></td>
        <td class="number">${formatSEK(kfYearlyDep * years)}</td>
        <td class="number">${formatSEK(finalYear.kfBrutto)}</td>
        <td class="number text-success" style="font-weight: 700; font-size: 1rem;">${formatSEK(finalYear.dividend)}</td>
      </tr>
      <tr>
        <td><span class="icon">👴</span> <strong>3. KF + Seniorlön</strong></td>
        <td class="number">${formatSEK(kfYearlyDep * years)}</td>
        <td class="number">${formatSEK(finalYear.kfBrutto)}</td>
        <td class="number text-success" style="font-weight: 700; font-size: 1rem;">${formatSEK(finalYear.salary)}</td>
      </tr>
    `;
  }

  // Find the winner
  const options = [
    { name: "Tjänstepension", val: finalYear.pension, color: "#3b82f6", bg: "rgba(59, 130, 246, 0.15)", border: "hsl(var(--primary))", desc: "detta sparande dras av oskattat idag och ger mest pension per insatt krona om din framtida inkomstskatt är låg." },
    { name: "KF + Utdelning (3:12)", val: finalYear.dividend, color: "#10b981", bg: "rgba(16, 185, 129, 0.15)", border: "hsl(var(--success))", desc: "detta ger dig komplett frihet och likviditet hela vägen, och pengarna tas enkelt ut till låg 3:12-skatt (20-25 %)." },
    { name: "KF + Seniorlön", val: finalYear.salary, color: "#d97706", bg: "rgba(217, 119, 6, 0.15)", border: "hsl(var(--warning))", desc: "detta drar nytta av de mycket låga arbetsgivaravgifterna för pensionärer (10.21 %) i kombination med full likviditet under spartiden!" }
  ];

  options.sort((a, b) => b.val - a.val);
  const winner = options[0];
  const runnerUp = options[1];
  const diff = winner.val - runnerUp.val;

  const winnerAlert = document.getElementById("planning-winner-alert");
  if (winnerAlert) {
    winnerAlert.style.backgroundColor = winner.bg;
    winnerAlert.style.borderColor = winner.border;
    winnerAlert.innerHTML = `🏆 <strong style="color: ${winner.color === "#3b82f6" ? "hsl(var(--text-main))" : winner.color};">Mest skatteeffektivt: ${winner.name}</strong><br>
    <span style="font-size: 0.85rem; font-weight: 400; color: hsl(var(--text-muted)); display: block; margin-top: 6px; line-height: 1.4;">
      Detta alternativ ger dig totalt <strong>${formatSEK(winner.val)}</strong> kvar privat i plånboken. Det är <strong>${formatSEK(diff)} mer</strong> än näst bästa alternativ (${runnerUp.name}) eftersom ${winner.desc}
    </span>`;
  }

  // Render the chart
  renderPlanningChart(yearsData);
}

function renderPlanningChart(data) {
  const categories = data.map(d => `År ${d.year}`);
  const pensionSeries = data.map(d => d.pension);
  const divSeries = data.map(d => d.dividend);
  const salarySeries = data.map(d => d.salary);

  const options = {
    series: [
      { name: "1. Tjänstepension (Netto)", data: pensionSeries },
      { name: "2. KF + Utdelning (Netto)", data: divSeries },
      { name: "3. KF + Seniorlön (Netto)", data: salarySeries }
    ],
    chart: {
      type: "area",
      height: 350,
      background: "transparent",
      fontFamily: "Outfit, sans-serif",
      toolbar: { show: false }
    },
    colors: ["#3b82f6", "#10b981", "#d97706"],
    stroke: {
      width: 3,
      curve: "smooth"
    },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.25,
        opacityTo: 0.05,
        stops: [0, 90, 100]
      }
    },
    theme: {
      mode: "dark"
    },
    grid: {
      borderColor: "#1e293b",
      strokeDashArray: 4
    },
    xaxis: {
      categories: categories,
      labels: { style: { colors: "#94a3b8" } }
    },
    yaxis: {
      labels: {
        style: { colors: "#94a3b8" },
        formatter: (v) => formatSEK(v)
      }
    },
    tooltip: {
      y: { formatter: (v) => formatSEK(v) }
    },
    legend: {
      position: "top",
      horizontalAlign: "left",
      labels: { colors: "#f8fafc" }
    }
  };

  if (planningChart) {
    planningChart.destroy();
  }
  
  const container = document.getElementById("planning-chart");
  if (container) {
    planningChart = new ApexCharts(container, options);
    planningChart.render();
  }
}
