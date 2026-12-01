// ═════════════════════════════════════════════════════════════════════════════
// WorkStatus — Interruption Feeder Detail JS
// Reuses Chart.js already loaded in frontend, NO React/npm.
// ═════════════════════════════════════════════════════════════════════════════

let chartFeederMonthlyInstance = null;

document.addEventListener("DOMContentLoaded", () => {
    const urlParams = new URLSearchParams(window.location.search);
    const feederId = urlParams.get("id");

    urlParams.delete("id");
    const returnQuery = urlParams.toString();
    const backBtn = document.getElementById("btnBackDashboard");
    if (backBtn) {
        backBtn.href = returnQuery ? `/interruption-dashboard.html?${returnQuery}` : `/interruption-dashboard.html`;
    }

    if (!feederId) {
        document.getElementById("feederHeaderTitle").textContent = "Feeder Not Found";
        document.getElementById("feederHeaderMeta").textContent = "No feeder ID specified in URL query parameters.";
        return;
    }

    loadFeederDetail(feederId, returnQuery);
});

async function loadFeederDetail(feederId, returnQuery) {
    try {
        const data = await apiFetch(`/api/blocks/interruption_report/ir/feeders/${feederId}?${returnQuery}`);
        
        document.getElementById("feederHeaderTitle").textContent = `${data.feederName || 'Feeder'} (${data.voltage || 'ALL'})`;
        document.getElementById("feederHeaderMeta").textContent = `Substation: ${data.substationName || '-'} | Division: ${data.divisionName || '-'}`;

        const history = data.monthlyHistory || [];
        let totalOutageHrs = 0;
        let totalTrips = 0;
        let weightedAvailSum = 0;

        history.forEach(h => {
            totalOutageHrs += (h.outageHours || 0);
            totalTrips += (h.trips || 0);
            weightedAvailSum += (h.availabilityPct || 100);
        });

        const avgAvail = history.length > 0 ? (weightedAvailSum / history.length) : 100;
        const avgDaily = history.length > 0 ? (totalOutageHrs / (history.length * 30)) : 0;

        document.getElementById("kpi-outage-hrs").textContent = `${totalOutageHrs.toFixed(2)} hrs`;
        document.getElementById("kpi-availability").textContent = `${avgAvail.toFixed(2)}%`;
        document.getElementById("kpi-daily-avg").textContent = `${avgDaily.toFixed(2)} hrs`;
        document.getElementById("kpi-trips").textContent = totalTrips.toLocaleString();

        renderFeederChart(history);

        const tbody = document.getElementById("feederHistoryTbody");
        if (tbody) {
            if (history.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 25px; color: #64748b;">No monthly history found.</td></tr>`;
            } else {
                tbody.innerHTML = history.map(h => `
                    <tr class="hover:bg-slate-50 transition">
                        <td class="font-bold text-slate-800">${h.month}</td>
                        <td class="text-slate-600">${data.substationName || '-'}</td>
                        <td><span class="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs font-semibold">${data.voltage || '-'}</span></td>
                        <td class="font-bold text-slate-800">${(h.outageHours || 0).toFixed(2)} hrs</td>
                        <td class="font-bold text-emerald-700">${(h.availabilityPct || 100).toFixed(2)}%</td>
                        <td class="text-slate-700">${h.trips || 0}</td>
                    </tr>`).join("");
            }
        }
    } catch (err) {
        console.error("Failed to load feeder detail:", err);
        document.getElementById("feederHeaderMeta").textContent = "Failed to load feeder data.";
        document.getElementById("feederHistoryTbody").innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 25px; color: #ef4444; font-weight: 600;">Failed to load feeder details.</td></tr>`;
    }
}

function renderFeederChart(history) {
    const ctx = document.getElementById("chartFeederMonthly")?.getContext("2d");
    if (!ctx) return;
    if (chartFeederMonthlyInstance) chartFeederMonthlyInstance.destroy();

    const labels = history.map(h => h.month);
    const outageData = history.map(h => h.outageHours);
    const availData = history.map(h => h.availabilityPct || 100);

    chartFeederMonthlyInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Outage Hours',
                    data: outageData,
                    backgroundColor: '#ef4444',
                    borderRadius: 4,
                    yAxisID: 'y'
                },
                {
                    label: 'Availability %',
                    data: availData,
                    type: 'line',
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16,185,129,0.1)',
                    tension: 0.3,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Outage Hours' }, beginAtZero: true },
                y1: { type: 'linear', display: true, position: 'right', min: 90, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Availability %' } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { position: 'bottom' } }
        }
    });
}