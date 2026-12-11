import { createSlice } from "@reduxjs/toolkit";
import {
    inspect_device_return_thunk,
    list_device_returns_thunk,
    record_device_return_thunk,
    search_issued_device_returns_thunk,
} from "./device-return-thunk";

const initialState = {
    list: { items: [], meta: null, loading: true, error: null, requestId: null },
    issued: { items: [], meta: null, loading: false, error: null, requestId: null },
    recording: { loading: false, error: null },
    inspection: { loading: false, error: null },
};

const deviceReturnsSlice = createSlice({
    name: "assetDeviceReturns",
    initialState,
    reducers: {
        clear_issued_device_return_search(state) {
            state.issued = { items: [], meta: null, loading: false, error: null, requestId: null };
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(list_device_returns_thunk.pending, (state, { meta }) => {
                Object.assign(state.list, {
                    loading: true,
                    error: null,
                    requestId: meta.requestId,
                });
            })
            .addCase(list_device_returns_thunk.fulfilled, (state, { meta, payload }) => {
                if (state.list.requestId !== meta.requestId) return;
                Object.assign(state.list, {
                    items: payload.data ?? [],
                    meta: payload.meta ?? null,
                    loading: false,
                    error: null,
                    requestId: null,
                });
            })
            .addCase(list_device_returns_thunk.rejected, (state, { meta, payload }) => {
                if (state.list.requestId !== meta.requestId) return;
                Object.assign(state.list, {
                    loading: false,
                    error: meta.aborted ? null : payload ?? { message: "Unable to load device returns." },
                    requestId: null,
                });
            })
            .addCase(search_issued_device_returns_thunk.pending, (state, { meta }) => {
                Object.assign(state.issued, {
                    loading: true,
                    error: null,
                    requestId: meta.requestId,
                });
            })
            .addCase(search_issued_device_returns_thunk.fulfilled, (state, { meta, payload }) => {
                if (state.issued.requestId !== meta.requestId) return;
                Object.assign(state.issued, {
                    items: payload.data ?? [],
                    meta: payload.meta ?? null,
                    loading: false,
                    error: null,
                    requestId: null,
                });
            })
            .addCase(search_issued_device_returns_thunk.rejected, (state, { meta, payload }) => {
                if (state.issued.requestId !== meta.requestId) return;
                Object.assign(state.issued, {
                    items: [],
                    meta: null,
                    loading: false,
                    error: meta.aborted ? null : payload ?? { message: "Unable to search issued assets." },
                    requestId: null,
                });
            })
            .addCase(record_device_return_thunk.pending, (state) => {
                state.recording = { loading: true, error: null };
            })
            .addCase(record_device_return_thunk.fulfilled, (state) => {
                state.recording = { loading: false, error: null };
            })
            .addCase(record_device_return_thunk.rejected, (state, { meta, payload }) => {
                if (meta.aborted) return;
                state.recording = {
                    loading: false,
                    error: payload ?? { message: "Unable to record this device return." },
                };
            })
            .addCase(inspect_device_return_thunk.pending, (state) => {
                state.inspection = { loading: true, error: null };
            })
            .addCase(inspect_device_return_thunk.fulfilled, (state) => {
                state.inspection = { loading: false, error: null };
            })
            .addCase(inspect_device_return_thunk.rejected, (state, { meta, payload }) => {
                if (meta.aborted) return;
                state.inspection = {
                    loading: false,
                    error: payload ?? { message: "Unable to complete this inspection." },
                };
            });
    },
});

export const { clear_issued_device_return_search } = deviceReturnsSlice.actions;
export default deviceReturnsSlice.reducer;
