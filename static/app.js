// State Management
let currentResults = [];
let filteredResults = [];
let currentPage = 1;
const itemsPerPage = 10;
let eventSource = null;
let runTimer = null;
let startTime = null;

// DOM Elements
const scraperForm = document.getElementById("scraper-form");
const submitBtn = document.getElementById("submit-btn");
const stopBtn = document.getElementById("stop-btn");
const historyContainer = document.getElementById("history-container");
const refreshHistoryBtn = document.getElementById("refresh-history-btn");

// States
const stateWelcome = document.getElementById("state-welcome");
const stateRunning = document.getElementById("state-running");
const stateResults = document.getElementById("state-results");

// Console & Stats
const consoleOutput = document.getElementById("console-output");
const elapsedTimer = document.getElementById("elapsed-timer");
const statTotalRuns = document.getElementById("stat-total-runs");
const statTotalNames = document.getElementById("stat-total-names");
const statLastQuery = document.getElementById("stat-last-query");

// Results Table
const tableBody = document.getElementById("table-body");
const tableSearch = document.getElementById("table-search");
const tableRowCount = document.getElementById("table-row-count");
const prevPageBtn = document.getElementById("prev-page-btn");
const nextPageBtn = document.getElementById("next-page-btn");
const paginationStatus = document.getElementById("pagination-status");
const csvDownloadBtn = document.getElementById("csv-download-btn");
const resultsTitle = document.getElementById("results-title");

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    initializeCountrySelector();
    loadHistory();
    setupEventListeners();
});

// Initialize dynamic country list
function initializeCountrySelector() {
    const countrySelect = document.getElementById("country-code");
    if (!countrySelect) return;

    const countryCodes = [
        "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT", "AU", "AW", "AX", "AZ",
        "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI", "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS", 
        "BT", "BV", "BW", "BY", "BZ", "CA", "CC", "CD", "CF", "CG", "CH", "CI", "CK", "CL", "CM", "CN", 
        "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ", "DE", "DJ", "DK", "DM", "DO", "DZ", "EC", "EE", 
        "EG", "EH", "ER", "ES", "ET", "FI", "FJ", "FK", "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF", 
        "GG", "GH", "GI", "GL", "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HM", 
        "HN", "HR", "HT", "HU", "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IR", "IS", "IT", "JE", "JM", 
        "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN", "KP", "KR", "KW", "KY", "KZ", "LA", "LB", "LC", 
        "LI", "LK", "LR", "LS", "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME", "MF", "MG", "MH", "MK", 
        "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU", "MV", "MW", "MX", "MY", "MZ", "NA", 
        "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP", "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG", 
        "PH", "PK", "PL", "PM", "PN", "PR", "PS", "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW", 
        "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM", "SN", "SO", "SR", "SS", 
        "ST", "SV", "SX", "SY", "SZ", "TC", "TD", "TF", "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO", 
        "TR", "TT", "TV", "TW", "TZ", "UA", "UG", "UM", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VI", 
        "VN", "VU", "WF", "WS", "YE", "YT", "ZA", "ZM", "ZW"
    ];

    let countries = [];
    let hasIntl = false;

    try {
        if (typeof Intl !== "undefined" && Intl.DisplayNames) {
            const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
            countries = countryCodes.map(code => {
                try {
                    const name = regionNames.of(code);
                    return { code, name: name || code };
                } catch (e) {
                    return { code, name: code };
                }
            });
            hasIntl = true;
        }
    } catch (e) {
        console.warn("Intl.DisplayNames not supported or failed:", e);
    }

    if (!hasIntl || countries.length === 0) {
        const fallbackNames = {
            "US": "United States", "GB": "United Kingdom", "CA": "Canada", "AU": "Australia",
            "DE": "Germany", "FR": "France", "JP": "Japan", "IN": "India", "BR": "Brazil",
            "CN": "China", "RU": "Russia", "ZA": "South Africa", "ES": "Spain", "IT": "Italy",
            "MX": "Mexico", "NL": "Netherlands", "SE": "Sweden", "CH": "Switzerland",
            "SG": "Singapore", "NZ": "New Zealand", "NP": "Nepal", "PK": "Pakistan",
            "BD": "Bangladesh", "LK": "Sri Lanka", "KR": "South Korea", "HK": "Hong Kong",
            "TW": "Taiwan", "MY": "Malaysia", "ID": "Indonesia", "PH": "Philippines",
            "TH": "Thailand", "VN": "Vietnam", "UA": "Ukraine", "PL": "Poland",
            "TR": "Turkey", "SA": "Saudi Arabia", "AE": "United Arab Emirates",
            "IL": "Israel", "EG": "Egypt", "NG": "Nigeria", "KE": "Kenya",
            "AR": "Argentina", "CL": "Chile", "CO": "Colombia", "PE": "Peru"
        };
        countries = countryCodes.map(code => ({
            code,
            name: fallbackNames[code] || `${code} (Country Code)`
        }));
    }

    // Sort alphabetically by English name
    countries.sort((a, b) => a.name.localeCompare(b.name));

    let optionsHtml = '<option value="ALL">All Countries (ALL)</option>';
    countries.forEach(c => {
        const isSelected = (c.code === "US") ? " selected" : "";
        optionsHtml += `<option value="${c.code}"${isSelected}>${c.name} (${c.code})</option>`;
    });

    countrySelect.innerHTML = optionsHtml;
}

