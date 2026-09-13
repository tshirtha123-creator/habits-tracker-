import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir:
    process.env.DATABASE_SCHEMA === "sixty_integration"
      ? ".next-integration"
      : ".next",
};
export default config;
