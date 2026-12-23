import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'),
);
const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('GestFarma Firestore rules enforce all security pillars across all 16 collections', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /function isValidId\(id\)/);

  const expectedCollections = Object.keys(blueprint.firestore).map((p) =>
    p.split('/').filter(Boolean)[0],
  );
  for (const col of expectedCollections) {
    assert.match(
      rulesText,
      new RegExp(`match\\s+/${col}/\\{`),
      `Missing match block for collection /${col}`,
    );
  }

  assert.match(rulesText, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /ownsCompany\(incoming\(\)\.companyId\)/);
  assert.doesNotMatch(rulesText, /allow list:\s*if\s+isSignedIn\(\);/);
  assert.match(rulesText, /resource\.data\.ownerId == request\.auth\.uid/);
});
