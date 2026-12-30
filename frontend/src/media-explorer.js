import { fetchMediaCatalog } from "./media-service.js";
import { createMediaView } from "./media-view.js";
import { addMediaToCollection, fetchUserCollection, removeMediaFromCollection } from "./collection-service.js";
import { getAuthSession } from "./auth-session.js";

export function initMediaExplorer() {
    const mediaGrid = document.querySelector("#media-grid");
    if (!mediaGrid) return;

    const view = createMediaView(mediaGrid, document.querySelector("#feed-status"));
    const searchInput = document.querySelector("#media-search");
    const genreFilter = document.querySelector("#genre-filter");
    const collectionViewToggle = document.querySelector("#collection-view-toggle");
    const collectionViewIcon = document.querySelector("#collection-view-icon");
    const collectionViewLabel = document.querySelector("#collection-view-label");
    const typeButtons = [...document.querySelectorAll("[data-type]")];
    let catalogMedia = [];
    let catalogLoading = true;
    let catalogFailed = false;
    let selectedType = "all";
    let requestController;
    let requestSequence = 0;
    let collectionIds = new Set();
    let collectionLoading = false;
    let collectionError = false;
    let activeUserId = null;
    let showingCollection = false;
    let showCollectionAfterAuth = false;
    let collectionSequence = 0;
    const pendingCollectionActions = new Map();
    let collectionFeedback = null;

    function renderMedia() {
        if (catalogLoading || catalogFailed) return;

        const query = searchInput.value.trim().toLocaleLowerCase("id");
        const selectedGenre = genreFilter.value.toLocaleLowerCase("id");
        const sourceMedia = showingCollection
            ? catalogMedia.filter((item) => collectionIds.has(Number(item.id)))
            : catalogMedia;
        const visibleMedia = sourceMedia.filter((item) => {
            const matchesTitle = item.title.toLocaleLowerCase("id").includes(query);
            const matchesType = selectedType === "all" || item.type === selectedType;
            const matchesGenre = !selectedGenre
                || item.genres.some((genre) => genre.name.toLocaleLowerCase("id").includes(selectedGenre));

            return matchesTitle && matchesType && matchesGenre;
        });

        view.render(visibleMedia, {
            authenticated: Boolean(getAuthSession()),
            collectionIds,
            collectionLoading,
            collectionError,
            pendingIds: pendingCollectionActions,
            emptyState: showingCollection
                ? collectionIds.size === 0
                    ? {
                        eyebrow: "MY COLLECTION / EMPTY",
                        title: "Koleksimu masih kosong.",
                        description: "Simpan media dari tampilan semua media untuk melihatnya di sini.",
                    }
                    : {
                        eyebrow: "MY COLLECTION / NO MATCH",
                        title: "Tidak ada media yang cocok.",
                        description: "Coba ubah pencarian, jenis media, atau filter genre.",
                    }
                : null,
        });
        if (collectionFeedback) {
            view.setStatus(collectionFeedback.message, collectionFeedback.kind);
        } else if (showingCollection) {
            view.setStatus(`Menampilkan ${visibleMedia.length} dari ${sourceMedia.length} media koleksi.`);
        } else {
            view.setStatus(`Menampilkan ${visibleMedia.length} dari ${catalogMedia.length} media FlipPlay.`);
        }
    }

    function updateCollectionViewToggle() {
        const authenticated = Boolean(getAuthSession());
        collectionViewToggle.disabled = authenticated && collectionLoading;
        collectionViewToggle.classList.toggle("is-active", showingCollection);
        collectionViewToggle.setAttribute("aria-pressed", String(showingCollection));

        if (collectionLoading) {
            collectionViewIcon.textContent = "…";
            collectionViewLabel.textContent = "Memuat koleksi...";
        } else if (collectionError) {
            collectionViewIcon.textContent = "↻";
            collectionViewLabel.textContent = "Coba muat koleksi";
        } else if (showingCollection) {
            collectionViewIcon.textContent = "✓";
            collectionViewLabel.textContent = "Tampilkan semua";
        } else {
            collectionViewIcon.textContent = "+";
            collectionViewLabel.textContent = "Koleksiku";
        }
    }

    async function loadCollection(userId) {
        const sequence = ++collectionSequence;
        activeUserId = String(userId);
        collectionLoading = true;
        collectionError = false;
        collectionFeedback = null;
        updateCollectionViewToggle();
        renderMedia();

        try {
            const nextIds = await fetchUserCollection(userId);
            if (sequence !== collectionSequence || activeUserId !== String(userId)) return;
            collectionIds = nextIds;
        } catch (error) {
            if (sequence !== collectionSequence || activeUserId !== String(userId)) return;
            collectionError = true;
            collectionFeedback = {
                message: "Koleksi tidak dapat dimuat. Coba lagi dari tombol pada kartu.",
                kind: "error",
            };
            console.error("Gagal memuat koleksi FlipPlay:", error);
        } finally {
            if (sequence === collectionSequence) {
                collectionLoading = false;
                updateCollectionViewToggle();
                renderMedia();
            }
        }
    }

    function updateCollectionAccess(user) {
        collectionSequence += 1;
        pendingCollectionActions.clear();
        const sameUser = user?.id && activeUserId === String(user.id);
        showingCollection = Boolean((sameUser && showingCollection) || (user?.id && showCollectionAfterAuth));
        showCollectionAfterAuth = false;
        if (!user?.id) {
            activeUserId = null;
            collectionIds = new Set();
            collectionLoading = false;
            collectionError = false;
            collectionFeedback = null;
            updateCollectionViewToggle();
            renderMedia();
            return;
        }

        loadCollection(user.id);
    }

    async function toggleCollectionView() {
        const session = getAuthSession();
        if (!session) {
            showCollectionAfterAuth = true;
            document.querySelector("#auth-open")?.click();
            return;
        }

        if (collectionLoading) return;
        if (collectionError) {
            await loadCollection(session.user.id);
            if (collectionError) return;
        }

        showingCollection = !showingCollection;
        collectionFeedback = null;
        updateCollectionViewToggle();
        renderMedia();
    }

    async function toggleCollection(button) {
        const mode = button.dataset.collectionMode;
        const mediaId = Number(button.dataset.collectionId);
        const session = getAuthSession();

        if (mode === "login" || !session) {
            document.querySelector("#auth-open")?.click();
            return;
        }

        if (mode === "retry") {
            await loadCollection(session.user.id);
            return;
        }

        if (collectionLoading || pendingCollectionActions.has(mediaId)) return;
        const action = mode === "remove" ? "remove" : "add";
        pendingCollectionActions.set(mediaId, action);
        collectionFeedback = null;
        renderMedia();

        try {
            if (action === "add") {
                await addMediaToCollection(session.user.id, mediaId);
                if (activeUserId !== String(session.user.id)) return;
                collectionIds.add(mediaId);
                collectionFeedback = { message: "Media berhasil ditambahkan ke koleksi.", kind: "success" };
            } else {
                await removeMediaFromCollection(session.user.id, mediaId);
                if (activeUserId !== String(session.user.id)) return;
                collectionIds.delete(mediaId);
                collectionFeedback = { message: "Media berhasil dihapus dari koleksi.", kind: "success" };
            }
        } catch (error) {
            if (activeUserId === String(session.user.id)) {
                collectionFeedback = { message: error.message || "Koleksi gagal diperbarui. Coba lagi.", kind: "error" };
                console.error("Gagal memperbarui koleksi FlipPlay:", error);
            }
        } finally {
            pendingCollectionActions.delete(mediaId);
            renderMedia();
        }
    }

    async function loadMedia() {
        requestController?.abort();
        const controller = new AbortController();
        requestController = controller;
        const sequence = ++requestSequence;
        const timeoutId = window.setTimeout(() => controller.abort(), 15000);
        catalogLoading = true;
        catalogFailed = false;

        view.showLoading();
        view.setStatus("Mengambil katalog dari FlipPlay API...");

        try {
            const items = await fetchMediaCatalog(controller.signal);
            if (sequence !== requestSequence) return;

            catalogMedia = items;
            catalogLoading = false;
            if (!catalogMedia.length) {
                view.render([]);
                view.setStatus("Katalog FlipPlay belum memiliki media.");
                return;
            }

            renderMedia();
        } catch (error) {
            if (sequence !== requestSequence) return;

            const timedOut = error.name === "AbortError";
            catalogMedia = [];
            catalogLoading = false;
            catalogFailed = true;
            view.showError({
                signal: timedOut ? "API TIMEOUT / 504" : "FLIPPLAY API / ERROR",
                title: "Katalog belum bisa dimuat.",
                description: timedOut
                    ? "Permintaan ke server melewati batas waktu. Coba muat ulang."
                    : "Pastikan backend Laravel aktif dan dapat dijangkau, lalu coba lagi.",
                retryId: "retry-feed",
            });
            view.setStatus("Gagal mengambil katalog dari FlipPlay API.", "error");
            console.error("Gagal memuat katalog FlipPlay:", error);
        } finally {
            window.clearTimeout(timeoutId);
        }
    }

    searchInput.addEventListener("input", renderMedia);
    genreFilter.addEventListener("change", renderMedia);
    collectionViewToggle.addEventListener("click", toggleCollectionView);

    typeButtons.forEach((button) => {
        button.addEventListener("click", () => {
            selectedType = button.dataset.type;
            typeButtons.forEach((typeButton) => {
                const active = typeButton === button;
                typeButton.classList.toggle("is-active", active);
                typeButton.setAttribute("aria-pressed", String(active));
            });
            renderMedia();
        });
    });

    document.addEventListener("click", (event) => {
        if (event.target.closest("#retry-feed")) loadMedia();
        const collectionButton = event.target.closest("[data-collection-id]");
        if (collectionButton) toggleCollection(collectionButton);
    });

    window.addEventListener("flipplay:auth-changed", (event) => updateCollectionAccess(event.detail));
    window.addEventListener("flipplay:media-updated", loadMedia);
    window.addEventListener("online", () => {
        if (!catalogMedia.length) loadMedia();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            event.preventDefault();
            searchInput.focus();
        }
        if (event.key === "Escape" && document.activeElement === searchInput) searchInput.blur();
    });

    const initialSession = getAuthSession();
    if (initialSession?.user?.id) updateCollectionAccess({ id: initialSession.user.id });
    loadMedia();
}
