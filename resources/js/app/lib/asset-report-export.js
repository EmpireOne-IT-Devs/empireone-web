import React from "react";

const numericColumns = new Set(["Price", "Unit Price", "Quantity", "Low Stock Threshold"]);

export async function buildAssetReportFile({ columns, data, report, format }) {
    if (!Array.isArray(columns) || !Array.isArray(data)) {
        throw new Error("The report data is incomplete.");
    }

    if (format === "xlsx") {
        const XLSX = await import("xlsx");
        const rows = data.map(({ cells }) => columns.map((column, index) => {
            const value = cells[index] ?? "";
            if (numericColumns.has(column) && value !== "") {
                const numericValue = Number(value);
                if (Number.isFinite(numericValue)) return numericValue;
            }
            return String(value);
        }));
        const worksheet = XLSX.utils.aoa_to_sheet([columns, ...rows]);
        const sampleRows = rows.slice(0, 200);
        worksheet["!cols"] = columns.map((heading, index) => ({
            wch: Math.min(36, Math.max(
                12,
                heading.length,
                ...sampleRows.map((row) => String(row[index] ?? "").length),
            )),
        }));
        if (worksheet["!ref"]) worksheet["!autofilter"] = { ref: worksheet["!ref"] };

        const workbook = XLSX.utils.book_new();
        const sheetName = String(report.typeLabel || "Report")
            .replace(/[\[\]:*?/\\]/g, " ")
            .slice(0, 31);
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName || "Report");
        const content = XLSX.write(workbook, { bookType: "xlsx", type: "array" });

        return new Blob([content], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
    }

    if (format === "pdf") {
        const [{ pdf }, { default: AssetReportPDF }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/app/pages/accounts/_administrator/asset_inventory/report/sections/asset-report-pdf.jsx"),
        ]);

        return pdf(React.createElement(AssetReportPDF, { columns, data, report })).toBlob();
    }

    throw new Error("Unsupported report format.");
}

export function reportFileName(name, type, format) {
    const extension = format === "xlsx" ? "xlsx" : format;
    const safeName = String(name || `${type}-report`)
        .normalize("NFKD")
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^[.-]+|[.-]+$/g, "")
        .slice(0, 120);

    return `${safeName || "asset-report"}.${extension}`;
}
