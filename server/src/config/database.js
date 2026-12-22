// Database module must export { User, Frame, SavedLook, Favourite, connectDB }.
const path = require('path');
async function connect() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI');
  const file = path.resolve(__dirname, '../..', process.env.DATABASE_MODULE || '../database/index.js');
  const db = require(file);
  for (const name of ['User','Frame','SavedLook','Favourite','Order','Subscriber','Message','Review'])
    if (!db[name]) throw new Error('Database module missing ' + name);
  if (typeof db.connectDB !== 'function') throw new Error('Database module missing connectDB');
  await db.connectDB(process.env.MONGODB_URI);
  return db;
}
module.exports = { connect };
