// ═══════════════════════════════════════════════════════════════════════════════
// Interruption Report Upload Page Logic (Steps 1–5)
// ═══════════════════════════════════════════════════════════════════════════════

let uploadFilterData = { zones: [], regions: [], divisions: [], substations: [], availableMonths: [] };
let selectedZoneId = "";
let selectedRegionId = "";
let selectedDivisionId = "";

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
        if (qMonth) {
            const inputMonth = document.getElementById("inputMonth");
            if (inputMonth) inputMonth.value = qMonth;
        }
    }

    setupDragAndDrop();
    loadUploadHistory();
    loadUploadFilters(qDivision);
});

async function loadUploadFilters(preselectedDivisionName = "") {
    try {
        const p = new URLSearchParams();
        if (selectedZoneId) p.append("zoneId", selectedZoneId);
        if (selectedRegionId) p.append("regionId", selectedRegionId);
        if (selectedDivisionId) p.append("divisionId", selectedDivisionId);

        const res = await apiFetch(`/api/blocks/interruption_report/ir/filters?${p.toString()}`);
        uploadFilterData = res || { zones: [], regions: [], divisions: [], substations: [], availableMonths: [] };
        populateUploadDropdowns(preselectedDivisionName);
    } catch (e) {
        console.error("Failed to load upload filters:", e);
    }
}

function populateUploadDropdowns(preselectedDivisionName = "") {
    const zSel = document.getElementById("selectZone");
    const rSel = document.getElementById("selectRegion");
    const dSel = document.getElementById("selectDivision");

    if (zSel) zSel.innerHTML = `<option value="">-- All / Auto --</option>` + (uploadFilterData.zones || []).map(z => `<option value="${z.id}" ${z.id === selectedZoneId ? 'selected' : ''}>${z.name}</option>`).join("");
    if (rSel) rSel.innerHTML = `<option value="">-- All / Auto --</option>` + (uploadFilterData.regions || []).map(r => `<option value="${r.id}" ${r.id === selectedRegionId ? 'selected' : ''}>${r.name}</option>`).join("");
    
    if (dSel) {
        let divHtml = `<option value="">-- Select Division --</option>`;
        (uploadFilterData.divisions || []).forEach(d => {
            const isSelected = d.id === selectedDivisionId || (preselectedDivisionName && d.name.toLowerCase() === preselectedDivisionName.toLowerCase());
            if (isSelected && !selectedDivisionId) {
                selectedDivisionId = d.id;
            }
            divHtml += `<option value="${d.id}" ${isSelected ? 'selected' : ''}>${d.name}</option>`;
        });
        dSel.innerHTML = divHtml;
    }
}

