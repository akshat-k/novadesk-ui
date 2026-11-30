import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { API_BASE_URL } from "../utils/api";
import BrandMark from "../components/BrandMark";
import SideBar from "../components/SideBar";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";

export const ssr = false;

const QUICK_STARTS = [
    "I can’t connect to the VPN",
    "My laptop is running slowly",
    "I need help with my account",
];

function titleFromMessage(message) {
    const title = message.trim().replace(/\s+/g, " ");
    return title.length > 42 ? `${title.slice(0, 39).trimEnd()}…` : title;
}

function readableError(error, fallback) {
    if (error instanceof TypeError) {
        return "Couldn’t reach NovaDesk. Check your connection or API configuration, then try again.";
    }
    return error instanceof Error ? error.message : fallback;
}

function normalizeMessages(messages) {
    if (!Array.isArray(messages)) {
        throw new Error("The conversation history had an unexpected format.");
    }

    return messages.map((message, index) => {
        const content = typeof message === "string" ? message : message?.content;
        if (typeof content !== "string") {
            throw new Error("A message in this conversation could not be displayed.");
        }

        const providedRole = typeof message === "object" ? message.role : null;
        const role = providedRole === "assistant" || providedRole === "bot"
            ? "bot"
            : providedRole === "user"
                ? "user"
                : index % 2 === 0 ? "user" : "bot";

        return {
            role,
            content,
            timestamp: typeof message === "object"
                ? message.timestamp || message.createdAt || null
                : null,
        };
    });
}

