import { describe, expect, it } from "vitest";
import { parseProjectRoute } from "@/lib/routing/static-export";

describe("parseProjectRoute", () => {
  it("matches project overview paths", () => {
    expect(parseProjectRoute("/projects/abc-123", "")).toEqual({
      view: "overview",
      projectId: "abc-123",
    });
  });

  it("matches project board paths with or without trailing slash", () => {
    expect(parseProjectRoute("/projects/abc-123/board/", "")).toEqual({
      view: "board",
      projectId: "abc-123",
    });
    expect(parseProjectRoute("/projects/abc-123/board", "")).toEqual({
      view: "board",
      projectId: "abc-123",
    });
  });

  it("strips the GitHub Pages base path", () => {
    expect(parseProjectRoute("/Orbito/projects/abc-123/", "/Orbito")).toEqual({
      view: "overview",
      projectId: "abc-123",
    });
    expect(
      parseProjectRoute("/Orbito/projects/abc-123/board/", "/Orbito/")
    ).toEqual({
      view: "board",
      projectId: "abc-123",
    });
  });

  it("decodes URI-encoded ids", () => {
    expect(parseProjectRoute("/projects/a%20b/", "")).toEqual({
      view: "overview",
      projectId: "a b",
    });
  });

  it("rejects unrelated or malformed paths", () => {
    expect(parseProjectRoute("/", "")).toBeNull();
    expect(parseProjectRoute("/projects", "")).toBeNull();
    expect(parseProjectRoute("/projects/abc-123/other", "")).toBeNull();
    expect(parseProjectRoute("/projects/abc-123/board/extra", "")).toBeNull();
    expect(parseProjectRoute("/tasks/abc-123", "")).toBeNull();
    expect(parseProjectRoute("/Orbito/projects/abc-123", "")).toBeNull();
    expect(parseProjectRoute("/projects/%E0%A4%A", "")).toBeNull();
  });
});
