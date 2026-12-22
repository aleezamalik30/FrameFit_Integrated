require('dotenv').config();
const mongoose = require('mongoose');
const Frame = require('../models/Frame');
(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const owner = (await Frame.findOne()).createdBy;
  await Frame.updateMany({ code: { $ne: 'AZ-01' } }, { isActive: false });
  await Frame.findOneAndUpdate({ code: 'AZ-01' }, {
    name: 'Arizona', type: 'sunglasses', style: 'bold', price: 14900, stock: 10, isActive: true, createdBy: owner,
    colours: [{ name: 'BLUE', hex: '#7F97AD' }], lensTints: [{ name: 'Grey', hex: '#777777' }], materials: ['matte'],
    imageUrls: ['/arizona-front.png'], modelUrl: '/arizona.glb',
  }, { upsert: true, runValidators: true });
  console.log('Arizona ready. Other frames are hidden.');
  await mongoose.disconnect();
})().catch((e) => { console.log(e.message); process.exit(1); });
