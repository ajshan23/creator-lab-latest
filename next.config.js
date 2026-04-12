/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    // Required for Next.js 16 Turbopack (enabled by default)
    turbopack: {},
    webpack: (config) => {
        // Required for Three.js (used during `next build`)
        config.externals = [...(config.externals || []), { canvas: 'canvas' }];
        return config;
    },
};

module.exports = nextConfig;
