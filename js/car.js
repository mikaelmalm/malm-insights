// Company Car Calculator Module (Förmånsbil vs Privat Leasing) for Mikael Malm AB
import { formatSEK } from './utils.js';

export function renderCarPlanning() {
  const priceExVatEl = document.getElementById("car-price-ex-vat");
  const firstRentalPctEl = document.getElementById("car-first-rental-pct");
  const spreadFirstRentalEl = document.getElementById("car-spread-first-rental");
  const leasingExVatEl = document.getElementById("car-leasing-ex-vat");
  const benefitEl = document.getElementById("car-benefit");
  const otherExVatEl = document.getElementById("car-other-ex-vat");

  if (!priceExVatEl) return;

  const priceExVat = parseFloat(priceExVatEl.value) || 0;
  const firstRentalPct = parseFloat(firstRentalPctEl.value) || 0;
  const spreadFirstRental = spreadFirstRentalEl.checked;
  const leasingExVat = parseFloat(leasingExVatEl.value) || 0;
  const benefit = parseFloat(benefitEl.value) || 0;
  const otherExVat = parseFloat(otherExVatEl.value) || 0;

  // Car VAT rules: 25% standard VAT in Sweden.
  // The company deducts 50% of the leasing VAT (12.5% non-deductible VAT in practice).
  const coLeasingVatMultiplier = 1.125;
  const privateVatMultiplier = 1.25;

  // 1. First rental payment
  const firstRentalExVat = priceExVat * (firstRentalPct / 100);
  const coFirstRental = firstRentalExVat * coLeasingVatMultiplier;
  const privateFirstRental = firstRentalExVat * privateVatMultiplier;

  const coFirstRentalMonthly = coFirstRental / 36;
  const privateFirstRentalMonthly = privateFirstRental / 36;

  // 2. Monthly leasing (base)
  const coLeaseMonthlyBase = leasingExVat * coLeasingVatMultiplier;
  const privateLeaseMonthlyBase = leasingExVat * privateVatMultiplier;

  // Total leasing per month
  const coLeaseTotalMonthly = coLeaseMonthlyBase + (spreadFirstRental ? coFirstRentalMonthly : 0);
  const privateLeaseTotalMonthly = privateLeaseMonthlyBase + (spreadFirstRental ? privateFirstRentalMonthly : 0);

  // 3. Operations (Service, insurance, tax, tires)
  const coOtherMonthly = otherExVat;
  const privateOtherMonthly = otherExVat * privateVatMultiplier;

  // 4. Combined company expenses (monthly)
  const coTotalExpenses = coLeaseTotalMonthly + coOtherMonthly;

  // 5. Private expenses with company car (Net salary deduction)
  // You pay a net salary deduction equivalent to the benefit value.
  // But the money is paid to your own company's account! They can be withdrawn as 3:12 dividend later (20.6% corporate tax + 20% dividend tax).
  // Private net effect of the payment is therefore benefit * (1 - 0.794 * 0.80) = benefit * 36.48%
  const privateNettolönCost = benefit * 0.3648; 
  // The company's expense decreases your future dividend. For each SEK the company pays, 63.52 öre disappears in future private dividend.
  const privateCompanyExpensesCost = (coTotalExpenses - benefit) * 0.6352;
  const totalCompanyCarPrivateCost = privateNettolönCost + privateCompanyExpensesCost;

  // 6. Privately owned/leased car
  const totalPrivateCarCost = privateLeaseTotalMonthly + privateOtherMonthly;

  // Monthly savings
  const saving = totalPrivateCarCost - totalCompanyCarPrivateCost;

  const tableBody = document.getElementById("car-table-body");
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td><strong>Månadsleasing (bas)</strong></td>
        <td class="number">${formatSEK(coLeaseMonthlyBase)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Bolag (exkl. moms + 12.5% moms)</span></td>
        <td class="number">${formatSEK(privateLeaseMonthlyBase)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Privat (inkl. 25% moms)</span></td>
      </tr>
      <tr>
        <td><strong>Första förhöjd hyra ${spreadFirstRental ? '(utspridd på 36 mån)' : '(upfront)'}</strong></td>
        <td class="number">
          ${spreadFirstRental ? `${formatSEK(coFirstRentalMonthly)}/mån` : '0/mån (Upfront: ' + formatSEK(coFirstRental) + ')'}
          <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Total: ${formatSEK(coFirstRental)} i bolaget</span>
        </td>
        <td class="number">
          ${spreadFirstRental ? `${formatSEK(privateFirstRentalMonthly)}/mån` : '0/mån (Upfront: ' + formatSEK(privateFirstRental) + ')'}
          <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Total: ${formatSEK(privateFirstRental)} privat</span>
        </td>
      </tr>
      <tr>
        <td><strong>Drift (Försäkring, skatt, service, däck)</strong></td>
        <td class="number">${formatSEK(coOtherMonthly)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Bolag (avdragsgillt exkl. moms)</span></td>
        <td class="number">${formatSEK(privateOtherMonthly)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Privat (inkl. 25% moms)</span></td>
      </tr>
      <tr>
        <td><strong>Bilförmån (Nettolöneavdrag)</strong></td>
        <td class="number">${formatSEK(benefit)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Nettolöneavdrag (Verklig nettokostnad: ${formatSEK(privateNettolönCost)})</span></td>
        <td class="number">${formatSEK(0)}/mån <span class="chart-desc" style="display:block; font-size:0.75rem; color: hsl(var(--text-muted));">Ingen förmån privat</span></td>
      </tr>
      <tr style="border-top: 2px solid hsl(var(--border-color)); font-weight: 700; font-size: 1.05rem;">
        <td><strong>Summa privat nettokostnad (Köpkraft)</strong></td>
        <td class="number text-success">${formatSEK(totalCompanyCarPrivateCost)}/mån</td>
        <td class="number text-danger">${formatSEK(totalPrivateCarCost)}/mån</td>
      </tr>
      <tr style="background-color: rgba(255,255,255,0.01); font-size: 0.85rem; color: hsl(var(--text-muted));">
        <td>Motsvarande faktureringskrav i bolaget*</td>
        <td class="number">${formatSEK(totalCompanyCarPrivateCost / 0.6352)}/mån</td>
        <td class="number">${formatSEK(totalPrivateCarCost / 0.6352)}/mån</td>
      </tr>
    `;
  }

  const winnerAlert = document.getElementById("car-winner-alert");
  if (winnerAlert) {
    if (saving > 0) {
      winnerAlert.style.backgroundColor = "rgba(16, 185, 129, 0.12)";
      winnerAlert.style.borderColor = "hsl(var(--success))";
      winnerAlert.innerHTML = `🏆 <strong>Förmånsbil med nettolöneavdrag sparar pengar åt dig!</strong><br>
      <span style="font-size: 0.85rem; font-weight: 400; color: hsl(var(--text-muted)); display: block; margin-top: 6px; line-height: 1.4;">
        Detta upplägg sparar dig cirka <strong>${formatSEK(saving)} per månad</strong> (motsvarande <strong>${formatSEK(saving * 12)} per år</strong>) i ren privat köpkraft!
        Tack vare att du betalar bilförmånen till ditt eget bolag försvinner inte pengarna; de stannar på bolagets konto och kan senare delas ut till låg 3:12-skatt (20 %).
      </span>`;
    } else {
      winnerAlert.style.backgroundColor = "rgba(59, 130, 246, 0.12)";
      winnerAlert.style.borderColor = "hsl(var(--primary))";
      winnerAlert.innerHTML = `🏆 <strong>Privatägd/hyrd bil är mer kostnadseffektiv!</strong><br>
      <span style="font-size: 0.85rem; font-weight: 400; color: hsl(var(--text-muted)); display: block; margin-top: 6px; line-height: 1.4;">
        I denna kalkyl är det privatägda alternativet cirka <strong>${formatSEK(-saving)} per månad</strong> billigare. Det beror vanligtvis på att bilens nypris/förmånsvärde är oproportionerligt högt i förhållande till den faktiska leasingkostnaden.
      </span>`;
    }
  }
}
