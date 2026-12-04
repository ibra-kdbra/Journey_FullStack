import { beforeEach, describe, expect, it } from "vitest";
import { initialAuthModalState, useAuthModalStore } from "../authModalStore";

describe("authModalStore", () => {
	beforeEach(() => {
		useAuthModalStore.setState({ authModalState: initialAuthModalState });
	});

	it("starts closed on the login form", () => {
		expect(useAuthModalStore.getState().authModalState).toEqual({ isOpen: false, type: "login" });
	});

	it("accepts an updater function", () => {
		useAuthModalStore.getState().setAuthModalState((prev) => ({ ...prev, isOpen: true }));
		expect(useAuthModalStore.getState().authModalState).toEqual({ isOpen: true, type: "login" });
	});

	it("accepts a plain value", () => {
		useAuthModalStore.getState().setAuthModalState({ isOpen: true, type: "register" });
		expect(useAuthModalStore.getState().authModalState).toEqual({ isOpen: true, type: "register" });
	});
});
