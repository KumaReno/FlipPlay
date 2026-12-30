# FlipPlay frontend

Static HTML, Tailwind CSS, and browser JavaScript frontend. The media grid reads the FlipPlay Laravel API. Signed-in users and creators can add/remove each item from their personal collection and switch the grid to **Koleksiku**; creators also manage catalog content in Creator Studio.

## Run locally

Requirements: Node.js/npm and PHP 8.2+ (or any static HTTP server).

```powershell
npm install
npm run build:css
php -S 127.0.0.1:5500 -t .
```

Open `http://127.0.0.1:5500`. Run the Laravel API separately on `http://127.0.0.1:8000` (setup instructions are in the repository root README). Do not open the page with `file://`. If you use another frontend host or port, add that exact origin to `CORS_ALLOWED_ORIGINS` in the backend `.env`.

## API configuration

Set the single API origin in [`src/config.js`](src/config.js):

```js
export const API_BASE_URL = "http://127.0.0.1:8000/api";
```

The shared `apiFetch` client in `src/api-client.js` adds JSON headers, JWT bearer authentication, and parses API errors. It leaves the browser-managed `Content-Type` unset for `FormData` uploads.

## Source layout

```text
index.html                 Page structure and auth/creator forms
src/main.js                Application entry point
src/config.js              Central API base URL
src/api-client.js          Shared Fetch API and JWT request handling
src/auth.js                Login, registration, logout, and session refresh
src/auth-session.js        Browser session storage helpers
src/media-service.js       Public API catalog request and data normalization
src/media-explorer.js      Catalog loading, search, filters, and retry
src/media-view.js          Cards and loading/error/empty states
src/collection-service.js  Personal collection API calls
src/creator-studio.js      Creator media CRUD and cover upload
src/character-carousel.js  Featured character carousel
src/music-player.js        Music control and page visibility behavior
src/main.css               Tailwind entry point and custom styles
src/output.css             Generated stylesheet; do not edit by hand
```

## Current limits

The contact form still needs a backend endpoint. The project is a discovery/catalog prototype, not a streaming or reading service. Confirm image/music usage rights before any public or commercial deployment.
