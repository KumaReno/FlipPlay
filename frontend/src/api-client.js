import { getAuthSession } from "./auth-session.js";
import { API_BASE_URL } from "./config.js";

export class ApiError extends Error {
    constructor(message, status, payload) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.payload = payload;
    }
}

export async function apiFetch(path, options = {}) {
    const { auth = true, headers = {}, ...requestOptions } = options;
    const requestHeaders = new Headers(headers);
    requestHeaders.set("Accept", "application/json");

    const body = requestOptions.body;
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const isUrlEncoded = typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams;

    if (body && typeof body === "object" && !isFormData && !isUrlEncoded) {
        requestHeaders.set("Content-Type", "application/json");
        requestOptions.body = JSON.stringify(body);
    }

    const session = auth ? getAuthSession() : null;
    if (session?.accessToken) {
        requestHeaders.set("Authorization", `${session.tokenType || "Bearer"} ${session.accessToken}`);
    }

    const response = await fetch(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
        ...requestOptions,
        headers: requestHeaders,
        mode: "cors",
        cache: "no-store",
    });

    const contentType = response.headers.get("content-type") || "";
    let payload = null;

    if (response.status !== 204) {
        payload = contentType.includes("application/json")
            ? await response.json()
            : await response.text();
    }

    if (!response.ok) {
        const message = typeof payload === "object" && payload?.message
            ? payload.message
            : `Request API gagal (${response.status}).`;
        const error = new ApiError(message, response.status, payload);

        if (auth && response.status === 401) {
            window.dispatchEvent(new CustomEvent("flipplay:auth-expired", { detail: error }));
        }

        throw error;
    }

    return payload;
}
