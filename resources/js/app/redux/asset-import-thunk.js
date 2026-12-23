import { createAsyncThunk } from "@reduxjs/toolkit";
import {
    analyze_import_service,
    commit_import_service,
} from "@/app/services/asset-import-service";

const toError = (error, fallback) => ({
    message: error.response?.data?.message || error.message || fallback,
    errors: error.response?.data?.errors || {},
});

const CHUNK_SIZE = 100;

export function reconcileImportRows(rows) {
    const seen = new Map();
    return rows.map((original) => {
        const row = { ...original, warnings: [...original.warnings] };
        if (row.status !== "ready") return row;
        if (row.excluded || (row.confirm && !row.confirmed)) {
            row.status = "review";
            row.warnings.unshift(row.excluded ? "Excluded by reviewer." : "Confirm the suggested classification.");
            return row;
        }
        const fields = ["asset_tag", "serial_number"].filter((field) => row.payload[field]);
        const key = (field) => `${row.module}:${field}:${row.payload[field].trim().toLowerCase()}`;
        for (const field of fields) {
            const first = seen.get(key(field));
            if (!first) continue;
            const differences = ["asset_tag", "serial_number", "account", "brand", "status", "condition"]
                .filter((name) => first.payload[name] !== row.payload[name]);
            const detail = differences.length ? ` Different ${differences.join(", ").replaceAll("_", " ")}.` : "";
            row.status = "skipped";
            row.warnings.unshift(`Duplicate ${field.replace("_", " ")} from ${first.worksheet ?? ""} row ${first.sourceRow}.${detail}`);
        }
        if (row.status === "ready") fields.forEach((field) => seen.set(key(field), row));
        return row;
    });
}

export const analyze_import_thunk = createAsyncThunk(
    "assetImport/analyze",
    async (input, { rejectWithValue }) => {
        const rows = Array.isArray(input) ? input : input.rows;
        // Chunk to stay under the 500-row request cap on the analyze endpoint.
        const merged = { rows: [], grouped: {}, ai_used: false };
        try {
            for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
                const chunk = rows.slice(i, i + CHUNK_SIZE);
                const result = await analyze_import_service(chunk);
                if (result.rows?.length !== chunk.length) throw new Error("Incomplete analysis. Please retry.");
                merged.rows.push(...result.rows.map((row, index) => ({ ...row, worksheet: chunk[index].worksheet })));
                merged.ai_enabled = Boolean(result.ai_enabled);
                input.onProgress?.(merged.rows.length, chunk[chunk.length - 1].worksheet);
                Object.entries(result.grouped ?? {}).forEach(([key, count]) => {
                    merged.grouped[key] = (merged.grouped[key] ?? 0) + count;
                });
                merged.ai_used = merged.ai_used || Boolean(result.ai_used);
            }
            return { ...merged, originalRows: merged.rows, rows: reconcileImportRows(merged.rows) };
        } catch (error) {
            return rejectWithValue(toError(error, "Unable to analyze the file."));
        }
    },
);

export const commit_import_thunk = createAsyncThunk(
    "assetImport/commit",
    async ({ modules, siteId }, { rejectWithValue }) => {
        // Chunk each module's rows to stay under the 500-row request cap.
        const summary = {};
        try {
            for (const [module, payload] of Object.entries(modules)) {
                const rows = payload.rows || [];
                const moduleSummary = { imported: 0, skipped: [], rows: [] };
                for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
                    const chunk = rows.slice(i, i + CHUNK_SIZE);
                    const result = await commit_import_service({
                        [module]: { rows: chunk },
                    }, siteId);
                    const mod = result.modules?.[module];
                    if (mod?.rows?.length !== chunk.length) throw new Error("Incomplete import report. Check inventory before retrying.");
                    moduleSummary.imported += mod?.imported ?? 0;
                    moduleSummary.skipped.push(...(mod?.skipped ?? []));
                    moduleSummary.rows.push(...(mod?.rows ?? []));
                }
                summary[module] = moduleSummary;
            }
            return summary;
        } catch (error) {
            return rejectWithValue(toError(error, "Import failed."));
        }
    },
);
