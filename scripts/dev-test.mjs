// Starts the app in test mode, which reuses saved Sarvam answers. Extra options go to `next dev`.
process.env.SARVAM_TEST_CACHE = "1";
process.argv.splice(2, 0, "dev");
await import("../node_modules/next/dist/bin/next");
