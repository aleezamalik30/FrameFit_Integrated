# FrameFit — integrated handoff

This folder combines the supplied frontend, backend, and database modules.

## Folder layout
- `client/` — React + Vite frontend
- `server/` — Express REST API and uploaded GLB assets
- `database/` — Mongoose models and seed script

## Configure (do not commit .env)
1. In `database/`, copy `.env.example` to `.env`, set the Atlas URI and strong private seed passwords.
2. In `server/`, copy `.env.example` to `.env`, set the same Atlas URI and a unique JWT_SECRET of at least 32 characters.
3. In `client/`, copy `.env.example` to `.env`. It is set to real API mode (`VITE_USE_MOCKS=false`).
4. Keep the three folders side-by-side exactly as provided. The server's default `DATABASE_MODULE=../database/index.js` resolves correctly from `server/`.

## Start (three terminals)
Terminal 1:
```sh
cd database
npm install
npm run check
npm test
npm run seed
```
Terminal 2:
```sh
cd server
npm install
npm test
npm start
```
Terminal 3:
```sh
cd client
npm install
npm run build
npm run dev
```
Open `http://localhost:5173`; API is `http://localhost:5000/api`. The server's `CLIENT_URL` must be `http://localhost:5173` to permit browser requests from Vite.

## Integration fixes applied
- Client upload asset URLs now use the configured API origin instead of hardcoding localhost:5000.
- Database Frame.modelUrl is optional, matching the frontend's optional-GLB product flow.
- Seed model URLs now point at GLBs actually included in `server/uploads/models/`.
- Real API mode is enabled in the client environment template.
- Uploaded `.env` credentials were deliberately excluded. Configure private values locally.

## Important remaining verification
This is a source-level integration, not a verified live deployment. Backend and database tests and the client production build pass locally, but this does not verify the configured Atlas URI or browser camera. Before presenting:
- Run the commands above on the presentation laptop and confirm Atlas connectivity and browser camera behavior.
- Confirm Atlas IP access and credentials; run seed only against the intended demo database.
- Test real admin login, frame create/edit/deactivate, multipart image/GLB upload, guest catalogue, registration/login, favourites, and try-on in Chrome.
- Test webcam permission denied/no camera and confirm no video is sent to the API.
- The current frontend has API methods for saved looks and shared looks, but the saved-look pages are not connected in the current router/customer flow. Do not claim save/reload or share-link UI is complete until that flow is implemented and tested.
- The backend's logout endpoint is stateless: the frontend clears its token; server-side token revocation is not implemented.
- Cart contents are local-only; placing an order persists the order in MongoDB using server-side frame prices. Payment processing is not implemented.
- Contact messages (name, email, message) and newsletter subscriptions are stored in MongoDB when the client is in real API mode.
- Upload storage is local disk. For a hosted deployment, use persistent/shared storage.

## Security
Never commit `.env`, Atlas credentials, JWT secrets, seed passwords, `node_modules`, or real user data. Rotate any credential that was included in a shared/uploaded `.env` file.
