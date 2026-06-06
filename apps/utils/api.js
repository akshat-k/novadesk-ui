const BASE = import.meta.env.VITE_API_URL;

function getToken() {
    return localStorage.getItem("novadesk_token");
}

function saveToken(token) {
    localStorage.setItem("novadesk_token", token);
}

function clearToken() {
    localStorage.removeItem("novadesk_token");
}

function isLoggedIn() {
    return !!getToken();
}

// Calls POST /v1/ai/chat
async function sendMessage(prompt, conversationId) {
    const res = await fetch(
        `${BASE}/v1/ai/chat?prompt=${encodeURIComponent(prompt)}`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${getToken()}`,
                ConversationId: conversationId,
            },
        }
    );
    if (res.status === 401) { clearToken(); window.location.href = "/"; }
    if (!res.ok) throw new Error("Chat failed");
    return res.json(); // { conversationId, content }
}

// Calls GET /v1/ai/conversations
async function getConversations() {
    const res = await fetch(`${BASE}/v1/ai/conversations`, {
        headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (res.status === 401) { clearToken(); window.location.href = "/"; }
    if (!res.ok) throw new Error("Failed to load conversations");
    return res.json();
}

// Calls GET /v1/ai/conversations/{id}/messages
async function getMessages(conversationId) {
    const res = await fetch(
        `${BASE}/v1/ai/conversations/${conversationId}/messages`,
        { headers: { Authorization: `Bearer ${getToken()}` } }
    );
    if (!res.ok) throw new Error("Failed to load messages");
    return res.json();
}

// Calls GET /v1/ai/me
async function getMe() {
    const res = await fetch(`${BASE}/v1/ai/me`, {
        headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) throw new Error("Failed to get user info");
    return res.json();
}

export { getToken, saveToken, clearToken, isLoggedIn, sendMessage, getConversations, getMessages, getMe };