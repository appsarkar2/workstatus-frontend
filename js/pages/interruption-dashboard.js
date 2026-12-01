// ═════════════════════════════════════════════════════════════════════════════
// WorkStatus — Interruption Dashboard JS (Part 1, 2 & 3)
// Reuses Chart.js already loaded in frontend, NO React/npm.
// ═════════════════════════════════════════════════════════════════════════════

let filterData = { zones: [], regions: [], divisions: [], substations: [], availableMonths: [] };
let chartTrendInstance = null;
let chartStackedInstance = null;
let chartTop10Instance = null;
let chartNextLevelInstance = null;

let currentFilters = { zoneId: "", regionId: "", divisionId: "", substationId: "", voltage: "ALL", from: "", to: "", breakdownMetric: "hours" };
let feederPagination = { page: 1, limit: 50, search: "", sort: "worst" };

document.addEventListener("DOMContentLoaded", () => {
    const user = getCurrentUser();
    const isSuperAdmin = user && (user.username === "superadmin" || user.role === "superadmin" || user.role === "super_admin" || user.role === "admin");
    if (isSuperAdmin) {
        document.getElementById("btnUploadCsvHeader")?.style.setProperty("display", "inline-block");
        document.getElementById("emptyDbUploadBtn")?.style.setProperty("display", "inline-block");
    }
    loadFiltersAndInit();
    setupEventListeners();
});

async function loadFiltersAndInit() {
    try {
        const p = new URLSearchParams();
        if (currentFilters.zoneId) p.append("zoneId", currentFilters.zoneId);
        if (currentFilters.regionId) p.append("regionId", currentFilters.regionId);
        if (currentFilters.divisionId) p.append("divisionId", currentFilters.divisionId);

        const res = await apiFetch(`/api/blocks/interruption_report/ir/filters?${p.toString()}`);
        filterData = res || { zones: [], regions: [], divisions: [], substations: [], availableMonths: [] };
        populateDropdowns();
        refreshAllDashboardData();
    } catch (e) {
        console.error("Failed to load filters:", e);
    }
}

function populateDropdowns() {
    const zSel = document.getElementById("filter_zone");
    const rSel = document.getElementById("filter_reg");
    const dSel = document.getElementById("filter_divn_name");
    const sSel = document.getElementById("filter_substation");
    const fSel = document.getElementById("filter_from");
    const tSel = document.getElementById("filter_to");

    if (zSel) zSel.innerHTML = `<option value="">All Zones</option>` + (filterData.zones || []).map(z => `<option value="${z.id}" ${z.id === currentFilters.zoneId ? 'selected' : ''}>${z.name}</option>`).join("");
    if (rSel) rSel.innerHTML = `<option value="">All Regions</option>` + (filterData.regions || []).map(r => `<option value="${r.id}" ${r.id === currentFilters.regionId ? 'selected' : ''}>${r.name}</option>`).join("");
    if (dSel) dSel.innerHTML = `<option value="">All Divisions</option>` + (filterData.divisions || []).map(d => `<option value="${d.id}" ${d.id === currentFilters.divisionId ? 'selected' : ''}>${d.name}</option>`).join("");
    if (sSel) sSel.innerHTML = `<option value="">All Substations</option>` + (filterData.substations || []).map(s => `<option value="${s.id}" ${s.id === currentFilters.substationId ? 'selected' : ''}>${s.name}</option>`).join("");

    const months = filterData.availableMonths || [];
    if (fSel) fSel.innerHTML = `<option value="">From Month</option>` + months.map(m => `<option value="${m}" ${m === currentFilters.from ? 'selected' : ''}>${m}</option>`).join("");
    if (tSel) tSel.innerHTML = `<option value="">To Month</option>` + months.map(m => `<option value="${m}" ${m === currentFilters.to ? 'selected' : ''}>${m}</option>`).join("");
}

function setupEventListeners() {
    document.getElementById("filter_zone")?.addEventListener("change", (e) => {
        currentFilters.zoneId = e.target.value; currentFilters.regionId = ""; currentFilters.divisionId = ""; currentFilters.substationId = ""; loadFiltersAndInit();
    });
    document.getElementById("filter_reg")?.addEventListener("change", (e) => {
        currentFilters.regionId = e.target.value; currentFilters.divisionId = ""; currentFilters.substationId = ""; loadFiltersAndInit();
    });
    document.getElementById("filter_divn_name")?.addEventListener("change", (e) => {
        currentFilters.divisionId = e.target.value; currentFilters.substationId = ""; loadFiltersAndInit();
    });
    document.getElementById("filter_substation")?.addEventListener("change", (e) => {
        currentFilters.substationId = e.target.value; refreshAllDashboardData();
    });
    document.getElementById("filter_voltage")?.addEventListener("change", (e) => {
        currentFilters.voltage = e.target.value || "ALL"; refreshAllDashboardData();
    });
    document.getElementById("filter_from")?.addEventListener("change", (e) => {
        currentFilters.from = e.target.value; refreshAllDashboardData();
    });
    document.getElementById("filter_to")?.addEventListener("change", (e) => {
        currentFilters.to = e.target.value; refreshAllDashboardData();
    });
}

