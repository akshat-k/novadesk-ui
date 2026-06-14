// app/components/ChatInput.jsx
import { useRef } from "react";

export default function ChatInput({ onSend, loading }) {
    const ref = useRef();

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
        }
    };

    const submit = () => {
        const value = ref.current?.value?.trim();
        if (!value || loading) return;
        onSend(value);
        ref.current.value = "";
        ref.current.style.height = "auto";
    };

    const handleInput = () => {
        ref.current.style.height = "auto";
        ref.current.style.height = Math.min(ref.current.scrollHeight, 160) + "px";
    };

    return (
        <div style={{
            padding: "16px 24px 24px",
            background: "var(--bg-primary)",
            borderTop: "1px solid var(--border)",
        }}>
            <div style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 10,
                background: "var(--bg-input)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: "10px 14px",
            }}>
                <textarea
                    ref={ref}
                    onKeyDown={handleKeyDown}
                    onInput={handleInput}
                    placeholder="Describe your IT issue..."
                    disabled={loading}
                    rows={1}
                    style={{
                        flex: 1,
                        background: "transparent",
                        border: "none",
                        outline: "none",
                        color: "var(--text-primary)",
                        fontSize: 14,
                        lineHeight: 1.6,
                        resize: "none",
                        fontFamily: "inherit",
                        maxHeight: 160,
                        overflowY: "auto",
                    }}
                />
                <button
                    onClick={submit}
                    disabled={loading}
                    style={{
                        background: loading ? "var(--bg-tertiary)" : "var(--accent)",
                        border: "none",
                        borderRadius: 8,
                        width: 36, height: 36,
                        cursor: loading ? "not-allowed" : "pointer",
                        color: "white",
                        fontSize: 16,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        transition: "background 0.2s",
                    }}
                >
                    {loading ? "⏳" : "↑"}
                </button>
            </div>
            <p style={{
                textAlign: "center",
                fontSize: 11,
                color: "var(--text-muted)",
                marginTop: 8,
            }}>
                Enter to send · Shift+Enter for new line
            </p>
        </div>
    );
}