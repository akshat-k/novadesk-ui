export default function ChatMessage({ message }) {
    const isUser = message.role === "user";

    return (
        <div style={{
            display: "flex",
            justifyContent: isUser ? "flex-end" : "flex-start",
            marginBottom: 16,
            padding: "0 16px",
        }}>
            {!isUser && (
                <div style={{
                    width: 32,
                    height: 32,
                    background: "var(--accent)",
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 16,
                    flexShrink: 0,
                    marginRight: 10,
                    marginTop: 4,
                }}>🎫</div>
            )}

            <div style={{
                maxWidth: "70%",
                background: isUser ? "var(--user-bubble)" : "var(--bot-bubble)",
                border: isUser ? "none" : "1px solid var(--border)",
                borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                padding: "12px 16px",
                fontSize: 14,
                lineHeight: 1.6,
                color: "var(--text-primary)",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
            }}>
                {message.content}

                <div style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginTop: 6,
                    textAlign: isUser ? "right" : "left",
                }}>
                    {new Date(message.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                    })}
                </div>
            </div>
        </div>
    );
}