import { readdirSync, statSync } from "fs";
import { join } from "path";

// Find the latest transaction file in the working directory (newest first based on modification time)
function getNewestCSVFile(): string | null {
  try {
    const files = readdirSync(".");
    const csvFiles = files.filter(
      (f) => f.startsWith("Transaktioner") && f.endsWith(".csv")
    );

    if (csvFiles.length === 0) return null;

    // Sort by file modification time (mtime) so that the newest file comes first
    csvFiles.sort((a, b) => {
      const statA = statSync(a);
      const statB = statSync(b);
      return statB.mtimeMs - statA.mtimeMs;
    });

    return csvFiles[0];
  } catch (err) {
    console.error("Error searching for CSV files:", err);
    return null;
  }
}

// Helper function to parse a line in a CSV file, taking quotes into account
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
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

// Helper function to parse amount (e.g., "SEK 41179" or "SEK 212.4" to float)
function parseAmount(val: string): number {
  if (!val) return 0;
  const clean = val.replace(/SEK/g, "").replace(/\s/g, "");
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

// Read and parse a specified CSV file
async function loadTransactions(fileName: string) {
  const filePath = join(process.cwd(), fileName);
  const content = await Bun.file(filePath).text();
  const lines = content.split(/\r?\n/);
  
  if (lines.length === 0) return [];
  const transactions = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const columns = parseCSVLine(line);
    if (columns.length < 7) continue;

    const debet = parseAmount(columns[10]);
    const kredit = parseAmount(columns[11]);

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

const server = Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;

    // CORS Headers for flexibility
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // 1. DYNAMIC REST API FOR TRANSACTIONS
    if (path === "/api/transactions") {
      const activeFile = getNewestCSVFile();
      if (!activeFile) {
        return new Response(
          JSON.stringify({ error: "Could not find any CSV file starting with 'Transaktioner' in the working directory." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      try {
        const transactions = await loadTransactions(activeFile);
        console.log(`[API] Dynamically read ${transactions.length} rows from: ${activeFile}`);
        return new Response(
          JSON.stringify({ transactions, fileName: activeFile }),
          { headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" } }
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ error: "Could not read or parse the file on the server." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 2. FILE UPLOAD POST
    if (path === "/api/upload" && req.method === "POST") {
      try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        
        if (!file) {
          return new Response(
            JSON.stringify({ error: "No file was attached in the request." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Ensure the filename starts with 'Transaktioner' and ends with '.csv'
        let fileName = file.name || "Transaktioner_upload.csv";
        if (!fileName.startsWith("Transaktioner")) {
          fileName = `Transaktioner - ${fileName}`;
        }
        if (!fileName.endsWith(".csv")) {
          fileName = `${fileName}.csv`;
        }

        // Save the file directly in the working directory
        const buffer = await file.arrayBuffer();
        await Bun.write(fileName, buffer);

        console.log(`[API] Received and saved new file: ${fileName}`);

        // Parse the newly saved file directly to return it directly to the client
        const transactions = await loadTransactions(fileName);

        return new Response(
          JSON.stringify({ success: true, fileName, transactions }),
          { headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" } }
        );
      } catch (err) {
        console.error("Error during upload:", err);
        return new Response(
          JSON.stringify({ error: "An error occurred while saving the file on the server." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 3. SERVE STATIC FILES
    let filePath = "";
    let contentType = "text/html; charset=utf-8";

    if (path === "/" || path === "/index.html") {
      filePath = join(process.cwd(), "index.html");
      contentType = "text/html; charset=utf-8";
    } else if (path === "/app.css") {
      filePath = join(process.cwd(), "app.css");
      contentType = "text/css; charset=utf-8";
    } else if (path.startsWith("/js/")) {
      const subPath = path.substring(4); // remove /js/
      filePath = join(process.cwd(), "js", subPath);
      contentType = "text/javascript; charset=utf-8";
    } else if (path.startsWith("/data/")) {
      const subPath = path.substring(6); // remove /data/
      filePath = join(process.cwd(), "data", subPath);
      contentType = "text/csv; charset=utf-8";
    } else {
      return new Response("Not found (404)", { status: 404 });
    }

    try {
      const file = Bun.file(filePath);
      if (await file.exists()) {
        return new Response(file, {
          headers: { "Content-Type": contentType },
        });
      } else {
        return new Response(`The file ${path} is missing on the server`, { status: 404 });
      }
    } catch (err) {
      return new Response("Internal server error", { status: 500 });
    }
  },
});

console.log(`\n======================================================`);
console.log(`🚀 Transaction Analyzer is ready and running (DYNAMIC)!`);
console.log(`🌐 Open your browser at: http://localhost:${server.port}`);
console.log(`📂 The app always reads the newest 'Transaktioner*.csv' file in your folder!`);
console.log(`======================================================\n`);
