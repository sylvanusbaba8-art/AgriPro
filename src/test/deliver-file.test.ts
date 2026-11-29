import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverFile } from "@/lib/deliver-file";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("livraison des fichiers préparés", () => {
  it("déclenche le téléchargement et garde le fichier disponible pendant 30 secondes", async () => {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:modele");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("modele.csv");
      expect(this.href).toBe("blob:modele");
      expect(this.isConnected).toBe(true);
    });
    const blob = new Blob(["Téléphone;Agence"], { type: "text/csv;charset=utf-8" });
    await deliverFile(blob, "modele.csv");
    expect(create).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(29_999);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledWith("blob:modele");
  });

  it("partage le fichier sur mobile sans lancer un second téléchargement", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await deliverFile(new Blob(["csv"], { type: "text/csv" }), "modele.csv");
    expect(share).toHaveBeenCalledOnce();
    const data = share.mock.calls[0]?.[0] as ShareData | undefined;
    expect(data?.files?.[0]?.name).toBe("modele.csv");
    expect(data?.files?.[0]?.type).toBe("text/csv");
    expect(click).not.toHaveBeenCalled();
  });

  it("respecte l’annulation du partage mobile", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Annulé", "AbortError")) });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await deliverFile(new Blob(["csv"]), "modele.csv");
    expect(click).not.toHaveBeenCalled();
  });
});