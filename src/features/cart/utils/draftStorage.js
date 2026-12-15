import {
  readJsonStorage,
  removeStorageKey,
  writeJsonStorage,
} from "../../../shared/services/localStorage";

function getLegacyDraftKey(deviceId) {
  return `tropical.cart.draft.${deviceId}`;
}

export function getDraftStorageKey(deviceId, owner) {
  const legacyKey = getLegacyDraftKey(deviceId);
  return owner ? `${legacyKey}.user.${owner}` : legacyKey;
}

/** El borrador guardado sin dueño pasa a la sesión actual, una sola vez. */
export function claimLegacyDraft(deviceId, draftKey) {
  const legacyKey = getLegacyDraftKey(deviceId);
  if (draftKey === legacyKey) return;

  const legacy = readJsonStorage(legacyKey, null);
  if (!legacy?.items?.length) return;

  const current = readJsonStorage(draftKey, null);
  writeJsonStorage(draftKey, {
    ...legacy,
    items: [...(current?.items ?? []), ...legacy.items],
  });
  removeStorageKey(legacyKey);
}
