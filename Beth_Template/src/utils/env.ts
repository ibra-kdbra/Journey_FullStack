// Derive environment-dependent security settings from NODE_ENV.
export const isProduction = process.env.NODE_ENV === "production";
