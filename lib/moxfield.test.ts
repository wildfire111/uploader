import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOrCreateFolderId, publishDeck } from "./moxfield";
import { MoxfieldRateLimitedError } from "./moxfieldErrors";
import { moxfieldFetch } from "./moxfieldHttp";

vi.mock("server-only", () => ({}));
vi.mock("./moxfieldAuth", () => ({ getValidAccessToken: vi.fn(async () => "token") }));
vi.mock("./moxfieldHttp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./moxfieldHttp")>()),
  moxfieldFetch: vi.fn(),
}));

const input = {
  title: "t",
  description: "d",
  decklist: "1 Island",
  companion: null,
  folderId: "folder",
  pendingDeckId: "oldDeck",
  onDeckCreated: vi.fn(async () => {}),
};

beforeEach(() => {
  vi.mocked(moxfieldFetch).mockReset();
});

describe("publishDeck cleanup", () => {
  it("stops without creating the deck when Moxfield rate limits the cleanup delete", async () => {
    vi.mocked(moxfieldFetch).mockRejectedValueOnce(new MoxfieldRateLimitedError());

    await expect(publishDeck(input)).rejects.toBeInstanceOf(MoxfieldRateLimitedError);
    expect(moxfieldFetch).toHaveBeenCalledTimes(1);
  });

  it("carries on to the create when the cleanup delete fails for another reason", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(moxfieldFetch)
      .mockRejectedValueOnce(new Error("Could not reach Moxfield (network error or timeout)."))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }));

    await expect(publishDeck(input)).rejects.toThrow("would not create the deck");
    expect(moxfieldFetch).toHaveBeenCalledTimes(2);
  });
});

describe("getOrCreateFolderId", () => {
  it("returns the existing event folder id without calling Moxfield", async () => {
    const onFolderCreated = vi.fn(async () => {});
    const id = await getOrCreateFolderId({
      folderId: "already-saved",
      yearFolderName: "2026",
      folderName: "20261004 - Test IQ",
      onFolderCreated,
    });
    expect(id).toBe("already-saved");
    expect(moxfieldFetch).not.toHaveBeenCalled();
    expect(onFolderCreated).not.toHaveBeenCalled();
  });

  it("reuses an existing year folder and creates the event folder inside it", async () => {
    const onFolderCreated = vi.fn(async () => {});
    vi.mocked(moxfieldFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "year-2026", name: "2026" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "evt-folder", name: "20261004 - Test IQ" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    const id = await getOrCreateFolderId({
      folderId: null,
      yearFolderName: "2026",
      folderName: "20261004 - Test IQ",
      onFolderCreated,
    });

    expect(id).toBe("evt-folder");
    expect(onFolderCreated).toHaveBeenCalledWith("evt-folder");
    expect(moxfieldFetch).toHaveBeenCalledTimes(2);
    expect(moxfieldFetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/v1/deck-folders"),
      expect.objectContaining({ method: "GET" })
    );
    expect(moxfieldFetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/v1/deck-folders"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "20261004 - Test IQ", parentId: "year-2026" }),
      })
    );
  });

  it("creates the year folder first when it does not exist, then creates the event folder inside it", async () => {
    const onFolderCreated = vi.fn(async () => {});
    vi.mocked(moxfieldFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "year-2025", name: "2025" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "year-2026", name: "2026" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "evt-folder", name: "20261004 - Test IQ" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    const id = await getOrCreateFolderId({
      folderId: null,
      yearFolderName: "2026",
      folderName: "20261004 - Test IQ",
      onFolderCreated,
    });

    expect(id).toBe("evt-folder");
    expect(onFolderCreated).toHaveBeenCalledWith("evt-folder");
    expect(moxfieldFetch).toHaveBeenCalledTimes(3);
    expect(moxfieldFetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/v1/deck-folders"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "2026" }),
      })
    );
    expect(moxfieldFetch).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("/v1/deck-folders"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "20261004 - Test IQ", parentId: "year-2026" }),
      })
    );
  });

  it("reuses an existing event folder inside the year folder if already present", async () => {
    const onFolderCreated = vi.fn(async () => {});
    vi.mocked(moxfieldFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { id: "year-2026", name: "2026" },
          { id: "existing-evt", name: "20261004 - Test IQ", parentId: "year-2026" },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const id = await getOrCreateFolderId({
      folderId: null,
      yearFolderName: "2026",
      folderName: "20261004 - Test IQ",
      onFolderCreated,
    });

    expect(id).toBe("existing-evt");
    expect(onFolderCreated).toHaveBeenCalledWith("existing-evt");
    expect(moxfieldFetch).toHaveBeenCalledTimes(1);
  });
});
