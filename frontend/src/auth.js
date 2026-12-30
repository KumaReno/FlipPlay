import { ApiError, apiFetch } from "./api-client.js";
import {
    clearAuthSession,
    getAuthSession,
    refreshAuthUser,
    saveAuthSession,
} from "./auth-session.js";

export function initAuth() {
    const dialog = document.querySelector("#auth-dialog");
    const openButton = document.querySelector("#auth-open");
    const closeButton = document.querySelector("#auth-close");
    const logoutButton = document.querySelector("#auth-logout");
    const userLabel = document.querySelector("#auth-user-label");
    const title = document.querySelector("#auth-title");
    const feedback = document.querySelector("#auth-feedback");
    const loginForm = document.querySelector("#login-form");
    const registerForm = document.querySelector("#register-form");
    const tabs = [...document.querySelectorAll("[data-auth-tab]")];

    if (!dialog || !openButton || !loginForm || !registerForm) return;

    function setFeedback(message = "", isError = false) {
        feedback.textContent = message;
        feedback.hidden = !message;
        feedback.classList.toggle("is-error", isError);
    }

    function clearFieldErrors(form) {
        form.querySelectorAll("[data-field-error]").forEach((element) => {
            element.textContent = "";
            element.hidden = true;
        });
    }

    function showFieldErrors(form, errors = {}) {
        Object.entries(errors).forEach(([field, messages]) => {
            const element = form.querySelector(`[data-field-error="${field}"]`);
            if (!element) return;

            element.textContent = messages[0] || "Periksa kembali isian ini.";
            element.hidden = false;
        });
    }

    function setMode(mode) {
        const isRegister = mode === "register";
        loginForm.hidden = isRegister;
        registerForm.hidden = !isRegister;
        title.textContent = isRegister ? "Buat akun FlipPlay" : "Selamat datang";
        tabs.forEach((tab) => {
            const active = tab.dataset.authTab === mode;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
        });
        clearFieldErrors(loginForm);
        clearFieldErrors(registerForm);
        setFeedback();
    }

    function renderSession(session) {
        const isAuthenticated = Boolean(session?.accessToken && session?.user);
        openButton.hidden = isAuthenticated;
        userLabel.hidden = !isAuthenticated;
        logoutButton.hidden = !isAuthenticated;

        if (isAuthenticated) {
            const roleLabel = session.role === "creator" ? "Creator" : "User";
            userLabel.textContent = `${session.user.name} · ${roleLabel}`;
            userLabel.title = `Masuk sebagai ${roleLabel.toLowerCase()}`;
        } else {
            userLabel.textContent = "";
        }

        window.dispatchEvent(new CustomEvent("flipplay:auth-changed", {
            detail: isAuthenticated
                ? { id: session.user.id, name: session.user.name, role: session.role }
                : null,
        }));
    }

    async function submitAuthForm(event, mode) {
        event.preventDefault();
        const form = event.currentTarget;
        const submitButton = form.querySelector('[type="submit"]');
        const originalText = submitButton.textContent;
        const formData = new FormData(form);
        const body = Object.fromEntries(formData.entries());

        clearFieldErrors(form);
        setFeedback();
        submitButton.disabled = true;
        submitButton.textContent = mode === "login" ? "Sedang masuk..." : "Membuat akun...";
        form.setAttribute("aria-busy", "true");

        try {
            const response = await apiFetch(`/auth/${mode === "login" ? "login" : "register"}`, {
                method: "POST",
                body,
                auth: false,
            });

            const session = saveAuthSession(response);
            renderSession(session);
            form.reset();
            dialog.close();
            openButton.focus();
        } catch (error) {
            if (error instanceof ApiError && error.payload?.errors) {
                showFieldErrors(form, error.payload.errors);
            }

            setFeedback(error.message || "Tidak dapat terhubung ke server. Coba lagi.", true);
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalText;
            form.removeAttribute("aria-busy");
        }
    }

    openButton.addEventListener("click", () => {
        setMode("login");
        dialog.showModal();
        loginForm.querySelector("input")?.focus();
    });

    closeButton?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });

    tabs.forEach((tab) => {
        tab.addEventListener("click", () => setMode(tab.dataset.authTab));
    });

    loginForm.addEventListener("submit", (event) => submitAuthForm(event, "login"));
    registerForm.addEventListener("submit", (event) => submitAuthForm(event, "register"));

    logoutButton?.addEventListener("click", async () => {
        const originalText = logoutButton.textContent;
        logoutButton.disabled = true;
        logoutButton.textContent = "Keluar...";

        try {
            await apiFetch("/auth/logout", { method: "POST" });
        } catch (error) {
            if (!(error instanceof ApiError && error.status === 401)) {
                setFeedback("Koneksi ke server gagal; sesi lokal tetap dihapus.", true);
            }
        } finally {
            clearAuthSession();
            renderSession(null);
            logoutButton.disabled = false;
            logoutButton.textContent = originalText;
            openButton.textContent = "Berhasil keluar";
            window.setTimeout(() => {
                openButton.textContent = "Masuk";
            }, 2200);
        }
    });

    window.addEventListener("flipplay:auth-expired", () => {
        clearAuthSession();
        renderSession(null);
        setMode("login");
        setFeedback("Sesi berakhir. Silakan masuk kembali.", true);
        if (!dialog.open) dialog.showModal();
    });

    const session = getAuthSession();
    renderSession(session);

    if (session) {
        apiFetch("/auth/me")
            .then((response) => {
                const refreshedSession = refreshAuthUser(response.user);
                renderSession(refreshedSession);
            })
            .catch((error) => {
                if (!(error instanceof ApiError && error.status === 401)) {
                    setFeedback("Sesi tersimpan, tetapi server belum dapat dijangkau.", true);
                }
            });
    }
}
