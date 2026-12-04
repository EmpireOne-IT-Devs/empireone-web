import { createAsyncThunk } from "@reduxjs/toolkit";
import { get_asset_dashboard_service } from "@/app/services/asset-dashboard-service";

export const get_asset_dashboard_thunk = createAsyncThunk(
    "assetDashboard/get",
    async (params, { rejectWithValue, signal }) => {
        try {
            return await get_asset_dashboard_service(params, signal);
        } catch (error) {
            if (signal.aborted) throw error;
            return rejectWithValue(error.response?.data?.message || "Unable to load the dashboard.");
        }
    },
);
