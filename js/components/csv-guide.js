// ═══════════════════════════════════════════════════════════════
// WorkStatus — Reusable CSV Guide Component
// Zero IR-specific hardcoded text. Dynamically renders CSV formatting rules,
// download actions, column specs, validation rules, mistakes, and sample preview.
// ═══════════════════════════════════════════════════════════════

const CsvGuide = {
  render: async function(container, config, blockId = "interruption_report") {
    if (!container) return;

    const blockLabel = config.blockLabel || config.name || "Block";
    const formatVersion = config.formatVersion || "v1";
    const columns = config.columns || [];
    const sampleRows = config.samplePreviewRows || [];
    const mistakes = config.mistakes || [
      { mistake: "Uploading Excel (.xlsx) directly as CSV", correction: "Export or save as CSV (Comma Delimited) with UTF-8 encoding." },
      { mistake: "Missing mandatory header columns", correction: "Ensure exact column headers matching the template are present." }
    ];
    const workflowSteps = config.workflowSteps || [
      { step: 1, title: "Download Template or Bundle", description: "Download the standard CSV template or guide bundle." },
      { step: 2, title: "Fill Data", description: "Enter records according to column format specifications." },
      { step: 3, title: "Validate & Upload", description: "Upload the completed CSV file through the system interface." }
    ];

    const apiBase = `/api/blocks/${blockId}`;
