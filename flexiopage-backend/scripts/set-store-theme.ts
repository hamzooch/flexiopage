import 'dotenv/config';
import mongoose from 'mongoose';
import { Store } from '../src/models/Store.model';

async function run() {
  const [, , slug, templateId] = process.argv;
  if (!slug || !templateId) {
    console.error('Usage: tsx scripts/set-store-theme.ts <slug> <templateId>');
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
  const prev = (store as any).theme?.templateId;
  (store as any).theme = {
    ...((store as any).theme || {}),
    templateId,
  };
  // also clean the mistaken settings.theme I wrote in an earlier run
  if ((store as any).settings?.theme) {
    delete (store as any).settings.theme;
    store.markModified('settings');
  }
  store.markModified('theme');
  await store.save();
  console.log(`Store "${slug}" theme: ${prev || '(none)'} -> ${templateId}`);
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
