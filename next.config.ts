import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// Lets a phone on the same Wi-Fi load the dev server by this PC's IP address.
const lanAddresses = Object.values(networkInterfaces())
  .flatMap((list) => list ?? [])
  .filter((i) => i.family === "IPv4" && !i.internal)
  .map((i) => i.address);

const config: NextConfig = {
  allowedDevOrigins: lanAddresses,
  // The round "N" button of `next dev` covered the app's name and buttons on a phone. Errors are still shown.
  devIndicators: false,
};
export default config;
