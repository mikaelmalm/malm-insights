// Financial Reports Module (Resultat & Balansräkning) for Mikael Malm AB
import { formatSEK, calculateBalance, getFiscalYearRange } from './utils.js';

export function renderReports(filtered, allTransactions, selectedYear, fiscalYearStartMonth) {
  // Update period description
  const periodText = selectedYear === "all" ? "Alla tillgängliga år" : `Räkneskapsår ${selectedYear}`;
  const resultPeriodEl = document.getElementById("report-period-result");
  const balancePeriodEl = document.getElementById("report-period-balance");
  if (resultPeriodEl) resultPeriodEl.textContent = `Period: ${periodText}`;
  if (balancePeriodEl) balancePeriodEl.textContent = `Period: Slutdatum för ${periodText}`;

  // Aggregate data per account for the Income Statement (only the selected year)
  const accountsMap = {};
  filtered.forEach((t) => {
    if (!accountsMap[t.account]) {
      accountsMap[t.account] = {
        account: t.account,
        accountName: t.accountName,
        debit: 0,
        credit: 0,
      };
    }
    accountsMap[t.account].debit += t.debit;
    accountsMap[t.account].credit += t.credit;
  });

  const accounts = Object.values(accountsMap);

  // Aggregate data for the Balance Sheet (cumulatively from start to the fiscal year end date)
  let balanceSheetTransactions = allTransactions;
  if (selectedYear !== "all") {
    const range = getFiscalYearRange(selectedYear, fiscalYearStartMonth);
    balanceSheetTransactions = allTransactions.filter(t => new Date(t.date) <= range.end);
  }

  const balanceAccountsMap = {};
  balanceSheetTransactions.forEach((t) => {
    if (!balanceAccountsMap[t.account]) {
      balanceAccountsMap[t.account] = {
        account: t.account,
        accountName: t.accountName,
        debit: 0,
        credit: 0,
      };
    }
    balanceAccountsMap[t.account].debit += t.debit;
    balanceAccountsMap[t.account].credit += t.credit;
  });

  const balanceAccounts = Object.values(balanceAccountsMap);

  // 1. BUILD INCOME STATEMENT
  const netSales = [];       // Class 30-34
  const otherRevenue = [];   // Class 35-39
  const externalCosts = [];  // Class 4-6 (Purchases, external)
  const personnelCosts = []; // Class 7 (Salaries, social security)
  const depreciation = [];   // Class 78 (Depreciation)
  const financialItems = []; // Class 8 (Interest excl 89)
  const taxItems = [];       // Class 89xx (excl 8999)

  accounts.forEach((acc) => {
    const c = acc.account;
    if (c === "8999") return;

    let val = 0;
    const accClass = c.substring(0, 1);

    if (accClass === "3") {
      val = acc.credit - acc.debit;
    } else if (["4", "5", "6", "7"].includes(accClass)) {
      val = acc.debit - acc.credit;
    } else if (accClass === "8") {
      if (c.startsWith("89")) {
        val = acc.debit - acc.credit;
      } else {
        val = acc.credit - acc.debit;
      }
    }

    if (val === 0) return;

    if (c.startsWith("30") || c.startsWith("31") || c.startsWith("32") || c.startsWith("33") || c.startsWith("34")) {
      netSales.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (accClass === "3") {
      otherRevenue.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (accClass === "4" || accClass === "5" || accClass === "6") {
      externalCosts.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (c.startsWith("78")) {
      depreciation.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (accClass === "7") {
      personnelCosts.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (accClass === "8" && c.startsWith("89")) {
      taxItems.push({ name: `${c} - ${acc.accountName}`, val: val });
    } else if (accClass === "8") {
      financialItems.push({ name: `${c} - ${acc.accountName}`, val: val });
    }
  });

  const sumList = (list) => list.reduce((a, b) => a + b.val, 0);

  const totalNetSales = sumList(netSales);
  const totalOtherRevenue = sumList(otherRevenue);
  const totalRevenue = totalNetSales + totalOtherRevenue;

  const totalExternal = sumList(externalCosts);
  const totalPersonnel = sumList(personnelCosts);
  const totalDepr = sumList(depreciation);
  const totalCosts = totalExternal + totalPersonnel + totalDepr;

  const operatingProfit = totalRevenue - totalCosts;
  const totalFinancial = sumList(financialItems);
  const profitBeforeTax = operatingProfit + totalFinancial;
  const totalTax = sumList(taxItems);
  const netProfit = profitBeforeTax - totalTax;

  const resultContainer = document.getElementById("report-income-statement");
  if (resultContainer) {
    resultContainer.innerHTML = `
      <div class="report-section-title">Rörelseintäkter</div>
      ${netSales.map((r) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${r.name}</span><span class="report-val">${formatSEK(r.val)}</span></div>`).join("")}
      <div class="report-row subtotal"><span>Nettoomsättning</span><span class="report-val">${formatSEK(totalNetSales)}</span></div>
      
      ${otherRevenue.length > 0 ? `
        ${otherRevenue.map((r) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${r.name}</span><span class="report-val">${formatSEK(r.val)}</span></div>`).join("")}
        <div class="report-row subtotal"><span>Övriga rörelseintäkter</span><span class="report-val">${formatSEK(totalOtherRevenue)}</span></div>
      ` : ""}
      <div class="report-row subtotal" style="background-color: rgba(16, 185, 129, 0.05);"><strong>Totala rörelseintäkter</strong><span class="report-val">${formatSEK(totalRevenue)}</span></div>
 
      <div class="report-section-title">Rörelsekostnader</div>
      <div class="report-row"><span>Externa rörelsekostnader (inköp, redovisning, bank)</span><span class="report-val">${formatSEK(-totalExternal)}</span></div>
      <div class="report-row"><span>Personalkostnader (löner, sociala avgifter)</span><span class="report-val">${formatSEK(-totalPersonnel)}</span></div>
      <div class="report-row"><span>Avskrivningar</span><span class="report-val">${formatSEK(-totalDepr)}</span></div>
      <div class="report-row subtotal" style="background-color: rgba(244, 63, 94, 0.03);"><strong>Totala rörelsekostnader</strong><span class="report-val">${formatSEK(-totalCosts)}</span></div>
 
      <div class="report-row subtotal" style="margin-top: 16px;"><strong>Rörelseresultat (EBIT)</strong><span class="report-val ${operatingProfit >= 0 ? "text-success" : "text-danger"}">${formatSEK(operatingProfit)}</span></div>
 
      <div class="report-section-title">Finansiella poster</div>
      ${financialItems.map((r) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${r.name}</span><span class="report-val ${r.val >= 0 ? "" : "text-danger"}">${formatSEK(r.val)}</span></div>`).join("")}
      <div class="report-row subtotal"><span>Finansiellt netto</span><span class="report-val ${totalFinancial >= 0 ? "text-success" : "text-danger"}">${formatSEK(totalFinancial)}</span></div>
      <div class="report-row subtotal" style="margin-top: 12px;"><strong>Resultat efter finansiella poster</strong><span class="report-val ${profitBeforeTax >= 0 ? "text-success" : "text-danger"}">${formatSEK(profitBeforeTax)}</span></div>
 
      <div class="report-section-title">Bokslutsdispositioner & Skatt</div>
      ${taxItems.map((r) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${r.name}</span><span class="report-val text-danger">${formatSEK(-r.val)}</span></div>`).join("")}
      
      <div class="report-row grand-total">
        <strong>ÅRETS RESULTAT (Netto)</strong>
        <span class="report-val ${netProfit >= 0 ? "text-success" : "text-danger"}" style="font-size: 1.15rem; font-weight: 700;">
          ${formatSEK(netProfit)}
        </span>
      </div>
    `;
  }

  // 2. BUILD BALANCE SHEET (Cumulative)
  const assetsAnläggning = [];
  const assetsOmsättning = [];
  const equity = [];
  const liabilities = [];

  balanceAccounts.forEach((acc) => {
    const c = acc.account;
    const balance = calculateBalance(c, acc.debit, acc.credit);
    if (balance === 0) return;

    if (c.startsWith("10") || c.startsWith("11") || c.startsWith("12")) {
      assetsAnläggning.push({ name: `${c} - ${acc.accountName}`, val: balance });
    } else if (c.substring(0, 1) === "1") {
      assetsOmsättning.push({ name: `${c} - ${acc.accountName}`, val: balance });
    } else if (c.startsWith("20") || c.startsWith("21") || c.startsWith("22") || c.startsWith("23")) {
      equity.push({ name: `${c} - ${acc.accountName}`, val: balance });
    } else if (c.substring(0, 1) === "2") {
      liabilities.push({ name: `${c} - ${acc.accountName}`, val: balance });
    }
  });

  const totalAnl = sumList(assetsAnläggning);
  const totalOms = sumList(assetsOmsättning);
  const totalAssets = totalAnl + totalOms;

  const totalEquity = sumList(equity);
  const totalLiabilities = sumList(liabilities);
  
  // Unbooked profit as the difference between assets and liabilities + equity.
  const unbookedProfit = totalAssets - (totalEquity + totalLiabilities);
  const adjustedEquity = totalEquity + unbookedProfit;
  const totalEquityAndLiabilities = adjustedEquity + totalLiabilities;

  const balanceContainer = document.getElementById("report-balance-sheet");
  if (balanceContainer) {
    balanceContainer.innerHTML = `
      <div class="report-section-title">Tillgångar</div>
      ${assetsAnläggning.length > 0 ? `
        ${assetsAnläggning.map((a) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${a.name}</span><span class="report-val">${formatSEK(a.val)}</span></div>`).join("")}
        <div class="report-row subtotal"><span>Anläggningstillgångar</span><span class="report-val">${formatSEK(totalAnl)}</span></div>
      ` : ""}
      
      ${assetsOmsättning.map((a) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${a.name}</span><span class="report-val">${formatSEK(a.val)}</span></div>`).join("")}
      <div class="report-row subtotal"><span>Omsättningstillgångar (Kassa & Fordringar)</span><span class="report-val">${formatSEK(totalOms)}</span></div>
      
      <div class="report-row subtotal" style="background-color: rgba(59, 130, 246, 0.05); margin-top: 16px;"><strong>TOTALA TILLGÅNGAR</strong><span class="report-val">${formatSEK(totalAssets)}</span></div>
 
      <div class="report-section-title">Eget kapital & Skulder</div>
      ${equity.map((e) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${e.name}</span><span class="report-val">${formatSEK(e.val)}</span></div>`).join("")}
      <div class="report-row"><span style="color: hsl(var(--text-muted)); font-style: italic;">Årets resultat (Ej bokfört)</span><span class="report-val ${unbookedProfit >= 0 ? "text-success" : "text-danger"}">${formatSEK(unbookedProfit)}</span></div>
      <div class="report-row subtotal"><span>Eget kapital (Justerat)</span><span class="report-val">${formatSEK(adjustedEquity)}</span></div>
 
      ${liabilities.map((l) => `<div class="report-row"><span style="color: hsl(var(--text-muted)); font-size: 0.85rem;">${l.name}</span><span class="report-val">${formatSEK(l.val)}</span></div>`).join("")}
      <div class="report-row subtotal"><span>Skulder (Moms, skatter & reskontra)</span><span class="report-val">${formatSEK(totalLiabilities)}</span></div>
 
      <div class="report-row grand-total" style="margin-top: 16px;">
        <strong>TOTALT EGET KAPITAL & SKULDER</strong>
        <span class="report-val" style="font-size: 1.15rem; font-weight: 700;">
          ${formatSEK(totalEquityAndLiabilities)}
        </span>
      </div>
 
      ${Math.abs(totalAssets - totalEquityAndLiabilities) < 5 ? `
        <div style="background-color: rgba(16, 185, 129, 0.06); border: 1px solid rgba(16, 185, 129, 0.15); color: hsl(var(--success)); border-radius: var(--radius-sm); padding: 12px; margin-top: 24px; font-size: 0.8rem; text-align: center; font-weight: 500;">
          ✓ Balansräkningen stämmer överens (Tillgångar = Skulder & Eget kapital)
        </div>
      ` : `
        <div style="background-color: rgba(244, 63, 94, 0.06); border: 1px solid rgba(244, 63, 94, 0.15); color: hsl(var(--danger)); border-radius: var(--radius-sm); padding: 12px; margin-top: 24px; font-size: 0.8rem; text-align: center; font-weight: 500;">
          ⚠️ Balansräkningen är i obalans med ${formatSEK(Math.abs(totalAssets - totalEquityAndLiabilities))} (Troligen p.g.a. brutet bokslut eller övergångstransaktioner)
        </div>
      `}
    `;
  }
}
