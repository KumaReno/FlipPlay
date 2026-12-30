# FlipPlay API

Laravel 12 JSON API with SQLite, JWT authentication, role-protected creator media CRUD, and user media collections.

## Local setup

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
composer install
if (!(Test-Path database/database.sqlite)) { New-Item -ItemType File database/database.sqlite | Out-Null }
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

The seeder creates `demo@flipplay.test` and `creator@flipplay.test`, both with password `password`, and a small public media catalog. These are local demonstration credentials only. New registrations are assigned the `user` role. To grant creator access to another local account, use `php artisan tinker` and set its `role` to `App\Models\User::ROLE_CREATOR`.

## Endpoint groups

API prefix: `http://127.0.0.1:8000/api`.

| Methods | Paths | Access |
| --- | --- | --- |
| `POST` | `/auth/register`, `/auth/login` | Public |
| `GET` | `/auth/me` | Bearer JWT |
| `POST` | `/auth/logout` | Bearer JWT |
| `GET` | `/media`, `/media/{media}` | Public |
| `POST` | `/media` | Creator JWT (alias) |
| `PUT`, `PATCH`, `DELETE` | `/media/{media}` | Owning creator JWT (aliases) |
| `GET`, `POST` | `/creator/media` | Creator JWT |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/creator/media/{media}` | Owning creator JWT |
| `GET`, `POST`, `DELETE` | `/users/{user}/collection[/{media}]` | Bearer JWT; own collection only |
| `GET` | `/user` | Bearer JWT; legacy current-user route |

Use `Accept: application/json` on requests. Send `Authorization: Bearer <token>` for protected routes. Creator media fields: `title` (required, unique), `type` (`anime` or `manga`), optional `genre` and `description`, and either `cover_url` or an uploaded `cover`. Uploads accept JPEG/PNG/WebP up to 2 MB. Send multipart edits as `POST` with `_method=PATCH`. Files are saved on the public disk and served through the `public/storage` symlink.

Validation errors return `422` and an `errors` object keyed by field. Authentication failures return `401`; role or ownership failures return `403`.

## Postman

Import `postman/FlipPlay API.postman_collection.json` and select the `FlipPlay Local` environment from `postman/FlipPlay Local.postman_environment.json`. Login Creator sets a JWT and ID for creator requests; Login User switches the environment to the user account for collection requests. Choose a local file manually in the upload request's `cover` field.

See the repository root README for full frontend/backend workflow and request sequence.
