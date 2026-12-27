import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDemoDataIfEmpty } from '../services/seedService.js';

async function run() {
  await connectDatabase();
  await seedDemoDataIfEmpty();
  await disconnectDatabase();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
