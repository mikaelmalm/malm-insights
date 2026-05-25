// Vouchers Explorer Module for Mikael Malm AB
import { formatSEK } from './utils.js';

export function renderVouchers(filtered) {
  // Group transaction rows by voucher (Series + Voucher number)
  const vouchersMap = {};

  filtered.forEach((t) => {
    const key = `${t.serie}-${t.verNum}`;
    if (!vouchersMap[key]) {
      vouchersMap[key] = {
        serie: t.serie,
        verNum: t.verNum,
        date: t.date,
        text: t.text || t.recipient || t.vendor || "Transaktion",
        rows: [],
        totalDebit: 0,
        totalCredit: 0,
      };
    }
    
    vouchersMap[key].rows.push(t);
    vouchersMap[key].totalDebit += t.debit;
    vouchersMap[key].totalCredit += t.credit;
  });

  const vouchers = Object.values(vouchersMap);
  
  // Sort vouchers in reverse order (newest first)
  vouchers.sort((a, b) => {
    const dateCompare = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateCompare !== 0) return dateCompare;
    return b.verNum - a.verNum;
  });

  // Count the number of unbalanced vouchers
  let unbalancedCount = 0;
  vouchers.forEach((v) => {
    const diff = Math.abs(v.totalDebit - v.totalCredit);
    if (diff > 0.01) {
      unbalancedCount++;
    }
  });

  // Update the toolbar
  const countEl = document.getElementById("voucher-count");
  if (countEl) countEl.textContent = vouchers.length;
  
  const unbalancedEl = document.getElementById("unbalanced-count");
  if (unbalancedEl) {
    unbalancedEl.textContent = unbalancedCount;
    if (unbalancedCount > 0) {
      unbalancedEl.className = "text-danger";
    } else {
      unbalancedEl.className = "text-success";
    }
  }

  // Render the voucher list
  const container = document.getElementById("voucher-list-container");
  if (!container) return;
  container.innerHTML = "";

  if (vouchers.length === 0) {
    container.innerHTML = '<div class="chart-card" style="text-align: center; color: var(--text-muted); padding: 40px;">Inga verifikat matchar din sökning</div>';
    return;
  }

  vouchers.forEach((v) => {
    const isUnbalanced = Math.abs(v.totalDebit - v.totalCredit) > 0.01;
    const card = document.createElement("div");
    card.className = "voucher-card";
    
    const key = `${v.serie}-${v.verNum}`;

    card.innerHTML = `
      <div class="voucher-header" data-key="${key}">
        <div class="voucher-title-area">
          <span class="voucher-badge ${isUnbalanced ? "unbalanced" : ""}">
            ${v.serie} ${v.verNum} ${isUnbalanced ? "⚠️" : ""}
          </span>
          <span class="voucher-date">${v.date}</span>
          <span class="voucher-desc">${v.text}</span>
        </div>
        <div class="voucher-right-area">
          <span class="voucher-amount-summary">
            ${formatSEK(v.totalDebit)}
          </span>
          <span class="voucher-arrow">▼</span>
        </div>
      </div>
      <div class="voucher-details" id="details-${key}">
        <table class="data-table">
          <thead>
            <tr>
              <th>Konto</th>
              <th>Kontonamn</th>
              <th>Mottagare/Avsändare</th>
              <th>Kommentar</th>
              <th class="number">Debet</th>
              <th class="number">Kredit</th>
            </tr>
          </thead>
          <tbody>
            ${v.rows
              .map(
                (row) => `
              <tr>
                <td><code>${row.account}</code></td>
                <td>${row.accountName}</td>
                <td style="color: hsl(var(--text-muted));">${row.recipient || row.vendor || row.customer || "-"}</td>
                <td style="color: hsl(var(--text-muted)); font-style: italic;">${row.text !== v.text ? row.text : "-"}</td>
                <td class="number text-success">${row.debit > 0 ? formatSEK(row.debit) : "-"}</td>
                <td class="number text-danger">${row.credit > 0 ? formatSEK(row.credit) : "-"}</td>
              </tr>
            `
              )
              .join("")}
            ${
              isUnbalanced
                ? `
              <tr style="background-color: rgba(244, 63, 94, 0.1); font-weight: bold;">
                <td colspan="4" class="text-danger">VARNING: Verifikatet är i obalans! Differens:</td>
                <td colspan="2" class="number text-danger">${formatSEK(Math.abs(v.totalDebit - v.totalCredit))}</td>
              </tr>
            `
                : ""
            }
          </tbody>
        </table>
      </div>
    `;

    // Click event to expand/collapse details
    const header = card.querySelector(".voucher-header");
    if (header) {
      header.addEventListener("click", () => {
        card.classList.toggle("expanded");
      });
    }

    container.appendChild(card);
  });
}
