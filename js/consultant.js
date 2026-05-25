// Consultant Calculator Module (Timarvode, Utdelning & 3:12) for Mikael Malm AB
import { formatSEK } from './utils.js';

export function renderConsultantPlanning() {
  const rateEl = document.getElementById("con-rate");
  const hoursEl = document.getElementById("con-hours");
  const monthsEl = document.getElementById("con-months");
  const expensesEl = document.getElementById("con-expenses");
  const monthlySalaryEl = document.getElementById("con-salary");
  const plannedDividendEl = document.getElementById("con-dividend");
  const monthlyPensionEl = document.getElementById("con-pension");

  if (!rateEl) return;

  const rate = parseFloat(rateEl.value) || 0;
  const hours = parseFloat(hoursEl.value) || 0;
  const months = parseFloat(monthsEl.value) || 0;
  const expenses = parseFloat(expensesEl.value) || 0;
  const monthlySalary = parseFloat(monthlySalaryEl.value) || 0;
  const plannedDividend = parseFloat(plannedDividendEl.value) || 0;
  const monthlyPension = parseFloat(monthlyPensionEl.value) || 0;

  const yearlyRevenue = rate * hours * months;
  const yearlyExpenses = expenses * 12;

  // 1. Occupational pension (operating expense including 24.26% special salary tax)
  const yearlyPensionGross = monthlyPension * 12;
  const specialSalaryTax = yearlyPensionGross * 0.2426;
  const totalPensionCost = yearlyPensionGross + specialSalaryTax;

  // 2. Salary (gross + 31.42% employer social security fees)
  const yearlySalaryGross = monthlySalary * 12;
  const employerFees = yearlySalaryGross * 0.3142;
  const totalSalaryCost = yearlySalaryGross + employerFees;

  // 3. Company profit and corporate tax (20.6%)
  const profitBeforeTax = Math.max(0, yearlyRevenue - yearlyExpenses - totalPensionCost - totalSalaryCost);
  const corporateTax = profitBeforeTax * 0.206;
  const netProfit = profitBeforeTax - corporateTax;

  // 4. Dividend space according to 3:12 rules
  const isEligibleForSalaryBased = yearlySalaryGross >= 480000;
  const salaryBasedSpace = isEligibleForSalaryBased ? (yearlySalaryGross * 0.50) : 0;
  const flatSpace = 209250;
  const available312Space = Math.max(flatSpace, salaryBasedSpace);

  // 5. Actual dividend and cash surplus
  const companyBuffer = netProfit - plannedDividend;

  // 6. Private net after tax (Purchasing power)
  let privateNetSalaryYearly = 0;
  if (yearlySalaryGross > 615000) {
    const salaryUnderCeiling = 615000;
    const salaryOverCeiling = yearlySalaryGross - 615000;
    privateNetSalaryYearly = (salaryUnderCeiling * 0.70) + (salaryOverCeiling * 0.50);
  } else {
    privateNetSalaryYearly = yearlySalaryGross * 0.70;
  }
  const privateNetSalaryMonthly = privateNetSalaryYearly / 12;

  // Dividends are taxed at 20% under 3:12 rules
  const netDividendYearly = plannedDividend * 0.80;
  const netDividendMonthly = netDividendYearly / 12;

  const totalPrivateNetMonthly = privateNetSalaryMonthly + netDividendMonthly;
  const totalPrivateNetYearly = privateNetSalaryYearly + netDividendYearly;

  const tableBody = document.getElementById("con-table-body");
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td><strong>Årlig fakturering (Omsättning)</strong></td>
        <td class="number text-success" style="font-weight:600;">+${formatSEK(yearlyRevenue)}/år</td>
        <td class="number">-</td>
      </tr>
      <tr>
        <td><strong>Driftskostnader (inkl. pension)</strong></td>
        <td class="number text-danger">-${formatSEK(yearlyExpenses + totalPensionCost)}/år <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Drift: ${formatSEK(yearlyExpenses)}, Pension: ${formatSEK(totalPensionCost)}</span></td>
        <td class="number text-success">+${formatSEK(monthlyPension)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Framtida pensionssparande</span></td>
      </tr>
      <tr>
        <td><strong>Lön (brutto + sociala avgifter)</strong></td>
        <td class="number text-danger">-${formatSEK(totalSalaryCost)}/år <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Bruttolön: ${formatSEK(yearlySalaryGross)}, Soc: ${formatSEK(employerFees)}</span></td>
        <td class="number text-success">+${formatSEK(privateNetSalaryMonthly)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Netto efter skatt</span></td>
      </tr>
      <tr>
        <td><strong>Bolagsskatt (20.6 % på rörelsevinst)</strong></td>
        <td class="number text-danger">-${formatSEK(corporateTax)}/år <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Vinst före skatt: ${formatSEK(profitBeforeTax)}</span></td>
        <td class="number">-</td>
      </tr>
      <tr>
        <td><strong>Planerad utdelning (3:12 Regel)</strong></td>
        <td class="number text-danger">-${formatSEK(plannedDividend)}/år <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Vinst efter skatt: ${formatSEK(netProfit)}</span></td>
        <td class="number text-success">+${formatSEK(netDividendMonthly)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Månadseffekt (20 % skatt)</span></td>
      </tr>
      <tr style="border-top: 1px dashed hsl(var(--border-color)); color: hsl(var(--primary)); font-weight: 600;">
        <td><strong>Bolagets kvarvarande buffer (Årlig besparing)</strong></td>
        <td class="number ${companyBuffer >= 0 ? "text-primary" : "text-danger"}" style="font-size:1rem; font-weight: 700;">
          ${companyBuffer >= 0 ? "+" : ""}${formatSEK(companyBuffer)}/år
        </td>
        <td class="number">-</td>
      </tr>
      <tr style="border-top: 2px solid hsl(var(--border-color)); font-weight: 700; font-size: 1.05rem; background-color: rgba(255,255,255,0.01);">
        <td><strong>SUMMA KVAR PRIVAT & I BOLAGET</strong></td>
        <td class="number ${companyBuffer >= 0 ? "text-primary" : "text-danger"}">
          ${companyBuffer >= 0 ? "+" : ""}${formatSEK(companyBuffer)}/år <span class="chart-desc" style="display:block; font-size:0.75rem; font-weight: 400; color: hsl(var(--text-muted));">Sparat i bolaget</span>
        </td>
        <td class="number text-success">
          +${formatSEK(totalPrivateNetMonthly)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; font-weight: 400; color: hsl(var(--text-muted));">Netto i plånboken</span>
        </td>
      </tr>
    `;
  }

  const summaryAlert = document.getElementById("con-summary-alert");
  if (summaryAlert) {
    let alertHTML = `💼 <strong>Din ekonomiska månadsprofil som konsult:</strong><br>
    <span style="font-size: 0.88rem; font-weight: 400; color: hsl(var(--text-muted)); display: block; margin-top: 8px; line-height: 1.5; text-align: left;">
      • <strong>Privat köpkraft per månad:</strong> Du får ut i genomsnitt <strong style="color: hsl(var(--success));">${formatSEK(totalPrivateNetMonthly)}/månad</strong> netto privat (motsvarande ${formatSEK(totalPrivateNetYearly)}/år i lön och utdelning).<br>
      • <strong>Tjänstepension:</strong> Företaget sparar dessutom <strong style="color: hsl(var(--success));">${formatSEK(monthlyPension)}/månad</strong> till din framtida pension (årlig bolagskostnad: ${formatSEK(totalPensionCost)}).<br>
      • <strong>Bolagsbuffer:</strong> Företaget sparar dessutom <strong style="${companyBuffer >= 0 ? "color: hsl(var(--primary));" : "color: hsl(var(--danger)); font-weight:700;"}">${formatSEK(companyBuffer)}/år</strong> efter att lön, pension, bolagsskatt och utdelning är betalda.<br>
      • <strong>3:12-status:</strong> Ditt uppskattade gränsbelopp för lågbeskattad utdelning är <strong style="color: hsl(var(--primary));">${formatSEK(available312Space)}</strong> baserat på ${isEligibleForSalaryBased ? "Huvudregeln (50 % av lönen)" : "Förenklingsregeln (Schablon)"}.<br>
    `;

    let hasWarning = false;
    let warningMessages = [];

    if (companyBuffer < 0) {
      hasWarning = true;
      warningMessages.push(`⚠️ <strong>Likviditetsbrist i bolaget!</strong> Dina planerade uttag och sparande överskrider bolagets intäkter med <strong>${formatSEK(Math.abs(companyBuffer))} per år</strong>. Du måste sänka din månadslön, sänka utdelningen, eller öka din fakturering.`);
    }

    if (plannedDividend > available312Space) {
      hasWarning = true;
      const diff = plannedDividend - available312Space;
      warningMessages.push(`⚠️ <strong>Överskridet 3:12-gränsbelopp!</strong> Din planerade utdelning på ${formatSEK(plannedDividend)} överskrider ditt uppskattade gränsbelopp med <strong>${formatSEK(diff)}</strong>. Denna del beskattas som vanlig inkomstskatt (lön) upp till ca 50-55 % skatt, om du inte har sparat utrymme från tidigare år.`);
    }

    if (yearlySalaryGross > 615000) {
      const stateTaxPaid = (yearlySalaryGross - 615000) * 0.20;
      alertHTML += `    • <strong>Statlig inkomstskatt:</strong> Eftersom din bruttolön överskrider skattebrytpunkten (615 000 kr) betalar du totalt <strong>${formatSEK(stateTaxPaid)}/år</strong> i statlig inkomstskatt (20 % extra skatt).<br>`;
    }

    if (hasWarning) {
      summaryAlert.style.backgroundColor = "rgba(244, 63, 94, 0.08)";
      summaryAlert.style.borderColor = "hsl(var(--danger))";
      alertHTML += `<hr style="border: 0; border-top: 1px dashed rgba(244, 63, 94, 0.2); margin: 12px 0;">` + warningMessages.map(m => `<span style="display:block; margin-bottom: 8px; line-height:1.4; color: hsl(var(--text-main)); font-size: 0.85rem;">${m}</span>`).join("");
    } else {
      summaryAlert.style.backgroundColor = "rgba(16, 185, 129, 0.08)";
      summaryAlert.style.borderColor = "hsl(var(--success))";
      alertHTML += `<hr style="border: 0; border-top: 1px dashed rgba(16, 185, 129, 0.2); margin: 12px 0;">` +
        `💡 <em>Tips: Din ekonomi balanserar utmärkt! Du kan tryggt ta ut önskad lön och utdelning samtidigt som bolagets kassa växer med ${formatSEK(companyBuffer)}/år. ${companyBuffer > 100000 ? "Du har ett mycket starkt kassaflöde och kan överväga att placera bufferten i en Kapitalförsäkring!" : ""}</em>`;
    }

    alertHTML += `</span>`;
    summaryAlert.innerHTML = alertHTML;
  }
}
