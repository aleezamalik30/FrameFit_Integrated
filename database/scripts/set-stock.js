// Usage (database folder): node scripts/set-stock.js FF-02 0
require('dotenv').config();
const { connectDB, disconnectDB, Frame } = require('..');

(async () => {
  const [code, value] = process.argv.slice(2);
  const stock = Number(value);
  if (!code || value === undefined || !Number.isInteger(stock) || stock < 0) {
    throw new Error('Usage: node scripts/set-stock.js FF-02 0');
  }
  await connectDB();
  const result = await Frame.updateOne({ code: code.toUpperCase() }, { $set: { stock } });
  console.log(result.matchedCount ? `${code.toUpperCase()} stock = ${stock}` : 'Product code not found');
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(disconnectDB);
