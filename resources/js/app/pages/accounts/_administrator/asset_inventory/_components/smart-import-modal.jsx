import React, { useMemo, useState } from "react";
import {
    FiUpload,
    FiFileText,
    FiCheckCircle,
    FiAlertTriangle,
    FiArrowRight,
    FiArrowLeft,
    FiCpu,
} from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Button from "@/app/_components/button";
import Checkbox from "@/app/_components/checkbox";
import Input from "@/app/_components/input";
import { reconcileImportRows } from "@/app/redux/asset-import-thunk";
import Badge from "@/app/_components/badge";
import Pagination from "@/app/_components/pagination";
import Stepper from "@/app/_components/stepper";
import { inventorySheets, readWorkbook } from "../_lib/excel-utils";
import { AssetSiteSelect } from "./asset-site-field";

const STEPS = [
    { key: "upload", label: "Upload" },
    { key: "analyze", label: "Analyze" },
    { key: "preview", label: "Preview" },
    { key: "import", label: "Import" },
];

const MODULE_LABELS = {
    devices: "Devices",
    monitors: "Monitors",
    system_units: "System Units",
    parts: "Parts & Accessories",
    other_assets: "Other Assets",
    peripherals: "Peripherals",
    unknown: "Needs review",
};

const MODULE_VARIANTS = {
    devices: "primary",
    monitors: "info",
    system_units: "primary",
    parts: "purple",
    other_assets: "warning",
    peripherals: "success",
    unknown: "danger",
};

const ROW_STATUS_VARIANTS = {
    ready: "success",
    invalid: "danger",
    unknown: "warning",
    review: "warning",
    skipped: "warning",
};

const PAGE_SIZE = 10;

/**
 * Smart multi-module Excel import modal.
 *
 * Props:
 * - isOpen, onClose
 * - onAnalyze({ rows, onProgress }): Promise<analysis>
 * - onImport(modules, siteId): Promise<summary> — POST routed rows and batch site to /import/commit
 * - onDone(summary)
 */