function setupEventListeners() {
    // Form Submit
    scraperForm.addEventListener("submit", (e) => {
        e.preventDefault();
        startScraping();
    });

    // Terminate button
    stopBtn.addEventListener("click", () => {
        terminateScrape("Run cancelled by user.");
    });

    // Refresh history button
    refreshHistoryBtn.addEventListener("click", loadHistory);

    // Search bar on table
    tableSearch.addEventListener("input", (e) => {
        filterTable(e.target.value);
    });

    // Pagination buttons
    prevPageBtn.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderTablePage();
        }
    });

    nextPageBtn.addEventListener("click", () => {
        const totalPages = Math.ceil(filteredResults.length / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            renderTablePage();
        }
    });
}

// --- History Actions ---
async function loadHistory() {
    try {
        const response = await fetch("/api/history");
        if (!response.ok) throw new Error("Failed to fetch history");
        const history = await response.json();
        
        // Update stats
        statTotalRuns.textContent = history.length;
        const totalNames = history.reduce((sum, item) => sum + item.results_count, 0);
        statTotalNames.textContent = totalNames;
        
        if (history.length > 0) {
            statLastQuery.textContent = `"${history[0].query}"`;
            
            historyContainer.innerHTML = history.map(item => {
                const date = new Date(item.timestamp);
                const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
                
                return `
                    <div class="history-item" data-id="${item.id}">
                        <div class="history-header">
                            <span class="history-query">${escapeHtml(item.query)}</span>
                            <span class="history-badge">${item.country}</span>
                        </div>
                        <div class="history-meta">
                            <span>${item.results_count} found</span>
                            <span>${dateStr} @ ${timeStr}</span>
                        </div>
                    </div>
                `;
            }).join("");

            // Add click events to history cards
            document.querySelectorAll(".history-item").forEach(card => {
                card.addEventListener("click", () => {
                    const id = card.getAttribute("data-id");
                    loadPastRun(id);
                });
            });
        } else {
            historyContainer.innerHTML = '<div class="empty-history">No runs found.</div>';
            statLastQuery.textContent = "-";
        }
    } catch (err) {
        console.error("Error loading history:", err);
        historyContainer.innerHTML = '<div class="empty-history error-text">Failed to load history list.</div>';
    }
}

async function loadPastRun(runId) {
    // Visually highlight active item
    document.querySelectorAll(".history-item").forEach(card => {
        if (card.getAttribute("data-id") === runId) {
            card.classList.add("active");
        } else {
            card.classList.remove("active");
        }
    });

    try {
        const response = await fetch(`/api/history/${runId}`);
        if (!response.ok) throw new Error("Failed to load past run data");
        const data = await response.json();
        
        // Populate results
        showState(stateResults);
        resultsTitle.innerHTML = `Results: <span>${escapeHtml(data.metadata.query)}</span> <small style="color: var(--text-muted); font-size:12px; margin-left: 8px;">(${data.metadata.country}, ${data.metadata.pages} scrolls)</small>`;
        csvDownloadBtn.href = `/api/download/${runId}`;
        csvDownloadBtn.classList.remove("hidden");
        
        currentResults = data.results;
        filteredResults = [...currentResults];
        currentPage = 1;
        tableSearch.value = "";
        
        renderTablePage();
    } catch (err) {
        alert("Error loading past run data: " + err.message);
    }
}

// --- Scraper Control ---
function startScraping() {
    const query = document.getElementById("search-query").value.trim();
    const country = document.getElementById("country-code").value;
    const pages = document.getElementById("max-pages").value;
    const headless = document.getElementById("headless-browser").checked;

    if (!query) return;

    // Toggle states & buttons
    showState(stateRunning);
    submitBtn.classList.add("hidden");
    stopBtn.classList.remove("hidden");
    
    // Clear log and prep timer
    consoleOutput.innerHTML = "";
    elapsedTimer.textContent = "00:00";
    startTime = Date.now();
    runTimer = setInterval(updateTimer, 1000);

    logToConsole("SYSTEM", `Scrape requested. Query: "${query}", Country: ${country}, Scrolls: ${pages}, Headless: ${headless}`);
    
    // Setup SSE connection
    const sseUrl = `/api/scrape?query=${encodeURIComponent(query)}&country=${encodeURIComponent(country)}&pages=${pages}&headless=${headless}`;
    
    eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.type === "log") {
            // Determine log category
            let category = "info";
            const lowerMsg = data.message.toLowerCase();
            if (lowerMsg.includes("complete") || lowerMsg.includes("success") || lowerMsg.includes("accepting")) {
                category = "success";
            } else if (lowerMsg.includes("warning") || lowerMsg.includes("timeout") || lowerMsg.includes("slow")) {
                category = "warning";
            } else if (lowerMsg.includes("error") || lowerMsg.includes("fail")) {
                category = "error";
            } else if (lowerMsg.includes("launching") || lowerMsg.includes("navigating") || lowerMsg.includes("closing")) {
                category = "system";
            }
            
            logToConsole(category, data.message);
        } else if (data.type === "complete") {
            logToConsole("SUCCESS", `Task finished successfully! Scraped ${data.count} unique advertiser names.`);
            finishScraping(data.run_id, data.results, query, country, pages);
        } else if (data.type === "error") {
            logToConsole("ERROR", `Execution encountered an error: ${data.message}`);
            terminateScrape(data.message);
        }
    };

    eventSource.onerror = (err) => {
        logToConsole("ERROR", "Lost connection to the scraper server.");
        terminateScrape("SSE stream connection lost.");
    };
}

