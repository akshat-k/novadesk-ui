import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import {
    askKnowledgeQuestion,
    escalateKnowledgeQuestion,
    getDocument,
    getDocuments,
    MAX_DOCUMENT_SIZE_BYTES,
    RagApiError,
    uploadPdf,
} from "../utils/ragApi";
import { clearToken, getToken } from "../utils/api";

export const ssr = false;

const HISTORY_KEY = "novadesk_rag_history";
const PAGE_SIZE = 20;
const TERMINAL_STATUSES = new Set(["READY", "FAILED"]);
const SUGGESTED_QUESTIONS = [
    "How do I connect to the company VPN?",
    "What should I do if I lose access to my account?",
    "Where can I find the device setup steps?",
];

function readQuestionHistory() {
    try {
        const history = JSON.parse(window.sessionStorage.getItem(HISTORY_KEY) || "[]");
        return Array.isArray(history) ? history.slice(0, 8) : [];
    } catch {
        return [];
    }
}

function readableError(error, fallback) {
    if (error instanceof RagApiError) return error.message;
    if (error instanceof TypeError) {
        return "Could not reach NovaDesk. Check your connection and API configuration, then try again.";
    }
    return error instanceof Error ? error.message : fallback;
}

function formatBytes(bytes) {
    if (!Number.isFinite(Number(bytes)) || Number(bytes) < 0) return "Size unavailable";
    const value = Number(bytes);
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
    return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function documentId(document) {
    return document?.id || document?.documentId;
}

function statusLabel(status) {
    const labels = {
        UPLOADING: "Uploading",
        QUEUED: "Queued",
        PROCESSING: "Processing",
        READY: "Ready",
        FAILED: "Failed",
    };
    const normalized = String(status || "UNKNOWN").toUpperCase();
    return labels[normalized] || normalized.toLowerCase().replaceAll("_", " ");
}

function updateHistoryItem(localId, update) {
    const history = readQuestionHistory();
    const nextHistory = history.map(item => item.localId === localId ? { ...item, ...update } : item);
    window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
    return nextHistory;
}

export default function Knowledge() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const [ready, setReady] = useState(false);
    const [documents, setDocuments] = useState([]);
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [totalDocuments, setTotalDocuments] = useState(0);
    const [libraryLoading, setLibraryLoading] = useState(false);
    const [libraryError, setLibraryError] = useState("");
    const [questionHistory, setQuestionHistory] = useState([]);
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    const [questionError, setQuestionError] = useState("");
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(null);
    const [uploadError, setUploadError] = useState("");
    const [uploadSuccess, setUploadSuccess] = useState("");
    const [draggingFile, setDraggingFile] = useState(false);
    const [escalatingId, setEscalatingId] = useState(null);
    const [escalationError, setEscalationError] = useState("");
    const pendingDocumentIds = useMemo(
        () => documents
            .filter(document => !TERMINAL_STATUSES.has(String(document.status || "").toUpperCase()))
            .map(documentId)
            .filter(Boolean)
            .join(","),
        [documents]
    );

    useEffect(() => {
        if (!getToken()) {
            window.sessionStorage.removeItem(HISTORY_KEY);
            navigate("/");
            return;
        }
        setQuestionHistory(readQuestionHistory());
        setReady(true);
        loadLibrary(0);
    }, []);

    useEffect(() => {
        if (!pendingDocumentIds || !ready) return undefined;
        let cancelled = false;
        let timerId;
        let polling = false;
        const ids = pendingDocumentIds.split(",");

        async function pollStatuses() {
            if (polling || cancelled) return;
            polling = true;
            const results = await Promise.allSettled(ids.map(id => getDocument(id)));
            if (!cancelled) {
                const successfulDocuments = results
                    .filter(result => result.status === "fulfilled")
                    .map(result => result.value);
                if (successfulDocuments.length) {
                    setDocuments(current => current.map(document => {
                        const latest = successfulDocuments.find(item => documentId(item) === documentId(document));
                        return latest ? { ...document, ...latest } : document;
                    }));
                }
                if (results.some(result => result.status === "rejected")) {
                    const rejected = results.find(result => result.status === "rejected");
                    if (rejected?.reason?.status === 401) {
                        handleUnauthorized(rejected.reason);
                        return;
                    }
                    setLibraryError("Some processing statuses could not be refreshed. NovaDesk will try again.");
                }
            }
            polling = false;
            if (!cancelled) timerId = window.setTimeout(pollStatuses, 5000);
        }

        timerId = window.setTimeout(pollStatuses, 5000);
        return () => {
            cancelled = true;
            window.clearTimeout(timerId);
        };
    }, [pendingDocumentIds, ready, navigate]);

    async function loadLibrary(nextPage = page) {
        setLibraryLoading(true);
        setLibraryError("");
        try {
            const result = await getDocuments(nextPage, PAGE_SIZE);
            if (!Array.isArray(result.content)) {
                throw new Error("The document library returned an unexpected response.");
            }
            setDocuments(result.content);
            setPage(Number.isFinite(result.number) ? result.number : nextPage);
            setTotalPages(Math.max(1, Number(result.totalPages) || 1));
            setTotalDocuments(Math.max(0, Number(result.totalElements) || result.content.length));
        } catch (error) {
            if (error?.status === 401) {
                handleUnauthorized(error);
                return;
            }
            setLibraryError(readableError(error, "The document library could not be loaded."));
        } finally {
            setLibraryLoading(false);
        }
    }

    function signOut() {
        clearToken();
        window.sessionStorage.removeItem(HISTORY_KEY);
        navigate("/");
    }

    function handleUnauthorized(error) {
        if (error?.status !== 401) return false;
        clearToken();
        window.sessionStorage.removeItem(HISTORY_KEY);
        setQuestionHistory([]);
        navigate("/");
        return true;
    }

    function validateFile(file) {
        if (!file.name.toLowerCase().endsWith(".pdf")) {
            setUploadError("Choose a PDF file to add it to the shared library.");
            return false;
        }
        if (file.size <= 0) {
            setUploadError("This PDF is empty. Choose a file with content.");
            return false;
        }
        if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
            setUploadError("This PDF is larger than the 2 GiB upload limit.");
            return false;
        }
        return true;
    }

    async function handleUpload(file) {
        if (!file || uploading) return;
        setUploadError("");
        setUploadSuccess("");
        if (!validateFile(file)) return;

        setUploading(true);
        setUploadProgress({
            phase: "Preparing upload",
            completedBytes: 0,
            totalBytes: file.size,
            currentPart: 0,
            partCount: 0,
        });
        try {
            const result = await uploadPdf(file, progress => {
                setUploadProgress({ ...progress, phase: "Uploading PDF" });
            });
            const id = result.documentId || result.id;
            setDocuments(current => [
                {
                    id,
                    fileName: file.name,
                    sizeBytes: file.size,
                    status: result.status || "QUEUED",
                    createdAt: new Date().toISOString(),
                },
                ...current.filter(document => documentId(document) !== id),
            ]);
            setUploadSuccess(`${file.name} uploaded. NovaDesk is preparing it for questions.`);
            setUploadProgress({ phase: "Upload complete", completedBytes: file.size, totalBytes: file.size, currentPart: 0, partCount: 0 });
            await loadLibrary(0);
        } catch (error) {
            if (error?.status === 401) {
                handleUnauthorized(error);
                return;
            }
            setUploadError(readableError(error, "The PDF could not be uploaded."));
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    }

    async function handleAsk(event) {
        event.preventDefault();
        const prompt = question.trim();
        if (!prompt || asking) return;
        setQuestionError("");
        setEscalationError("");
        setAsking(true);
        try {
            const result = await askKnowledgeQuestion(prompt);
            if (typeof result.answer !== "string" || !result.answer.trim()) {
                throw new Error("NovaDesk returned an answer that could not be displayed.");
            }
            const entry = {
                localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                questionId: result.questionId || null,
                question: prompt,
                answer: result.answer,
                sources: Array.isArray(result.sources) ? result.sources : [],
                askedAt: new Date().toISOString(),
                escalation: null,
            };
            const nextHistory = [entry, ...questionHistory].slice(0, 8);
            setQuestionHistory(nextHistory);
            window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
            setQuestion("");
        } catch (error) {
            if (error?.status === 401) {
                handleUnauthorized(error);
                return;
            }
            setQuestionError(readableError(error, "Your question could not be answered. Try again."));
        } finally {
            setAsking(false);
        }
    }

    async function handleEscalate(entry) {
        if (!entry.questionId || escalatingId) return;
        setEscalatingId(entry.localId);
        setEscalationError("");
        try {
            const result = await escalateKnowledgeQuestion(entry.questionId);
            const ticketId = result.ticketId || result.id;
            if (!ticketId) throw new Error("The escalation response did not include a ticket ID.");
            const nextHistory = updateHistoryItem(entry.localId, {
                escalation: {
                    ticketId,
                    status: result.status || "Created",
                },
            });
            setQuestionHistory(nextHistory);
        } catch (error) {
            if (error?.status === 401) {
                handleUnauthorized(error);
                return;
            }
            setEscalationError(readableError(error, "The support request could not be created. Try again."));
        } finally {
            setEscalatingId(null);
        }
    }

    function handleFileInput(event) {
        handleUpload(event.target.files?.[0]);
    }

    function handleDrop(event) {
        event.preventDefault();
        setDraggingFile(false);
        handleUpload(event.dataTransfer.files?.[0]);
    }

    const readyDocumentsOnPage = documents.filter(
        document => String(document.status || "").toUpperCase() === "READY"
    ).length;

    if (!ready) {
        return (
            <div className="loading-screen">
                <span><BrandMark />Opening the knowledge base…</span>
            </div>
        );
    }

    return (
        <main className="knowledge-page">
            <header className="knowledge-topbar">
                <Link className="brand-lockup" to="/chat" aria-label="NovaDesk support chat">
                    <BrandMark />
                    <span>NovaDesk</span>
                </Link>
                <nav className="knowledge-nav" aria-label="Main navigation">
                    <Link to="/chat">Support chat</Link>
                    <Link className="is-current" to="/knowledge" aria-current="page">Knowledge base</Link>
                </nav>
                <button className="button button-quiet knowledge-signout" type="button" onClick={signOut}>
                    Sign out
                </button>
            </header>

            <div className="knowledge-content">
                <section className="knowledge-intro" aria-labelledby="knowledge-title">
                    <div>
                        <h1 id="knowledge-title">Find the answer in your team’s docs.</h1>
                        <p>Ask a question about shared PDFs. Every answer comes with the source pages it used.</p>
                    </div>
                    <span className="library-count" aria-label={`${readyDocumentsOnPage} ready documents on this page`}>
                        <span className="library-count-dot" aria-hidden="true" />
                        {readyDocumentsOnPage} ready on this page
                    </span>
                </section>

                <div className="knowledge-grid">
                    <section className="knowledge-questions" aria-labelledby="ask-title">
                        <div className="knowledge-section-heading">
                            <div>
                                <h2 id="ask-title">Ask the knowledge base</h2>
                                <p>Use a specific question for a more useful answer.</p>
                            </div>
                            <span className="section-mark" aria-hidden="true">?</span>
                        </div>

                        <form className="knowledge-question-form" onSubmit={handleAsk}>
                            <label className="visually-hidden" htmlFor="knowledge-question">Your question</label>
                            <textarea
                                id="knowledge-question"
                                value={question}
                                onChange={event => setQuestion(event.target.value)}
                                placeholder="What would you like to know?"
                                rows={3}
                                maxLength={2000}
                                disabled={asking || totalDocuments === 0}
                            />
                            <div className="question-form-footer">
                                <span>
                                    {totalDocuments === 0
                                        ? "Add a PDF to get started."
                                        : readyDocumentsOnPage === 0
                                            ? "Documents must finish processing before they can answer questions."
                                            : "Answers are based on documents marked Ready."}
                                </span>
                                <button
                                    className="button button-primary"
                                    type="submit"
                                    disabled={asking || !question.trim() || totalDocuments === 0}
                                >
                                    {asking ? "Searching…" : "Ask question"}
                                    <span aria-hidden="true">↑</span>
                                </button>
                            </div>
                        </form>

                        {questionError && <p className="knowledge-alert" role="alert">{questionError}</p>}

                        {questionHistory.length === 0 ? (
                            <div className="question-empty">
                                <p className="question-empty-title">Start with a question</p>
                                <p>Your answers and citations will stay here while this browser tab is open.</p>
                                <div className="suggested-questions" aria-label="Suggested questions">
                                    {SUGGESTED_QUESTIONS.map(suggestion => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            onClick={() => setQuestion(suggestion)}
                                            disabled={totalDocuments === 0}
                                        >
                                            {suggestion}
                                            <span aria-hidden="true">↗</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="answer-history" aria-live="polite">
                                {questionHistory.map(entry => (
                                    <article className="answer-entry" key={entry.localId}>
                                        <p className="answer-question">{entry.question}</p>
                                        <div className="answer-content">
                                            <BrandMark className="answer-mark" />
                                            <p>{entry.answer}</p>
                                        </div>
                                        {entry.sources.length > 0 && (
                                            <div className="answer-sources" aria-label="Answer sources">
                                                <span className="answer-sources-label">Sources</span>
                                                {entry.sources.map((source, index) => (
                                                    <span className="source-chip" key={`${source.documentId || source.fileName}-${source.pageNumber}-${index}`}>
                                                        <span aria-hidden="true">▤</span>
                                                        {source.fileName || "PDF"}
                                                        {Number(source.pageNumber) > 0 && ` · p. ${source.pageNumber}`}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                        {entry.escalation ? (
                                            <p className="escalation-success" role="status">
                                                Support request #{entry.escalation.ticketId} created
                                                {entry.escalation.status && ` · ${entry.escalation.status}`}
                                            </p>
                                        ) : entry.questionId ? (
                                            <button
                                                className="escalate-button"
                                                type="button"
                                                onClick={() => handleEscalate(entry)}
                                                disabled={Boolean(escalatingId)}
                                            >
                                                {escalatingId === entry.localId ? "Creating support request…" : "Still need help? Create a support request"}
                                                <span aria-hidden="true">→</span>
                                            </button>
                                        ) : null}
                                    </article>
                                ))}
                                {escalationError && <p className="knowledge-alert" role="alert">{escalationError}</p>}
                            </div>
                        )}
                    </section>

                    <aside className="knowledge-library" aria-labelledby="library-title">
                        <div className="knowledge-section-heading">
                            <div>
                                <h2 id="library-title">Shared PDF library</h2>
                                <p>One upload makes a document available to everyone.</p>
                            </div>
                            <button
                                className="icon-button library-refresh"
                                type="button"
                                onClick={() => loadLibrary(page)}
                                disabled={libraryLoading}
                                aria-label="Refresh document library"
                                title="Refresh"
                            >
                                ↻
                            </button>
                        </div>

                        <div
                            className={`upload-dropzone${draggingFile ? " is-dragging" : ""}${uploading ? " is-uploading" : ""}`}
                            onDragOver={event => {
                                event.preventDefault();
                                setDraggingFile(true);
                            }}
                            onDragLeave={event => {
                                if (!event.currentTarget.contains(event.relatedTarget)) setDraggingFile(false);
                            }}
                            onDrop={handleDrop}
                        >
                            <input
                                ref={fileInputRef}
                                className="file-input-hidden"
                                type="file"
                                accept=".pdf,application/pdf"
                                onChange={handleFileInput}
                                disabled={uploading}
                                aria-label="Choose a PDF to upload"
                            />
                            <span className="upload-symbol" aria-hidden="true">↑</span>
                            <p className="upload-title">{uploading ? "Adding your PDF" : "Add a PDF to the library"}</p>
                            <p className="upload-hint">Drop a file here or choose one from your device.</p>
                            <button
                                className="button button-quiet upload-select-button"
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                            >
                                Choose PDF
                            </button>
                            <p className="upload-limits">PDF only · Up to 2 GiB</p>
                            {uploadProgress && uploading && (
                                <div className="upload-progress">
                                    <div className="upload-progress-label">
                                        <span>{uploadProgress.phase}</span>
                                        <span>{Math.floor((uploadProgress.completedBytes / uploadProgress.totalBytes) * 100)}%</span>
                                    </div>
                                    <progress
                                        max={uploadProgress.totalBytes}
                                        value={uploadProgress.completedBytes}
                                        aria-label={`Uploading PDF, ${Math.floor((uploadProgress.completedBytes / uploadProgress.totalBytes) * 100)} percent`}
                                    />
                                    {uploadProgress.partCount > 0 && (
                                        <span className="upload-part-label">
                                            Part {uploadProgress.currentPart} of {uploadProgress.partCount}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                        <p className="pdf-text-note">PDFs need selectable text. Scanned pages require OCR before upload.</p>
                        {uploadError && <p className="knowledge-alert" role="alert">{uploadError}</p>}
                        {uploadSuccess && <p className="knowledge-success" role="status">{uploadSuccess}</p>}
                        {libraryError && <p className="knowledge-alert" role="alert">{libraryError}</p>}

                        <div className="document-list-heading">
                            <h3>Documents</h3>
                            {libraryLoading && <span role="status">Refreshing…</span>}
                        </div>
                        {documents.length === 0 && !libraryLoading ? (
                            <div className="library-empty">
                                <span aria-hidden="true">▤</span>
                                <p>No PDFs yet</p>
                                <span>Add a guide or policy to start building your shared library.</span>
                            </div>
                        ) : (
                            <ul className="document-list">
                                {documents.map((document, index) => {
                                    const id = documentId(document);
                                    const status = String(document.status || "UNKNOWN").toUpperCase();
                                    return (
                                        <li className="document-row" key={id || `${document.fileName}-${index}`}>
                                            <span className="document-icon" aria-hidden="true">PDF</span>
                                            <span className="document-copy">
                                                <span className="document-name" title={document.fileName}>{document.fileName || "Untitled PDF"}</span>
                                                <span className="document-meta">
                                                    {formatBytes(document.sizeBytes)}
                                                    {formatDate(document.createdAt) && ` · ${formatDate(document.createdAt)}`}
                                                </span>
                                                {status === "FAILED" && document.failureReason && (
                                                    <span className="document-failure">{document.failureReason}</span>
                                                )}
                                            </span>
                                            <span className={`document-status status-${status.toLowerCase().replaceAll("_", "-")}`} role="status">
                                                {statusLabel(status)}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {totalPages > 1 && (
                            <div className="library-pagination" aria-label="Document library pages">
                                <button type="button" onClick={() => loadLibrary(page - 1)} disabled={page <= 0 || libraryLoading}>
                                    Previous
                                </button>
                                <span>Page {page + 1} of {totalPages}</span>
                                <button type="button" onClick={() => loadLibrary(page + 1)} disabled={page + 1 >= totalPages || libraryLoading}>
                                    Next
                                </button>
                            </div>
                        )}
                    </aside>
                </div>
            </div>
        </main>
    );
}
