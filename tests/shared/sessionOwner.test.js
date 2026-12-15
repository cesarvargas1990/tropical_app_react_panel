import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  OWNER_KEY,
  getSessionOwner,
  hasUnknownOwner,
  setSessionOwner,
} from "../../src/shared/services/sessionOwner";
import { useSessionOwner } from "../../src/features/auth/hooks/useSessionOwner";
import { apiValidateToken } from "../../src/features/auth/services/authService";

vi.mock("../../src/features/auth/services/authService", () => ({
  apiValidateToken: vi.fn(),
}));

const ANA = "61-6e-61-40-62-61-72-2e-63-6f";

describe("dueño de la sesión", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(apiValidateToken).mockReset();
  });

  it("vive junto al token y se normaliza y codifica", () => {
    setSessionOwner("sin@sesion.co");
    expect(getSessionOwner()).toBe("");
    expect(hasUnknownOwner()).toBe(false);

    sessionStorage.setItem("auth_token", "t");
    expect(hasUnknownOwner()).toBe(true);
    setSessionOwner(" Ana@Bar.CO ");
    expect(sessionStorage.getItem(OWNER_KEY)).toBe(ANA);
    expect(getSessionOwner()).toBe(ANA);
  });

  it("completa una sesión ya abierta sin tocar el token", async () => {
    localStorage.setItem("auth_token", "actual");
    vi.mocked(apiValidateToken).mockResolvedValue({
      valid: true,
      user: { email: "ana@bar.co" },
    });

    const { result } = renderHook(() => useSessionOwner(true));
    expect(result.current).toBe(false);
    await waitFor(() => expect(result.current).toBe(true));
    expect(getSessionOwner()).toBe(ANA);
    expect(localStorage.getItem("auth_token")).toBe("actual");
  });

  it("abre la app aunque la consulta falle", async () => {
    localStorage.setItem("auth_token", "actual");
    vi.mocked(apiValidateToken).mockRejectedValue(new Error("sin red"));

    const { result } = renderHook(() => useSessionOwner(true));
    await waitFor(() => expect(result.current).toBe(true));
    expect(getSessionOwner()).toBe("");
  });

  it("no consulta cuando no hace falta", () => {
    const { result } = renderHook(() => useSessionOwner(false));
    expect(result.current).toBe(true);
    expect(apiValidateToken).not.toHaveBeenCalled();
  });
});
