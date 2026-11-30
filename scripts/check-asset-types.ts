// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Use raw SQL like check-data-quality does
  const result = await db.$queryRaw`
    SELECT asset_type, COUNT(*) as count 
    FROM "Lot" 
    WHERE source = 'superbid' 
    GROUP BY asset_type
    ORDER BY count DESC
  `;
  console.log('Asset types:', result);
  
  // Check for vehicles and jewelry
  const vehicles = await db.$queryRaw`SELECT * FROM "Lot" WHERE source = 'superbid' AND asset_type = 'vehicle' LIMIT 5`;
  const jewelry = await db.$queryRaw`SELECT * FROM "Lot" WHERE source = 'superbid' AND asset_type = 'jewelry' LIMIT 5`;
  const watches = await db.$queryRaw`SELECT * FROM "Lot" WHERE source = 'superbid' AND asset_type = 'watches' LIMIT 5`;
  console.log('Vehicles:', Array.isArray(vehicles) ? vehicles.length : 'N/A');
  console.log('Jewelry:', Array.isArray(jewelry) ? jewelry.length : 'N/A');
  console.log('Watches:', Array.isArray(watches) ? watches.length : 'N/A');
  if (Array.isArray(vehicles) && vehicles.length) console.log('Sample vehicle:', JSON.stringify(vehicles[0], null, 2));
  if (Array.isArray(jewelry) && jewelry.length) console.log('Sample jewelry:', JSON.stringify(jewelry[0], null, 2));
  await db.$disconnect();
}
main();

