import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AGE, agePatch, parseListing} from './store-listing.mjs';

test('the 1.16 listing fits every App Store limit', () => {
  const listing = parseListing(readFileSync('docs/app-store/listing-1.16.md', 'utf8'));
  for (const value of Object.values(listing)) assert.ok(value.length > 5 && !value.includes('**'));
  assert.match(listing.description, /^40 games in one free app/);
  assert.match(listing.whatsNew, /Rewards and Missions/);
  assert.doesNotMatch(listing.notes, /Age rating answers/);
});
test('age answers keep chat, ads, packs, weapons and combat declared', () => {
  for (const key of ['messagingAndChat', 'userGeneratedContent', 'advertising', 'lootBox']) assert.equal(AGE[key], true);
  for (const key of ['violenceCartoonOrFantasy', 'gunsOrOtherWeapons', 'contests']) assert.equal(AGE[key], 'FREQUENT');
  assert.equal(AGE.violenceRealistic, 'INFREQUENT');
  const {attributes, unknown} = agePatch({violenceRealistic:'FREQUENT', lootBox:true, brandNewQuestion:null, kidsAgeBand:null, gracRatingClassificationNumber:null});
  assert.deepEqual(attributes, {violenceRealistic:'INFREQUENT'});
  assert.deepEqual(unknown, ['brandNewQuestion']);
});
test('the tool can never submit or release', () => {
  const source = readFileSync('scripts/store-listing.mjs', 'utf8');
  assert.doesNotMatch(source, /'\/v1\/(reviewSubmissions|appStoreVersionSubmissions|appStoreVersionReleaseRequests)/);
  assert.match(source, /This tool never submits or releases/);
});
