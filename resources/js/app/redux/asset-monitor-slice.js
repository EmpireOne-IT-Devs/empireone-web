import { createSlice } from "@reduxjs/toolkit";
import {
    create_asset_monitors_thunk,
    delete_asset_monitors_thunk,
    get_asset_monitors_thunk,
    update_asset_monitors_thunk,
} from "./asset-monitor-thunk";

const initialState = {
    items: [],
    meta: null,
    stats: null,
    requestId: null,
    loading: false,
    saving: false,
    errors: {},
    error: null,
};

const assetMonitorsSlice = createSlice({
    name: "assetMonitors",
    initialState,
    reducers: {
        clearErrors(state) {
            state.errors = {};
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(get_asset_monitors_thunk.pending, (state, action) => {
                state.requestId = action.meta.requestId;
                state.loading = true;
                state.error = null;
            })
            .addCase(get_asset_monitors_thunk.fulfilled, (state, action) => {
                if (state.requestId !== action.meta.requestId) return;
                state.stats = action.payload.stats ?? null;
                state.loading = false;
                state.items = action.payload.data ?? [];
                state.meta = action.payload.meta ?? null;
            })
            .addCase(get_asset_monitors_thunk.rejected, (state, action) => {
                if (state.requestId !== action.meta.requestId) return;
                state.stats = null;
                state.loading = false;
                state.error = action.payload?.message || null;
            })
            .addCase(create_asset_monitors_thunk.pending, (state) => {
                state.saving = true;
                state.errors = {};
            })
            .addCase(create_asset_monitors_thunk.fulfilled, (state) => {
                state.saving = false;
            })
            .addCase(create_asset_monitors_thunk.rejected, (state, action) => {
                state.saving = false;
                state.errors = action.payload?.errors || {};
                state.error = action.payload?.message || null;
            })
            .addCase(update_asset_monitors_thunk.pending, (state) => {
                state.saving = true;
                state.errors = {};
            })
            .addCase(update_asset_monitors_thunk.fulfilled, (state) => {
                state.saving = false;
            })
            .addCase(update_asset_monitors_thunk.rejected, (state, action) => {
                state.saving = false;
                state.errors = action.payload?.errors || {};
                state.error = action.payload?.message || null;
            })
            .addCase(delete_asset_monitors_thunk.fulfilled, (state, action) => {
                state.items = state.items.filter((d) => d.id !== action.payload);
            });
    },
});

export const { clearErrors } = assetMonitorsSlice.actions;
export default assetMonitorsSlice.reducer;