export default function SmartImportModal({
    isOpen,
    onClose,
    onAnalyze,
    onImport,
    onDone,
    siteLookup,
}) {
    const [step, setStep] = useState(0);
    const [sheets, setSheets] = useState([]);
    const [fileName, setFileName] = useState("");
    const [selected, setSelected] = useState([]);
    const [progress, setProgress] = useState("");
    const [edit, setEdit] = useState(null);
    const [reportPage, setReportPage] = useState(1);
    const [issuesOnly, setIssuesOnly] = useState(false);
    const [analysis, setAnalysis] = useState(null);
    const [previewPages, setPreviewPages] = useState({});
    const [analyzing, setAnalyzing] = useState(false);
    const [importing, setImporting] = useState(false);
    const [summary, setSummary] = useState(null);
    const [dragOver, setDragOver] = useState(false);
    const [siteId, setSiteId] = useState("");
    const [siteError, setSiteError] = useState(null);

    const rawRows = useMemo(() => sheets.filter((sheet) => selected.includes(sheet.name))
        .flatMap((sheet) => sheet.rows), [sheets, selected]);

    const reset = () => {
        setStep(0);
        setSheets([]);
        setFileName("");
        setSelected([]);
        setEdit(null);
        setReportPage(1);
        setIssuesOnly(false);
        setAnalysis(null);
        setAnalyzing(false);
        setImporting(false);
        setSummary(null);
        setDragOver(false);
        setSiteId("");
        setSiteError(null);
    };

    const handleClose = () => {
        if (analyzing || importing) return;
        reset();
        onClose?.();
    };

    const handleFile = async (file) => {
        if (!file) return;
        try {
            const data = inventorySheets(await readWorkbook(file));
            if (!data.length) throw new Error("No inventory worksheets found. Choose a file with asset rows.");
            setSheets(data);
            setFileName(file.name);
            setSelected([data[0].name]);
            setStep(1);
        } catch (error) {
            setSummary({ ok: false, message: error.message || "Could not read the workbook." });
            setStep(3);
        }
    };

    // Send raw rows to the analyze endpoint.
    const runAnalysis = async () => {
        if (!siteId) {
            setSiteError("Select a site before analyzing the file.");
            return;
        }
        setAnalyzing(true);
        setProgress("Starting analysis…");
        try {
            const result = await onAnalyze({
                rows: rawRows,
                onProgress: (done, name) => setProgress(`${name} · ${done} of ${rawRows.length} analyzed`),
            });
            setPreviewPages({});
            setIssuesOnly(false);
            setAnalysis(result);
            setStep(2);
        } catch (error) {
            setSummary({ ok: false, message: error?.message || "Analysis failed." });
            setStep(3);
        } finally {
            setAnalyzing(false);
        }
    };

    const updateRow = (index, changes) => {
        const originalRows = [...analysis.originalRows];
        originalRows[index] = changes.raw ? changes : { ...originalRows[index], ...changes };
        setAnalysis({ ...analysis, originalRows, rows: reconcileImportRows(originalRows) });
    };

    const recheck = async () => {
        setAnalyzing(true);
        try {
            const { index, unit, asset_tag, serial_number } = edit;
            const previous = analysis.originalRows[index].payload;
            if ((previous?.asset_tag && /^(none|n\/a)?$/i.test(asset_tag.trim()))
                || (previous?.serial_number && /^(none|n\/a)?$/i.test(serial_number.trim()))) {
                setEdit({ ...edit, error: "Correct an existing identifier rather than removing it. Exclude the row if unsure." });
                return;
            }
            const raw = { ...rawRows[index], unit, asset_tag, serial_number };
            const result = await onAnalyze({ rows: [raw] });
            updateRow(index, { ...result.originalRows[0], raw });
            setPreviewPages({});
            setEdit(null);
        } catch (error) {
            setEdit({ ...edit, error: error.message || "Could not recheck this row." });
        } finally {
            setAnalyzing(false);
        }
    };

    // Group analyzed rows by module for the preview.
    const grouped = useMemo(() => {
        if (!analysis) return {};
        const map = {};
        analysis.rows.forEach((row, index) => {
            if (issuesOnly && row.status === "ready") return;
            const key = row.module ?? "unknown";
            if (!map[key]) map[key] = [];
            map[key].push({ ...row, index });
        });
        return map;
    }, [analysis, issuesOnly]);

    const { readyCount, warningCount, reviewCount, invalidCount, skippedCount } = useMemo(() => {
        const counts = { readyCount: 0, warningCount: 0, reviewCount: 0, invalidCount: 0, skippedCount: 0 };
        for (const row of analysis?.rows ?? []) {
            if (row.status === "ready") {
                counts.readyCount++;
                if (row.warnings?.length) counts.warningCount++;
            } else if (row.status === "skipped") {
                counts.skippedCount++;
            } else if (row.status === "invalid") {
                counts.invalidCount++;
            } else {
                counts.reviewCount++;
            }
        }
        return counts;
    }, [analysis]);

    const aiCount = useMemo(() => {
        if (!analysis) return 0;
        return analysis.rows.filter((r) => Boolean(r.ai)).length;
    }, [analysis]);

    const runImport = async () => {
        if (!analysis) return;
        if (!siteId) {
            setSiteError("Select a site before importing.");
            return;
        }
        setStep(3);
        setImporting(true);
        try {
            const modules = {};
            analysis.rows.forEach((row) => {
                if (row.status !== "ready" || !row.module || !row.payload) return;
                if (!modules[row.module]) modules[row.module] = { rows: [] };
                modules[row.module].rows.push({
                    ...row.payload,
                    sourceRow: row.sourceRow,
                });
            });
            const result = await onImport(modules, Number(siteId));
            const offsets = {};
            const report = analysis.rows.map((row, index) => {
                if (row.status !== "ready" || !row.module) {
                    return {
                        sourceRow: row.sourceRow ?? index + 2,
                        category: row.category ?? row.module ?? "unknown",
                        result: row.status === "unknown" ? "review" : row.status,
                        reason: row.warnings?.join(" ") || "This row was not imported.",
                    };
                }
                const rowIndex = offsets[row.module] ?? 0;
                offsets[row.module] = rowIndex + 1;
                return result[row.module]?.rows?.[rowIndex] ?? {
                    sourceRow: row.sourceRow ?? index + 2,
                    category: row.category ?? row.module,
                    result: "failed",
                    reason: "The import service did not return a result for this row.",
                };
            });
            setSummary({ ok: true, modules: result, rows: report.map((row, i) => ({
                ...row, worksheet: analysis.rows[i].worksheet,
            })) });
            onDone?.(result);
        } catch (error) {
            if (error?.errors?.siteId) {
                const messages = error.errors.siteId;
                setSiteError(Array.isArray(messages) ? messages[0] : messages);
                setStep(2);
            } else {
                setSummary({ ok: false, message: `${error?.message || "Import failed."} Earlier batches may have saved. Check inventory before retrying, especially rows without identifiers.` });
            }
        } finally {
            setImporting(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            trapFocus
            ariaLabel="Import inventory from Excel"
            width="max-w-4xl"
            title={
                <div>
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-snug text-neutral-800">
                        <FiCpu className="h-4 w-4 text-purple-600" />
                        AI Smart Import from Excel
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-400">
                        Upload your inventory — rows are routed to the right module automatically.
                    </p>
                </div>
            }
        >
            <div className="mt-4 p-2">
                {step < 3 && (
                    <div className="mb-6 space-y-2">
                        <AssetSiteSelect
                            name="import-site"
                            value={siteId}
                            onChange={(value) => {
                                setSiteId(value);
                                setSiteError(null);
                            }}
                            required
                            disabled={analyzing}
                            error={siteError}
                            lookup={siteLookup}
                        />
                        <p className="text-xs text-gray-600">Choose a location and site. This destination applies to every asset in this import, overriding spreadsheet locations.</p>
                    </div>
                )}
                <Stepper
                    steps={STEPS}
                    currentStep={step}
                    orientation="horizontal"
                    className="mb-6"
                />

                {/* Step 1 — Upload */}
                {step === 0 && (
                    <label
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragOver(false);
                            handleFile(e.dataTransfer.files?.[0]);
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-500 ${
                            dragOver
                                ? "border-purple-400 bg-purple-50"
                                : "border-gray-300 bg-gray-50 hover:border-purple-300 hover:bg-purple-50/40"
                        }`}
                    >
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">
                            <FiFileText className="h-7 w-7" />
                        </span>
                        <p className="mt-4 text-sm font-semibold text-gray-900">
                            Drop your Excel file here, or click to browse
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                            .xlsx, .xls, or .csv — PC, Monitor, Laptop, UPS, Cellphone, Mouse, Keyboard, Headset
                        </p>
                        <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            className="sr-only"
                            aria-label="Choose inventory Excel file"
                            onChange={(e) => handleFile(e.target.files?.[0])}
                        />
                    </label>
                )}

                {/* Step 2 — Analyze */}
                {step === 1 && (
                    <div className="space-y-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-gray-600">
                                <span className="font-medium text-gray-900">{fileName}</span>{" "}
                                — {rawRows.length} rows selected
                            </p>
                            <Button variant="light" disabled={analyzing} onClick={() =>
                                setSelected(selected.length === sheets.length ? [] : sheets.map((s) => s.name))}>
                                {selected.length === sheets.length ? "Clear selection" : "Select all"}
                            </Button>
                        </div>
                        <div className="grid max-h-56 gap-3 overflow-auto sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
                            {sheets.map(({ name, rows }, i) => (
                                <Checkbox key={name} name={`sheet-${i}`} label={`${name} (${rows.length})`}
                                    checked={selected.includes(name)} disabled={analyzing}
                                    onChange={(event) => setSelected(event.target.checked
                                        ? [...selected, name] : selected.filter((n) => n !== name))} />
                            ))}
                        </div>
                        {analyzing && <p role="status" className="text-sm text-purple-700">{progress}</p>}

                        <div className="rounded-xl border border-purple-100 bg-purple-50/60 p-4">
                            <p className="flex items-center gap-2 text-sm font-medium text-purple-800">
                                <FiCpu className="h-4 w-4" />
                                AI-assisted routing
                            </p>
                            <p className="mt-1 text-xs text-purple-700">
                                Each row is classified into Devices, Monitors, System Units, Parts &amp;
                                Accessories, Other Assets, or Peripherals. Laptop and Cellphone go to Parts &amp; Accessories.
                                When enabled, AI suggests categories for ambiguous rows. Review suggestions before importing.
                            </p>
                        </div>

                        <div className="flex justify-between border-t border-gray-100 pt-4">
                            <Button variant="light" outlined disabled={analyzing} onClick={() => setStep(0)}>
                                <FiArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={runAnalysis}
                                loading={analyzing}
                                disabled={!rawRows.length || analyzing || !siteId || siteLookup.loading || Boolean(siteLookup.error)}
                            >
                                Analyze {rawRows.length} rows
                                <FiArrowRight className="ml-1.5 h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 3 — Preview */}
                {step === 2 && analysis && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                            {Object.entries(grouped).map(([module, rows]) => (
                                <Badge
                                    key={module}
                                    label={`${MODULE_LABELS[module] ?? module}: ${rows.length}`}
                                    variant={MODULE_VARIANTS[module] ?? "secondary"}
                                />
                            ))}
                            <Badge label={`${readyCount - warningCount} ready`} variant="success" />
                            <Badge label={`${warningCount} ready with warnings`} variant="warning" />
                            {skippedCount > 0 && <Badge label={`${skippedCount} skipped`} variant="warning" />}
                            <Badge label={`${reviewCount} review`} variant="warning" />
                            <Badge label={`${invalidCount} invalid`} variant="danger" />
                            {aiCount > 0 && (
                                <Badge outlined label={`AI assisted (${aiCount})`} variant="purple" />
                            )}
                            {!analysis.ai_enabled ? <Badge label="AI disabled · rules only" variant="secondary" />
                                : analysis.rows.some((r) => r.ai_unavailable) && <Badge label="AI advice incomplete" variant="warning" />}
                        </div>

                        <p className="text-sm text-gray-600">
                            All ready rows are included, even with warnings. An issuance hold blocks checkout, not registration.
                            Import does not assign employees or create liability forms. The first eligible row wins.
                            Exclude it to keep a later match, or correct verified values. Back discards preview edits.
                        </p>
                        <Checkbox name="inventory-issues-only" label="Show only skipped, review and invalid rows"
                            checked={issuesOnly} disabled={!!edit}
                            onChange={(event) => {
                                setIssuesOnly(event.target.checked);
                                setPreviewPages({});
                            }} />
                        {issuesOnly && !Object.keys(grouped).length && (
                            <p role="status" className="text-sm text-gray-600">No issues remaining. Clear the filter to view ready rows.</p>
                        )}
                        {edit && (
                            <div className="space-y-3 rounded-xl bg-purple-50 p-3">
                                <p className="text-sm">{edit.worksheet} · Row {edit.sourceRow} — verify identifiers against the asset.</p>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    {["unit", "asset_tag", "serial_number"].map((field) => (
                                        <Input key={field} name={`edit-${field}`} label={field.replace("_", " ")}
                                            value={edit[field]} disabled={analyzing}
                                            onChange={(event) => setEdit({ ...edit, [field]: event.target.value })} />
                                    ))}
                                </div>
                                {edit.error && <p role="alert" className="text-sm text-red-700">{edit.error}</p>}
                                <Button onClick={recheck} loading={analyzing}>Recheck row</Button>
                                <Button variant="light" disabled={analyzing} onClick={() => setEdit(null)}>Cancel</Button>
                            </div>
                        )}
                        <div className="max-h-72 space-y-3 overflow-auto">
                            {Object.entries(grouped).map(([module, rows]) => {
                                const page = Math.min(previewPages[module] ?? 1, Math.ceil(rows.length / PAGE_SIZE));
                                return (
                                    <div
                                        key={module}
                                        className="rounded-xl border border-gray-200"
                                    >
                                        <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-3 py-2">
                                            <span className="text-xs font-semibold text-gray-700">
                                                {MODULE_LABELS[module] ?? module}
                                            </span>
                                            <Badge
                                                outlined
                                                label={`${rows.filter((r) => r.status === "ready").length} ready`}
                                                variant="success"
                                            />
                                        </div>
                                        <div className="divide-y divide-gray-100">
                                            {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => (
                                                <div
                                                    key={row.index}
                                                    className="flex items-center justify-between px-3 py-2"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <span className="font-mono text-xs text-gray-900">
                                                            {row.worksheet} · Row {row.sourceRow} · {row.payload?.asset_tag || "No tag"} · {row.payload?.serial_number || "No serial"}
                                                        </span>
                                                        {row.payload && (
                                                            <span className="ml-2 text-xs text-gray-600">
                                                                {row.payload.device_type || row.payload.part_type || row.payload.peripheral_type || row.payload.name || row.payload.brand}
                                                                {" · "}{row.payload.account || "No account"} · {row.held ? "Issuance on hold" : row.payload.availability || row.payload.status}
                                                            </span>
                                                        )}
                                                        {row.warnings?.length > 0 && (
                                                            <div className="mt-0.5 text-[11px] text-amber-600">
                                                                {row.warnings.join(" ")}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-col items-end gap-1">
                                                        <Badge outlined
                                                            label={row.confirm && row.ai && !row.confirmed && row.status === "review" ? "AI suggested" : row.status}
                                                            variant={ROW_STATUS_VARIANTS[row.status] ?? "secondary"} />
                                                        {row.confirm && analysis.originalRows[row.index].status === "ready" && (
                                                            <Button disabled={!!edit} onClick={() => updateRow(row.index, { confirmed: !row.confirmed })}>
                                                                {row.confirmed ? "Undo confirmation" : "Confirm category"}
                                                            </Button>
                                                        )}
                                                        <Button variant="light" disabled={!!edit} onClick={() => {
                                                            const raw = row.raw ?? rawRows[row.index];
                                                            setEdit({ index: row.index, worksheet: row.worksheet, sourceRow: row.sourceRow,
                                                                unit: raw.unit ?? raw.device_type ?? raw.item ?? raw.asset_type ?? raw.type ?? "",
                                                                asset_tag: raw.asset_tag ?? "", serial_number: raw.serial_number ?? raw.sn ?? "" });
                                                        }}>Correct</Button>
                                                        {(row.status === "ready" || row.excluded) && (
                                                            <Button variant="light" disabled={!!edit} onClick={() => updateRow(row.index, { excluded: !row.excluded })}>
                                                                {row.excluded ? "Restore" : "Exclude"}
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                            {rows.length > PAGE_SIZE && (
                                                <Pagination
                                                    data={{ current_page: page, last_page: Math.ceil(rows.length / PAGE_SIZE) }}
                                                    onPageChange={(next) => setPreviewPages((pages) => ({ ...pages, [module]: next }))}
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex justify-between border-t border-gray-100 pt-4">
                            <Button variant="light" outlined disabled={!!edit} onClick={() => setStep(1)}>
                                <FiArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Button>
                            <Button
                                variant="success"
                                disabled={!!edit || readyCount === 0 || !siteId || siteLookup.loading || Boolean(siteLookup.error)}
                                onClick={runImport}
                            >
                                <FiCheckCircle className="mr-1.5 h-4 w-4" />
                                Import {readyCount} rows
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 4 — Import / summary */}
                {step === 3 && (
                    <div className="space-y-4">
                        {(importing || analyzing) && (
                            <div className="py-8 text-center">
                                <p className="text-sm font-medium text-gray-900">
                                    {analyzing ? "Analyzing rows…" : "Importing rows…"}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Keep this window open.
                                </p>
                                <progress className="mt-4 w-full max-w-sm accent-purple-600" aria-label="Saving inventory" />
                            </div>
                        )}

                        {!importing && !analyzing && summary && (
                            <div
                                className={`rounded-2xl border p-5 ${
                                    summary.ok
                                        ? "border-green-200 bg-green-50/60"
                                        : "border-red-200 bg-red-50/60"
                                }`}
                            >
                                <div className="flex items-start gap-3">
                                    {summary.ok ? (
                                        <FiCheckCircle className="mt-0.5 h-5 w-5 text-green-600" />
                                    ) : (
                                        <FiAlertTriangle className="mt-0.5 h-5 w-5 text-red-600" />
                                    )}
                                    <div className="flex-1">
                                        <h3
                                            className={`text-sm font-semibold ${
                                                summary.ok ? "text-green-800" : "text-red-800"
                                            }`}
                                        >
                                            {summary.ok ? "Import complete" : "Import failed"}
                                        </h3>
                                        {summary.ok ? (
                                            <div className="mt-2 space-y-1">
                                                {Object.entries(summary.modules ?? {}).map(
                                                    ([module, result]) => (
                                                        <p
                                                            key={module}
                                                            className="text-sm text-green-700"
                                                        >
                                                            <span className="font-medium">
                                                                {MODULE_LABELS[module] ?? module}:
                                                            </span>{" "}
                                                            {result.imported} imported
                                                            {result.skipped?.length
                                                                ? ` · ${result.skipped.length} skipped`
                                                                : ""}
                                                        </p>
                                                    ),
                                                )}
                                                {skippedCount > 0 && <p className="text-sm text-amber-700">{skippedCount} duplicates skipped during preview.</p>}
                                                <div className="mt-3 max-h-56 space-y-1 overflow-auto border-t border-green-200 pt-2">
                                                    {summary.rows.slice((reportPage - 1) * PAGE_SIZE, reportPage * PAGE_SIZE).map((row, index) => (
                                                        <p key={`${row.sourceRow}-${index}`} className="text-xs text-green-800">
                                                            {row.worksheet} · Row {row.sourceRow} · {MODULE_LABELS[row.category] ?? row.category}:{" "}
                                                            <span className="font-medium">{row.result}</span>
                                                            {row.reason ? ` — ${row.reason}` : ""}
                                                        </p>
                                                    ))}
                                                    {summary.rows.length > PAGE_SIZE && <Pagination
                                                        data={{ current_page: reportPage, last_page: Math.ceil(summary.rows.length / PAGE_SIZE) }}
                                                        onPageChange={setReportPage} />}
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="mt-1 text-sm text-red-700">
                                                {summary.message}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {!importing && !analyzing && (
                            <div className="flex justify-end border-t border-gray-100 pt-4">
                                <Button variant="secondary" onClick={handleClose}>
                                    Done
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}
