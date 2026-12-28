// Shared by same-origin browser screens. No server sync or cross-device access.
export const campaignKey = 'dmgpt-active-campaign-v1';
const identity = state => state.campaign?.id ?? null;
export function readCampaign(storage, validate) {
  const raw = storage.getItem(campaignKey);
  return raw === null ? null : validate(JSON.parse(raw));
}
export function writeCampaign(storage, state, validate, expectedRevision = null) {
  const next = validate(state), previous = readCampaign(storage, validate);
  if (expectedRevision === null) {
    if (previous) throw Error('A shared campaign already exists. Load it before saving.');
  } else if (!previous || previous.revision !== expectedRevision || identity(previous) !== identity(next)) {
    throw Error('Shared campaign changed. Reload it before making further edits.');
  }
  if (previous && next.revision < previous.revision) throw Error('Cannot replace a newer revision.');
  storage.setItem(campaignKey, JSON.stringify(next));
  return next.revision;
}
// Replacing an active campaign requires a separate, explicit user confirmation.
export function importCampaign(storage, state, validate, confirmed = false) {
  const next = validate(state), previous = readCampaign(storage, validate);
  if (previous && !confirmed) throw Error('Confirm replacement of the active shared campaign.');
  storage.setItem(campaignKey, JSON.stringify(next));
  return next.revision;
}

// Preserve corrupt data before replacing it so recovery does not destroy evidence.
export const damagedCampaignKey = 'dmgpt-damaged-campaign-v1';
export function restoreCampaign(storage, state, validate, confirmed = false) {
  const next = validate(state);
  const raw = storage.getItem(campaignKey);
  if (raw !== null && !confirmed) throw Error('Confirm replacement of the active shared campaign.');
  if (raw !== null) {
    let damaged = false;
    try { validate(JSON.parse(raw)); } catch { damaged = true; }
    if (damaged) storage.setItem(damagedCampaignKey, raw);
  }
  storage.setItem(campaignKey, JSON.stringify(next));
  return next.revision;
}
