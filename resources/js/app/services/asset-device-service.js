import axios from "axios";

const BASE = "/api/asset_inventory/devices";

export async function search_asset_inventory_service(params, signal) {
    return (await axios.get("/api/asset_inventory/inventory-search", { params, signal })).data;
}

export async function get_asset_devices_service(params = {}) {
    return (await axios.get(BASE, { params })).data;
}

export async function create_asset_device_service(data) {
    return (await axios.post(BASE, data)).data;
}

export async function update_asset_device_service(uuid, data) {
    return (await axios.put(`${BASE}/${uuid}`, data)).data;
}

export async function delete_asset_device_service(uuid) {
    return (await axios.delete(`${BASE}/${uuid}`)).data;
}

export async function import_asset_devices_service(rows, siteId) {
    return (await axios.post(`${BASE}/import`, { rows, siteId })).data;
}

// The inventory categories share the same URL shape, so one pair of calls covers the combined list.
const INVENTORY_CATEGORIES = ["devices", "monitors", "peripherals", "parts", "other_assets", "system_units"];

function inventory_asset_url(category, uuid) {
    if (!INVENTORY_CATEGORIES.includes(category)) {
        throw new Error("Unknown inventory category.");
    }
    return `/api/asset_inventory/${category}/${encodeURIComponent(uuid)}`;
}

export async function get_inventory_asset_service(category, uuid) {
    return (await axios.get(inventory_asset_url(category, uuid))).data;
}

export async function delete_inventory_asset_service(category, uuid) {
    return (await axios.delete(inventory_asset_url(category, uuid))).data;
}
