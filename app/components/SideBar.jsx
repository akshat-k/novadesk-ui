import BrandMark from "./BrandMark";

function getInitials(name) {
    return name
        ?.split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part[0].toUpperCase())
        .join("") || "U";
}

function getConversationTitle(conversation, savedTitle) {
    return savedTitle
        || conversation.title
        || conversation.subject
        || conversation.summary
        || "IT support request";
}

function formatConversationTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const today = new Date();
    return date.toDateString() === today.toDateString()
        ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function SideBar({
    conversations,
    activeId,
    conversationTitles,
    conversationActivity = {},
    onSelect,
    onNew,
    onLogout,
    user,
    isOpen,
    onClose,
}) {
    return (
        <>
            <button
                type="button"
                className={`sidebar-backdrop${isOpen ? " is-visible" : ""}`}
                aria-label="Close conversation menu"
                onClick={onClose}
                tabIndex={isOpen ? 0 : -1}
            />
            <aside className={`app-sidebar${isOpen ? " is-open" : ""}`} aria-label="Support conversations">
                <div className="sidebar-header">
                    <a className="brand-lockup" href="/" aria-label="NovaDesk home">
                        <BrandMark />
                        <span>NovaDesk</span>
                    </a>
                    <button className="icon-button mobile-menu-button" type="button" onClick={onClose} aria-label="Close menu">
                        <span aria-hidden="true">×</span>
                    </button>
                </div>

                <div className="new-request-wrap">
                    <button className="new-request-button" type="button" onClick={onNew}>
                        <span aria-hidden="true">＋</span>
                        Start a new request
                    </button>
                </div>

                <nav className="sidebar-workspace-nav" aria-label="Workspaces">
                    <a className="workspace-nav-link" href="/chat">
                        <span aria-hidden="true">◷</span>
                        Support chat
                    </a>
                    <a className="workspace-nav-link" href="/knowledge">
                        <span aria-hidden="true">▤</span>
                        Knowledge base
                    </a>
                </nav>

                <p className="sidebar-section-label">Recent conversations</p>
                <div className="conversation-list">
                    {conversations.length === 0 ? (
                        <p className="sidebar-empty">Your support conversations will show up here.</p>
                    ) : conversations.map(conversation => {
                        const id = conversation.id;
                        const title = getConversationTitle(conversation, conversationTitles[id]);
                        const timestamp = conversation.updatedAt
                            || conversation.lastUpdatedAt
                            || conversation.createdAt
                            || conversationActivity[id];
                        const displayTime = formatConversationTime(timestamp);
                        return (
                            <button
                                className={`conversation-item${activeId === id ? " is-active" : ""}`}
                                key={id}
                                type="button"
                                onClick={() => onSelect(id)}
                                aria-current={activeId === id ? "page" : undefined}
                                title={title}
                            >
                                <span className="conversation-icon" aria-hidden="true">◷</span>
                                <span className="conversation-copy">
                                    <span className="conversation-title">{title}</span>
                                    {displayTime && (
                                        <time className="conversation-time" dateTime={new Date(timestamp).toISOString()}>
                                            {displayTime}
                                        </time>
                                    )}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="sidebar-user">
                    {user?.picture ? (
                        <img
                            className="user-avatar-img"
                            src={user.picture}
                            alt=""
                            referrerPolicy="no-referrer"
                            onError={event => {
                                event.currentTarget.hidden = true;
                                event.currentTarget.nextElementSibling.hidden = false;
                            }}
                        />
                    ) : null}
                    <span className="user-avatar-fallback" hidden={Boolean(user?.picture)} aria-hidden="true">
                        {getInitials(user?.name)}
                    </span>
                    <div className="sidebar-user-copy">
                        <p className="sidebar-user-name">{user?.name || "Your account"}</p>
                        <p className="sidebar-user-email">{user?.email || "Signed in with Google"}</p>
                    </div>
                    <button
                        className="icon-button logout-button"
                        type="button"
                        onClick={onLogout}
                        title="Sign out"
                        aria-label="Sign out"
                    >
                        <span aria-hidden="true">↪</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
