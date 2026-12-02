import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Hero from "./Hero";

// The real canvas needs WebGL and the avatar asset, neither of which exists in jsdom.
vi.mock("./AvatarCanvas", () => ({
	AvatarCanvas: () => <div data-testid="avatar-canvas" />,
}));

describe("Hero", () => {
	afterEach(cleanup);

	it("renders the greeting heading", () => {
		render(<Hero />);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
			"ibra-kdbra"
		);
	});

	it("renders the avatar canvas", () => {
		render(<Hero />);
		expect(screen.getByTestId("avatar-canvas")).toBeTruthy();
	});
});
