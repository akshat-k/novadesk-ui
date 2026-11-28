import { useRef, useState } from "react";

export default function ChatInput({ onSend, loading }) {
    const [value, setValue] = useState("");
    const ref = useRef(null);

    function resizeInput() {
        if (!ref.current) return;
        ref.current.style.height = "auto";
        ref.current.style.height = `${Math.min(ref.current.scrollHeight, 150)}px`;
    }

    function submit(event) {
        event.preventDefault();
        const prompt = value.trim();
        if (!prompt || loading) return;
        onSend(prompt);
        setValue("");
        requestAnimationFrame(resizeInput);
    }

    function handleKeyDown(event) {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
        }
    }

    return (
        <div className="chat-input-wrap">
            <form className="chat-input-form" onSubmit={submit}>
                <label className="visually-hidden" htmlFor="support-message">Describe your IT issue</label>
                <textarea
                    ref={ref}
                    id="support-message"
                    className="chat-textarea"
                    value={value}
                    onChange={event => {
                        setValue(event.target.value);
                        requestAnimationFrame(resizeInput);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Describe what’s getting in your way…"
                    disabled={loading}
                    rows={1}
                    aria-describedby="chat-input-hint"
                />
                <button className="send-button" type="submit" disabled={loading || !value.trim()} aria-label={loading ? "Sending message" : "Send message"}>
                    {loading ? <span className="send-spinner" aria-hidden="true" /> : <span aria-hidden="true">↑</span>}
                </button>
            </form>
            <p className="send-hint" id="chat-input-hint">
                Enter to send <span aria-hidden="true">·</span> Shift+Enter for a new line
            </p>
        </div>
    );
}
