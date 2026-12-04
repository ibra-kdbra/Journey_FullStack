-- Sessions move from Lucia v2's shape (plain-text id, active/idle expiry) to
-- hashed-token ids with a single sliding `expires_at` (unix ms).
-- Lucia v2 ids cannot be converted (the old ids were the raw cookie values, the
-- new ones are SHA-256 digests of a different token format), so every existing
-- session is dropped and users have to sign in again. User and user_key rows
-- (accounts, password hashes, OAuth links) are untouched.
DROP TABLE `user_session`;--> statement-breakpoint
CREATE TABLE `user_session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