function terminateScrape(reason) {
    if (eventSource) {
        eventSource.close();
        eventSource = null;
    }
    
    clearInterval(runTimer);
    runTimer = null;
    
    logToConsole("SYSTEM", `Session ended. Reason: ${reason}`);
    
    submitBtn.classList.remove("hidden");
    stopBtn.classList.add("hidden");
}

function finishScraping(runId, results, query, country, pages) {
    if (eventSource) {
        eventSource.close();
        eventSource = null;
    }

    clearInterval(runTimer);
    runTimer = null;

    // Load results into views
    setTimeout(() => {
        showState(stateResults);
        resultsTitle.innerHTML = `Results: <span>${escapeHtml(query)}</span> <small style="color: var(--text-muted); font-size:12px; margin-left: 8px;">(${country}, ${pages} scrolls)</small>`;
        csvDownloadBtn.href = `/api/download/${runId}`;
        csvDownloadBtn.classList.remove("hidden");

        currentResults = results;
        filteredResults = [...currentResults];
        currentPage = 1;
        tableSearch.value = "";
        
        renderTablePage();
        loadHistory(); // reload sidebar history listing
        
        // Restore buttons
        submitBtn.classList.remove("hidden");
        stopBtn.classList.add("hidden");
    }, 1500); // 1.5s delay so user can read complete message in console
}

// --- Helper Functions ---
function showState(elementToShow) {
    stateWelcome.classList.add("hidden");
    stateRunning.classList.add("hidden");
    stateResults.classList.add("hidden");
    elementToShow.classList.remove("hidden");
}

function updateTimer() {
    const delta = Date.now() - startTime;
    const minutes = Math.floor(delta / 60000);
    const seconds = Math.floor((delta % 60000) / 1000);
    
    const minStr = String(minutes).padStart(2, "0");
    const secStr = String(seconds).padStart(2, "0");
    elapsedTimer.textContent = `${minStr}:${secStr}`;
}

function logToConsole(category, message) {
    const timestamp = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `log-line ${category.toLowerCase()}`;
    line.innerHTML = `<span class="timestamp">[${timestamp}]</span> <span class="message">${escapeHtml(message)}</span>`;
    consoleOutput.appendChild(line);
    
    // Auto-scroll wrapper
    const consoleWrapper = consoleOutput.parentElement;
    consoleWrapper.scrollTop = consoleWrapper.scrollHeight;
}

function escapeHtml(str) {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// --- Results Table Pagination & Search ---
function renderTablePage() {
    tableBody.innerHTML = "";
    
    if (filteredResults.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
                    No matching advertiser names found.
                </td>
            </tr>
        `;
        tableRowCount.textContent = "Showing 0 of 0 advertisers";
        prevPageBtn.disabled = true;
        nextPageBtn.disabled = true;
        paginationStatus.textContent = "Page 1 of 1";
        return;
    }

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, filteredResults.length);
    const pageItems = filteredResults.slice(startIndex, endIndex);

    pageItems.forEach((name, idx) => {
        const absoluteIndex = startIndex + idx + 1;
        const row = document.createElement("tr");
        
        // Encode for safety and build meta search links
        const escapedName = escapeHtml(name);
        const fbSearchUrl = `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&q=${encodeURIComponent(name)}&search_type=page`;

        row.innerHTML = `
            <td class="index-col">${absoluteIndex}</td>
            <td class="name-col">${escapedName}</td>
            <td class="action-col">
                <a href="${fbSearchUrl}" target="_blank" class="search-ad-btn">
                    View in Ads Library <i data-lucide="external-link"></i>
                </a>
            </td>
        `;
        tableBody.appendChild(row);
    });

    // Refresh icons inside dynamically built rows
    lucide.createIcons();

    // Update paging status
    tableRowCount.textContent = `Showing ${startIndex + 1}-${endIndex} of ${filteredResults.length} advertisers`;
    
    const totalPages = Math.ceil(filteredResults.length / itemsPerPage);
    paginationStatus.textContent = `Page ${currentPage} of ${totalPages}`;
    
    prevPageBtn.disabled = (currentPage === 1);
    nextPageBtn.disabled = (currentPage === totalPages || totalPages === 0);
}

function filterTable(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
        filteredResults = [...currentResults];
    } else {
        filteredResults = currentResults.filter(name => name.toLowerCase().includes(q));
    }
    currentPage = 1;
    renderTablePage();
}
