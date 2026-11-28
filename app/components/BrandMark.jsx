export default function BrandMark({ className = "" }) {
    return (
        <svg
            className={`brand-mark ${className}`.trim()}
            viewBox="0 0 40 40"
            role="img"
            aria-label="NovaDesk"
        >
            <rect width="40" height="40" rx="12" fill="currentColor" />
            <path
                d="M12 13h16v3H12zm0 6h11v3H12zm0 6h7v3h-7z"
                fill="white"
                opacity=".94"
            />
            <circle cx="27" cy="27.5" r="2.5" fill="#c4b5fd" />
        </svg>
    );
}
