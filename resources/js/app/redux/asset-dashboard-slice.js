import { createSlice } from "@reduxjs/toolkit";
import { get_asset_dashboard_thunk } from "./asset-dashboard-thunk";

const initialState = { data: null, loading: false, error: null, requestId: null };

const assetDashboardSlice = createSlice({
    name: "assetDashboard",
    initialState,
    reducers: {
        resetDashboard: () => initialState,
    },
    extraReducers: (builder) => {
        builder
            .addCase(get_asset_dashboard_thunk.pending, (state, action) => {
                state.loading = true;
                state.error = null;
                state.requestId = action.meta.requestId;
            })
            .addCase(get_asset_dashboard_thunk.fulfilled, (state, action) => {
                if (state.requestId !== action.meta.requestId) return;
                state.loading = false;
                state.requestId = null;
                state.data = action.payload.data;
            })
            .addCase(get_asset_dashboard_thunk.rejected, (state, action) => {
                if (state.requestId !== action.meta.requestId) return;
                state.loading = false;
                state.requestId = null;
                if (!action.meta.aborted) state.error = action.payload || "Unable to load the dashboard.";
            });
    },
});

export const { resetDashboard } = assetDashboardSlice.actions;
export default assetDashboardSlice.reducer;
