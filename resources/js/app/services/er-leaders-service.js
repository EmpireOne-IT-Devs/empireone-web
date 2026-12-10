import axios from "axios";

export async function add_leader_service(data) {
    return await axios.post(`/api/er/leaders${window.location.search}`, data);
}

export async function get_leader_service(data) {
    return (await axios.get(`/api/er/leaders${window.location.search}`, data))
        .data;
}


export async function get_all_leader_service(data) {
    return (await axios.get(`/api/er/get_all_leader`))
        .data;
}
export async function delete_leaders_service(id) {
    return await axios.delete(`/api/er/leaders/${id}`);
}

export async function get_leader_by_id_service(id) {
    return await axios.get(`/api/er/leaders/${id}`);
}

export async function add_subordinates_service(data) {
    return await axios.post("/api/er/subordinates", data);
}

export async function update_leaders_service(data) {
    return await axios.put(`/api/er/leaders/${data.user_id}`, data);
}
