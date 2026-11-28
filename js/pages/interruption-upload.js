// ═══════════════════════════════════════════════════════════════════════════════
// Interruption Report Upload Page Logic (Steps 1–5)
// ═══════════════════════════════════════════════════════════════════════════════

let selectedFile = null;
let previewData = null;
let structureResolutions = {
    zones: {},
    regions: {},
    divisions: {},
    substations: {},
    feeders: {}
};

document.addEventListener("DOMContentLoaded", () => {
    const user = getCurrentUser();
    const isSuperAdmin = user && (user.username === "superadmin" || user.role === "superadmin" || user.role === "admin");
    
    if (!isSuperAdmin) {
        document.getElementById("wizardContainer").classList.add("hidden");
        document.getElementById("accessDeniedCard").classList.remove("hidden");
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const qDivision = params.get("division");
    const qMonth = params.get("month");
    if (qDivision || qMonth) {
        const banner = document.getElementById("contextBanner");
        const bannerText = document.getElementById("contextBannerText");
        if (banner && bannerText) {
            banner.classList.remove("hidden");
            bannerText.textContent = `Division: ${qDivision || '-'}, Month: ${qMonth || '-'}`;
        }
    }

    setupDragAndDrop();
});

function setupDragAndDrop() {
    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("fileInput");

    dropZone.addEventListener("click", () => fileInput.click());

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("border-blue-500", "bg-blue-50/20");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("border-blue-500", "bg-blue-50/20");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("border-blue-500", "bg-blue-50/20");
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileSelected(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener("change", (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleFileSelected(e.target.files[0]);
        }
    });
}

function handleFileSelected(file) {
    selectedFile = file;
    const fileNameDisplay = document.getElementById("fileNameDisplay");
    fileNameDisplay.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    
    const ext = file.name.split('.').pop().toLowerCase();
    const excelMeta = document.getElementById("excelMetaContainer");
    if (ext === "xlsx" || ext === "xls") {
        excelMeta.classList.remove("hidden");
    } else {
        excelMeta.classList.add("hidden");
    }

    document.getElementById("btnPreview").removeAttribute("disabled");
}

async function handlePreviewUpload() {
    if (!selectedFile) return;

    const spinner = document.getElementById("readingSpinner");
    const btnPreview = document.getElementById("btnPreview");
    spinner.classList.remove("hidden");
    spinner.classList.add("flex");
    btnPreview.setAttribute("disabled", "true");

    const formData = new FormData();
    formData.append("file", selectedFile);

    const zoneOverride = document.getElementById("inputZone")?.value;
    const regionOverride = document.getElementById("inputRegion")?.value;
    let url = "/api/blocks/interruption_report/upload/preview";
    const queryParams = [];
    if (zoneOverride) queryParams.push(`query_zone=${encodeURIComponent(zoneOverride)}`);
    if (regionOverride) queryParams.push(`query_region=${encodeURIComponent(regionOverride)}`);
    if (queryParams.length > 0) {
        url += "?" + queryParams.join("&");
    }

    try {
        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${localStorage.getItem("token") || ""}`
            },
            body: formData
        });

        const data = await res.json();
        spinner.classList.add("hidden");
        spinner.classList.remove("flex");
        btnPreview.removeAttribute("disabled");

        if (!res.ok) {
            showToast(data.detail || "Preview failed", "error");
            return;
        }

        previewData = data;
        renderPreview(data);

    } catch (err) {
        console.error(err);
        spinner.classList.add("hidden");
        spinner.classList.remove("flex");
        btnPreview.removeAttribute("disabled");
        showToast("Network error during preview", "error");
    }
}

function renderPreview(data) {
    const previewCard = document.getElementById("previewCard");
    previewCard.classList.remove("hidden");

    const summary = data.summary || {};
    document.getElementById("pvZone").textContent = summary.zone || "-";
    document.getElementById("pvRegion").textContent = summary.region || "-";
    document.getElementById("pvDivision").textContent = summary.division || "-";
    document.getElementById("pvMonth").textContent = summary.month || "-";

    document.getElementById("pvFormat").textContent = (summary.formatDetected || "csv").toUpperCase();
    document.getElementById("pvSubstationsCount").textContent = summary.substationCount ?? 0;
    document.getElementById("pvVoltageFeeders").textContent = `${summary.count33kv ?? 0} / ${summary.count11kv ?? 0}`;
    document.getElementById("pvTotalFeeders").textContent = (summary.count33kv || 0) + (summary.count11kv || 0);
    document.getElementById("pvRowCount").textContent = summary.rowCount ?? 0;

    const badge = document.getElementById("previewStatusBadge");
    const errors = data.errors || [];
    if (errors.length > 0) {
        badge.className = "text-xs font-extrabold px-3 py-1 rounded-full bg-red-100 text-red-800";
        badge.textContent = `${errors.length} Validation Error(s)`;
    } else {
        badge.className = "text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800";
        badge.textContent = "Validation Passed Successfully";
    }

    const errorsContainer = document.getElementById("errorsCardContainer");
    const errorListContainer = document.getElementById("errorListContainer");
    document.getElementById("errorCountBadge").textContent = errors.length;

    if (errors.length > 0) {
        errorsContainer.classList.remove("hidden");
        errorListContainer.innerHTML = "";
        errors.forEach(err => {
            const rowNo = err.row ?? "-";
            const field = err.field ?? "-";
            const msg = err.message ?? "Invalid value";
            const guideAnchor = err.guideAnchor || "columns";

            const div = document.createElement("div");
            div.className = "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2.5 bg-white border border-red-200 rounded-lg text-xs";
            div.innerHTML = `
                <div>
                    <span class="font-extrabold text-red-800">Row ${rowNo}</span> <span class="text-slate-400">|</span> 
                    <span class="font-bold text-slate-700 uppercase">${field}:</span> 
                    <span class="text-slate-600">${msg}</span>
                </div>
                <a href="/csv-guide.html?block=interruption_report#${guideAnchor}" target="_blank" class="text-blue-600 hover:underline font-bold inline-flex items-center gap-1">
                    📖 Guide #${guideAnchor}
                </a>
            `;
            errorListContainer.appendChild(div);
        });
    } else {
        errorsContainer.classList.add("hidden");
    }

    renderStructureCheck(data);
    renderAlreadyUploadedWarning(data);

    const tbody = document.getElementById("previewTableBody");
    const records = data.parsed_records || [];
    if (records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">No records to preview</td></tr>`;
    } else {
        tbody.innerHTML = "";
        records.slice(0, 10).forEach(r => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td class="p-2.5 font-semibold text-slate-800">${escapeHtml(r.substation || '-')}</td>
                <td class="p-2.5 font-bold text-slate-900">${escapeHtml(r.feeder || '-')}</td>
                <td class="p-2.5"><span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${String(r.voltage).includes('33') ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}">${escapeHtml(r.voltage || '33 KV')}</span></td>
                <td class="p-2.5 text-slate-600">${escapeHtml(String(r.daily_outage ?? '-'))}</td>
                <td class="p-2.5 text-slate-600">${escapeHtml(String(r.monthly_outage ?? '-'))}</td>
                <td class="p-2.5 text-slate-600">${escapeHtml(String(r.trips ?? '-'))}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    const btnConfirm = document.getElementById("btnConfirmUpload");
    if (errors.length === 0) {
        btnConfirm.classList.remove("hidden");
    } else {
        btnConfirm.classList.add("hidden");
    }
}


