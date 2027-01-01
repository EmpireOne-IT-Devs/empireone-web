import { createAsyncThunk } from "@reduxjs/toolkit";
import {
    delete_asset_report_service,
    download_asset_report_service,
    generate_asset_report_service,
    get_asset_report_rows_service,
    get_asset_report_summary_service,
    get_saved_asset_reports_service,
    regenerate_asset_report_service,
} from "@/app/services/asset-report-service";

// Blob responses hide the JSON error body until it is read as text.
async function readErrorBody(error) {
    const data = error.response?.data;
    if (!(data instanceof Blob)) return data ?? {};
    try {
        return JSON.parse(await data.text());
    } catch {
        return {};
    }
}

async function toRejection(error, fallback) {
    const status = error.response?.status;
    const body = await readErrorBody(error);
    let message = fallback;
    if (status < 500 && typeof body.message === "string") {
        message = body.message;
    } else if (!error.response && typeof error.message === "string") {
        message = error.message;
    }

    return {
        status,
        message,
        errors: status === 422 ? body.errors ?? {} : {},
    };
}

function saveFile({ blob, contentDisposition }, fallbackName) {
    const filename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1] || fallbackName;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    return filename;
}

async function saveReportResult(result, format, fallbackReport) {
    if (format === "csv") {
        return saveFile(result, `${fallbackReport.type}-report.csv`);
    }
    if (!Array.isArray(result?.columns) || !Array.isArray(result?.data) || !result.report) {
        throw new Error("The report response is incomplete.");
    }

    const metadata = {
        ...fallbackReport,
        ...result.report,
        locationName: result.report.locationName || fallbackReport.locationName,
        format,
    };
    const { buildAssetReportFile, reportFileName } = await import("@/app/lib/asset-report-export");
    const blob = await buildAssetReportFile({ ...result, report: metadata, format });

    return saveFile(
        { blob, contentDisposition: "" },
        reportFileName(metadata.name, metadata.type, format),
    );
}

function loadError(error, signal, fallback) {
    if (signal.aborted) throw error;
    const message = error.response?.data?.message;

    return error.response?.status < 500 && typeof message === "string" ? message : fallback;
}

export const get_asset_report_summary_thunk = createAsyncThunk(
    "assetReports/summary",
    async (_, { rejectWithValue, signal }) => {
        try {
            const result = await get_asset_report_summary_service(signal);
            // A 200 that is not the summary (for example an HTML page) must not reach the cards.
            if (!Array.isArray(result?.data)) return rejectWithValue("Unable to load the reports.");

            return result;
        } catch (error) {
            return rejectWithValue(loadError(error, signal, "Unable to load the reports."));
        }
    },
);

export const generate_asset_report_thunk = createAsyncThunk(
    "assetReports/generate",
    async (payload, { rejectWithValue }) => {
        try {
            const format = payload.format || "csv";
            const { locationName, ...requestPayload } = payload;
            const result = await generate_asset_report_service({ ...requestPayload, format });
            const filename = await saveReportResult(result, format, {
                type: payload.type,
                name: payload.name,
                locationName,
            });

            return {
                type: payload.type,
                filename,
                generatedAt: result?.report?.lastGeneratedAt || new Date().toISOString(),
            };
        } catch (error) {
            return rejectWithValue(await toRejection(error, "Unable to generate the report."));
        }
    },
);

export const get_saved_asset_reports_thunk = createAsyncThunk(
    "assetReports/saved",
    async (page = 1, { rejectWithValue, signal }) => {
        try {
            const result = await get_saved_asset_reports_service({ page, per_page: 10 }, signal);
            if (!Array.isArray(result?.data)) return rejectWithValue("Unable to load saved reports.");

            return result;
        } catch (error) {
            return rejectWithValue(loadError(error, signal, "Unable to load saved reports."));
        }
    },
);

export const get_asset_report_rows_thunk = createAsyncThunk(
    "assetReports/rows",
    async ({ id, page = 1 }, { rejectWithValue, signal }) => {
        try {
            const result = await get_asset_report_rows_service(id, { page, per_page: 25 }, signal);
            if (!Array.isArray(result?.data) || !Array.isArray(result?.columns)) {
                return rejectWithValue("Unable to load this report.");
            }

            return result;
        } catch (error) {
            return rejectWithValue(loadError(error, signal, "Unable to load this report."));
        }
    },
);

export const download_asset_report_thunk = createAsyncThunk(
    "assetReports/download",
    async (report, { rejectWithValue }) => {
        try {
            const format = report.format || "csv";
            const result = await download_asset_report_service(report.id, format);
            const filename = await saveReportResult(result, format, report);

            return { id: report.id, filename };
        } catch (error) {
            return rejectWithValue(await toRejection(error, "Unable to download the report."));
        }
    },
);

export const regenerate_asset_report_thunk = createAsyncThunk(
    "assetReports/regenerate",
    async (report, { rejectWithValue }) => {
        try {
            const format = report.format || "csv";
            const result = await regenerate_asset_report_service(report.id, format);
            const filename = await saveReportResult(result, format, report);

            return {
                id: report.id,
                type: report.type,
                filename,
                generatedAt: result?.report?.lastGeneratedAt || new Date().toISOString(),
            };
        } catch (error) {
            return rejectWithValue(await toRejection(error, "Unable to regenerate the report."));
        }
    },
);

export const delete_asset_report_thunk = createAsyncThunk(
    "assetReports/delete",
    async (report, { rejectWithValue }) => {
        try {
            await delete_asset_report_service(report.id);

            return { id: report.id };
        } catch (error) {
            return rejectWithValue(await toRejection(error, "Unable to delete the report."));
        }
    },
);