document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "selectZone") {
        selectedZoneId = e.target.value;
        selectedRegionId = "";
        selectedDivisionId = "";
        loadUploadFilters();
    } else if (e.target && e.target.id === "selectRegion") {
        selectedRegionId = e.target.value;
        selectedDivisionId = "";
        loadUploadFilters();
    } else if (e.target && e.target.id === "selectDivision") {
        selectedDivisionId = e.target.value;
    }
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

    const zoneSel = document.getElementById("selectZone");
    const regionSel = document.getElementById("selectRegion");
    const divisionSel = document.getElementById("selectDivision");
    const monthInput = document.getElementById("inputMonth");

    const queryParams = [];
    
    // Check dropdowns first, fall back to excelMeta inputs if present
    const zoneVal = zoneSel?.selectedOptions?.[0]?.textContent && zoneSel.value ? zoneSel.selectedOptions[0].textContent : document.getElementById("inputZone")?.value;
    const regionVal = regionSel?.selectedOptions?.[0]?.textContent && regionSel.value ? regionSel.selectedOptions[0].textContent : document.getElementById("inputRegion")?.value;
    const divisionVal = divisionSel?.selectedOptions?.[0]?.textContent && divisionSel.value ? divisionSel.selectedOptions[0].textContent : "";
    const monthVal = monthInput?.value;

    if (zoneVal && !zoneVal.startsWith("--")) queryParams.push(`query_zone=${encodeURIComponent(zoneVal)}`);
    if (regionVal && !regionVal.startsWith("--")) queryParams.push(`query_region=${encodeURIComponent(regionVal)}`);
    if (divisionVal && !divisionVal.startsWith("--")) queryParams.push(`query_division=${encodeURIComponent(divisionVal)}`);
    if (monthVal) queryParams.push(`query_month=${encodeURIComponent(monthVal)}`);

    let url = `${API_BASE}/api/blocks/interruption_report/upload/preview`;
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
function renderStructureCheck(data) {
    const scContainer = document.getElementById("structureCheckContainer");
    const promptsList = document.getElementById("structurePromptsList");
    const confirmationOptions = document.getElementById("confirmationOptions");
    const lblConfirmStructure = document.getElementById("lblConfirmStructure");
    
    if (!scContainer || !promptsList) return;

    const struct = data.structureCheck || {};
    const hasNew = struct.hasNewStructure || (struct.zones?.some(x => x.status === 'new') || struct.regions?.some(x => x.status === 'new') || struct.divisions?.some(x => x.status === 'new'));
    const possibleMatches = [];
    
    ['zones', 'regions', 'divisions', 'substations', 'feeders'].forEach(etype => {
        (struct[etype] || []).forEach(item => {
            if (item.status === 'possible_match') {
                possibleMatches.push({ type: etype, ...item });
            }
        });
    });

    if (hasNew || possibleMatches.length > 0) {
        scContainer.classList.remove("hidden");
        confirmationOptions.classList.remove("hidden");
        if (hasNew) {
            lblConfirmStructure.classList.remove("hidden");
        } else {
            lblConfirmStructure.classList.add("hidden");
        }

        promptsList.innerHTML = "";
        possibleMatches.forEach((pm, idx) => {
            const div = document.createElement("div");
            div.className = "p-3 bg-white border border-amber-200 rounded-lg space-y-2";
            let candidatesHtml = `<select id="pm_res_${idx}" class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-slate-50 focus:ring-2 focus:ring-blue-500" onchange="onPromptResolved()">
                <option value="">-- Choose matching existing ${pm.type.slice(0,-1)} or treat as new --</option>
                <option value="treat_as_new">✨ Treat as New entity (${escapeHtml(pm.name)})</option>`;
            (pm.candidates || []).forEach(c => {
                candidatesHtml += `<option value="same_as:${c.id}">🔗 Same as existing: ${escapeHtml(c.name)} (${c.score}% match)</option>`;
            });
            candidatesHtml += `</select>`;

            div.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="font-extrabold text-amber-900 uppercase">Possible match for ${pm.type.slice(0,-1)}: <span class="text-blue-700">"${escapeHtml(pm.name)}"</span></span>
                    <span class="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">Action Required</span>
                </div>
                ${candidatesHtml}
            `;
            promptsList.appendChild(div);
        });
    } else {
        scContainer.classList.add("hidden");
        confirmationOptions.classList.add("hidden");
    }
}

function renderAlreadyUploadedWarning(data) {
    const warningBox = document.getElementById("alreadyUploadedWarningBox");
    const chkReplace = document.getElementById("chkReplaceExisting");
    const struct = data.structureCheck || {};
    if (!warningBox) return;

    if (struct.alreadyUploaded) {
        warningBox.classList.remove("hidden");
        if (chkReplace) chkReplace.checked = true;
    } else {
        warningBox.classList.add("hidden");
    }
}

function onPromptResolved() {
    updateConfirmUploadGating();
}

document.addEventListener("change", (e) => {
    if (e.target && (e.target.id === "chkConfirmStructure" || e.target.id === "chkReplaceExisting" || e.target.id?.startsWith("pm_res_"))) {
        updateConfirmUploadGating();
    }
});

function updateConfirmUploadGating() {
    const btnConfirm = document.getElementById("btnConfirmUpload");
    if (!btnConfirm) return;

    if (!previewData || (previewData.errors && previewData.errors.length > 0)) {
        btnConfirm.classList.add("hidden");
        return;
    }

    const promptsList = document.getElementById("structurePromptsList");
    const selects = promptsList ? promptsList.querySelectorAll("select") : [];
    let allPromptsAnswered = true;
    selects.forEach(sel => {
        if (!sel.value) allPromptsAnswered = false;
    });

    if (!allPromptsAnswered) {
        btnConfirm.classList.add("hidden");
        return;
    }

    const struct = previewData.structureCheck || {};
    const hasNew = struct.hasNewStructure || (struct.zones?.some(x => x.status === 'new') || struct.regions?.some(x => x.status === 'new') || struct.divisions?.some(x => x.status === 'new'));
    const chkConfirmStructure = document.getElementById("chkConfirmStructure");
    if (hasNew && chkConfirmStructure && !chkConfirmStructure.checked) {
        btnConfirm.classList.add("hidden");
        return;
    }

    btnConfirm.classList.remove("hidden");
}


async function handleConfirmUpload() {
    if (!previewData || !selectedFile) return;

    const btnConfirm = document.getElementById("btnConfirmUpload");
    btnConfirm.setAttribute("disabled", "true");
    btnConfirm.textContent = "Uploading...";

    const summary = previewData.summary || {};
    const chkReplace = document.getElementById("chkReplaceExisting");
    const chkConfirmStructure = document.getElementById("chkConfirmStructure");

    const resolutions = {
        zones: {},
        regions: {},
        divisions: {},
        substations: {},
        feeders: {}
    };

    ['zones', 'regions', 'divisions', 'substations', 'feeders'].forEach(etype => {
        (previewData.structureCheck?.[etype] || []).forEach((item, idx) => {
            if (item.status === 'possible_match') {
                const sel = document.getElementById(`pm_res_${idx}`);
                if (sel && sel.value) {
                    const val = sel.value;
                    if (val === 'treat_as_new') {
                        resolutions[etype][item.name] = { action: 'treat_as_new' };
                    } else if (val.startsWith('same_as:')) {
                        const targetId = val.split(':')[1];
                        resolutions[etype][item.name] = { action: 'same_as', targetId: targetId };
                    }
                }
            }
        });
    });

    const payload = {
        parsed_records: previewData.parsed_records || [],
        summary: summary,
        replace_existing: chkReplace ? chkReplace.checked : false,
        confirm_new_structure: chkConfirmStructure ? chkConfirmStructure.checked : false,
        resolutions: resolutions
    };

    try {
        const data = await apiFetch(`/api/blocks/interruption_report/upload/confirm`, {
            method: "POST",
            body: JSON.stringify(payload)
        });

        spinner.classList.add("hidden");
        spinner.classList.remove("flex");
        btnConfirm.removeAttribute("disabled");
        btnConfirm.textContent = "🚀 Confirm & Commit Upload";

        document.getElementById("previewCard").classList.add("hidden");
        const successCard = document.getElementById("successCard");
        successCard.classList.remove("hidden");

        const rowsSaved = data.rowsSaved ?? summary.rowCount ?? 0;
        const structAdded = data.structureItemsCreated ?? 0;
        const aliasesLearned = data.aliasesLearned ?? 0;

        document.getElementById("successMessage").innerHTML = `
            Successfully committed <b>${rowsSaved}</b> interruption rows.<br>
            Structure items added: <b>${structAdded}</b> | Aliases learned: <b>${aliasesLearned}</b>
        `;

        loadUploadHistory();

    } catch (err) {
        console.error(err);
        btnConfirm.removeAttribute("disabled");
        btnConfirm.textContent = "🚀 Confirm & Commit Upload";
        showToast("Upload failed - no data was saved", "error");
        btnConfirm.insertAdjacentHTML('afterend', `<div class="mt-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-bold">Upload failed - no data was saved</div>`);
    }
}

async function downloadCorrectedCsv() {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    const zoneSel = document.getElementById("selectZone");
    const regionSel = document.getElementById("selectRegion");
    const divisionSel = document.getElementById("selectDivision");
    const monthInput = document.getElementById("inputMonth");

    const qp = [];
    const zoneVal = zoneSel?.selectedOptions?.[0]?.textContent && zoneSel.value ? zoneSel.selectedOptions[0].textContent : document.getElementById("inputZone")?.value;
    const regionVal = regionSel?.selectedOptions?.[0]?.textContent && regionSel.value ? regionSel.selectedOptions[0].textContent : document.getElementById("inputRegion")?.value;
    const divisionVal = divisionSel?.selectedOptions?.[0]?.textContent && divisionSel.value ? divisionSel.selectedOptions[0].textContent : "";
    const monthVal = monthInput?.value;

    if (zoneVal && !zoneVal.startsWith("--")) qp.push(`zone=${encodeURIComponent(zoneVal)}`);
    if (regionVal && !regionVal.startsWith("--")) qp.push(`region=${encodeURIComponent(regionVal)}`);
    if (divisionVal && !divisionVal.startsWith("--")) qp.push(`division=${encodeURIComponent(divisionVal)}`);
    if (monthVal) qp.push(`month=${encodeURIComponent(monthVal)}`);

    let url = `${API_BASE}/api/blocks/interruption_report/upload/corrected-csv`;
    if (qp.length > 0) url += "?" + qp.join("&");

    try {
        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${localStorage.getItem("token") || ""}`
            },
            body: formData
        });

        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || "Failed to download corrected CSV", "error");
            return;
        }

        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = downloadUrl;
        a.download = `CORRECTED_${selectedFile.name.replace(/\.[^/.]+$/, "")}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast("Corrected CSV downloaded successfully", "success");
    } catch (err) {
        console.error(err);
        showToast("Network error downloading corrected CSV", "error");
    }
}



async function loadUploadHistory() {
    const tbody = document.getElementById("uploadHistoryTableBody");
    if (!tbody) return;

    try {
        const data = await apiFetch(`/api/blocks/interruption_report/uploads`);
        const uploads = data.items || data.uploads || [];

        if (uploads.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">No upload history found</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        uploads.forEach(u => {
            const tr = document.createElement("tr");
            const uploadId = u.uploadId || u._id;
            const filename = u.filename || '-';
            const division = u.division || '-';
            const month = u.month || '-';
            const status = u.status || 'completed';
            const rowsSaved = u.rowsSaved ?? u.recordCount ?? 0;
            const uploadedAt = u.uploadedAt ? new Date(u.uploadedAt).toLocaleString() : '-';

            const statusBadge = status === 'undone' 
                ? `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 text-slate-600">Undone</span>`
                : `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">Completed</span>`;

            tr.innerHTML = `
                <td class="p-2.5 font-bold text-slate-900">${escapeHtml(filename)}</td>
                <td class="p-2.5 text-slate-700">${escapeHtml(division)} (${escapeHtml(month)})</td>
                <td class="p-2.5">${statusBadge}</td>
                <td class="p-2.5 font-semibold text-slate-800">${rowsSaved}</td>
                <td class="p-2.5 text-slate-500 text-[11px]">${uploadedAt}</td>
                <td class="p-2.5 text-right">
                    ${status !== 'undone' ? `<button onclick="confirmUndoUpload('${uploadId}', '${escapeHtml(filename)}')" class="px-2.5 py-1 bg-red-100 text-red-700 hover:bg-red-200 rounded font-bold text-xs transition">Undo this upload</button>` : `<span class="text-slate-400 text-xs italic">Revoked</span>`}
                </td>
            `;
            tbody.appendChild(tr);
        });

    } catch (err) {
        console.error("Failed to load upload history:", err);
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-red-500">Failed to load upload history: ${escapeHtml(err.message || err)}</td></tr>`;
    }
}

function confirmUndoUpload(uploadId, filename) {
    if (confirm(`Are you sure you want to undo the upload for "${filename}"? This will delete the committed records and roll back structure rollups.`)) {
        executeUndoUpload(uploadId);
    }
}

async function executeUndoUpload(uploadId) {
    try {
        const data = await apiFetch(`/api/blocks/interruption_report/uploads/${uploadId}/undo`, {
            method: "POST"
        });

        showToast("Upload successfully undone and records rolled back", "success");
        loadUploadHistory();
    } catch (err) {
        console.error(err);
        showToast(err.message || "Network error during undo", "error");
    }
}
