
import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },

  allowedDevOrigins: [
    "10.249.57.196",
    "10.26.154.196",
    "localhost",
    "127.0.0.1",
  ],
};

export default nextConfig;