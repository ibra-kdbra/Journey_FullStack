import { create } from "zustand";

export type AuthModalState = {
	isOpen: boolean;
	type: "login" | "register" | "forgotPassword";
};

type Updater = AuthModalState | ((prev: AuthModalState) => AuthModalState);

type AuthModalStore = {
	authModalState: AuthModalState;
	setAuthModalState: (next: Updater) => void;
};

export const initialAuthModalState: AuthModalState = {
	isOpen: false,
	type: "login",
};

export const useAuthModalStore = create<AuthModalStore>((set) => ({
	authModalState: initialAuthModalState,
	setAuthModalState: (next) =>
		set((s) => ({
			authModalState: typeof next === "function" ? next(s.authModalState) : next,
		})),
}));

/** Read-only access to the auth modal state. */
export const useAuthModalValue = () => useAuthModalStore((s) => s.authModalState);

/** Setter accepting a value or an updater function. */
export const useSetAuthModalState = () => useAuthModalStore((s) => s.setAuthModalState);
