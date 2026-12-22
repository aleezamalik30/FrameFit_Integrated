# FrameFit — Frontend (Amna)

React + Vite frontend adapted from FORMA and narrowed to glasses. It runs independently in mock mode while the backend and database modules are developed by Fatima and Aleeza.

## Run the frontend (no backend required)

Requirements: Node.js 20+ and npm. In PowerShell, from the folder containing this README and `package.json`:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The example environment enables mock mode. Keep `VITE_USE_MOCKS=true` while working independently. If you set it to `false` before the API is running, API-backed pages will show a connection error. Restart Vite after every `.env` change. Do not run `Copy-Item .env.example .env` again after editing `.env`, because it overwrites your settings.

## Demo admin

- URL: `http://localhost:5173/admin/login`
- Email: `admin@framefit.demo`
- Password: `FrameFitAdmin123!`

After login, the dashboard is at `/admin`. These credentials are for local mock mode only; the real backend must provision an admin account privately through its database seed process.

## Mock-mode behaviour

- Four sample frames are included: Aviator Classic, Round Studio, Wayfarer Everyday and Browline Edit.
- Mock-created frames, registered demo users, favourites and cart items persist in this browser's localStorage across refreshes. They are not written to MongoDB and are not shared between browsers/computers.
- In mock mode, uploaded product photographs are compressed and stored in this browser for local demonstration. Real image/GLB uploads and persistent asset URLs require Fatima's running backend.
- To reset local demo data, open browser DevTools → Application/Storage → Local Storage → `http://localhost:5173`, delete `framefit:mock-state` and `framefit:token`, then refresh.

## Customer experience

- `/` home
- `/explore` glasses catalogue with search, filters and sorting
- `/product/:id` product details, photo gallery, available options and Add to cart
- `/cart` local demo cart and quantity controls
- Contact Us section; messages are stored by the API in real mode
- Home-page newsletter signup; subscribers are stored by the API in real mode
- `/try-on/:id` webcam virtual try-on for a product with a GLB model
- `/login`, `/register` (also available from the Account link)
- `/favourites`

The customer-facing customisation studio and saved-look flow have been removed. Product cards open product details instead. The product detail page shows admin-uploaded photos, description, price and available frame/lens options. Customers cannot redesign a shop's physical product.

## Shop admin

- `/admin/login` then `/admin`
- Add/edit/deactivate products and manage customer accounts.
- Product photographs are required for a polished listing; upload up to five clear views (front, side, angled and close-up).
- A GLB model is optional. A product can be listed and added to cart using ordinary photos without a GLB. A compatible GLB is required only for the 3D virtual try-on feature.
- In mock mode, uploaded photos are resized and stored in browser localStorage. In real mode, image and optional GLB files are sent as multipart uploads to Fatima's API.

## Orders and payment boundary

The cart is browser-local and persists in localStorage. Place order submits contact and delivery details to the API, which stores the order and recalculates prices from the database. The confirmation is not a payment receipt: payment processing, shipping charges, tax and stock reservation are not implemented.

## Virtual try-on

Route: `/try-on/:id`. Source: `src/tryon/` (engine) and `src/pages/TryOnPage.jsx` (page).

How it works, in short:

1. **Tracking** (`tryon/tracker.js`): MediaPipe Face Landmarker finds 478 face points in every video frame. The tracker files are served from this project (`public/mediapipe`), so it also works offline. `npm run dev` / `npm run build` copy the WebAssembly files there automatically (`scripts/copy-mediapipe.mjs`); the model file `face_landmarker.task` is committed.
2. **Pose** (`tryon/pose.js`): from the landmarks we compute the head's position (in centimetres in front of the camera), its real size, and its full 3D rotation (yaw, pitch, roll). The glasses are scaled to a real-world frame width, so they fit each face.
3. **Smoothing** (`tryon/smoothing.js`): a One-Euro style filter removes jitter without adding lag.
4. **Rendering** (`tryon/TryOnEngine.js`): a Three.js scene using a real perspective camera. Physically based frame and lens materials with reflections, soft contact shadows on the face, an invisible face and skull that hide the far temple arm when the head turns, and lighting matched to the room (brightness and colour are sampled from the video).
5. **Options**: frame colour, lens tint and finish come from the product's own `colours`, `lensTints` and `materials`. Size and height sliders let the user fine-tune the fit.
6. **Fallbacks**: "Use a photo" works without any camera; permission-denied, no-camera, busy-camera, no-face and missing-model cases show clear messages.

Open the site at `http://localhost:5173` or HTTPS (cameras are blocked on plain HTTP over a network). Webcam video never leaves the browser; photos are processed locally and snapshots are download-only.

**Model requirements for a GLB to look right:** the front of the glasses faces +Z, the origin is at the centre of the bridge, units are arbitrary (the engine scales by the frame's front width, taken from meshes whose names contain `rim`; if there are none, the whole model width is used). Name lens meshes with `lens` in the name; everything else is treated as frame. Optional `modelConfig`: `scale`, `offsetY`, `offsetZ` (cm).

**Honest limits:** a normal webcam has no depth sensor, so fit is approximate (the Size/Height sliders exist for that reason). Face width is estimated from average adult proportions. The bundled GLBs are simple procedural shapes; artist-made models will look noticeably better with this engine. Debug hook: open `/try-on/:id?debug` and use `window.__tryOn` in the console.

## API integration later

Only after Fatima's server and Aleeza's database module are running, set:

```env
VITE_API_URL=http://localhost:5000/api
VITE_USE_MOCKS=false
```

Restart Vite. `src/lib/api.js` is the single API boundary. It uses Bearer tokens and follows the agreed response envelope `{success:true,data:...}`. Catalogue, auth, admin and favourites use the agreed API routes. Uploaded `/uploads/...` URLs are resolved against the backend origin.

Frame multipart uploads use `images` (up to five) and `model` (one GLB); arrays/objects such as `colours`, `lensTints`, `materials`, and `modelConfig` are JSON-encoded. Never put database credentials in this frontend folder.

## Verification status

Source imports and JSX syntax were checked. A full production Vite build and browser/hardware test could not be run in this environment because dependency installation did not complete. Run `npm install` and `npm run build` on the development machine before handoff. Backend/Atlas connectivity and real uploads are intentionally deferred to the joint integration stage.
