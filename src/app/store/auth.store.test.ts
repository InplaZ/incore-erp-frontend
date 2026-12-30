import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/auth/auth.api", () => ({ authApi: {} }));

import { useAuthStore } from "./auth.store";

const recargar = vi.fn();
const desdeOtraPestana = (key: string, state: unknown) =>
  window.dispatchEvent(new StorageEvent("storage", { key, newValue: JSON.stringify({ state }) }));

describe("Sesión compartida entre pestañas", () => {
  beforeEach(() => {
    recargar.mockReset();
    vi.stubGlobal("location", { reload: recargar });
    useAuthStore.setState({ user: { id: 1, username: "lautaro" } as never, isAuthenticated: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("si en otra pestaña entra otro usuario o se cierra la sesión, se recarga", () => {
    desdeOtraPestana("insystem-auth", { user: { id: 2, username: "maria" } });
    desdeOtraPestana("insystem-auth", { user: null });
    expect(recargar).toHaveBeenCalledTimes(2);
  });

  it("con el mismo usuario no pierde lo que se está escribiendo", () => {
    desdeOtraPestana("insystem-auth", { user: { id: 1, username: "lautaro" }, sidebarCollapsed: true });
    desdeOtraPestana("access_token", {});
    expect(recargar).not.toHaveBeenCalled();
  });
});
