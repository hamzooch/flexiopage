import 'dotenv/config';
import mongoose from 'mongoose';
import { Store } from '../src/models/Store.model';

async function run() {
  const [, , slug] = process.argv;
  if (!slug) {
    console.error('Usage: tsx scripts/set-store-markets.ts <slug>');
    process.exit(1);
  }
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/flexiopage';
  await mongoose.connect(uri);
  const store = await Store.findOne({ slug });
  if (!store) {
    console.error(`Store "${slug}" not found`);
    await mongoose.disconnect();
    process.exit(1);
  }
  const markets = [
    { country: 'SN', currency: 'XOF', enabled: true, isDefault: true, shippingFee: 1000 },
    { country: 'CI', currency: 'XOF', enabled: true, shippingFee: 1500 },
    { country: 'MA', currency: 'MAD', enabled: true, shippingFee: 35 },
    { country: 'FR', currency: 'EUR', enabled: true, shippingFee: 4.9 },
  ];
  (store as any).markets = markets;
  store.markModified('markets');
  await store.save();
  console.log(`Markets set for "${slug}":`);
  markets.forEach((m) => console.log(` - ${m.country} (${m.currency})${m.isDefault ? ' *default' : ''}`));
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
