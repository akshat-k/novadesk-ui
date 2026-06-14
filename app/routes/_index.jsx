export const ssr = false;

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isLoggedIn } from "../utils/api";

export default function Home() {
    const navigate = useNavigate();

    useEffect(() => {
        if (isLoggedIn()) navigate("/chat");
    }, []);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const token = params.get("token");
        if (token) {
            localStorage.setItem("novadesk_token", token);
            navigate("/chat");
        }
    }, []);

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--bg-primary)",
            display: "flex",
            flexDirection: "column",
        }}>
            {/* Navbar */}
            <nav style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "18px 48px",
                borderBottom: "1px solid var(--border)",
                background: "var(--bg-secondary)",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{
                        width: 36, height: 36,
                        background: "var(--accent)",
                        borderRadius: 10,
                        display: "flex", alignItems: "center",
                        justifyContent: "center", fontSize: 18,
                    }}>🎫</div>
                    <span style={{ fontWeight: 700, fontSize: 18 }}>NovaDesk</span>
                </div>

                <a
                    href="http://localhost:9191/v1/auth/login"
                    style={{
                        background: "var(--accent)",
                        color: "white",
                        padding: "9px 20px",
                        borderRadius: 8,
                        textDecoration: "none",
                        fontWeight: 600,
                        fontSize: 14,
                    }}
                >
                    Sign In
                </a>
            </nav>

            {/* Hero Section */}
            <div style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding: "80px 24px",
                gap: 24,
            }}>
                <div style={{
                    width: 80, height: 80,
                    background: "var(--accent)",
                    borderRadius: 20,
                    display: "flex", alignItems: "center",
                    justifyContent: "center", fontSize: 40,
                    marginBottom: 8,
                }}>🎫</div>

                <h1 style={{
                    fontSize: 52,
                    fontWeight: 800,
                    lineHeight: 1.15,
                    maxWidth: 640,
                    background: "linear-gradient(135deg, #fff 40%, #7c3aed)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                }}>
                    IT Support, Reimagined
                </h1>

                <p style={{
                    fontSize: 18,
                    color: "var(--text-secondary)",
                    maxWidth: 520,
                    lineHeight: 1.7,
                }}>
                    NovaDesk is your AI-powered IT analyst. Describe your issue in plain language
                    and we'll handle the rest — no forms, no queues.
                </p>

                <a
                    href="http://localhost:9191/v1/auth/login"
                    style={{
                        background: "white",
                        color: "#333",
                        padding: "14px 28px",
                        borderRadius: 10,
                        textDecoration: "none",
                        fontWeight: 600,
                        fontSize: 16,
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
                        marginTop: 8,
                    }}
                >
                    <img
                        src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                        width={22} height={22} alt="Google"
                    />
                    Continue with Google
                </a>

                <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                    Only company accounts are allowed
                </p>
            </div>

            {/* Features Section */}
            <div style={{
                display: "flex",
                justifyContent: "center",
                gap: 24,
                padding: "0 48px 80px",
                flexWrap: "wrap",
            }}>
                {[
                    { icon: "🤖", title: "AI Analyst", desc: "Understands your issue and logs accurate tickets automatically." },
                    { icon: "✅", title: "Confirmation Flow", desc: "Always shows a summary before creating — no surprises." },
                    { icon: "📧", title: "Email Notifications", desc: "Get notified instantly when your ticket is created or updated." },
                    { icon: "🔒", title: "Secure SSO", desc: "Login with your company Google account — no extra passwords." },
                ].map(feature => (
                    <div key={feature.title} style={{
                        background: "var(--bg-secondary)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        padding: "24px",
                        width: 220,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                    }}>
                        <span style={{ fontSize: 28 }}>{feature.icon}</span>
                        <p style={{ fontWeight: 700, fontSize: 15 }}>{feature.title}</p>
                        <p style={{ color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.6 }}>
                            {feature.desc}
                        </p>
                    </div>
                ))}
            </div>

            {/* Footer */}
            <div style={{
                borderTop: "1px solid var(--border)",
                padding: "20px 48px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "var(--bg-secondary)",
            }}>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    🎫 NovaDesk — AI-powered IT Support
                </span>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    Internal use only
                </span>
            </div>
        </div>
    );
}