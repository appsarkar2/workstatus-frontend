// frontend/js/pages/interruption-tracker.js
let currentOffset = 0;
const monthsWindow = 24;

document.addEventListener("DOMContentLoaded", () => {
    console.log("⚡ Interruption Tracker Initialized");
    loadUploadTracker();
});

async function loadUploadTracker() {
    try {
        const data = await apiFetch(`/api/blocks/interruption_report/upload-tracker?months=${monthsWindow}&offset=${currentOffset}`);
        renderTracker(data);
    } catch (err) {
        console.error("Failed to load upload tracker", err);
        const tbody = document.getElementById("trackerTableBody");
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="15" class="p-8 text-center text-red-500 font-semibold">Failed to load upload tracker data: ${escapeHtml(err.message || err)}</td></tr>`;
        }
    }
}

function scrollOffset(delta) {
    currentOffset += delta;
    if (currentOffset < 0) currentOffset = 0; // Don't scroll past present
    loadUploadTracker();
}

function renderTracker(data) {
    const months = data.months || [];
    const divisions = data.divisions || [];
    const offset = data.offset || 0;

    // Update range label & summary header
    const rangeLabel = document.getElementById("windowRangeLabel");
    if (rangeLabel) {
        if (months.length > 0) {
            rangeLabel.textContent = `${months[0]} to ${months[months.length - 1]} (${months.length} months)`;
        } else {
            rangeLabel.textContent = "24-month window";
        }
    }

    const btnOlder = document.getElementById("btnOlder");
    const btnNewer = document.getElementById("btnNewer");
    if (btnNewer) {
        btnNewer.disabled = (offset <= 0);
        btnNewer.classList.toggle("opacity-50", offset <= 0);
        btnNewer.classList.toggle("cursor-not-allowed", offset <= 0);
    }

    // Calculate total uploaded vs total possible across all divisions
    let totalUploadedCells = 0;
    let totalPossibleCells = divisions.length * months.length;

    divisions.forEach(div => {
        totalUploadedCells += (div.uploadedCount || 0);
    });

    const summaryHeader = document.getElementById("trackerSummaryHeader");
    if (summaryHeader) {
        summaryHeader.textContent = `${totalUploadedCells} of ${totalPossibleCells} month cells uploaded across ${divisions.length} divisions`;
    }

    // Render Table Header
    const theadRow = document.querySelector("#trackerTableHeader tr");
    if (theadRow) {
        let thHtml = `
            <th class="p-3 sticky left-0 bg-slate-100 z-10">Division</th>
            <th class="p-3">Region</th>
            <th class="p-3">Zone</th>
        `;
        months.forEach(m => {
            // Format month display e.g. "2026-10" -> "Oct '26" or similar
            const displayMonth = formatMonthLabel(m);
            thHtml += `<th class="p-3 text-center whitespace-nowrap" title="${m}">${displayMonth}</th>`;
        });
        theadRow.innerHTML = thHtml;
    }

    // Render Table Body
    const tbody = document.getElementById("trackerTableBody");
    if (tbody) {
        if (divisions.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${months.length + 3}" class="p-8 text-center text-slate-400">No divisions found in the organization structure. Please upload an interruption report first or check structure.</td></tr>`;
            return;
        }

        let bodyHtml = "";
        divisions.forEach(div => {
            bodyHtml += `<tr class="hover:bg-slate-50/80 transition">`;
            bodyHtml += `<td class="p-3 font-bold text-slate-900 sticky left-0 bg-white z-10 shadow-sm">${escapeHtml(div.divisionName || "-")}</td>`;
            bodyHtml += `<td class="p-3 text-slate-600">${escapeHtml(div.regionName || "-")}</td>`;
            bodyHtml += `<td class="p-3 text-slate-600">${escapeHtml(div.zoneName || "-")}</td>`;

            months.forEach(m => {
                const upInfo = div.uploads && div.uploads[m] ? div.uploads[m] : { uploaded: false };
                if (upInfo.uploaded) {
                    bodyHtml += `
                        <td class="p-2 text-center">
                            <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 font-extrabold text-xs cursor-pointer shadow-sm hover:bg-emerald-200 transition" title="Uploaded (${m}) - Click to view or re-upload" onclick="location.href='/interruption-upload.html?division=${encodeURIComponent(div.divisionName)}&month=${m}'">
                                ✓
                            </span>
                        </td>
                    `;
                } else {
                    bodyHtml += `
                        <td class="p-2 text-center">
                            <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-400 font-bold text-xs cursor-pointer hover:bg-blue-100 hover:text-blue-700 hover:border-blue-300 border border-slate-200 transition" title="Missing upload for ${m} - Click to upload" onclick="location.href='/interruption-upload.html?division=${encodeURIComponent(div.divisionName)}&month=${m}'">
                                -
                            </span>
                        </td>
                    `;
                }
            });

            bodyHtml += `</tr>`;
        });
        tbody.innerHTML = bodyHtml;
    }
}

function formatMonthLabel(ymStr) {
    try {
        const [y, m] = ymStr.split("-");
        const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const mIdx = parseInt(m, 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
            return `${monthsShort[mIdx]} '${y.slice(2)}`;
        }
    } catch (e) {
        // fallback
    }
    return ymStr;
}
