import { useEffect, useState } from "react";
import { apiValidateToken } from "../services/authService";
import {
  hasUnknownOwner,
  setSessionOwner,
} from "../../../shared/services/sessionOwner";

const MAX_WAIT_MS = 4000;

/**
 * Las sesiones abiertas antes de guardar el correo lo consultan una sola vez,
 * sin cerrar sesión ni pedir login. Devuelve false mientras se consulta.
 */
export function useSessionOwner(isAuthenticated) {
  const [isReady, setIsReady] = useState(
    () => !isAuthenticated || !hasUnknownOwner(),
  );

  useEffect(() => {
    if (isReady) return undefined;

    const finish = () => setIsReady(true);
    const timeoutId = window.setTimeout(finish, MAX_WAIT_MS);

    void apiValidateToken()
      .then(({ user }) => setSessionOwner(user?.email))
      // Sin respuesta se abre igual y se reintenta en la próxima carga.
      .catch(() => {})
      .finally(finish);

    return () => window.clearTimeout(timeoutId);
  }, [isReady]);

  return isReady;
}
