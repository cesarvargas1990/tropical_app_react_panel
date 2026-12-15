/**
 * Dueño de la sesión actual (correo), usado para que los datos guardados sin
 * conexión en este navegador no pasen de un usuario a otro.
 * Vive en el mismo storage que el token.
 */
export const OWNER_KEY = "auth_user_email";
const TOKEN_KEY = "auth_token";

// Solo se guardan los códigos de cada carácter, nunca el texto recibido.
function encodeOwner(email) {
  const normalized = String(email ?? "")
    .trim()
    .toLowerCase();

  return Array.from(normalized, (char) =>
    char.codePointAt(0).toString(16),
  ).join("-");
}

function getSessionStorageWithToken() {
  if (localStorage.getItem(TOKEN_KEY)) return localStorage;
  if (sessionStorage.getItem(TOKEN_KEY)) return sessionStorage;
  return null;
}

export function getSessionOwner() {
  return getSessionStorageWithToken()?.getItem(OWNER_KEY) ?? "";
}

export function setSessionOwner(email) {
  const storage = getSessionStorageWithToken();
  const owner = encodeOwner(email);
  if (storage && owner) storage.setItem(OWNER_KEY, owner);
}

export function hasUnknownOwner() {
  return Boolean(getSessionStorageWithToken()) && !getSessionOwner();
}