export default function Chat() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [conversations, setConversations] = useState([]);
    const [conversationTitles, setConversationTitles] = useState({});
    const [conversationActivity, setConversationActivity] = useState({});
    const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [historyLoadFailed, setHistoryLoadFailed] = useState(false);
    const [ready, setReady] = useState(false);
    const [connectionState, setConnectionState] = useState("checking");
    const [workspaceError, setWorkspaceError] = useState("");
    const [historyError, setHistoryError] = useState("");
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        const token = localStorage.getItem("novadesk_token");
        if (!token) {
            navigate("/");
            return;
        }
        setConversationId(uuidv4());
        setReady(true);
        loadInitialData(token);
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, loading]);

    function signOut() {
        localStorage.removeItem("novadesk_token");
        window.sessionStorage.removeItem("novadesk_rag_history");
        navigate("/");
    }

    async function loadInitialData(token = localStorage.getItem("novadesk_token")) {
        if (!token) {
            signOut();
            return;
        }

        setWorkspaceError("");
        setConnectionState("checking");
        try {
            const [meRes, convRes] = await Promise.all([
                fetch(`${API_BASE_URL}/v1/ai/me`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch(`${API_BASE_URL}/v1/ai/conversations`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ]);

            if (meRes.status === 401 || convRes.status === 401) {
                signOut();
                return;
            }
            if (!meRes.ok) throw new Error(`Account details could not be loaded (HTTP ${meRes.status}).`);
            if (!convRes.ok) throw new Error(`Recent conversations could not be loaded (HTTP ${convRes.status}).`);

            const [profile, recentConversations] = await Promise.all([meRes.json(), convRes.json()]);
            if (!Array.isArray(recentConversations)) {
                throw new Error("Recent conversations had an unexpected format.");
            }
            setUser(profile);
            setConversations(recentConversations);
            setConnectionState("ready");
        } catch (error) {
            console.error("Failed to load support workspace", error);
            setConnectionState("offline");
            setWorkspaceError(readableError(
                error,
                "Could not connect to support. Check your connection and try again."
            ));
        }
    }

    async function refreshConversations(token) {
        const response = await fetch(`${API_BASE_URL}/v1/ai/conversations`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401) {
            signOut();
            return;
        }
        if (!response.ok) {
            throw new Error(`Recent conversations could not be refreshed (HTTP ${response.status}).`);
        }
        const recentConversations = await response.json();
        if (!Array.isArray(recentConversations)) {
            throw new Error("Recent conversations had an unexpected format.");
        }
        setConversations(recentConversations);
    }

    async function handleSend(prompt, isRetry = false) {
        const token = localStorage.getItem("novadesk_token");
        if (!token) {
            signOut();
            return;
        }

        const requestId = conversationId || uuidv4();
        setConversationId(requestId);
        setHistoryError("");
        setWorkspaceError("");
        setConnectionState("checking");
        if (!isRetry) {
            setMessages(previous => [...previous, {
                role: "user",
                content: prompt,
                timestamp: Date.now(),
            }]);
            setConversationTitles(previous => ({
                ...previous,
                [requestId]: previous[requestId] || titleFromMessage(prompt),
            }));
        } else {
            setMessages(previous => previous.filter(message => message.role !== "error"));
        }
        setConversationActivity(previous => ({ ...previous, [requestId]: Date.now() }));
        setLoading(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/v1/ai/chat?prompt=${encodeURIComponent(prompt)}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        ConversationId: requestId,
                    },
                }
            );
            if (response.status === 401) {
                signOut();
                return;
            }
            if (!response.ok) {
                throw new Error(`NovaDesk couldn’t respond (HTTP ${response.status}). Try again in a moment.`);
            }

            const result = await response.json();
            if (typeof result.content !== "string") {
                throw new Error("NovaDesk returned a reply that could not be displayed.");
            }
            setMessages(previous => [...previous, {
                role: "bot",
                content: result.content,
                timestamp: Date.now(),
            }]);
            setConnectionState("ready");

            try {
                await refreshConversations(token);
            } catch (error) {
                console.error("Failed to refresh support conversations", error);
                setHistoryError("Your reply arrived, but the recent-conversation list could not be refreshed.");
            }
        } catch (error) {
            console.error("Failed to send support message", error);
            setConnectionState("offline");
            setMessages(previous => [...previous, {
                role: "error",
                content: readableError(
                    error,
                    "Couldn’t reach NovaDesk. Check your connection and try again."
                ),
                retryPrompt: prompt,
            }]);
        } finally {
            setLoading(false);
        }
    }

    async function handleSelectConversation(id) {
        const token = localStorage.getItem("novadesk_token");
        if (!token) {
            signOut();
            return;
        }
        setConversationId(id);
        setMessages([]);
        setHistoryError("");
        setHistoryLoadFailed(false);
        setLoadingHistory(true);
        setSidebarOpen(false);

        try {
            const response = await fetch(
                `${API_BASE_URL}/v1/ai/conversations/${encodeURIComponent(id)}/messages`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (response.status === 401) {
                signOut();
                return;
            }
            if (!response.ok) {
                throw new Error(`This conversation could not be loaded (HTTP ${response.status}).`);
            }

            const history = normalizeMessages(await response.json());
            setMessages(history);
            setHistoryLoadFailed(false);
            const firstUserMessage = history.find(message => message.role === "user")?.content;
            if (firstUserMessage) {
                setConversationTitles(previous => ({
                    ...previous,
                    [id]: previous[id] || titleFromMessage(firstUserMessage),
                }));
            }
            setConnectionState("ready");
        } catch (error) {
            console.error("Failed to load conversation", error);
            setConnectionState("offline");
            setHistoryLoadFailed(true);
            setHistoryError(readableError(error, "This conversation could not be loaded. Try again."));
        } finally {
            setLoadingHistory(false);
        }
    }

    function handleNewConversation() {
        setConversationId(uuidv4());
        setMessages([]);
        setHistoryError("");
        setHistoryLoadFailed(false);
        setWorkspaceError("");
        setSidebarOpen(false);
    }

    if (!ready) {
        return <div className="loading-screen"><span><BrandMark />Preparing your support space…</span></div>;
    }

    const currentConversation = conversations.find(conversation => conversation.id === conversationId);
    const currentTitle = conversationTitles[conversationId]
        || currentConversation?.title
        || currentConversation?.subject
        || "New support request";
    const isOffline = connectionState === "offline";

    return (
        <main className="app-shell">
            <SideBar
                conversations={conversations}
                activeId={conversationId}
                conversationTitles={conversationTitles}
                conversationActivity={conversationActivity}
                onSelect={handleSelectConversation}
                onNew={handleNewConversation}
                onLogout={signOut}
                user={user}
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <section className="chat-main" aria-label="NovaDesk support chat">
                <header className="chat-topbar">
                    <div className="chat-heading">
                        <button
                            className="icon-button mobile-menu-button"
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="Open recent conversations"
                            aria-expanded={sidebarOpen}
                        >
                            <span aria-hidden="true">☰</span>
                        </button>
                        <div className="chat-heading-copy">
                            <p className="chat-heading-title">{currentTitle}</p>
                            <p className="chat-heading-subtitle">NovaDesk IT support</p>
                        </div>
                    </div>
                    <span className={`connection-pill${isOffline ? " is-offline" : ""}`} role="status">
                        <span />
                        {connectionState === "checking" ? "Connecting" : isOffline ? "Unavailable" : "Assistant ready"}
                    </span>
                </header>

                {workspaceError && (
                    <div className="load-error" role="alert">
                        <span>{workspaceError}</span>
                        <button type="button" onClick={() => loadInitialData()}>Retry</button>
                    </div>
                )}
                {historyError && (
                    <div className="load-error" role="alert">
                        <span>{historyError}</span>
                        {currentConversation && (
                            <button type="button" onClick={() => handleSelectConversation(conversationId)}>Retry</button>
                        )}
                    </div>
                )}

                <div className="chat-scroll" aria-live="polite">
                    <div className="chat-content">
                        {loadingHistory ? (
                            <div className="chat-empty" role="status">
                                <BrandMark className="empty-mark" />
                                <h1>Opening your conversation</h1>
                                <p>Loading the context so you can pick up where you left off.</p>
                            </div>
                        ) : historyLoadFailed ? (
                            <div className="chat-empty" role="alert">
                                <BrandMark className="empty-mark" />
                                <h1>We couldn’t open this conversation.</h1>
                                <p>Retry the request above, or choose another conversation from your recent list.</p>
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="chat-empty">
                                <BrandMark className="empty-mark" />
                                <h1>What can we help you with?</h1>
                                <p>Tell us what’s going on. A short description is enough to get started.</p>
                                <div className="suggestion-list" aria-label="Common support requests">
                                    {QUICK_STARTS.map(prompt => (
                                        <button
                                            className="suggestion-button"
                                            type="button"
                                            key={prompt}
                                            onClick={() => handleSend(prompt)}
                                        >
                                            {prompt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            messages.map((message, index) => (
                                <ChatMessage
                                    key={`${conversationId}-${index}`}
                                    message={message}
                                    onRetry={prompt => handleSend(prompt, true)}
                                />
                            ))
                        )}
                        {loading && (
                            <div className="typing-row" role="status" aria-label="NovaDesk is preparing a response">
                                <span className="message-avatar"><BrandMark /></span>
                                <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span>
                                <span>NovaDesk is thinking</span>
                            </div>
                        )}
                        <div ref={bottomRef} />
                    </div>
                </div>

                <ChatInput onSend={handleSend} loading={loading || loadingHistory || historyLoadFailed} />
            </section>
        </main>
    );
}
