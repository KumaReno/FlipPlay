import { apiFetch } from "./api-client.js";

export async function fetchUserCollection(userId) {
    const response = await apiFetch(`/users/${encodeURIComponent(userId)}/collection`);
    const media = response?.data?.media || [];
    return new Set(media.map((item) => Number(item.id)));
}

export function addMediaToCollection(userId, mediaId) {
    return apiFetch(`/users/${encodeURIComponent(userId)}/collection/${encodeURIComponent(mediaId)}`, {
        method: "POST",
    });
}

export function removeMediaFromCollection(userId, mediaId) {
    return apiFetch(`/users/${encodeURIComponent(userId)}/collection/${encodeURIComponent(mediaId)}`, {
        method: "DELETE",
    });
}
