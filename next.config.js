/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    webpack: (config) => {
        // Required for Three.js
        config.externals = [...(config.externals || []), { canvas: 'canvas' }];
        return config;
    },
};

module.exports = nextConfig;
