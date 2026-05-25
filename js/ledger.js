// General Ledger Module for Mikael Malm AB
import { formatSEK, calculateBalance } from './utils.js';

export function renderLedger(filtered, activeLedgerFilter) {
  // Aggregate data per account
  const accountsMap = {};
  
  filtered.forEach((t) => {
    if (!accountsMap[t.account]) {
      accountsMap[t.account] = {
        account: t.account,
        accountName: t.accountName,
        debitTotal: 0,
        creditTotal: 0,
      };
    }
    accountsMap[t.account].debitTotal += t.debit;
    accountsMap[t.account].creditTotal += t.credit;
  });

  const accounts = Object.values(accountsMap);
  
  // Sort by account number (ascending)
  accounts.sort((a, b) => parseInt(a.account) - parseInt(b.account));

  const tableBody = document.getElementById("ledger-table-body");
  if (!tableBody) return;
  tableBody.innerHTML = "";

  // Filter accounts based on account type chip
  let displayedAccounts = accounts;
  if (activeLedgerFilter !== "all") {
    displayedAccounts = accounts.filter((acc) => {
      const firstDigit = acc.account.substring(0, 1);
      if (activeLedgerFilter === "4-8") {
        return ["4", "5", "6", "7", "8"].includes(firstDigit);
      }
      return firstDigit === activeLedgerFilter;
    });
  }

  if (displayedAccounts.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 30px;">Inga konton hittades för det valda filtret</td></tr>';
    return;
  }

  displayedAccounts.forEach((acc) => {
    const tr = document.createElement("tr");
    
    // Calculate balance based on Swedish booking rules for account class
    const balance = calculateBalance(acc.account, acc.debitTotal, acc.creditTotal);

    tr.innerHTML = `
      <td><strong><code>${acc.account}</code></strong></td>
      <td style="font-weight: 500;">${acc.accountName}</td>
      <td class="number text-success">${acc.debitTotal > 0 ? formatSEK(acc.debitTotal) : "-"}</td>
      <td class="number text-danger">${acc.creditTotal > 0 ? formatSEK(acc.creditTotal) : "-"}</td>
      <td class="number" style="font-weight: 700;">${formatSEK(balance)}</td>
    `;

    // Clicking a row opens account details modal
    tr.addEventListener("click", () => {
      openAccountDetailModal(acc.account, acc.accountName, filtered);
    });

    tableBody.appendChild(tr);
  });
}

// Open modal with all transactions on an account and a running balance
export function openAccountDetailModal(accountNum, accountName, filtered) {
  const modal = document.getElementById("account-detail-modal");
  if (!modal) return;

  // Get transactions for this account (sorted chronologically)
  const accTrans = filtered
    .filter((t) => t.account === accountNum)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Update modal headers
  document.getElementById("modal-account-title").textContent = `Konto ${accountNum}`;
  document.getElementById("modal-account-desc").textContent = accountName;

  let debitSum = 0;
  let creditSum = 0;
  
  const modalTableBody = document.getElementById("modal-table-body");
  if (modalTableBody) {
    modalTableBody.innerHTML = "";

    let runningBalance = 0;

    accTrans.forEach((t) => {
      debitSum += t.debit;
      creditSum += t.credit;

      const change = calculateBalance(accountNum, t.debit, t.credit);
      runningBalance += change;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><span class="voucher-badge">${t.serie} ${t.verNum}</span></td>
        <td style="font-variant-numeric: tabular-nums;">${t.date}</td>
        <td style="font-weight: 500;">${t.text || t.recipient || t.vendor || "Transaktion"}</td>
        <td class="number text-success">${t.debit > 0 ? formatSEK(t.debit) : "-"}</td>
        <td class="number text-danger">${t.credit > 0 ? formatSEK(t.credit) : "-"}</td>
        <td class="number" style="font-weight: 700;">${formatSEK(runningBalance)}</td>
      `;
      modalTableBody.appendChild(tr);
    });
  }

  const finalBalance = calculateBalance(accountNum, debitSum, creditSum);

  // Set modal stats
  document.getElementById("modal-debit-total").textContent = formatSEK(debitSum);
  document.getElementById("modal-credit-total").textContent = formatSEK(creditSum);
  
  const balanceEl = document.getElementById("modal-balance");
  if (balanceEl) {
    balanceEl.textContent = formatSEK(finalBalance);
    if (finalBalance >= 0) {
      balanceEl.className = "value text-success";
    } else {
      balanceEl.className = "value text-danger";
    }
  }

  // Open modal
  modal.classList.add("active");
}