function clearAllFilters() {
    currentFilters = { zoneId: "", regionId: "", divisionId: "", substationId: "", voltage: "ALL", from: "", to: "", breakdownMetric: "hours" };
    document.getElementById("filter_voltage").value = "ALL";
    document.getElementById("breakdownMetricSelect").value = "hours";
    document.getElementById("searchFeeder").value = "";
    feederPagination.search = "";
    loadFiltersAndInit();
}

function updateSelectionStatusText() {
    const textEl = document.getElementById("showingSelectionText");
    const clearBtnContainer = document.getElementById("clearFiltersContainer");
    const btnCompare = document.getElementById("btnCompare");
    
    let parts = [];
    if (currentFilters.zoneId) { const z = (filterData.zones || []).find(x => x.id === currentFilters.zoneId); if (z) parts.push(`Zone: ${z.name}`); }
    if (currentFilters.regionId) { const r = (filterData.regions || []).find(x => x.id === currentFilters.regionId); if (r) parts.push(`Region: ${r.name}`); }
    if (currentFilters.divisionId) { const d = (filterData.divisions || []).find(x => x.id === currentFilters.divisionId); if (d) parts.push(`Division: ${d.name}`); }
    if (currentFilters.substationId) { const s = (filterData.substations || []).find(x => x.id === currentFilters.substationId); if (s) parts.push(`Substation: ${s.name}`); }
    if (currentFilters.voltage && currentFilters.voltage !== "ALL") parts.push(`Voltage: ${currentFilters.voltage}`);
    if (currentFilters.from || currentFilters.to) parts.push(`Period: ${currentFilters.from || 'Start'} to ${currentFilters.to || 'Now'}`);

    if (textEl) textEl.textContent = parts.length > 0 ? `Showing: ${parts.join(" | ")}` : "Showing: All Records";
    if (clearBtnContainer) clearBtnContainer.style.display = parts.length > 0 ? "block" : "none";
    if (btnCompare) btnCompare.href = "/interruption-compare.html?" + getQueryParams().toString();
}

function getQueryParams() {
    const p = new URLSearchParams();
    if (currentFilters.zoneId) p.append("zoneId", currentFilters.zoneId);
    if (currentFilters.regionId) p.append("regionId", currentFilters.regionId);
    if (currentFilters.divisionId) p.append("divisionId", currentFilters.divisionId);
    if (currentFilters.substationId) p.append("substationId", currentFilters.substationId);
    if (currentFilters.voltage && currentFilters.voltage !== "ALL") p.append("voltage", currentFilters.voltage);
    if (currentFilters.from) p.append("from", currentFilters.from);
    if (currentFilters.to) p.append("to", currentFilters.to);
    return p;
}

async function refreshAllDashboardData() {
    updateSelectionStatusText();
    feederPagination.page = 1;
    await Promise.all([loadSummaryCards(), loadFeedersCards(false), loadDashboardCharts()]);
}

async function loadSummaryCards() {
    try {
        const data = await apiFetch(`/api/blocks/interruption_report/ir/dashboard/summary?${getQueryParams().toString()}`);
        const perf = data.performance || {};
        const banner = document.getElementById("emptyDbBanner");
        const total = perf.totalFeeders || 0;
        if (banner) banner.style.display = total === 0 ? "block" : "none";

        document.getElementById("kpi-total-feeders").textContent = total.toLocaleString();
        document.getElementById("kpi-avg-daily").textContent = `${(perf.avgDailyOutage || 0).toFixed(2)} hrs`;
        const rangeObj = perf.monthlyRange || {};
        document.getElementById("kpi-monthly-range").textContent = `${(rangeObj.min || 0).toFixed(1)} - ${(rangeObj.max || 0).toFixed(1)} hrs`;
        document.getElementById("kpi-avg-yearly").textContent = `${(perf.avgYearly || 0).toFixed(1)} hrs`;
        const concernObj = perf.concernFeeders || {};
        document.getElementById("kpi-concern-feeders").textContent = (concernObj.count || 0).toLocaleString();
    } catch (e) { console.error("Summary error:", e); }
}

