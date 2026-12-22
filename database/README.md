# FrameFit database module

A standalone CommonJS Mongoose module for FrameFit. It owns only `database/`; it does not rewrite Fatima's backend or Amna's frontend.

## 1. Inspection and compatibility

The Team Development Plan and Final Integration Instructions define the required exports and field contract. The uploaded `optix (3).zip` contains a Vite/React frontend and 3D assets, **not Fatima's backend/server source**. This module is therefore aligned to the written contract, but exact backend controller imports and query assumptions still require Fatima to verify.

Required import from `server/`:

```js
const { connectDB, User, Frame, SavedLook, Favourite, Order, Subscriber, Message } =
  require(process.env.DATABASE_MODULE || '../database/index.js');
```

The module also exports `disconnectDB` as a shutdown helper. `Order`, `Subscriber`, and `Message` store checkout orders, newsletter subscriptions, and contact submissions for the integrated storefront.

## 2. Folder placement

Place this folder beside `server/` and `client/`:

```text
FrameFit/
  client/
  server/
  database/
    index.js
    models/
    scripts/
    tests/
    package.json
    .env.example
    README.md
```

## 3. Windows / VS Code setup

Install Node.js 20 or newer. MongoDB does not need to be installed locally.

Open the FrameFit repository in VS Code. Open Terminal → New Terminal:

```powershell
cd database
npm install
Copy-Item .env.example .env
```

Open `database/.env` and set the Atlas URI and unique seed account values. Never paste the URI/password into chat, source code, screenshots, Git, or the frontend.

Atlas setup:
1. Create a MongoDB Atlas project and cluster.
2. Create a database user with a strong password.
3. In Network Access, allow the development IPs used by the team.
4. Use database name `framefit` in the connection URI.
5. Keep the URI private in `database/.env` for seeding and share it privately with Fatima for `server/.env`.

URI shape (replace placeholders privately):

```text
mongodb+srv://<db-user>:<db-password>@<cluster-host>/framefit?retryWrites=true&w=majority
```

## 4. Seed accounts and sample frames

Set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_TEST_EMAIL`, and `SEED_TEST_PASSWORD` in `database/.env` before running the seed. Optional display names and `BCRYPT_ROUNDS` are also supported (default 12). Use passwords of at least 8 characters and no more than bcrypt's 72-byte input limit.

Run:

```powershell
npm run seed
```

The script hashes both passwords with bcryptjs, upserts the admin and test user, and inserts/updates five eyewear frames. It does not create admin accounts through public registration.

## 5. Tests

```powershell
npm test
npm run check
```

The tests use `mongodb-memory-server`, so no local MongoDB service or Atlas account is needed. On first run, it may download a MongoDB binary, which may require internet access. Coverage includes connection lifecycle, email normalization/uniqueness, hidden password hash, validation, customization round-trip, HTTPS snapshot validation, store-model validation, favourite compound uniqueness, and CRUD.

## 6. Backend integration (Fatima)

From `server/`, Fatima can use:

```js
const db = require(process.env.DATABASE_MODULE || '../database/index.js');
await db.connectDB(process.env.MONGODB_URI);
```

Set `server/.env` privately:

```env
PORT=5000
MONGODB_URI=<private Atlas URI>
JWT_SECRET=<unique random secret of at least 32 characters>
CLIENT_URL=http://localhost:5173
JWT_EXPIRES_IN=7d
DATABASE_MODULE=../database/index.js
```

For login, `passwordHash` is hidden by default. The backend must explicitly select it:

```js
const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
```

For API responses, explicitly serialize only safe user fields (`_id`, `name`, `email`, `role`, `isDisabled`, `createdAt`). Never send `passwordHash`. `select: false` is an additional safeguard, not a substitute for safe response shaping.

The API contract uses string IDs and ISO date strings. Mongoose ObjectIds serialize as strings in JSON, but Fatima should shape response objects deliberately. `createdBy`, `userId`, and `frameId` are ObjectId references.

## 7. Amna asset coordination

The uploaded frontend's model registry expects `public/models/glasses.glb`; its model README says customisable GLB meshes should be named `frame` and `lens`. The database seed uses `/uploads/models/glasses.glb` because the shared handoff specifies backend-served upload paths under `/uploads/`.

Before integration, Amna and Fatima must agree where the GLB is served. If Fatima serves it from `server/uploads/models/glasses.glb`, copy Amna's approved `client/public/models/glasses.glb` there and verify that `http://localhost:5000/uploads/models/glasses.glb` resolves. The database ZIP does not include uploaded assets.

The seed's `modelConfig.scale: 2.9` follows the frontend's glasses target-size constant. Orientation and anchor offsets are provisional zero values, not visually verified. Amna must confirm real GLB alignment and the `frame`/`lens` material mapping. `imageUrls` are empty because no approved catalogue product images were present in the uploaded frontend ZIP.

## 8. Saved customization

The basic shared `POST /looks` fields are `frameId`, `frameColour`, `lensTint`, and `name`. The final handoff additionally requires optional nested customization:

```json
{
  "customization": {
    "parts": {
      "frame": { "color": "#111827", "material": "matte", "texture": "none", "emissiveOn": false },
      "lens": { "color": "#F8FAFC", "material": "glass", "texture": "none", "emissiveOn": false }
    }
  }
}
```

This extension is implemented in SavedLook. Allowed materials and textures follow the uploaded frontend presets (`matte`, `glossy`, `metallic`, `glass`; textures `none`, `leather`, `fabric`, `wood`). The frontend uses `color` inside each part, while the top-level contract uses `frameColour` and `lensTint`. Fatima must accept and return nested `customization` for full design round-trip. If backend validation strips unknown fields, agree the change before enabling full customizer save.

## 9. Known limits / team verification required

- **Fatima:** the uploaded ZIP has no backend source, so exact controller imports, model method assumptions, password query, and request validation could not be compared to implementation. Verify imports and exact field names.
- **Fatima:** confirm nested `customization.parts.frame/lens` is accepted and returned, refs are populated as needed, dates/IDs are serialized as the API contract specifies, and safe user objects exclude the password hash.
- **Amna:** confirm actual GLB mesh names, scale, orientation, anchor offsets, material mapping, and final served asset URL. The seed's backend URL is a proposed integration path, not a tested live URL.
- **Amna:** provide approved catalogue image files/URLs; `imageUrls` are intentionally empty rather than fabricated.
- **Team:** approve `modelConfig` values, asset paths, and the optional customization extension before merge.

## 10. Verification record

This environment did not have `mongoose`, `bcryptjs`, `dotenv`, or `mongodb-memory-server` installed, and package installation / Atlas credentials were not available. Therefore **no live Atlas connection, Mongoose runtime test, CRUD test, unique-index test, or backend integration test is claimed as passed here**. The automated suite is included for the team to run after `npm install`. `npm run check` is a dependency-free syntax check.

Fatima's reported backend HTTP test passed using in-memory model doubles according to the final handoff; that does not verify Atlas or live integration.
