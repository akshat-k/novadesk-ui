import { useState, useEffect, useRef } from "react";
import { useNavigate } from "@remix-run/react";
import { v4 as uuidv4 } from "uuid";
import {
    isLoggedIn, sendMessage, getConversations,
    getMessages, getMe, clearToken
} from "../utils/api";
import Sidebar from "../components/Sidebar";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";

export default function Chat() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(() => uuidv4());
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef();

    // Redirect if not logged in
    useEffect(() => {
        if (!isLoggedIn()) { navigate("/"); return; }
        loadInitialData();
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    async function loadInitialData() {
        try {
            const [me, convs] = await Promise.all([getMe(), getConversations()]);
            setUser(me);
            setConversations(convs);
        } catch (e) {
            console.error("Failed to load initial data", e);
        }
    }

    async function handleSend(prompt) {
        setMessages(prev => [...prev, {
            role: "user", content: prompt, timestamp: Date.now()
        }]);
        setLoading(true);
        try {
            const res = await sendMessage(prompt, conversationId);
            setMessages(prev => [...prev, {
                role: "bot", content: res.content, timestamp: Date.now()
            }]);
            // Refresh sidebar after each message
            const convs = await getConversations();
            setConversations(convs);
        } catch (e) {
            setMessages(prev => [...prev, {
                role: "bot",
                content: "Something went wrong. Please try again.",
                timestamp: Date.now()
            }]);
        } finally {
            setLoading(false);
        }
    }

    async function handleSelectConversation(id) {
        setConversationId(id);
        setMessages([]);
        try {
            const msgs = await getMessages(id);
            // Backend returns raw content strings — wrap them
            setMessages(msgs.map((content, i) => ({
                role: i % 2 === 0 ? "user" : "bot",
                content,
                timestamp: Date.now(),
            })));
        } catch (e) {
            console.error("Failed to load messages", e);
        }
    }

    function handleNewConversation() {
        setConversationId(uuidv4());
        setMessages([]);
    }

    function handleLogout() {
        clearToken();
        navigate("/");
    }

    return (
        <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
            <Sidebar
                conversations={conversations}
                activeId={conversationId}
                onSelect={handleSelectConversation}
                onNew={handleNewConversation}
                onLogout={handleLogout}
                user={user}
            />

            <div style={{
                flex: 1, display: "flex",
                flexDirection: "column", overflow: "hidden",
                background: "var(--bg-primary)",
            }}>
                {/* Top Bar */}
                <div style={{
                    padding: "14px 24px",
                    borderBottom: "1px solid var(--border)",
                    display: "flex", alignItems: "center",
                    justifyContent: "space-between",
                    background: "var(--bg-secondary)",
                }}>
                    <div>
                        <p style={{ fontWeight: 600, fontSize: 14 }}>NovaDesk Assistant</p>
                        <p style={{ color: "var(--text-muted)", fontSize: 11 }}>
                            Session: {conversationId.slice(0, 8)}...
                        </p>
                    </div>
                    <div style={{
                        width: 8, height: 8,
                        background: "#22c55e", borderRadius: "50%",
                    }} title="Connected" />
                </div>

                {/* Messages */}
                <div style={{ flex: 1, overflowY: "auto", paddingTop: 24 }}>
                    {messages.length === 0 && (
                        <div style={{
                            display: "flex", flexDirection: "column",
                            alignItems: "center", justifyContent: "center",
                            height: "100%", gap: 12,
                            color: "var(--text-muted)",
                        }}>
                            <div style={{ fontSize: 48 }}>🎫</div>
                            <p style={{ fontSize: 18, fontWeight: 600, color: "var(--text-secondary)" }}>
                                How can I help you today?
                            </p>
                            <p style={{ fontSize: 13 }}>
                                Describe your IT issue and I'll take care of the rest.
                            </p>
                        </div>
                    )}

                    {messages.map((msg, i) => (
                        <ChatMessage key={i} message={msg} />
                    ))}

                    {loading && (
                        <div style={{
                            display: "flex", alignItems: "center",
                            gap: 10, padding: "0 16px", marginBottom: 16,
                        }}>
                            <div style={{
                                width: 32, height: 32,
                                background: "var(--accent)", borderRadius: 8,
                                display: "flex", alignItems: "center",
                                justifyContent: "center", fontSize: 16,
                            }}>🎫</div>
                            <div style={{
                                display: "flex", gap: 4,
                                background: "var(--bot-bubble)",
                                border: "1px solid var(--border)",
                                borderRadius: "18px 18px 18px 4px",
                                padding: "12px 16px",
                            }}>
                                {[0, 1, 2].map(i => (
                                    <div key={i} style={{
                                        width: 7, height: 7,
                                        background: "var(--text-muted)",
                                        borderRadius: "50%",
                                        animation: `bounce 1.2s ${i * 0.2}s infinite`,
                                    }} />
                                ))}
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                <ChatInput onSend={handleSend} loading={loading} />
            </div>

            <style>{`
                @keyframes bounce {
                    0%, 60%, 100% { transform: translateY(0); }
                    30% { transform: translateY(-6px); }
                }
            `}</style>
        </div>
    );
}