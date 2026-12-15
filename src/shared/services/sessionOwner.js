/**
 * Dueño de la sesión actual (correo), usado para que los datos guardados sin
 * conexión en este navegador no pasen de un usuario a otro.
 * Vive en el mismo storage que el token.
 */
export const OWNER_KEY = "auth_user_email";
const TOKEN_KEY = "auth_token";

// Se codifica antes de guardarlo: viene de lo que se escribe en el login.
function encodeOwner(email) {
  return encodeURIComponent(
    String(email ?? "")
      .trim()
      .toLowerCase(),
  );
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
