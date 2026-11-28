export const ssr = false;

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL, isLoggedIn } from "../utils/api";
import BrandMark from "../components/BrandMark";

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
        <main className="landing-page">
            <nav className="site-nav" aria-label="Main navigation">
                <a className="brand-lockup" href="/" aria-label="NovaDesk home">
                    <BrandMark />
                    <span>NovaDesk</span>
                </a>
                <a className="button button-quiet nav-signin" href={`${API_BASE_URL}/v1/auth/login`}>
                    Sign in
                    <span aria-hidden="true">↗</span>
                </a>
            </nav>

            <section className="landing-hero">
                <div className="hero-copy">
                    <p className="hero-intro">IT support that starts with a conversation.</p>
                    <h1>Get back to work.<br /><span>We’ll help with the tech.</span></h1>
                    <p className="hero-description">
                        Explain what’s getting in your way. NovaDesk helps you work through
                        common IT issues, one clear step at a time.
                    </p>
                    <a className="button button-google" href={`${API_BASE_URL}/v1/auth/login`}>
                        <svg viewBox="0 0 48 48" aria-hidden="true">
                            <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.2H24v8.1h11c-.5 2.6-2 4.8-4.2 6.3v5.3h6.8c4-3.7 6-9.1 6-15.5z" />
                            <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.8-5.3c-1.9 1.3-4.1 2-6.7 2-5.1 0-9.4-3.4-11-8H6v5.5C9.4 39.7 16.2 44 24 44z" />
                            <path fill="#FBBC05" d="M13 27.8a12 12 0 0 1 0-7.6v-5.5H6a20 20 0 0 0 0 18.6l7-5.5z" />
                            <path fill="#EA4335" d="M24 12.2c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.2 29.5 4 24 4 16.2 4 9.4 8.3 6 14.7l7 5.5c1.6-4.6 5.9-8 11-8z" />
                        </svg>
                        Continue with Google
                        <span aria-hidden="true">→</span>
                    </a>
                    <p className="signin-note">Use your work Google account to get started.</p>
                </div>

                <div className="product-preview" aria-label="Example NovaDesk support conversation">
                    <div className="preview-window">
                        <div className="preview-topbar">
                            <div className="preview-brand">
                                <BrandMark />
                                <span>NovaDesk</span>
                            </div>
                            <span className="preview-label"><span /> Example conversation</span>
                        </div>
                        <div className="preview-heading">
                            <div>
                                <p className="preview-title">Let’s sort this out</p>
                                <p className="preview-subtitle">A little context helps us find the next step.</p>
                            </div>
                            <span className="preview-more" aria-hidden="true">···</span>
                        </div>
                        <div className="preview-thread">
                            <div className="preview-message preview-user">
                                <span className="preview-avatar user-avatar">A</span>
                                <div>
                                    <span className="preview-speaker">You <time>Just now</time></span>
                                    <p>I can’t connect to the office VPN.</p>
                                </div>
                            </div>
                            <div className="preview-message">
                                <BrandMark className="preview-avatar" />
                                <div>
                                    <span className="preview-speaker">NovaDesk <time>Just now</time></span>
                                    <p>We can work through that. Are you seeing an error message, or does the connection keep trying?</p>
                                </div>
                            </div>
                        </div>
                        <div className="preview-composer">
                            <span>Describe what you’re seeing…</span>
                            <span className="preview-send" aria-hidden="true">↑</span>
                        </div>
                        <p className="preview-caption">A preview of the support experience</p>
                    </div>
                    <div className="preview-orbit orbit-one" />
                    <div className="preview-orbit orbit-two" />
                </div>
            </section>

            <section className="workflow-section" aria-labelledby="workflow-title">
                <div className="workflow-heading">
                    <h2 id="workflow-title">A clearer path to a fix.</h2>
                    <p>Start with the problem. Get practical guidance. Keep the conversation going.</p>
                </div>
                <div className="workflow-steps">
                    <article className="workflow-step">
                        <span className="step-symbol" aria-hidden="true">01</span>
                        <div>
                            <h3>Tell us what’s wrong</h3>
                            <p>Use your own words. No forms or technical jargon required.</p>
                        </div>
                    </article>
                    <span className="workflow-connector" aria-hidden="true" />
                    <article className="workflow-step">
                        <span className="step-symbol" aria-hidden="true">02</span>
                        <div>
                            <h3>Work through it together</h3>
                            <p>Get clear, conversational guidance tailored to the issue.</p>
                        </div>
                    </article>
                    <span className="workflow-connector" aria-hidden="true" />
                    <article className="workflow-step">
                        <span className="step-symbol" aria-hidden="true">03</span>
                        <div>
                            <h3>Pick up where you left off</h3>
                            <p>Your conversations stay available so you can return to them.</p>
                        </div>
                    </article>
                </div>
            </section>

            <footer className="site-footer">
                <a className="brand-lockup footer-brand" href="/" aria-label="NovaDesk home">
                    <BrandMark />
                    <span>NovaDesk</span>
                </a>
                <span>IT support, made more human.</span>
            </footer>
        </main>
    );
}
