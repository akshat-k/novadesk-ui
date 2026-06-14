// app/components/Sidebar.jsx
import { useState } from "react";

export default function Sidebar({ conversations, activeId, onSelect, onNew, onLogout, user }) {
    const [collapsed, setCollapsed] = useState(false);

    return (
        <div style={{
            width: collapsed ? 0 : 260,
            minWidth: collapsed ? 0 : 260,
            background: "var(--bg-secondary)",
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            transition: "width 0.2s, min-width 0.2s",
        }}>
            {/* Header */}
            <div style={{
                padding: "16px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
            }}>
                <span style={{ fontWeight: 700, fontSize: 16 }}>🎫 NovaDesk</span>
                <button onClick={() => setCollapsed(c => !c)} style={{
                    background: "none", border: "none",
                    color: "var(--text-secondary)", cursor: "pointer", fontSize: 18,
                }}>☰</button>
            </div>

            {/* New Chat */}
            <div style={{ padding: "12px 16px" }}>
                <button onClick={onNew} style={{
                    width: "100%",
                    background: "var(--accent)",
                    border: "none",
                    borderRadius: 8,
                    color: "white",
                    padding: "10px 14px",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 600,
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                }}>
                    <span>+</span> New Conversation
                </button>
            </div>

            {/* Conversation List */}
            <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }}>
                {conversations.length === 0 && (
                    <p style={{
                        color: "var(--text-muted)",
                        fontSize: 12,
                        textAlign: "center",
                        padding: 16,
                    }}>No conversations yet</p>
                )}
                {conversations.map(conv => (
                    <button
                        key={conv.id}
                        onClick={() => onSelect(conv.id)}
                        style={{
                            width: "100%",
                            background: activeId === conv.id ? "var(--bg-tertiary)" : "none",
                            border: "none",
                            borderRadius: 8,
                            color: activeId === conv.id ? "var(--text-primary)" : "var(--text-secondary)",
                            padding: "10px 12px",
                            cursor: "pointer",
                            fontSize: 13,
                            textAlign: "left",
                            marginBottom: 2,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                        }}
                    >
                        💬 Conversation {conv.id.slice(0, 8)}...
                    </button>
                ))}
            </div>

            {/* User Info + Logout */}
            <div style={{
                padding: "12px 16px",
                borderTop: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                gap: 10,
            }}>
                <img
                    src={user?.picture}
                    alt={user?.name}
                    width={32} height={32}
                    style={{ borderRadius: "50%", flexShrink: 0 }}
                />
                <div style={{ overflow: "hidden" }}>
                    <p style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {user?.name}
                    </p>
                    <p style={{ fontSize: 11, color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {user?.email}
                    </p>
                </div>

                {/* ← replaced <a href> with button calling onLogout */}
                <button
                    onClick={onLogout}
                    title="Logout"
                    style={{
                        marginLeft: "auto",
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: 18,
                        cursor: "pointer",
                        flexShrink: 0,
                        padding: 4,
                        borderRadius: 4,
                    }}
                >⏻</button>
            </div>
        </div>
    );
}