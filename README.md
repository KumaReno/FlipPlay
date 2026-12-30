# FlipPlay

FlipPlay is a small full-stack coursework project: a static HTML/Tailwind frontend, a Laravel JSON API, and a standalone Module 3 PHP demo.

## Project layout

```text
frontend/                 Static website and browser JavaScript
backend/                  Laravel 12 REST API, JWT auth, SQLite, and Postman files
coursework/modul3-demo/   Standalone PHP OOP CLI demo
```

## Requirements

- PHP 8.2 or newer and Composer
- Node.js and npm
- PowerShell commands below are for Windows; equivalent commands work in another shell

## Run the backend

In PowerShell, from the repository root:

```powershell
Set-Location backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
composer install
if (!(Test-Path database/database.sqlite)) { New-Item -ItemType File database/database.sqlite | Out-Null }
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

The backend `.env.example` uses SQLite, sets `APP_URL` to `http://127.0.0.1:8000`, and allows the frontend's default local origins on port `5500`. If you serve the frontend on another port or hostname, update `CORS_ALLOWED_ORIGINS` in `backend/.env` with the exact origin (comma-separated for multiple origins). Keep `.env` local; it contains generated secrets and environment-specific settings. The seeder adds sample media and these local demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| User | `demo@flipplay.test` | `password` |
| Creator | `creator@flipplay.test` | `password` |

These credentials are for local coursework only. The public registration endpoint always creates a `user`; it does not let clients assign themselves the creator role.

## Run the frontend

Open a second PowerShell window from the repository root:

```powershell
Set-Location frontend
npm install
npm run build:css
php -S 127.0.0.1:5500 -t .
```

Visit `http://127.0.0.1:5500`. Keep the backend running in the first window. Do not open `index.html` with a `file://` URL. Sign in to use the **Simpan ke koleksi** / **Hapus dari koleksi** controls and the **Koleksiku** grid filter. The frontend API base URL is configured once in [`frontend/src/config.js`](frontend/src/config.js); update `API_BASE_URL` there when the backend runs at another origin.

## API overview

All paths below are relative to `http://127.0.0.1:8000/api`. Requests that send JSON should include `Accept: application/json` and `Content-Type: application/json`. Protected requests use `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a user account |
| `POST` | `/auth/login` | Public | Log in and receive a JWT |
| `GET` | `/auth/me` | User or creator | Read the current account |
| `POST` | `/auth/logout` | User or creator | Invalidate the current JWT |
| `GET` | `/media` | Public | List the catalog |
| `GET` | `/media/{media}` | Public | Read one media item |
| `POST` | `/media` | Creator | Create media (creator alias) |
| `PUT`, `PATCH`, `DELETE` | `/media/{media}` | Owning creator | Update or delete media (creator aliases) |
| `GET` | `/creator/media` | Creator | List the creator's media |
| `POST` | `/creator/media` | Creator | Create media owned by the current creator |
| `GET` | `/creator/media/{media}` | Owning creator | Read owned media |
| `PUT`, `PATCH` | `/creator/media/{media}` | Owning creator | Update owned media |
| `DELETE` | `/creator/media/{media}` | Owning creator | Delete owned media |
| `GET` | `/users/{user}/collection` | User or creator | Read the current user's collection |
| `POST` | `/users/{user}/collection/{media}` | User or creator | Add media to the current user's collection |
| `DELETE` | `/users/{user}/collection/{media}` | User or creator | Remove media from the current user's collection |
| `GET` | `/user` | User or creator | Read the authenticated user (legacy endpoint) |

Media fields are `title` (required and unique), `type` (`anime` or `manga`), `genre`, and `description`. A creator can send either `cover_url` or a `cover` image file. Uploads accept JPEG, PNG, or WebP up to 2 MB. For a multipart edit, send `POST` with `_method=PATCH`; this lets PHP parse the file upload. Uploaded image URLs are returned as `cover_url` and require the `storage:link` symlink.

Laravel validation failures use HTTP `422` with a `message` and an `errors` object keyed by field. Protected endpoints return `401` without a valid JWT and `403` if the account lacks the creator role or does not own the requested media.

## Postman

Import [`backend/postman/FlipPlay API.postman_collection.json`](backend/postman/FlipPlay%20API.postman_collection.json) and [`backend/postman/FlipPlay Local.postman_environment.json`](backend/postman/FlipPlay%20Local.postman_environment.json). Select the **FlipPlay Local** environment. The environment includes the local API URL and seeded demo credentials; the `token`, `userId`, and `mediaId` variables are filled by request scripts as requests succeed.

Suggested flow:

1. Run **Auth / Login creator** to set the bearer token and account ID.
2. Use **Creator media** requests to list, create, read, update, upload a cover, and delete owned media.
3. Run **Auth / Login user** to switch to the user token before trying collection requests.
4. For an upload request, select a JPG, PNG, or WebP file in Postman's `cover` form-data field.

## Module 3 CLI demo

```powershell
Set-Location coursework/modul3-demo
composer install
composer demo
composer test
```
