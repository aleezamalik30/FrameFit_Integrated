# FrameFit frontend integration notes

## Source inspection
- Original FORMA/Optix source was used as the visual and 3D baseline.
- The original design system, shared icon system, WebGL guard, React Three Fiber viewer, camera rig, procedural fallback and glasses model assets are retained where they support product previews and virtual try-on. The customer-facing customisation studio is no longer routed or linked.
- Shoes, watches, jewellery and home decor are excluded. A simple browser-local shopping cart is now included for frontend demonstration; checkout/payment is not implemented.
- The prepared glasses GLBs from the original distribution bundle are included: aviator, browline, rectangle, round, square and wayfarer.

## Fatima backend contract
The client calls the backend paths exactly as supplied:
- Auth: `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`
- Catalogue: `/frames`, `/frames/:id`
- Admin: `/frames` POST/PATCH/DELETE, `/admin/users`, `/admin/users/:id/status`
- Looks: `/looks` GET/POST, `/looks/:id` PATCH/DELETE, `/looks/shared/:token`
- Favourites: `/favourites`, `/favourites/:frameId`

The HTTP client is centralised in `src/lib/api.js`. Real requests use the `VITE_API_URL` origin, attach bearer tokens to protected routes, preserve FormData multipart boundaries, unwrap the success envelope and surface backend messages. Mock records live in `src/data/mockData.js`.

## Contract limitations / coordination
1. The customer-facing customisation studio and saved-look UI are removed from the current shopping flow. The legacy looks API functions remain in the API client for later team decisions but are not part of the product purchase journey.
2. `modelConfig.scale` is applied by the studio when numeric. Other calibration metadata (front orientation, anchor offsets, material-name mapping) needs a per-asset agreement with Aleeza and is not silently guessed.
3. Product detail pages display admin-uploaded product images, description, price and available options. A GLB is optional for listing a product; virtual try-on is offered only when a model is configured. In mock mode, images are compressed and saved in browser localStorage; real mode sends multipart uploads to the backend.
4. Virtual try-on: the webcam page now uses full 3D head pose (position, real-world scale, yaw/pitch/roll) from MediaPipe landmarks, a perspective Three.js scene, face/skull occluders, contact shadows, PBR materials and room-light matching. See "Virtual try-on" in README.md. Calibration metadata beyond `modelConfig.scale/offsetY/offsetZ` still needs a per-asset agreement with Aleeza.
5. The cart is local browser state only. Checkout, payment, order creation, shipping, tax and stock reservation need a separately agreed backend contract. Snapshot composition is local and download-only.

## Verification boundary
- JSX files were parsed with the installed TypeScript JSX parser; plain JavaScript modules passed `node --check`; relative imports were checked.
- `npm install` did not complete within the available execution window, so a Vite production build was not completed.
- No browser, webcam hardware, live server, MongoDB Atlas, real admin account, upload endpoint or cross-user authorization integration test was run here.
- The supplied handoff PDF reports Fatima's backend test suite passed against in-memory model doubles, not live Atlas/browser integration. It also notes two critical dependency vulnerabilities requiring review before release.
