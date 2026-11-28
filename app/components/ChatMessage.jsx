import BrandMark from "./BrandMark";

function formatTime(timestamp) {
    if (!timestamp) return null;
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function ChatMessage({ message, onRetry }) {
    const isUser = message.role === "user";
    const isError = message.role === "error";
    const time = formatTime(message.timestamp);

    return (
        <article className={`message-row${isUser ? " is-user" : ""}${isError ? " message-error" : ""}`}>
            {!isUser && !isError && (
                <span className="message-avatar" aria-hidden="true">
                    <BrandMark />
                </span>
            )}
            {isError && <span className="message-avatar error-avatar" aria-hidden="true">!</span>}
            <div className="message-stack">
                <p className="message-meta">
                    <strong>{isUser ? "You" : isError ? "Couldn’t send" : "NovaDesk"}</strong>
                    {time && <time dateTime={new Date(message.timestamp).toISOString()}>{time}</time>}
                </p>
                <div className="message-bubble">{message.content}</div>
                {isError && message.retryPrompt && (
                    <button className="retry-button" type="button" onClick={() => onRetry(message.retryPrompt)}>
                        Try again
                    </button>
                )}
            </div>
        </article>
    );
}