let cachedFeedersList = [];

async function loadFeedersCards(append = false) {
    const container = document.getElementById("feederCardsContainer");
    if (!container) return;
    if (!append) {
        container.innerHTML = `<div class="col-span-full text-center py-10"><span class="skeleton" style="width: 200px; height: 24px;"></span></div>`;
    }

    try {
        const p = getQueryParams();
        p.append("page", feederPagination.page);
        p.append("limit", feederPagination.limit);
        p.append("sort", feederPagination.sort);
        if (feederPagination.search) p.append("search", feederPagination.search);

        const data = await apiFetch(`/api/blocks/interruption_report/ir/feeders?${p.toString()}`);
        const feeders = data.feeders || [];
        const totalCount = data.total || 0;

        if (!append) {
            cachedFeedersList = feeders;
        } else {
            cachedFeedersList = cachedFeedersList.concat(feeders);
        }

        if (cachedFeedersList.length === 0) {
            container.innerHTML = `<div class="col-span-full text-center py-12 text-slate-500 font-semibold bg-slate-50 rounded-xl border border-slate-200">No feeders found matching criteria.</div>`;
            document.getElementById("loadMoreContainer").style.display = "none";
            return;
        }

        container.innerHTML = cachedFeedersList.map(f => {
            let badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-200";
            if (f.badge === "Concern") badgeClass = "bg-red-100 text-red-800 border-red-200 font-bold";
            else if (f.badge === "Watch") badgeClass = "bg-amber-100 text-amber-800 border-amber-200 font-semibold";

            let trendIcon = "→ Stable";
            let trendClass = "text-slate-500";
            if (f.trend === "up" || f.changeVsLastMonth > 0) {
                trendIcon = "↗ Deteriorating";
                trendClass = "text-red-600";
            } else if (f.trend === "down" || f.changeVsLastMonth < 0) {
                trendIcon = "↘ Improving";
                trendClass = "text-emerald-600";
            }

            return `
                <div class="bg-white rounded-xl p-4 border border-slate-200 hover:border-blue-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between" onclick="openFeederDetail('${f.feederId}')">
                  <div>
                    <div class="flex justify-between items-start gap-2 mb-2">
                      <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 bg-slate-100 text-slate-700 font-extrabold text-xs rounded-lg">#${f.rank || '-'}</span>
                        <h4 class="font-bold text-slate-900 text-sm line-clamp-1" title="${f.feederName}">${f.feederName}</h4>
                      </div>
                      <span class="px-2 py-0.5 border text-xs rounded-full font-bold whitespace-nowrap ${badgeClass}">${f.badge}</span>
                    </div>

                    <div class="text-xs text-slate-500 mb-3 flex items-center justify-between">
                      <span class="line-clamp-1">📍 ${f.substationName}</span>
                      <span class="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold">${f.voltage}</span>
                    </div>
                  </div>

                  <div class="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                    <div class="bg-slate-50 p-2 rounded-lg">
                      <div class="text-[10px] text-slate-400 font-bold uppercase">Daily Hrs</div>
                      <div class="font-bold text-slate-800">${(f.dailyHours || 0).toFixed(2)}</div>
                    </div>
                    <div class="bg-slate-50 p-2 rounded-lg">
                      <div class="text-[10px] text-slate-400 font-bold uppercase">Monthly Hrs</div>
                      <div class="font-bold text-slate-800">${(f.outageHours || 0).toFixed(2)}</div>
                    </div>
                    <div class="bg-slate-50 p-2 rounded-lg">
                      <div class="text-[10px] text-slate-400 font-bold uppercase">Availability</div>
                      <div class="font-bold text-emerald-700">${(f.availabilityPct || 100).toFixed(2)}%</div>
                    </div>
                  </div>

                  <div class="mt-3 flex justify-between items-center text-[11px] font-semibold text-slate-500">
                    <span>⚡ Trips: ${f.trips || 0}</span>
                    <span class="${trendClass}">${trendIcon}</span>
                  </div>
                </div>`;
        }).join("");

        const hasMore = cachedFeedersList.length < totalCount;
        const loadMoreContainer = document.getElementById("loadMoreContainer");
        if (loadMoreContainer) {
            loadMoreContainer.style.display = hasMore ? "block" : "none";
        }
    } catch (e) {
        console.error("Feeders cards error:", e);
        if (!append) {
            container.innerHTML = `<div class="col-span-full text-center text-red-500 font-semibold py-10 bg-red-50 rounded-xl">Failed to load feeders list</div>`;
        }
    }
}

