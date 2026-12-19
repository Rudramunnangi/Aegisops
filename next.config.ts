import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['**.devtunnels.ms', '192.168.81.37'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

export default nextConfig;