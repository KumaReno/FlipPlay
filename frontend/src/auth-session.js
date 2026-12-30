const SESSION_KEY = "flipplay.auth";

export function getAuthSession() {
    try {
        const value = sessionStorage.getItem(SESSION_KEY);
        if (!value) return null;

        const session = JSON.parse(value);
        return session?.accessToken && session?.user ? session : null;
    } catch {
        return null;
    }
}

export function saveAuthSession(response) {
    if (!response?.access_token || !response?.user) {
        throw new Error("Respons autentikasi tidak memuat token atau data pengguna.");
    }

    const session = {
        accessToken: response.access_token,
        tokenType: response.token_type || "Bearer",
        expiresAt: Date.now() + Number(response.expires_in || 0) * 1000,
        user: response.user,
        role: response.user.role || "user",
    };

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
}

export function refreshAuthUser(user) {
    const session = getAuthSession();
    if (!session || !user) return session;

    const updatedSession = {
        ...session,
        user,
        role: user.role || session.role || "user",
    };

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
    return updatedSession;
}

export function clearAuthSession() {
    sessionStorage.removeItem(SESSION_KEY);
}