function setFeederSort(sortKey) {
    feederPagination.sort = sortKey;
    feederPagination.page = 1;

    const btnWorst = document.getElementById("sortChipWorst");
    const btnImproved = document.getElementById("sortChipImproved");
    const btnDeteriorated = document.getElementById("sortChipDeteriorated");

    const activeClass = "px-3 py-1.5 rounded-md bg-blue-600 text-white shadow-sm transition";
    const inactiveClass = "px-3 py-1.5 rounded-md text-slate-600 hover:text-slate-900 transition";

    if (btnWorst) btnWorst.className = sortKey === "worst" ? activeClass : inactiveClass;
    if (btnImproved) btnImproved.className = sortKey === "most_improved" ? activeClass : inactiveClass;
    if (btnDeteriorated) btnDeteriorated.className = sortKey === "most_deteriorated" ? activeClass : inactiveClass;

    loadFeedersCards(false);
}

let searchTimer = null;
function onSearchInput() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        feederPagination.search = (document.getElementById("searchFeeder")?.value || "").trim();
        feederPagination.page = 1;
        loadFeedersCards(false);
    }, 300);
}

function loadMoreFeeders() {
    feederPagination.page += 1;
    loadFeedersCards(true);
}

function openFeederDetail(feederId) {
    const q = getQueryParams().toString();
    const targetUrl = q ? `/interruption-feeder.html?id=${feederId}&${q}` : `/interruption-feeder.html?id=${feederId}`;
    window.location.href = targetUrl;
}

function closeDetailsDrawer() {
    document.getElementById("detailsDrawerOverlay")?.classList.remove("show");
    document.getElementById("detailsDrawer")?.classList.remove("show");
}

function onBreakdownMetricChange() {
    currentFilters.breakdownMetric = document.getElementById("breakdownMetricSelect")?.value || "hours";
    loadDashboardCharts();
}

async function loadDashboardCharts() {
    try {
        const p = getQueryParams();
        p.append("breakdownMetric", currentFilters.breakdownMetric);
        const data = await apiFetch(`/api/blocks/interruption_report/ir/dashboard/charts?${p.toString()}`);

        renderMonthlyTrendChart(data.monthlyTrend || []);
        renderStackedMonthlyChart(data.stackedMonthly || []);
        renderTop10WorstChart(data.top10Worst || []);
        renderHeatmapTable(data.heatmap || { months: [], feeders: [] });
        renderNextLevelChart(data.nextLevelBreakdown || { level: "zones", items: [] });
    } catch (e) { console.error("Charts load error:", e); }
}

