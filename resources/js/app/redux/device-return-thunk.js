import { createAsyncThunk } from "@reduxjs/toolkit";
import {
    inspect_device_return_service,
    list_device_returns_service,
    record_device_return_service,
    search_issued_device_returns_service,
} from "@/app/services/device-return-service";

function device_return_thunk(name, service, fallback) {
    return createAsyncThunk(
        `assetDeviceReturns/${name}`,
        async (input, { rejectWithValue, signal }) => {
            try {
                return await service(input, signal);
            } catch (error) {
                const status = error.response?.status;
                const data = error.response?.data;
                return rejectWithValue({
                    status,
                    message: typeof data?.message === "string" ? data.message : fallback,
                    errors: status === 422 ? data?.errors ?? {} : {},
                });
            }
        },
    );
}

export const list_device_returns_thunk = device_return_thunk(
    "list",
    list_device_returns_service,
    "Unable to load device returns.",
);

export const search_issued_device_returns_thunk = device_return_thunk(
    "searchIssued",
    search_issued_device_returns_service,
    "Unable to search issued assets.",
);

export const record_device_return_thunk = device_return_thunk(
    "record",
    record_device_return_service,
    "Unable to record this device return.",
);

export const inspect_device_return_thunk = device_return_thunk(
    "inspect",
    inspect_device_return_service,
    "Unable to complete this inspection.",
);
