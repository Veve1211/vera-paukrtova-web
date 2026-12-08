import { fuse, nextOrigin, recipeFor, WORLD_ORDER, WORLDS } from "./worlds";

describe("fusion", () => {
  it("births a new world from two origin worlds, order-independent", () => {
    expect(fuse("aurelia", "thalassa", [])).toEqual({ kind: "birth", result: "solmaris" });
    expect(fuse("thalassa", "aurelia", [])).toEqual({ kind: "birth", result: "solmaris" });
    expect(fuse("nyxara", "thalassa", [])).toEqual({ kind: "birth", result: "glacielle" });
    expect(fuse("aurelia", "nyxara", [])).toEqual({ kind: "birth", result: "veloria" });
  });

  it("echoes instead of duplicating a world that already exists", () => {
    expect(fuse("aurelia", "thalassa", ["solmaris"])).toEqual({ kind: "echo", result: "solmaris" });
  });

  it("any two fused worlds give birth to Luminova", () => {
    expect(fuse("solmaris", "veloria", [])).toEqual({ kind: "birth", result: "luminova" });
    expect(fuse("glacielle", "solmaris", [])).toEqual({ kind: "birth", result: "luminova" });
  });

  it("never punishes: unrelated pairs simply harmonise", () => {
    expect(fuse("aurelia", "solmaris", [])).toEqual({ kind: "harmony" });
    expect(fuse("luminova", "nyxara", [])).toEqual({ kind: "harmony" });
    expect(fuse("aurelia", "aurelia", [])).toEqual({ kind: "harmony" });
  });
});

describe("catalogue", () => {
  it("every world is reachable", () => {
    for (const id of WORLD_ORDER) {
      if (WORLDS[id].tier === "origin") expect(recipeFor(id)).toBeNull();
      else expect(recipeFor(id)).not.toBeNull();
    }
  });

  it("the First Light releases origin worlds in order", () => {
    expect(nextOrigin([])).toBe("aurelia");
    expect(nextOrigin(["aurelia"])).toBe("thalassa");
    expect(nextOrigin(["aurelia", "thalassa", "nyxara"])).toBeNull();
  });
});
