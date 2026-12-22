# FrameFit integration audit

## Result
The three submitted modules have been placed in one repository layout (`client/`, `server/`, `database/`). Several source-level integration mismatches were corrected. This is **not yet a fully verified presentation build** because dependencies, a live Atlas connection, and browser/camera testing were not available in this run.

## API route review
Backend implements the planned route groups:
- Auth: register, login, logout, current user
- Frames: public list/detail; admin create/update/deactivate
- Admin: list users and enable/disable status
- Looks: list/create/rename/delete and public share lookup
- Favourites: list/add/remove

The route names and `/api` prefix match the team plan. Bearer JWT auth and server-side admin/ownership checks are present. Registration forces the `user` role; password hashes are excluded from safe user responses. Logout is intentionally stateless and only clears the browser token.

## Corrections made in integrated copy
1. Frontend upload URL resolution now uses the API origin configured in `VITE_API_URL`, rather than hardcoding localhost.
2. `Frame.modelUrl` is optional in the database schema, matching the frontend's optional-GLB listing flow.
3. Seed model URLs now reference actual bundled GLB files copied into `server/uploads/models/`.
4. Client `.env.example` defaults to real API mode (`VITE_USE_MOCKS=false`).
5. Secret-bearing `.env` files were excluded; safe `.env.example` templates were added.

## Blocking / incomplete items before claiming “perfect”
- **Saved looks are not integrated into the customer UI.** Backend endpoints and client API methods exist, but the current router does not mount the SavedPage or SharedPage, and the active try-on flow does not create saved looks. The development plan's save/reload and share-link demo requirements are therefore not met end-to-end.
- The frontend README describes mock mode and mock admin credentials. Do not use these as real API credentials. The integrated client env template explicitly selects real API mode.
- GLB material names, face fit scale/offset calibration, and model orientation still require checking in the actual browser with the chosen GLBs. Seed `modelConfig` has extra orientation/material metadata, but the try-on engine currently consumes `scale`, `offsetY`, and `offsetZ`.
- Admin UI allows a product to omit a GLB, now supported by the schema; test that path against Atlas.
- No real MongoDB Atlas connection, seed run, API-to-database integration test, file upload test, Vite production build, or webcam hardware test was run.
- Uploads are local filesystem storage; persistent hosting needs a persistent/shared volume or object storage.
- Cart is browser-local and checkout/payment is outside the supplied API contract.

## Checks performed
- Inspected the uploaded development plan, frontend, backend, database models, seed script, API tests, and integration notes.
- Verified all 30 non-JSX JavaScript/MJS source files in the integrated copy with `node --check`: **0 syntax failures**.
- Backend tests and Vite build were not run because the integrated copy does not include installed dependencies. Run the commands in `README_INTEGRATION.md` on the demo laptop.

## Security action — do this immediately
One uploaded database `.env` contained an Atlas connection URI and seed account credentials. Treat those values as exposed: rotate the MongoDB database-user password, change the seed admin/test passwords, and replace the Atlas URI in private local `.env` files. Do not reuse the uploaded values or share `.env` in the presentation.
