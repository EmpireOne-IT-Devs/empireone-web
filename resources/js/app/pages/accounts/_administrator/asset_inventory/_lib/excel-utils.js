import * as XLSX from "xlsx";

// Reads a File into a workbook. Returns { sheetNames, getRows(sheetName) }.
export async function readWorkbook(file) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", cellDates: false });

    return {
        sheetNames: workbook.SheetNames,
        getRows(sheetName) {
            const sheet = workbook.Sheets[sheetName];
            if (!sheet) return { headers: [], rows: [] };
            const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
            const headers = (grid[0] || []).map((h) => String(h ?? "").trim());
            const rows = grid
                .slice(1)
                .map((cells, index) => {
                    const row = {};
                    headers.forEach((header, i) => {
                        if (header) row[header] = cells[i];
                        else if (i === 8 && normalizeHeader(headers[7]) === "notes" && cells[i]) {
                            row.extra_notes = cells[i];
                        }
                    });
                    return { ...row, sourceRow: index + 2 };
                })
                .filter((row) =>
                    Object.entries(row).some(
                        ([key, value]) => key !== "sourceRow" && String(value ?? "").trim() !== "",
                    ),
                );
            return { headers: headers.filter(Boolean), rows };
        },
    };
}

export function inventorySheets(workbook) {
    return workbook.sheetNames.filter((name) => cleanCell(name).toLowerCase() !== "summary").map((name) => {
        const { rows } = workbook.getRows(name);
        const normalized = [];
        for (const [index, raw] of rows.entries()) {
            const row = {};
            for (const [header, cell] of Object.entries(raw)) {
                if (header === "sourceRow") continue;
                const key = cleanCell(header).toLowerCase().replace(/\s*\|\s*/g, " | ").replace(/\s+/g, "_");
                const value = cleanCell(cell);
                if (value) row[key] = value;
            }
            if (row.agents?.toLowerCase() === `${name} inventory summary`.toLowerCase()
                && cleanCell(rows[index + 1]?.Agents).toLowerCase() === "metric"
                && cleanCell(rows[index + 1]?.Item).toLowerCase() === "count") break;
            if (Object.keys(row).length) normalized.push({ ...row, worksheet: name, sourceRow: raw.sourceRow });
        }
        return { name, rows: normalized };
    }).filter(({ rows }) => rows.length);
}

// Normalizes a header for matching: lowercase, strip non-alphanumerics.
export function normalizeHeader(value) {
    return String(value ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");
}

// Picks the best-matching header for a target field from a synonym list.
export function autoMapHeader(headers, synonyms) {
    const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
    for (const synonym of synonyms) {
        const target = normalizeHeader(synonym);
        const exact = normalized.find((h) => h.norm === target);
        if (exact) return exact.raw;
    }
    for (const synonym of synonyms) {
        const target = normalizeHeader(synonym);
        const partial = normalized.find(
            (h) => h.norm.includes(target) || target.includes(h.norm),
        );
        if (partial) return partial.raw;
    }
    return "";
}

// Scores a sheet by how many target fields auto-map onto its headers.
export function scoreSheet(headers, fields) {
    return fields.reduce(
        (score, field) => score + (autoMapHeader(headers, field.synonyms) ? 1 : 0),
        0,
    );
}

// Converts an Excel serial date (or string) to YYYY-MM-DD. Returns null when empty/invalid.
export function excelDateToISO(value) {
    if (value === null || value === undefined || value === "") return null;

    // cleanCell() stringifies cells, so accept numeric strings too.
    const num = typeof value === "number" ? value : Number(String(value).trim());
    if (Number.isFinite(num) && num > 20000 && num < 80000) {
        // Excel serial date (1900 date system).
        const epoch = new Date(Date.UTC(1899, 11, 30));
        const date = new Date(epoch.getTime() + num * 86400000);
        return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

// Strips invisible characters Excel exports sometimes carry (LRM, NBSP, etc.).
export function cleanCell(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/[‎‏​﻿]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}
