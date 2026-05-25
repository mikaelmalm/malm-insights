// Helper functions and tax calculation rules for Mikael Malm AB

// Currency formatter for Swedish Kronor (SEK)
export function formatSEK(value) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

// Calculate accounting balance based on Swedish standard class rules
// Class 1 (Assets): Debit increases (+), Credit decreases (-)
// Class 2 (Liabilities/Equity): Credit increases (+), Debit decreases (-)
// Class 3 (Revenues): Credit increases (+), Debit decreases (-)
// Class 4-8 (Expenses/VAT): Debit increases (+), Credit decreases (-)
export function calculateBalance(accountNum, debit, credit) {
  const firstDigit = accountNum.substring(0, 1);
  if (["1"].includes(firstDigit)) {
    return debit - credit;
  } else if (["2", "3"].includes(firstDigit)) {
    return credit - debit;
  } else {
    return debit - credit;
  }
}

// Calculate which fiscal year a date belongs to based on the selected start month
export function getFiscalYear(dateStr, fiscalYearStartMonth) {
  if (!dateStr) return "Unknown";
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 3 = Apr, etc.

  if (fiscalYearStartMonth === 0) {
    return `${year}`;
  }

  // For broken fiscal years
  if (month >= fiscalYearStartMonth) {
    return `${year}/${year + 1}`;
  } else {
    return `${year - 1}/${year}`;
  }
}

// Calculate start and end dates for a fiscal year
export function getFiscalYearRange(yearStr, fiscalYearStartMonth) {
  if (fiscalYearStartMonth === 0) {
    const y = parseInt(yearStr);
    return {
      start: new Date(`${y}-01-01T00:00:00`),
      end: new Date(`${y}-12-31T23:59:59`)
    };
  } else {
    const parts = yearStr.split("/");
    const startYear = parseInt(parts[0]);
    const endYear = parseInt(parts[1]);
    
    // Start month as 2-digit text (e.g. 04 for April)
    const startMonthStr = String(fiscalYearStartMonth + 1).padStart(2, "0");
    const startDate = new Date(`${startYear}-${startMonthStr}-01T00:00:00`);
    
    // End date is the last day of the preceding month in the end year
    const endDate = new Date(startYear, fiscalYearStartMonth + 12, 0, 23, 59, 59);
    endDate.setFullYear(endYear);
    
    return {
      start: startDate,
      end: endDate
    };
  }
}
