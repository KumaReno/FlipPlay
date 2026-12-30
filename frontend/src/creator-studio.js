import { ApiError, apiFetch } from "./api-client.js";
import { getAuthSession } from "./auth-session.js";

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

export function initCreatorStudio() {
    const section = document.querySelector("#creator-studio");
    const navigationLink = document.querySelector("#creator-studio-link");
    const form = document.querySelector("#creator-media-form");
    const mediaList = document.querySelector("#creator-media-list");

    if (!section || !navigationLink || !form || !mediaList) return;

    const saveButton = document.querySelector("#creator-save");
    const cancelButton = document.querySelector("#creator-cancel-edit");
    const formMode = document.querySelector("#creator-form-mode");
    const formStatus = document.querySelector("#creator-form-status");
    const libraryStatus = document.querySelector("#creator-library-status");
    const mediaCount = document.querySelector("#creator-media-count");
    const refreshButton = document.querySelector("#creator-refresh");
    const refreshLabel = refreshButton.textContent;
    const coverInput = form.elements.cover;
    const coverPreview = document.querySelector("#creator-cover-preview");
    const coverPreviewImage = document.querySelector("#creator-cover-preview-image");
    const coverPreviewLabel = document.querySelector("#creator-cover-preview-label");
    let creatorMedia = [];
    let requestSequence = 0;
    let previewObjectUrl = null;

    function setStatus(element, message = "", statusType = "info") {
        element.textContent = message;
        element.hidden = !message;
        element.classList.toggle("is-error", statusType === "error");
        element.classList.toggle("is-success", statusType === "success");
    }

    function clearFieldErrors() {
        form.querySelectorAll("[data-creator-error]").forEach((element) => {
            element.textContent = "";
            element.hidden = true;
        });
    }

    function showCoverPreview(url = "", label = "Cover saat ini") {
        if (previewObjectUrl && previewObjectUrl !== url) {
            URL.revokeObjectURL(previewObjectUrl);
        }
        previewObjectUrl = url.startsWith("blob:") ? url : null;

        if (!url) {
            coverPreview.hidden = true;
            coverPreviewImage.removeAttribute("src");
            return;
        }

        coverPreviewImage.src = url;
        coverPreviewLabel.textContent = label;
        coverPreview.hidden = false;
    }

    function showFieldErrors(errors = {}) {
        Object.entries(errors).forEach(([field, messages]) => {
            const element = form.querySelector(`[data-creator-error="${field}"]`);
            if (!element) return;

            element.textContent = messages[0] || "Periksa kembali isian ini.";
            element.hidden = false;
        });
    }

    function resetForm() {
        form.reset();
        showCoverPreview();
        delete form.dataset.editId;
        formMode.textContent = "Konten baru";
        saveButton.textContent = "Tambah konten";
        cancelButton.hidden = true;
        clearFieldErrors();
        setStatus(formStatus);
    }

    function renderMediaList() {
        mediaCount.textContent = `${creatorMedia.length} KONTEN`;
        mediaList.setAttribute("aria-busy", "false");

        if (!creatorMedia.length) {
            mediaList.innerHTML = '<p class="creator-empty-state">Belum ada konten. Tambahkan konten pertamamu lewat form.</p>';
            return;
        }

        mediaList.innerHTML = creatorMedia.map((item) => {
            const cover = item.cover_url
                ? `<img src="${escapeHTML(item.cover_url)}" alt="" loading="lazy">`
                : '<span class="creator-list-placeholder" aria-hidden="true">FP</span>';

            return `
                <article class="creator-media-item">
                    <div class="creator-media-thumb">${cover}</div>
                    <div class="creator-media-details">
                        <p>${escapeHTML(item.type || "media")} · ${escapeHTML(item.genre || "Tanpa genre")}</p>
                        <h4>${escapeHTML(item.title)}</h4>
                    </div>
                    <div class="creator-media-actions">
                        <button type="button" data-edit-media="${Number(item.id)}">Edit</button>
                        <button type="button" data-delete-media="${Number(item.id)}">Hapus</button>
                    </div>
                </article>
            `;
        }).join("");
    }

    async function loadCreatorMedia() {
        const sequence = ++requestSequence;
        refreshButton.disabled = true;
        refreshButton.textContent = "Memuat...";
        mediaList.setAttribute("aria-busy", "true");
        libraryStatus.hidden = false;
        libraryStatus.classList.remove("is-error", "is-success");
        libraryStatus.textContent = "Memuat konten creator...";

        try {
            const response = await apiFetch("/creator/media");
            if (sequence !== requestSequence) return;

            creatorMedia = response.data || [];
            libraryStatus.hidden = true;
            renderMediaList();
        } catch (error) {
            if (sequence !== requestSequence) return;

            mediaList.setAttribute("aria-busy", "false");
            libraryStatus.textContent = error.status === 403
                ? "Akun ini belum memiliki akses creator."
                : "Konten creator belum bisa dimuat. Coba muat ulang.";
            libraryStatus.classList.add("is-error");
            mediaList.innerHTML = "";
        } finally {
            if (sequence === requestSequence) {
                refreshButton.disabled = false;
                refreshButton.textContent = refreshLabel;
            }
        }
    }

    function updateAccess(user) {
        const canManageMedia = user?.role === "creator";
        section.hidden = !canManageMedia;
        navigationLink.hidden = !canManageMedia;

        if (canManageMedia) {
            loadCreatorMedia();
        } else {
            creatorMedia = [];
            mediaList.innerHTML = "";
            mediaList.setAttribute("aria-busy", "false");
            mediaCount.textContent = "0 KONTEN";
            resetForm();
        }
    }

    function startEditing(item) {
        clearFieldErrors();
        setStatus(formStatus);
        form.dataset.editId = String(item.id);
        form.elements.title.value = item.title || "";
        form.elements.type.value = item.type || "anime";
        form.elements.genre.value = item.genre || "";
        form.elements.description.value = item.description || "";

        // Keep the API-provided cover visible while editing; it changes only after a new upload.
        showCoverPreview(item.cover_url || "");

        formMode.textContent = `Edit konten / #${item.id}`;
        saveButton.textContent = "Simpan perubahan";
        cancelButton.hidden = false;
        form.elements.title.focus();
    }

    async function saveMedia(event) {
        event.preventDefault();
        if (getAuthSession()?.role !== "creator") return;

        clearFieldErrors();
        setStatus(formStatus);
        const submitButton = saveButton;
        const editId = form.dataset.editId;
        const selectedCover = coverInput.files?.[0];
        let payload;
        let method = editId ? "PATCH" : "POST";

        if (selectedCover?.size) {
            payload = new FormData(form);
            if (editId) {
                // PHP receives multipart file uploads reliably through POST; Laravel applies this as PATCH.
                payload.set("_method", "PATCH");
                method = "POST";
            }
        } else {
            payload = Object.fromEntries(new FormData(form).entries());
            delete payload.cover;
            payload.genre = payload.genre.trim() || null;
            payload.description = payload.description.trim() || null;
        }

        submitButton.disabled = true;
        submitButton.textContent = editId ? "Menyimpan..." : "Mengirim...";
        form.setAttribute("aria-busy", "true");

        try {
            const response = await apiFetch(editId ? `/creator/media/${editId}` : "/creator/media", {
                method,
                body: payload,
            });

            resetForm();
            setStatus(formStatus, editId ? "Konten berhasil diperbarui." : "Konten berhasil ditambahkan.", "success");
            await loadCreatorMedia();
            window.dispatchEvent(new CustomEvent("flipplay:media-updated", { detail: response.data }));
        } catch (error) {
            if (error instanceof ApiError && error.payload?.errors) {
                showFieldErrors(error.payload.errors);
            }
            setStatus(formStatus, error.message || "Konten gagal disimpan. Coba lagi.", "error");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = form.dataset.editId ? "Simpan perubahan" : "Tambah konten";
            form.removeAttribute("aria-busy");
        }
    }

    async function deleteMedia(id, button) {
        const item = creatorMedia.find((media) => media.id === id);
        if (!item || !window.confirm(`Hapus konten “${item.title}”?`)) return;

        button.disabled = true;
        const originalLabel = button.textContent;
        button.textContent = "Menghapus...";
        setStatus(libraryStatus, "Menghapus konten...");
        try {
            await apiFetch(`/creator/media/${id}`, { method: "DELETE" });
            await loadCreatorMedia();
            setStatus(libraryStatus, "Konten berhasil dihapus.");
            window.dispatchEvent(new CustomEvent("flipplay:media-updated", { detail: { id } }));
        } catch (error) {
            setStatus(libraryStatus, error.message || "Konten gagal dihapus.", "error");
        } finally {
            button.disabled = false;
            button.textContent = originalLabel;
        }
    }

    form.addEventListener("submit", saveMedia);
    coverInput.addEventListener("change", () => {
        clearFieldErrors();
        const file = coverInput.files?.[0];
        if (!file) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type) || file.size > 2 * 1024 * 1024) {
            showFieldErrors({ cover: ["Pilih gambar JPG, PNG, atau WebP dengan ukuran maksimal 2 MB."] });
            coverInput.value = "";
            showCoverPreview();
            return;
        }

        showCoverPreview(URL.createObjectURL(file), "Pratinjau file baru");
    });
    cancelButton.addEventListener("click", resetForm);
    refreshButton.addEventListener("click", loadCreatorMedia);

    mediaList.addEventListener("click", (event) => {
        const editButton = event.target.closest("[data-edit-media]");
        if (editButton) {
            const item = creatorMedia.find((media) => media.id === Number(editButton.dataset.editMedia));
            if (item) startEditing(item);
            return;
        }

        const deleteButton = event.target.closest("[data-delete-media]");
        if (deleteButton) deleteMedia(Number(deleteButton.dataset.deleteMedia), deleteButton);
    });

    window.addEventListener("flipplay:auth-changed", (event) => updateAccess(event.detail));
    updateAccess(getAuthSession()?.user
        ? { ...getAuthSession().user, role: getAuthSession().role }
        : null);
}
