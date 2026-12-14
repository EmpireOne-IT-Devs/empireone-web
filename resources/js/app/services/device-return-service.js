import axios from "axios";

const BASE = "/api/asset_inventory/device_returns";

export async function list_device_returns_service(params, signal) {
    return (await axios.get(BASE, { params, signal })).data;
}

export async function search_issued_device_returns_service(params, signal) {
    return (await axios.get(`${BASE}/issued`, { params, signal })).data;
}

export async function record_device_return_service(values) {
    return (await axios.post(BASE, values)).data;
}

export async function inspect_device_return_service({ uuid, ...values }) {
    return (await axios.post(`${BASE}/${encodeURIComponent(uuid)}/inspect`, values)).data;
}
