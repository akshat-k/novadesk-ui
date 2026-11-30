import { API_BASE_URL, clearToken, getToken } from "./api";

export const MAX_DOCUMENT_SIZE_BYTES = 2_147_483_648;

export class RagApiError extends Error {
    constructor(message, status = null) {
        super(message);
        this.name = "RagApiError";
        this.status = status;
    }
}

async function requestJson(path, { method = "GET", body, token = getToken() } = {}) {
    if (!token) {
        throw new RagApiError("Your sign-in has expired. Sign in again to continue.", 401);
    }

    const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers,
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
    } catch (error) {
        if (error instanceof TypeError) {
            throw new RagApiError("Could not reach the NovaDesk API. Check that the backend is running and VITE_API_BASE_URL is correct.");
        }
        throw error;
    }

    const responseText = await response.text();
    let payload = {};
    if (responseText) {
        try {
            payload = JSON.parse(responseText);
        } catch {
            if (response.ok) {
                throw new RagApiError("The NovaDesk API returned an unreadable response.", response.status);
            }
        }
    }

    if (response.status === 401) {
        clearToken();
        throw new RagApiError("Your sign-in has expired. Sign in again to continue.", 401);
    }
    if (!response.ok) {
        const message = payload?.message || payload?.detail || payload?.error;
        throw new RagApiError(
            typeof message === "string" && message.trim()
                ? message
                : `The request could not be completed (HTTP ${response.status}).`,
            response.status
        );
    }
    return payload;
}

export function getDocuments(page = 0, size = 20) {
    return requestJson(`/v1/documents?page=${page}&size=${size}`);
}

export function getDocument(documentId) {
    return requestJson(`/v1/documents/${encodeURIComponent(documentId)}`);
}

export function askKnowledgeQuestion(question) {
    return requestJson("/v1/knowledge/questions", {
        method: "POST",
        body: { question },
    });
}

export function escalateKnowledgeQuestion(questionId) {
    return requestJson(`/v1/knowledge/questions/${encodeURIComponent(questionId)}/escalate`, {
        method: "POST",
    });
}

function uploadPart(url, blob, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", url);
        xhr.timeout = 600_000;
        xhr.upload.onprogress = event => {
            if (event.lengthComputable) onProgress(event.loaded);
        };
        xhr.onerror = () => reject(new RagApiError("A PDF part could not be sent to object storage. Check the backend's S3 endpoint and browser CORS settings."));
        xhr.ontimeout = () => reject(new RagApiError("A PDF part upload timed out. Check the connection and try the upload again."));
        xhr.onload = () => {
            if (xhr.status < 200 || xhr.status >= 300) {
                reject(new RagApiError(`Object storage rejected a PDF part (HTTP ${xhr.status}). Check the backend's S3 endpoint and browser CORS settings.`));
                return;
            }
            const eTag = xhr.getResponseHeader("ETag");
            if (!eTag) {
                reject(new RagApiError("The part uploaded, but the browser could not read its ETag. The object-storage CORS policy must expose the ETag response header."));
                return;
            }
            resolve(eTag);
        };
        xhr.send(blob);
    });
}

export async function uploadPdf(file, onProgress = () => {}) {
    const token = getToken();
    if (!token) throw new RagApiError("Your sign-in has expired. Sign in again to continue.", 401);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
        throw new RagApiError("Choose a PDF file to add it to the shared library.");
    }
    if (file.size <= 0) throw new RagApiError("This PDF is empty. Choose a file with content.");
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
        throw new RagApiError("This PDF is larger than the 2 GiB upload limit.");
    }

    const upload = await requestJson("/v1/documents/uploads", {
        method: "POST",
        body: { fileName: file.name, sizeBytes: file.size },
        token,
    });
    const documentId = upload.documentId || upload.id;
    const partSizeBytes = Number(upload.partSizeBytes);
    if (!documentId || !Number.isFinite(partSizeBytes) || partSizeBytes <= 0) {
        throw new RagApiError("The backend did not return a valid upload ID and part size.");
    }

    const partCount = Math.ceil(file.size / partSizeBytes);
    const parts = [];
    for (let partNumber = 1; partNumber <= partCount; partNumber += 1) {
        const start = (partNumber - 1) * partSizeBytes;
        const end = Math.min(start + partSizeBytes, file.size);
        const part = await requestJson(
            `/v1/documents/uploads/${encodeURIComponent(documentId)}/parts/${partNumber}/url`,
            { method: "POST", token }
        );
        if (typeof part.url !== "string" || !part.url) {
            throw new RagApiError(`The backend did not return an upload URL for part ${partNumber}.`);
        }

        const eTag = await uploadPart(part.url, file.slice(start, end), loaded => {
            onProgress({
                completedBytes: start + loaded,
                totalBytes: file.size,
                currentPart: partNumber,
                partCount,
            });
        });
        parts.push({ partNumber, eTag });
        onProgress({
            completedBytes: end,
            totalBytes: file.size,
            currentPart: partNumber,
            partCount,
        });
    }

    const completion = await requestJson(
        `/v1/documents/uploads/${encodeURIComponent(documentId)}/complete`,
        { method: "POST", body: { parts }, token }
    );
    return { ...upload, ...completion, id: documentId, documentId };
}
