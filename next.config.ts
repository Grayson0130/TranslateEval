import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 关闭严格的 SSR hydration 检查
  // 本项目是纯客户端应用，不依赖 SSR
  reactStrictMode: false,
};

export default nextConfig;
