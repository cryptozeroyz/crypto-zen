/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // standalone 产物未安装 sharp，next/image 优化会报错并透传原图（实测 Content-Length 等于原图）。
  // 显式关闭优化：与当前线上行为一致，且不再每次请求写错误日志。
  images: { unoptimized: true },
  // 独立运行模式：构建产物自带最小化 node_modules 与 server.js，
  // 可直接在普通 Linux 服务器上用 PM2/systemd 运行（自托管 VPS 用），Vercel 部署不受影响。
  output: "standalone",
  experimental: {
    // resvg-js / better-sqlite3 是原生模块（.node），不参与打包，运行时按需加载
    serverComponentsExternalPackages: ["@resvg/resvg-js", "better-sqlite3"],
  },
  async redirects() {
    /* 文章 slug 关键词化后的旧链接 301（SEO 权重传递），新增重命名时同步追加 */
    const renamed = [
      ["variationalperps", "variational-perp-dex-research"],
      ["morifinance", "mori-finance-research"],
      ["singularity", "singularity-project-research"],
      ["ringsrun", "ringsrun-project-report"],
      ["vibecoding", "ai-vibecoding-personal-website"],
      ["baske", "basket-launchpad-token-research"],
    ];
    return renamed.flatMap(([oldSlug, newSlug]) => [
      { source: `/zh/writing/${oldSlug}`, destination: `/zh/writing/${newSlug}`, permanent: true },
      { source: `/en/writing/${oldSlug}`, destination: `/en/writing/${newSlug}`, permanent: true },
    ]);
  },
};

export default nextConfig;
