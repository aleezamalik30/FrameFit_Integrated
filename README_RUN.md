# FrameFit: chalane ka tareeqa

1. `cd database && npm install && npm run seed` (database/.env se admin account aur 6 products banenge. Agar script ka naam alag ho: `node scripts/seed.js`)
2. `cd ../server && npm install && npm start`
3. Website: http://localhost:5000  (alag client server ki zaroorat nahi)

## Private management panel
URL: `http://localhost:5000/<ADMIN_PATH>` (ADMIN_PATH server/.env mein hai).
Login: database/.env wala SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
Yeh URL aur .env files kisi ko na dein. Signup se koi admin nahi ban sakta.

## Java table
`java GlassesTable.java`

## Dhyan dein
- "AI face scan" aur try-on overlay demo hain (random result). Purane React client ka MediaPipe face tracking is frontend mein nahi hai.
- Cart browser mein rehta hai; orders database mein save hote hain. Payment gateway nahi hai.
- 3D viewer, Tailwind, fonts CDN se aate hain, is liye internet chahiye.
