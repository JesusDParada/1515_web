import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@1515/domain', '@1515/database', '@1515/drive', '@1515/ui'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
