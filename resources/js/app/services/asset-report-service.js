import axios from "axios";

const BASE = "/api/asset_inventory/reports";

function fileResponse(response) {
    return {
        blob: response.data,
        contentDisposition: response.headers?.["content-disposition"] ?? "",
    };
}

export async function get_asset_report_summary_service(signal) {
    return (await axios.get(`${BASE}/summary`, { signal })).data;
}

export async function generate_asset_report_service(payload) {
    const response = await axios.post(BASE, payload, {
        responseType: payload.format === "csv" ? "blob" : "json",
    });
    return payload.format === "csv" ? fileResponse(response) : response.data;
}

export async function get_saved_asset_reports_service(params, signal) {
    return (await axios.get(BASE, { params, signal })).data;
}

export async function get_asset_report_rows_service(id, params, signal) {
    return (await axios.get(`${BASE}/${id}/rows`, { params, signal })).data;
}

export async function download_asset_report_service(id, format) {
    const response = await axios.get(`${BASE}/${id}/download`, {
        params: { format },
        responseType: format === "csv" ? "blob" : "json",
    });
    return format === "csv" ? fileResponse(response) : response.data;
}

export async function regenerate_asset_report_service(id, format) {
    const response = await axios.post(`${BASE}/${id}/regenerate`, null, {
        responseType: format === "csv" ? "blob" : "json",
    });
    return format === "csv" ? fileResponse(response) : response.data;
}

export async function delete_asset_report_service(id) {
    return (await axios.delete(`${BASE}/${id}`)).data;
}
