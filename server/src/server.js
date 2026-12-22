require('dotenv').config();
const {connect} = require('./config/database');
const {createApp} = require('./app');
(async () => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
  const db = await connect();
  // Old products have no stock field yet.
  await db.Frame.updateMany({ stock: { $exists: false } }, { $set: { stock: 10 } });
  const port = Number(process.env.PORT || 5000);
  createApp(db).listen(port, () => console.log('FrameFit API listening on ' + port));
})().catch(err => { console.error('Startup failed:', err.message); process.exit(1); });
