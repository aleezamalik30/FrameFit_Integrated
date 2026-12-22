# FrameFit backend — Fatima
Node.js 20+ / Express / MongoDB Atlas via Aleeza's database module.

## Setup (Windows PowerShell, VS Code)
Place this server/ folder beside database/ in the shared repository.
```
cd server
npm install
Copy-Item .env.example .env
# Edit .env privately: Atlas URI, JWT_SECRET (at least 32 random characters)
npm test
npm start
```
API: http://localhost:5000/api. Frontend origin: http://localhost:5173.
No local MongoDB required. Atlas must allow your IP and database user.
Do not commit .env or uploads. Use a strong unique secret and password.

## Required database adapter
DATABASE_MODULE defaults to ../database/index.js (relative to server/).
It must be a CommonJS module exporting {connectDB, User, Frame, SavedLook, Favourite}.
connectDB(uri) must return a promise resolving after connection. Models must be
Mongoose models with the exact fields in the team plan; timestamps and unique
email / (userId,frameId) indexes are the database owner's responsibility.
If Aleeza uses different exports, adapt src/config/database.js, not duplicate schemas.
User.passwordHash must be selected by login queries (if select:false, explicitly
select it in the login query). Never expose it in API responses.
The backend cannot start against Atlas until this module and credentials exist.
No production database schemas are included by design.

## Full FORMA designs — contract approval required
The original glasses entries have parts frame and lens; each part has color,
material, texture and emissiveOn. The plan's two hex fields alone cannot preserve
all of this. POST /looks accepts optional customization:{parts:{frame:{color,
material,texture,emissiveOn},lens:{...}}}. Aleeza must add a Mixed or explicit
subdocument customization field to SavedLook before using this extension.
Without it the API returns 409 rather than silently discarding the design.
The frontend must map its product IDs to MongoDB frame IDs and reconstruct its
original design object from customization.parts on restore. Existing localStorage
designs are not automatically migrated. modelConfig is passed through for the
frontend to interpret; agree scale, orientation and anchor values per GLB.
The reference JSON contains the 50 original glasses entries only; it is NOT a seed
script. Original source has glasses.glb and dist models with several glasses
variants; Aleeza must choose and seed actual asset URLs and frame types.
The backend does not modify the original frontend or run face tracking.
Webcam frames stay on the device. Snapshot upload/storage is not implemented; optionalSnapshotUrl accepts an HTTPS URL
provided by the client. Only submit with user consent; shared links expose this URL.
No webcam video is uploaded by this server.

## API
All paths below start /api. JSON success {success:true,data:...}; errors
{success:false,message:...}. Bearer token for protected routes.
- POST /auth/register {name,email,password}; returns data:{user,token}
- POST /auth/login {email,password}; returns data:{user,token}
- POST /auth/logout; client must discard token (no server-side revocation)
- GET /auth/me
- GET /frames? q, type, colour, lensTint, sort, page (omit space after ?).
  colour and lensTint are hex; sort name,-name,price,-price; 50 per page.
- GET /frames/:id
- POST /frames (admin); PATCH /frames/:id (admin); DELETE /frames/:id (admin, soft delete)
- GET /admin/users; PATCH /admin/users/:id/status {isDisabled:boolean}
- GET /looks; POST /looks {frameId,frameColour,lensTint,name,customization?}
- PATCH /looks/:id {name}; DELETE /looks/:id (owner only)
- GET /looks/shared/:token (public, read-only)
- GET /favourites; POST /favourites/:frameId; DELETE /favourites/:frameId
- POST /orders {customer,email,city,address,items:[{frameId,qty}]}; stores an order using database frame prices
- POST /subscribers {email}; idempotently adds a newsletter subscriber
- POST /messages {name,email,message}; stores a contact message and sender details

The database adapter must export Order, Subscriber and Message in addition to the account/catalogue models.
Set CLIENT_URL to the frontend origin (normally http://localhost:5173) in server/.env.
Frames use name, type (glasses style), description, price, colours:[{name,hex}],
lensTints:[{name,hex}], materials:[string], modelConfig:object, isActive.
POST/PATCH frames accept JSON or multipart. Multipart fields images (up to 5)
and model (one GLB); JSON-encode arrays/objects. Asset URLs are relative /uploads/...
and must be prefixed with the API origin in the frontend. File size 20 MB each;
PNG/JPEG/WebP and GLB signatures checked, not a full asset safety validator.
PATCH replaces image list when new images are supplied. Uploaded files are local
to the server; persistent deployment requires a shared volume or object storage.
Unused files can remain after failed writes or replacements; clean up manually.
Admin accounts must be provisioned privately by Aleeza's seed script, not registration.

## Integration
Aleeza: supply module, seed admin/test user and frames, confirm modelConfig and
customization extension. Fatima: configure env and test API. Amna: set
VITE_API_URL=http://localhost:5000/api, use Bearer token and the response envelope.
Resolve relative asset URLs against http://localhost:5000 (not port 5173).
Use /looks/shared/:token to build a frontend share page; token is in create response.
Admin-only routes check the current database role; disabled users cannot use tokens.
Public catalogue returns active frames only. Saved looks reference frames; inactive
frames cannot be shared. Private looks are scoped to the authenticated user.

## Git and integration day
```
git switch -c feature/backend
git add server
git commit -m "Implement FrameFit backend APIs"
```
Merge database first, backend second, frontend third on an agreed integration branch.
Run npm test, seed DB, start API and frontend; test registration, login, admin CRUD,
upload, 3D model load, webcam permission/denial, customization save/reload, favourites,
share link, disabled user, ownership, and mobile layout. Never commit secrets.

## Verification and limitations
Tests use in-memory model doubles and real HTTP routing/JWT/bcrypt; run npm test
after installing dependencies. They do not verify real MongoDB schemas, Atlas,
browser camera, asset rendering or frontend integration. No live Atlas credentials
or Aleeza database module were supplied. Rate limiting, production storage,
server-side token revocation and snapshot storage are not included. Add production
hardening before public deployment. Orders are stored, but payment processing is not implemented.
