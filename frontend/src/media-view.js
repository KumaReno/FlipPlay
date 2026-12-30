function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

export function createMediaView(mediaGrid, statusElement) {
    function setStatus(message, kind = "") {
        statusElement.textContent = message;
        statusElement.className = `feed-status${kind ? ` is-${kind}` : ""}`;
    }

    function setBusy(isBusy) {
        mediaGrid.setAttribute("aria-busy", String(isBusy));
    }

    function showLoading(count = 6) {
        setBusy(true);
        mediaGrid.innerHTML = Array.from(
            { length: count },
            () => '<div class="loading-card" aria-hidden="true"></div>',
        ).join("");
    }

    function showError({ signal, title, description, retryId }) {
        setBusy(false);
        mediaGrid.innerHTML = `
            <div class="feed-error">
                <span>${escapeHTML(signal)}</span>
                <h3>${escapeHTML(title)}</h3>
                <p>${escapeHTML(description)}</p>
                <button type="button" id="${escapeHTML(retryId)}">
                    Coba lagi <span aria-hidden="true">&#8635;</span>
                </button>
            </div>
        `;
    }

    function render(items, { authenticated = false, collectionIds = new Set(), collectionLoading = false, collectionError = false, pendingIds = new Map(), emptyState = null } = {}) {
        setBusy(false);

        if (!items.length) {
            mediaGrid.innerHTML = `
                <div class="empty-state">
                    <span>${escapeHTML(emptyState?.eyebrow || "NO SIGNAL / 404")}</span>
                    <h3>${escapeHTML(emptyState?.title || "Belum ada yang cocok.")}</h3>
                    <p>${escapeHTML(emptyState?.description || "Coba kata kunci, jenis media, atau genre yang lain.")}</p>
                </div>
            `;
            return;
        }

        mediaGrid.innerHTML = items.map((item, index) => {
            const genreText = escapeHTML(item.genre || "Genre belum ditambahkan");
            const image = escapeHTML(item.image || "");
            const mediaType = item.type === "manga" ? "MANGA" : "ANIME";
            const mediaId = Number(item.id);
            const isCollected = collectionIds.has(mediaId);
            const pendingAction = pendingIds.get(mediaId);
            const collectionMode = !authenticated
                ? "login"
                : collectionError
                    ? "retry"
                    : isCollected ? "remove" : "add";
            const collectionLabel = !authenticated
                ? "Masuk untuk menyimpan"
                : collectionLoading
                    ? "Memuat koleksi..."
                    : collectionError
                        ? "Coba muat koleksi"
                        : pendingAction === "add"
                            ? "Menambahkan..."
                            : pendingAction === "remove"
                                ? "Menghapus..."
                                : isCollected ? "Hapus dari koleksi" : "Simpan ke koleksi";
            const collectionDisabled = authenticated && (collectionLoading || Boolean(pendingAction));
            const poster = image
                ? `<img class="media-poster" src="${image}" alt="Sampul ${escapeHTML(item.title)}" loading="lazy">`
                : `<div class="media-poster-placeholder" aria-hidden="true"><span>FLIPPLAY</span><strong>${mediaType}</strong></div>`;

            return `
                <article class="media-card" style="--card-index:${index}" aria-label="${escapeHTML(item.title)}">
                    <div class="media-card-surface">
                        <div class="media-poster-wrap">
                            ${poster}
                            <span class="media-type">${mediaType}</span>
                            <span class="poster-index">${String(index + 1).padStart(2, "0")}</span>
                        </div>
                        <div class="media-card-copy">
                            <p class="media-genre">${genreText}</p>
                            <h3>${escapeHTML(item.title)}</h3>
                            <p class="media-description">${escapeHTML(item.description || "Deskripsi belum tersedia.")}</p>
                            <div class="media-card-foot">
                                <span>FLIPPLAY CATALOG</span>
                                <span>${mediaType}</span>
                            </div>
                            <button class="collection-toggle${isCollected ? " is-collected" : ""}" type="button"
                                data-collection-id="${mediaId}" data-collection-mode="${collectionMode}"
                                aria-pressed="${isCollected}" ${collectionDisabled ? "disabled" : ""}>
                                <span aria-hidden="true">${isCollected ? "−" : "+"}</span>
                                ${collectionLabel}
                            </button>
                        </div>
                    </div>
                </article>
            `;
        }).join("");
    }

    return { render, setBusy, setStatus, showError, showLoading };
}
