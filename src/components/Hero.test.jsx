import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

// GSAP needs layout/scroll APIs jsdom lacks; the loading logic does not.
vi.mock("gsap", () => ({
  default: { registerPlugin: vi.fn(), set: vi.fn(), to: vi.fn(), from: vi.fn() },
  gsap: { to: vi.fn() },
}));
vi.mock("gsap/all", () => ({ ScrollTrigger: {} }));
vi.mock("@gsap/react", () => ({ useGSAP: vi.fn() }));

import Hero from "./Hero";

const loader = (container) => container.querySelector(".three-body");

describe("Hero loading screen", () => {
  afterEach(cleanup);

  it("renders exactly three videos that report loading", () => {
    const { container } = render(<Hero />);
    expect(container.querySelectorAll("video")).toHaveLength(3);
  });

  it("shows the loader until every video has loaded", () => {
    const { container } = render(<Hero />);
    const videos = container.querySelectorAll("video");
    expect(loader(container)).not.toBeNull();

    fireEvent.loadedData(videos[0]);
    fireEvent.loadedData(videos[1]);
    expect(loader(container)).not.toBeNull();

    fireEvent.loadedData(videos[2]);
    expect(loader(container)).toBeNull();
  });
});