function renderMonthlyTrendChart(trendData) {
    const ctx = document.getElementById("chartMonthlyTrend")?.getContext("2d");
    if (!ctx) return;
    if (chartTrendInstance) chartTrendInstance.destroy();

    chartTrendInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: trendData.map(d => d.month),
            datasets: [
                { label: 'Outage Hours', data: trendData.map(d => d.outageHours), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)', tension: 0.3, fill: true, yAxisID: 'y' },
                { label: 'Target Line (%)', data: trendData.map(d => d.targetLine || 99.0), borderColor: '#10b981', borderDash: [5, 5], pointRadius: 0, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Hours' } },
                y1: { type: 'linear', display: true, position: 'right', min: 90, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Availability %' } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

function renderStackedMonthlyChart(stackedData) {
    const ctx = document.getElementById("chartStackedMonthly")?.getContext("2d");
    if (!ctx) return;
    if (chartStackedInstance) chartStackedInstance.destroy();

    chartStackedInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: stackedData.map(d => d.month),
            datasets: [
                { label: 'Transient', data: stackedData.map(d => d.transient), backgroundColor: '#3b82f6' },
                { label: 'Sustained', data: stackedData.map(d => d.sustained), backgroundColor: '#f97316' },
                { label: 'Planned', data: stackedData.map(d => d.planned), backgroundColor: '#8b5cf6' },
                { label: 'Emergency', data: stackedData.map(d => d.emergency), backgroundColor: '#ef4444' }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: { stacked: true, grid: { display: false } },
                y: { stacked: true, beginAtZero: true, title: { display: true, text: 'Hours' } }
            },
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

function renderTop10WorstChart(topData) {
    const ctx = document.getElementById("chartTop10Worst")?.getContext("2d");
    if (!ctx) return;
    if (chartTop10Instance) chartTop10Instance.destroy();

    chartTop10Instance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: topData.map(d => `${d.feederName} (${d.substationName})`),
            datasets: [{ label: 'Outage Hours', data: topData.map(d => d.outageHours), backgroundColor: '#ef4444', borderRadius: 4 }]
        },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            scales: { x: { beginAtZero: true, title: { display: true, text: 'Hours' } }, y: { grid: { display: false } } },
            plugins: { legend: { display: false } }
        }
    });
}

function renderHeatmapTable(heatmapObj) {
    const container = document.getElementById("heatmapContainer");
    if (!container) return;
    const months = heatmapObj.months || [];
    const feeders = heatmapObj.feeders || [];

    if (months.length === 0 || feeders.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b;">No heatmap data available.</div>`;
        return;
    }

    let html = `<table><thead><tr><th>Feeder</th><th>Substation</th>` + months.map(m => `<th>${m}</th>`).join("") + `</tr></thead><tbody>`;
    for (const f of feeders) {
        html += `<tr><td class="font-bold text-xs">${f.feederName}</td><td class="text-xs text-slate-500">${f.substationName}</td>`;
        for (const m of months) {
            const hrs = (f.values && f.values[m]) !== undefined ? f.values[m] : 0.0;
            let bg = "background: #f8fafc; color: #0f172a;";
            if (hrs > 10) bg = "background: #fee2e2; color: #991b1b; font-weight: bold;";
            else if (hrs > 2) bg = "background: #fef3c7; color: #92400e;";
            else if (hrs > 0) bg = "background: #ecfdf5; color: #065f46;";
            html += `<td style="text-align: center; font-size: 11px; padding: 8px; ${bg}">${hrs > 0 ? hrs : '-'}</td>`;
        }
        html += `</tr>`;
    }
    html += `</tbody></table>`;
    container.innerHTML = html;
}

let cachedNextLevelItems = [];
let cachedNextLevelLevel = "zones";

function renderNextLevelChart(nextLevelObj) {
    const ctx = document.getElementById("chartNextLevel")?.getContext("2d");
    if (!ctx) return;
    if (chartNextLevelInstance) chartNextLevelInstance.destroy();

    cachedNextLevelLevel = nextLevelObj.level || "zones";
    cachedNextLevelItems = nextLevelObj.items || [];

    const titleEl = document.getElementById("nextLevelTitle");
    if (titleEl) {
        const lvlCap = cachedNextLevelLevel.charAt(0).toUpperCase() + cachedNextLevelLevel.slice(1);
        titleEl.textContent = `Breakdown by Next Level (${lvlCap})`;
    }

    const labels = cachedNextLevelItems.map(i => i.name);
    let values = [];
    let metricLabel = "Outage Hours";

    if (currentFilters.breakdownMetric === "availability") {
        values = cachedNextLevelItems.map(i => i.availabilityPct);
        metricLabel = "Availability %";
    } else if (currentFilters.breakdownMetric === "trips") {
        values = cachedNextLevelItems.map(i => i.feederCount || 0);
        metricLabel = "Feeder Count / Trips";
    } else {
        values = cachedNextLevelItems.map(i => i.outageHours);
        metricLabel = "Outage Hours";
    }

    chartNextLevelInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{ label: metricLabel, data: values, backgroundColor: '#3b82f6', borderRadius: 6 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            onClick: (event, activeElements) => {
                if (activeElements && activeElements.length > 0) {
                    const idx = activeElements[0].index;
                    const clickedItem = cachedNextLevelItems[idx];
                    if (clickedItem && clickedItem.id && clickedItem.name !== "Others") {
                        applyNextLevelFilter(cachedNextLevelLevel, clickedItem.id);
                    }
                }
            },
            scales: { y: { beginAtZero: true, title: { display: true, text: metricLabel } }, x: { grid: { display: false } } },
            plugins: { legend: { display: false } }
        }
    });
}

function applyNextLevelFilter(level, itemId) {
    if (level === "zones" || level === "zone") { currentFilters.zoneId = itemId; currentFilters.regionId = ""; currentFilters.divisionId = ""; currentFilters.substationId = ""; }
    else if (level === "regions" || level === "region") { currentFilters.regionId = itemId; currentFilters.divisionId = ""; currentFilters.substationId = ""; }
    else if (level === "divisions" || level === "division") { currentFilters.divisionId = itemId; currentFilters.substationId = ""; }
    else if (level === "substations" || level === "substation") { currentFilters.substationId = itemId; }
    loadFiltersAndInit();
}

function downloadSampleCsv() {
    window.location.href = "/api/blocks/interruption_report/sample-csv";
}
