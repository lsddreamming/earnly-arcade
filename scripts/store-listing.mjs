// Fills in the App Store page for one version: text, pictures, videos, age rating, build.
// It only edits a draft. There is deliberately no code here that submits an app for review.
// The repository is public, so nothing private (contact details, keys, raw replies) is ever printed.
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {ascToken} from './studio-ios-archive-gate.mjs';

const ORIGIN = 'https://api.appstoreconnect.apple.com';
const BUNDLE = 'com.earnly.arcade';
const EDITABLE = new Set(['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY']);
export const MEDIA = [
  {folder:'iphone-6.9', video:'iphone.mp4', screenshots:'APP_IPHONE_67', preview:'IPHONE_67'},
  {folder:'ipad-13', video:'ipad.mp4', screenshots:'APP_IPAD_PRO_3GEN_129', preview:'IPAD_PRO_3GEN_129'}
];
// Reasons for each answer: docs/app-store/listing-1.16.md
export const AGE = {
  parentalControls:false, ageAssurance:false, unrestrictedWebAccess:false, userGeneratedContent:true,
  socialMedia:false, socialMediaAgeRestricted:false, messagingAndChat:true, sharedLocation:false, advertising:true,
  datingAndRelationships:false, healthOrWellnessTopics:true, gambling:false, lootBox:true,
  profanityOrCrudeHumor:'INFREQUENT', horrorOrFearThemes:'NONE', alcoholTobaccoOrDrugUseOrReferences:'INFREQUENT',
  medicalOrTreatmentInformation:'NONE', matureOrSuggestiveThemes:'INFREQUENT', sexualContentOrNudity:'NONE',
  sexualContentGraphicAndNudity:'NONE', violenceCartoonOrFantasy:'FREQUENT', violenceRealistic:'INFREQUENT',
  violenceRealisticProlongedGraphicOrSadistic:'NONE', gunsOrOtherWeapons:'FREQUENT', gamblingSimulated:'NONE',
  contests:'FREQUENT', ageRatingOverride:'NONE', ageRatingOverrideV2:'NONE'
};

