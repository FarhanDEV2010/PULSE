// Compile-time mode, not a visitor-controlled URL or a credential-bearing variable.
export const isDemo = import.meta.env.MODE === 'pages';
export const DEMO_NOTICE = 'Frontend demo only. Backend is not deployed; API requests, saved data, and credentials are disabled.';
