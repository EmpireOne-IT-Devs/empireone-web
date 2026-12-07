export async function ask_ai_service(data) {
    return await axios.post("/api/get_ai_cocd",data);
}


export async function ai_ticket_service(data) {
    return await axios.post("/api/ai/ai_ticket",data);
}


export async function ai_ticket_message_service(data) {
    return await axios.post("/api/ai/ai_ticket_message",data);
}

export async function get_ai_ticket_service(id) {
    return await axios.get(`/api/ai/ai_ticket/${id}`);
}

export async function get_ai_ticket_close_service(data) {
    return await axios.post(`/api/ai/ai_ticket_close`,data);
}