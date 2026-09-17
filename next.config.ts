import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir: process.env.DATABASE_SCHEMA?.startsWith("growth_test_")
    ? ".next-growth-test"
    : process.env.DATABASE_SCHEMA === "sixty_integration"
      ? ".next-integration"
      : ".next",
};
export default config;
