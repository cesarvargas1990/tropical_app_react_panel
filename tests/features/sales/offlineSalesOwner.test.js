import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  queuePendingSale,
  syncPendingSales,
} from "../../../src/features/sales/services/offlineSalesStore";
import api from "../../../src/shared/services/api";
import {
  claimLegacyDraft,
  getDraftStorageKey,
} from "../../../src/features/cart/utils/draftStorage";

vi.mock("../../../src/shared/services/api", () => ({
  default: { post: vi.fn(), delete: vi.fn() },
}));

const QUEUE = "tropical.pendingSales.queue.v1";
const items = [{ productMatrixId: 1, quantity: 1, unitPrice: 5000 }];
const queue = () => JSON.parse(localStorage.getItem(QUEUE) ?? "[]");

function loginAs(email) {
  localStorage.setItem("auth_token", `token-${email}`);
  localStorage.setItem("auth_user_email", email);
}

describe("datos sin conexión por usuario", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(api.post).mockReset().mockResolvedValue({ data: {} });
  });

  it("no envía con otro usuario la venta pendiente de Ana", async () => {
    loginAs("ana@bar.co");
    queuePendingSale(items);

    loginAs("luis@bar.co");
    expect(await syncPendingSales()).toEqual({ synced: 0, remaining: 1 });
    expect(api.post).not.toHaveBeenCalled();

    loginAs("ana@bar.co");
    expect(await syncPendingSales()).toEqual({ synced: 1, remaining: 0 });
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("asigna a la sesión actual las ventas guardadas sin dueño", async () => {
    queuePendingSale(items);
    expect(queue()[0].owner).toBeNull();

    loginAs("ana@bar.co");
    vi.mocked(api.post).mockRejectedValue(new Error("sin red"));
    await syncPendingSales();
    expect(queue()[0].owner).toBe("ana@bar.co");
  });

  it("conserva una venta guardada mientras se enviaba otra", async () => {
    loginAs("ana@bar.co");
    queuePendingSale(items);
    vi.mocked(api.post).mockImplementationOnce(async () => {
      queuePendingSale(items);
      return { data: {} };
    });

    expect(await syncPendingSales()).toEqual({ synced: 1, remaining: 1 });
  });

  it("separa el borrador por usuario y reclama el anterior una vez", () => {
    const legacy = getDraftStorageKey("d1", "");
    const ana = getDraftStorageKey("d1", "ana@bar.co");
    const luis = getDraftStorageKey("d1", "luis@bar.co");
    localStorage.setItem(legacy, JSON.stringify({ items: [{ id: "a" }] }));

    claimLegacyDraft("d1", legacy);
    expect(localStorage.getItem(legacy)).not.toBeNull();

    claimLegacyDraft("d1", ana);
    claimLegacyDraft("d1", luis);
    expect(JSON.parse(localStorage.getItem(ana)).items).toEqual([{ id: "a" }]);
    expect(localStorage.getItem(luis)).toBeNull();
    expect(localStorage.getItem(legacy)).toBeNull();
  });
});
