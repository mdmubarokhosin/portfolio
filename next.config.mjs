/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export → deployable on Hostinger (shared/cloud/VPS) as plain files.
  // `npm run build` produces the ready-to-upload `out/` directory.
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  devIndicators: false,
};

export default nextConfig;
