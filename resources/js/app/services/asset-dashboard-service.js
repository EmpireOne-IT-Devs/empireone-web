import axios from "axios";

export async function get_asset_dashboard_service(params, signal) {
    return (await axios.get("/api/asset_inventory/dashboard", { params, signal })).data;
}
