import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  // Keep submitted song ideas out of the development terminal.
  logging: { serverFunctions: false },
};

export default config;
