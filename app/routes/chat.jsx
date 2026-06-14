import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import Sidebar from "../components/Sidebar";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";

// Disable SSR for this route entirely
export const ssr = false;

export default function Chat() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [ready, setReady] = useState(false); // ← gate everything behind this
    const bottomRef = useRef();

    useEffect(() => {
        // All localStorage access inside useEffect — never at module level
        const token = localStorage.getItem("novadesk_token");
        if (!token) {
            navigate("/");
            return;
        }
        setConversationId(uuidv4());
        setReady(true);
        loadInitialData(token);
    }, []); // ← empty deps — runs once only

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    async function loadInitialData(token) {
        try {
            const BASE = "http://localhost:9191";
            const [meRes, convRes] = await Promise.all([
                fetch(`${BASE}/v1/ai/me`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch(`${BASE}/v1/ai/conversations`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);

            if (meRes.status === 401) {
                localStorage.removeItem("novadesk_token");
                navigate("/");
                return;
            }

            const me = await meRes.json();
            const convs = convRes.ok ? await convRes.json() : [];
            setUser(me);
            setConversations(convs);
        } catch (e) {
            console.error("Failed to load initial data", e);
        }
    }

    async function handleSend(prompt) {
        const token = localStorage.getItem("novadesk_token");
        const BASE = "http://localhost:9191";

        setMessages(prev => [...prev, {
            role: "user", content: prompt, timestamp: Date.now()
        }]);
        setLoading(true);

        try {
            const res = await fetch(
                `${BASE}/v1/ai/chat?prompt=${encodeURIComponent(prompt)}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        ConversationId: conversationId,
                    },
                }
            );

            if (res.status === 401) {
                localStorage.removeItem("novadesk_token");
                navigate("/");
                return;
            }

            const data = await res.json();
            setMessages(prev => [...prev, {
                role: "bot", content: data.content, timestamp: Date.now()
            }]);

            // Refresh sidebar
            const convRes = await fetch(`${BASE}/v1/ai/conversations`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (convRes.ok) setConversations(await convRes.json());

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
        const token = localStorage.getItem("novadesk_token");
        const BASE = "http://localhost:9191";
        setConversationId(id);
        setMessages([]);
        try {
            const res = await fetch(
                `${BASE}/v1/ai/conversations/${id}/messages`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const msgs = await res.json();
                setMessages(msgs.map((content, i) => ({
                    role: i % 2 === 0 ? "user" : "bot",
                    content,
                    timestamp: Date.now(),
                })));
            }
        } catch (e) {
            console.error("Failed to load messages", e);
        }
    }

    function handleNewConversation() {
        setConversationId(uuidv4());
        setMessages([]);
    }

    function handleLogout() {
        localStorage.removeItem("novadesk_token");
        navigate("/");
    }

    // Don't render anything until client-side check is done
    if (!ready) return null;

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
                            Session: {conversationId?.slice(0, 8)}...
                        </p>
                    </div>
                    <div style={{
                        width: 8, height: 8,
                        background: "#22c55e", borderRadius: "50%",
                    }} title="Connected" />
                </div>

                {/* Messages */}
                <div style={{ flex: 1, overflowY: "auto", paddingTop: 24, paddingBottom: 8 }}>
                    {messages.length === 0 && (
                        <div style={{
                            display: "flex", flexDirection: "column",
                            alignItems: "center", justifyContent: "center",
                            height: "100%", gap: 12, color: "var(--text-muted)",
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