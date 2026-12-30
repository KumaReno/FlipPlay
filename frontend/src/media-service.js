import { apiFetch } from "./api-client.js";

function normalizeMedia(item) {
    const genreNames = typeof item.genre === "string"
        ? item.genre.split(/[,;]/).map((genre) => genre.trim()).filter(Boolean)
        : [];

    return {
        id: item.id,
        creatorId: item.creator_id,
        type: item.type,
        title: item.title || "Tanpa judul",
        description: item.description || "",
        genre: item.genre || "",
        genres: genreNames.map((name) => ({ name })),
        image: item.cover_url || "",
        createdAt: item.created_at || null,
        updatedAt: item.updated_at || null,
    };
}

export async function fetchMediaCatalog(signal) {
    const payload = await apiFetch("/media", {
        method: "GET",
        auth: false,
        signal,
    });

    return (payload.data || []).map(normalizeMedia);
}