/** Reads the owner-facing listing document, so the words on Apple's page and in the repo cannot drift apart. */
export function parseListing(markdown) {
  const pick = (label, max) => {
    const start = markdown.indexOf('\n**' + label + '**');
    if (start < 0) throw new Error('Listing is missing: ' + label);
    const from = markdown.indexOf('\n', start + 1) + 1;
    const next = markdown.slice(from).search(/^(\*\*[A-Z][^\n]*\*\*|# )/m);
    const text = markdown.slice(from, next < 0 ? undefined : from + next).trim();
    if (!text || [...text].length > max) throw new Error(label + ' is empty or over ' + max + ' characters');
    return text;
  };
  return {
    subtitle:pick('Subtitle', 30), promotionalText:pick('Promotional text', 170), keywords:pick('Keywords', 100),
    description:pick('Description', 4000), whatsNew:pick("What's New in 1.16", 4000), notes:pick('App Review notes', 4000)
  };
}

/** Only changes answers Apple already asks for; reports questions this file does not know about. */
export function agePatch(current) {
  const attributes = {}, unknown = [];
  for (const [key, value] of Object.entries(current)) {
    if (key in AGE) { if (value !== AGE[key]) attributes[key] = AGE[key]; }
    else if (value === null && !['kidsAgeBand', 'developerAgeRatingInfoUrl', 'koreaAgeRatingOverride', 'gracRatingClassificationNumber'].includes(key)) unknown.push(key);
  }
  return {attributes, unknown};
}

function api(env) {
  return async (method, route, body) => {
    const url = new URL(route, ORIGIN);
    if (url.origin !== ORIGIN) throw new Error('Unexpected address');
    if (/reviewSubmission|appStoreVersionSubmission|releaseRequest|phasedRelease/i.test(url.pathname)) throw new Error('This tool never submits or releases');
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(url, {method, redirect:'error', signal:AbortSignal.timeout(60000),
        headers:{Authorization:'Bearer ' + ascToken(env), ...(body && {'Content-Type':'application/json'})}, body:body && JSON.stringify(body)});
      if ((response.status === 429 || response.status >= 500) && method === 'GET' && attempt < 4) { await wait(5000 * (attempt + 1)); continue; }
      if (response.status === 204) return null;
      const reply = await response.json().catch(() => ({}));
      if (!response.ok) {
        const why = (reply.errors || []).map(e => [e.code, e.title, e.source?.pointer].filter(Boolean).join(' · ')).join(' | ');
        throw new Error(method + ' ' + url.pathname.replace(/[0-9a-f-]{20,}|\d{6,}/g, '…') + ' → ' + response.status + ' ' + why);
      }
      return reply;
    }
  };
}
const wait = ms => new Promise(done => setTimeout(done, ms));
const link = (type, id) => ({data:{type, id}});

async function upload(call, type, set, setType, file, extra = {}) {
  const bytes = await readFile(file), fileName = path.basename(file);
  const {data} = await call('POST', '/v1/' + type, {data:{type, attributes:{fileName, fileSize:bytes.length, ...extra},
    relationships:{[setType.slice(0, -1)]:link(setType, set)}}});
  for (const part of data.attributes.uploadOperations) {
    const headers = Object.fromEntries(part.requestHeaders.map(h => [h.name, h.value]));
    const sent = await fetch(part.url, {method:part.method, headers, body:bytes.subarray(part.offset, part.offset + part.length), signal:AbortSignal.timeout(180000)});
    if (!sent.ok) throw new Error('Upload of ' + fileName + ' failed: ' + sent.status);
  }
  await call('PATCH', '/v1/' + type + '/' + data.id, {data:{type, id:data.id,
    attributes:{uploaded:true, sourceFileChecksum:createHash('md5').update(bytes).digest('hex')}}});
  return data.id;
}

async function main() {
  const [mode, version, assets, build] = process.argv.slice(2);
  if (!['check', 'apply'].includes(mode) || !/^\d+\.\d+$/.test(version || '')) throw new Error('Use: check|apply VERSION ASSETS BUILD');
  const call = api(process.env), apply = mode === 'apply';
  const listing = parseListing(await readFile('docs/app-store/listing-' + version + '.md', 'utf8'));

  const apps = (await call('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data.filter(a => a.attributes.bundleId === BUNDLE);
  if (apps.length !== 1) throw new Error('App not found');
  const app = apps[0].id;
  const versions = (await call('GET', `/v1/apps/${app}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
  for (const v of versions.slice(0, 4)) console.log('version', v.attributes.versionString, v.attributes.appVersionState || v.attributes.appStoreState);
  let draft = versions.find(v => EDITABLE.has(v.attributes.appVersionState || v.attributes.appStoreState));
  const busy = versions.find(v => /REVIEW|PENDING|PROCESSING/.test(v.attributes.appVersionState || v.attributes.appStoreState || ''));
  if (busy) throw new Error('Version ' + busy.attributes.versionString + ' is with Apple right now. Nothing changed.');
  console.log(draft ? 'draft in progress: ' + draft.attributes.versionString : 'no draft yet');

  if (apply && !draft) draft = (await call('POST', '/v1/appStoreVersions', {data:{type:'appStoreVersions',
    attributes:{platform:'IOS', versionString:version}, relationships:{app:link('apps', app)}}})).data;
  else if (apply && draft.attributes.versionString !== version)
    draft = (await call('PATCH', '/v1/appStoreVersions/' + draft.id, {data:{type:'appStoreVersions', id:draft.id, attributes:{versionString:version}}})).data;

  const infos = (await call('GET', `/v1/apps/${app}/appInfos`)).data;
  const info = infos.find(i => EDITABLE.has(i.attributes.state || i.attributes.appStoreState)) || (apply ? null : infos[0]);
  if (!info) throw new Error('App information is not editable');
  console.log('age rating now:', info.attributes.appStoreAgeRating);
  const age = (await call('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
  const {attributes, unknown} = agePatch(age.attributes);
  console.log('age answers to change:', Object.keys(attributes).map(k => k + ': ' + age.attributes[k] + ' → ' + attributes[k]).join(', ') || 'none');
  if (unknown.length) console.log('UNANSWERED QUESTIONS THIS TOOL DOES NOT KNOW:', unknown.join(', '));

  const target = draft || versions[0];
  const texts = (await call('GET', `/v1/appStoreVersions/${target.id}/appStoreVersionLocalizations`)).data;
  console.log('languages:', texts.map(t => t.attributes.locale).join(', '));
  const text = texts.find(t => t.attributes.locale === 'en-US');
  if (!text) throw new Error('No en-US page');
  const shots = (await call('GET', `/v1/appStoreVersionLocalizations/${text.id}/appScreenshotSets?include=appScreenshots&limit=50`));
  const clips = (await call('GET', `/v1/appStoreVersionLocalizations/${text.id}/appPreviewSets?include=appPreviews&limit=50`));
  for (const s of shots.data) console.log('pictures', s.attributes.screenshotDisplayType, s.relationships.appScreenshots?.data?.length ?? '?');
  for (const s of clips.data) console.log('videos', s.attributes.previewType, s.relationships.appPreviews?.data?.length ?? '?');
  if (!apply) { console.log('Checked only. Nothing changed.'); return; }

  if (unknown.length) throw new Error('Answer the unknown age questions first');
  if (Object.keys(attributes).length) await call('PATCH', '/v1/ageRatingDeclarations/' + age.id, {data:{type:'ageRatingDeclarations', id:age.id, attributes}});
  const names = (await call('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data.find(t => t.attributes.locale === 'en-US');
  await call('PATCH', '/v1/appInfoLocalizations/' + names.id, {data:{type:'appInfoLocalizations', id:names.id, attributes:{subtitle:listing.subtitle}}});
  const {description, keywords, promotionalText, whatsNew} = listing;
  await call('PATCH', '/v1/appStoreVersionLocalizations/' + text.id, {data:{type:'appStoreVersionLocalizations', id:text.id, attributes:{description, keywords, promotionalText, whatsNew}}});
  console.log('text saved');

  const review = (await call('GET', `/v1/appStoreVersions/${draft.id}/appStoreReviewDetail`).catch(() => null))?.data;
  if (review) await call('PATCH', '/v1/appStoreReviewDetails/' + review.id, {data:{type:'appStoreReviewDetails', id:review.id, attributes:{notes:listing.notes}}});
  console.log(review ? 'review notes saved' : 'REVIEW CONTACT MISSING: add it on the page');

  const kept = new Set(MEDIA.flatMap(m => [m.screenshots, m.preview]));
  // Older sizes are removed from this draft so every phone shows the new pictures, scaled by Apple.
  for (const s of shots.data) if (!kept.has(s.attributes.screenshotDisplayType)) await call('DELETE', '/v1/appScreenshotSets/' + s.id);
  for (const s of clips.data) if (!kept.has(s.attributes.previewType)) await call('DELETE', '/v1/appPreviewSets/' + s.id);
  const waiting = [];
  for (const m of MEDIA) {
    const folder = path.join(assets, m.folder), files = (await readdir(folder)).filter(f => /\.jpg$/.test(f)).sort();
    if (files.length < 3 || files.length > 10) throw new Error(m.folder + ' needs 3 to 10 pictures');
    for (const s of shots.data.filter(s => s.attributes.screenshotDisplayType === m.screenshots)) await call('DELETE', '/v1/appScreenshotSets/' + s.id);
    for (const s of clips.data.filter(s => s.attributes.previewType === m.preview)) await call('DELETE', '/v1/appPreviewSets/' + s.id);
    const relationships = {appStoreVersionLocalization:link('appStoreVersionLocalizations', text.id)};
    const pictures = (await call('POST', '/v1/appScreenshotSets', {data:{type:'appScreenshotSets', attributes:{screenshotDisplayType:m.screenshots}, relationships}})).data.id;
    const order = [];
    for (const f of files) { const id = await upload(call, 'appScreenshots', pictures, 'appScreenshotSets', path.join(folder, f)); order.push(id); waiting.push(['appScreenshots', id, f]); }
    await call('PATCH', `/v1/appScreenshotSets/${pictures}/relationships/appScreenshots`, {data:order.map(id => ({type:'appScreenshots', id}))});
    const videos = (await call('POST', '/v1/appPreviewSets', {data:{type:'appPreviewSets', attributes:{previewType:m.preview}, relationships}})).data.id;
    waiting.push(['appPreviews', await upload(call, 'appPreviews', videos, 'appPreviewSets', path.join(assets, m.video), {mimeType:'video/mp4', previewFrameTimeCode:'00:00:06:00'}), m.video]);
    console.log(m.folder, files.length, 'pictures and 1 video sent');
  }
  const bad = [];
  for (const [type, id, name] of waiting) {
    for (let i = 0; ; i++) {
      const a = (await call('GET', `/v1/${type}/${id}`)).data.attributes, state = (a.assetDeliveryState || a.videoDeliveryState)?.state;
      if (state === 'COMPLETE') break;
      if (state === 'FAILED' || i > 60) { bad.push(name + ' ' + state + ' ' + (a.assetDeliveryState?.errors || []).map(e => e.code).join(',')); break; }
      await wait(10000);
    }
  }
  if (bad.length) throw new Error('Apple did not accept: ' + bad.join('; '));
  console.log('Apple accepted every picture and video');

  let chosen;
  for (let i = 0; i < 60; i++) {
    chosen = (await call('GET', `/v1/builds?filter[app]=${app}&filter[version]=${build}&filter[preReleaseVersion.version]=${version}`)).data[0];
    if (chosen?.attributes.processingState === 'VALID') break;
    if (chosen && chosen.attributes.processingState !== 'PROCESSING') throw new Error('Build is ' + chosen.attributes.processingState);
    await wait(30000);
  }
  if (chosen?.attributes.processingState !== 'VALID') throw new Error('Build ' + build + ' is not ready');
  await call('PATCH', `/v1/appStoreVersions/${draft.id}/relationships/build`, link('builds', chosen.id));
  const after = (await call('GET', '/v1/appInfos/' + info.id)).data.attributes;
  console.log('build', build, 'attached; age rating now:', after.appStoreAgeRating);
  const places = (await call('GET', `/v1/appInfos/${info.id}/territoryAgeRatings?limit=200`).catch(() => null))?.data || [];
  const tally = {}; for (const p of places) tally[p.attributes.appStoreAgeRating] = (tally[p.attributes.appStoreAgeRating] || 0) + 1;
  console.log('countries by rating:', JSON.stringify(tally));
  console.log('Draft ready. NOT submitted.');
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(error => { console.error('STOPPED:', error.message); process.exit(1); });
