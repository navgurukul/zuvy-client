/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        // Replace with a more specific pattern for Unsplash images
        remotePatterns: [
            {
                hostname: 'images.unsplash.com',
                pathname: '/[a-z0-9]+/[a-z0-9]+/[a-z0-9]+.[a-z]+',
            },
            // Add patterns for other remote domains if needed
            {
                hostname: 'plus.unsplash.com',
                pathname: '/[a-z0-9]+/[a-z0-9]+/[a-z0-9]+.[a-z]+',
            },
            {
                hostname: 'merakilearn.s3.ap-south-1.amazonaws.com',
                // Optional: Define a pathname pattern if needed
            },
            {
                hostname: 'zuvydevbucket.s3.ap-south-1.amazonaws.com',
                // Optional: Define a pathname pattern if needed
            },
            {
                hostname: 'example.com',
                // Optional: Define a pathname pattern if needed
            },
            {
                hostname: 'media.istockphoto.com',
                // Optional: Define a pathname pattern if needed
            },
            {
                hostname: 'avatar.iran.liara.run',
                // Optional: Define a pathname pattern if needed
            },
            {
                hostname: 'placehold.co',
            },
            { hostname: 'www.google.com' },
            { hostname: 'images.unsplash.com' },
            { hostname: 'lh5.googleusercontent.com' },
            { hostname: 'lh3.googleusercontent.com' },
            { hostname: 'lh4.googleusercontent.com' },
        ],
    },
    webpack: (config, { isServer }) => {
        if (!isServer) {
            // Read aloud (speech-to-speech → Piper TTS) needs onnxruntime-web. Bundling it
            // breaks the Next 14 build (ORT's import.meta workers), so the client uses the
            // global `ort` loaded at runtime from the CDN (see reading-display/loadOrt.ts).
            const existing = config.externals
                ? Array.isArray(config.externals)
                    ? config.externals
                    : [config.externals]
                : []
            config.externals = [
                ...existing,
                {
                    'onnxruntime-web': 'ort',
                    'onnxruntime-web/wasm': 'ort',
                    'onnxruntime-web/webgpu': 'ort',
                },
            ]
            config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false }
        }
        return config
    },
}

module.exports = nextConfig
