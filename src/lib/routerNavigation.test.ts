import { createMemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  localeSwitchState,
  navigateToTarget,
  scrollIntentFor,
} from "./siteNavigation";

describe("router-backed target navigation", () => {
  it("keeps search and router location synchronized through node, header, back and forward", async () => {
    const router = createMemoryRouter([{ path: "/:lang" }], {
      initialEntries: ["/en?ref=sample#work"],
    });
    const scroll = vi.fn();
    const visit = async (id: string) => {
      let pending: Promise<void> | undefined;
      navigateToTarget(
        router.state.location,
        "en",
        id,
        (path) => {
          pending = router.navigate(path);
        },
        scroll,
      );
      await pending;
    };
    await visit("work-study-one");
    expect(router.state.location).toMatchObject({
      search: "?ref=sample",
      hash: "#work-study-one",
    });
    await visit("work");
    expect(router.state.location).toMatchObject({
      search: "?ref=sample",
      hash: "#work",
    });
    await router.navigate(-1);
    expect(
      scrollIntentFor({
        hash: router.state.location.hash,
        navigationType: router.state.historyAction,
        state: router.state.location.state,
      }),
    ).toEqual({ type: "section", id: "work-study-one" });
    await router.navigate(1);
    expect(
      scrollIntentFor({
        hash: router.state.location.hash,
        navigationType: router.state.historyAction,
        state: router.state.location.state,
      }),
    ).toEqual({ type: "section", id: "work" });
    const key = router.state.location.key;
    await visit("work");
    expect(scroll).toHaveBeenCalledWith("work");
    expect(router.state.location.key).toBe(key);
    router.dispose();
  });

  it("restores the actual offset on a locale switch with a stale hash, but follows hashes on history", async () => {
    const router = createMemoryRouter([{ path: "/:lang" }], {
      initialEntries: ["/en?ref=sample#top"],
    });
    const { search, hash } = router.state.location;
    await router.navigate(`/vi${search}${hash}`, {
      state: localeSwitchState(1200),
    });
    expect(router.state.location).toMatchObject({
      pathname: "/vi",
      search: "?ref=sample",
      hash: "#top",
    });
    const intent = () =>
      scrollIntentFor({
        hash: router.state.location.hash,
        navigationType: router.state.historyAction,
        state: router.state.location.state,
      });
    expect(intent()).toEqual({ type: "restore", y: 1200 });
    await router.navigate(-1);
    expect(intent()).toEqual({ type: "section", id: "top" });
    await router.navigate(1);
    expect(intent()).toEqual({ type: "section", id: "top" });
    router.dispose();
  });
});
