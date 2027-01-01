import { createSlice } from "@reduxjs/toolkit";
import {
    delete_asset_report_thunk,
    download_asset_report_thunk,
    generate_asset_report_thunk,
    get_asset_report_rows_thunk,
    get_asset_report_summary_thunk,
    get_saved_asset_reports_thunk,
    regenerate_asset_report_thunk,
} from "./asset-report-thunk";

const emptyPreview = { columns: [], rows: [], meta: null, report: null, loading: false, error: null, requestId: null };

const initialState = {
    summary: { items: [], loaded: false, loading: false, error: null, requestId: null },
    generate: { loading: false, error: null },
    // `revision` changes whenever the saved list is out of date, so the list knows to reload.
    saved: { items: [], meta: null, loaded: false, loading: false, error: null, requestId: null, revision: 0 },
    preview: emptyPreview,
    // The saved report row an action is running on: { id, kind }.
    action: null,
};

function markGenerated(state, type, generatedAt) {
    const item = state.summary.items.find((report) => report.key === type);
    if (item) item.lastGeneratedAt = generatedAt;
}

function addLoadCases(builder, thunk, key, fulfilled) {
    builder
        .addCase(thunk.pending, (state, action) => {
            state[key].loading = true;
            state[key].error = null;
            state[key].requestId = action.meta.requestId;
        })
        .addCase(thunk.fulfilled, (state, action) => {
            if (state[key].requestId !== action.meta.requestId) return;
            state[key].loading = false;
            state[key].error = null;
            state[key].requestId = null;
            fulfilled(state[key], action.payload);
        })
        .addCase(thunk.rejected, (state, action) => {
            if (state[key].requestId !== action.meta.requestId) return;
            state[key].loading = false;
            state[key].requestId = null;
            if (!action.meta.aborted) state[key].error = action.payload || "Something went wrong.";
        });
}

function addActionCases(builder, thunk, kind) {
    builder
        .addCase(thunk.pending, (state, action) => {
            state.action = { id: action.meta.arg.id, kind };
        })
        .addCase(thunk.rejected, (state) => {
            state.action = null;
        });
}

const assetReportsSlice = createSlice({
    name: "assetReports",
    initialState,
    reducers: {
        clear_asset_report_generate_error(state) {
            state.generate.error = null;
        },
        clear_asset_report_preview(state) {
            state.preview = emptyPreview;
        },
    },
    extraReducers: (builder) => {
        addLoadCases(builder, get_asset_report_summary_thunk, "summary", (summary, payload) => {
            summary.items = payload.data;
            summary.loaded = true;
        });
        addLoadCases(builder, get_saved_asset_reports_thunk, "saved", (saved, payload) => {
            saved.items = payload.data;
            saved.meta = payload.meta ?? null;
            saved.loaded = true;
        });
        addLoadCases(builder, get_asset_report_rows_thunk, "preview", (preview, payload) => {
            preview.columns = payload.columns;
            preview.rows = payload.data.map((row) => row.cells);
            preview.meta = payload.meta ?? null;
            preview.report = payload.report ?? preview.report;
        });
        addActionCases(builder, download_asset_report_thunk, "download");
        addActionCases(builder, regenerate_asset_report_thunk, "regenerate");
        addActionCases(builder, delete_asset_report_thunk, "delete");

        builder
            .addCase(generate_asset_report_thunk.pending, (state) => {
                state.generate = { loading: true, error: null };
            })
            .addCase(generate_asset_report_thunk.fulfilled, (state, action) => {
                state.generate = { loading: false, error: null };
                markGenerated(state, action.payload.type, action.payload.generatedAt);
                state.saved.revision += 1;
            })
            .addCase(generate_asset_report_thunk.rejected, (state, action) => {
                state.generate = {
                    loading: false,
                    error: action.payload || { message: "Unable to generate the report.", errors: {} },
                };
            })
            .addCase(download_asset_report_thunk.fulfilled, (state) => {
                state.action = null;
            })
            .addCase(regenerate_asset_report_thunk.fulfilled, (state, action) => {
                const { id, type, generatedAt } = action.payload;
                state.action = null;
                markGenerated(state, type, generatedAt);
                const row = state.saved.items.find((report) => report.id === id);
                if (row) row.lastGeneratedAt = generatedAt;
                state.saved.revision += 1;
            })
            .addCase(delete_asset_report_thunk.fulfilled, (state, action) => {
                state.action = null;
                state.saved.items = state.saved.items.filter((report) => report.id !== action.payload.id);
                state.saved.revision += 1;
            });
    },
});

export const { clear_asset_report_generate_error, clear_asset_report_preview } = assetReportsSlice.actions;
export default assetReportsSlice.reducer;
