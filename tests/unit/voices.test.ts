import { beforeEach, expect, test, vi } from "vitest";
const state = vi.hoisted(() => ({ demo: true, rows: [] as Record<string, string>[] }));
vi.mock("@/lib/env", async (load) => ({ ...(await load<object>()), isDemo: () => state.demo }));
vi.mock("@/lib/db", () => ({ q: async () => state.rows }));
import { voices } from "@/lib/services/voices";
beforeEach(() => { state.demo = true; state.rows = []; });
test("made-up reviews never appear on a live site", async () => {
  expect((await voices()).kind).toBe("samples");
  state.demo = false; const live = await voices();
  expect(live.kind).toBe("examples"); expect(live.items.every((v) => v.by.includes("fictional sample"))).toBe(true);
});
test("real reviews take over once there are three", async () => {
  state.rows = [1, 2, 3].map((n) => ({ display_name: `Buyer ${n}`, city: "Pune", property_category: "Flat", body: "Text" }));
  const v = await voices(); expect(v.kind).toBe("reviews"); expect(v.items).toHaveLength(3);
});
