// READ-ONLY dry run, never writes. Each document read counts against your Firestore quota.
// node --env-file=.env.local scripts/migration/data-report.mjs > report.json
import { cert, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';

const { NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: key } = process.env;
if (!projectId || !clientEmail || !key) throw new Error('Set the Firebase values in .env.local first.');
initializeApp({ credential: cert({ projectId, clientEmail, privateKey: key.replace(/\\n/g, '\n') }) });

const storageRef = /firebasestorage|gs:\/\/|"(imagePath|thumbPath|logoPath)":"[^"]/;
const legacy = { orders: (d) => !d.schemaVersion, products: (d) => !d.status || !d.type };
const report = {};
for (const col of await getFirestore().listCollections()) {
  const entry = (report[col.id] = { documents: 0, legacyShape: 0, storageImageDocs: [] });
  let last;
  for (;;) {
    let query = col.orderBy(FieldPath.documentId()).limit(500);
    if (last) query = query.startAfter(last);
    const { docs } = await query.get();
    for (const doc of docs) {
      const data = doc.data();
      entry.documents += 1;
      if (legacy[col.id]?.(data)) entry.legacyShape += 1;
      if (storageRef.test(JSON.stringify(data))) entry.storageImageDocs.push(doc.id);
    }
    if (docs.length < 500) break;
    last = docs.at(-1);
  }
  console.error(`${col.id}: ${entry.documents}`);
}
console.log(JSON.stringify(report, null, 2));
