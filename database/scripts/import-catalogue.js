// FrameFit catalogue importer (CSV + matching GLB assets)
// Run this from the database folder after copying this package's assets/ and scripts/ into it.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { connectDB, disconnectDB, User, Frame } = require('..');

const csvPath = path.resolve(__dirname, '../assets/FrameFit_sample_catalogue_for_Aleeza.csv');
const modelsDir = path.resolve(__dirname, '../assets/models');

function parseJsonCell(value, field, rowName) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`Invalid JSON in "${field}" for "${rowName}".`);
  }
}

function parseBoolean(value) {
  const normalized = String(value).trim().toLowerCase();
  if (normalized !== 'true' && normalized !== 'false') {
    throw new Error(`Invalid isActive value "${value}". Use true or false.`);
  }
  return normalized === 'true';
}

async function main() {
  if (!fs.existsSync(csvPath)) throw new Error(`CSV not found: ${csvPath}`);

  const csvText = fs.readFileSync(csvPath, 'utf8');
  const rows = parse(csvText, {
    columns: true, skip_empty_lines: true, bom: true, trim: true
  });

  if (rows.length !== 4) {
    throw new Error(`Expected 4 catalogue rows, found ${rows.length}. Please check the CSV.`);
  }

  // Validate every matching 3D file before connecting or writing to MongoDB.
  for (const row of rows) {
    if (!row.modelFilename) throw new Error(`Missing modelFilename for "${row.name}".`);
    const filename = path.basename(row.modelFilename);
    const modelPath = path.join(modelsDir, filename);
    if (!fs.existsSync(modelPath)) throw new Error(`Missing GLB file: ${filename}`);
    const header = Buffer.alloc(4);
    const fd = fs.openSync(modelPath, 'r');
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    if (header.toString('utf8') !== 'glTF') throw new Error(`${filename} is not a valid GLB file.`);
  }

  await connectDB();

  const admin = await User.findOne({ role: 'admin' }).select('_id');
  if (!admin) throw new Error('No admin user found. Run npm run seed first.');

  let inserted = 0;
  let updated = 0;

  for (const row of rows) {
    const price = Number(row.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Invalid price for "${row.name}".`);
    }

    const filename = path.basename(row.modelFilename);
    const document = {
      name: row.name,
      type: row.type,
      description: row.description,
      price,
      colours: parseJsonCell(row.colours, 'colours', row.name),
      lensTints: parseJsonCell(row.lensTints, 'lensTints', row.name),
      materials: parseJsonCell(row.materials, 'materials', row.name),
      imageUrls: [],
      modelUrl: `/uploads/models/${filename}`,
      modelConfig: parseJsonCell(row.modelConfig, 'modelConfig', row.name),
      isActive: parseBoolean(row.isActive),
      createdBy: admin._id
    };

    const result = await Frame.updateOne(
      { name: document.name },
      { $set: document },
      { upsert: true, runValidators: true }
    );

    if (result.upsertedCount > 0) inserted++;
    else if (result.modifiedCount > 0) updated++;
  }

  console.log(`FrameFit catalogue import successful: ${rows.length} rows processed; ${inserted} inserted; ${updated} updated.`);
  console.log('The database modelUrl values point to /uploads/models/<filename>.');
  console.log('Next: copy the four GLB files into your backend server uploads/models folder and ensure Express serves /uploads as static files.');
}

main()
  .catch((error) => {
    console.error('Catalogue import failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try { await disconnectDB(); } catch (_) {}
  });
