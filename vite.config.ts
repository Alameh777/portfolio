import { defineConfig, createServer, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = import.meta.dirname;

/**
 * After the build, render the 2D resume page to static HTML (spec §12: real HTML text, fast),
 * drop its JavaScript, and add the JSON-LD Person schema to both pages. Content comes from
 * src/content/profile.ts through a throwaway Vite SSR server.
 */
function prerender(): Plugin {
  let outDir = resolve(root, "dist");
  return {
    name: "alameh:prerender",
    apply: "build",
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    async closeBundle() {
      const server = await createServer({
        configFile: false,
        root,
        plugins: [react()],
        appType: "custom",
        logLevel: "error",
        server: { middlewareMode: true, hmr: false, ws: false },
      });
      try {
        const mod = await server.ssrLoadModule("/src/fallback/prerender.tsx");
        const jsonLd: string = mod.personJsonLd();

        const resumePath = resolve(outDir, "resume/index.html");
        // inline the page's small stylesheets: no render-blocking requests before first paint
        let resumeHtml = await readFile(resumePath, "utf8");
        for (const m of [...resumeHtml.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)]) {
          const css = await readFile(resolve(outDir, "." + m[1]), "utf8");
          resumeHtml = resumeHtml.replace(m[0], `<style>${css}</style>`);
        }
        const resume = resumeHtml
          .replace("<!--app-->", mod.renderResume())
          .replace("<!--jsonld-->", jsonLd)
          // the page is complete as static HTML: no module script, no preloads
          .replace(/<script type="module"[^>]*><\/script>\s*/g, "")
          .replace(/<link rel="modulepreload"[^>]*>\s*/g, "");
        await writeFile(resumePath, resume);

        const indexPath = resolve(outDir, "index.html");
        await writeFile(indexPath, (await readFile(indexPath, "utf8")).replace("<!--jsonld-->", jsonLd));
      } finally {
        await server.close();
      }
    },
  };
}

/**
 * Site-level tags from .env (spec §12 SEO, §15 M8): canonical link when VITE_SITE_URL is set,
 * Plausible analytics when VITE_PLAUSIBLE_DOMAIN is set, and a sitemap for the build.
 */
function siteMeta(env: Record<string, string>): Plugin {
  const site = (env.VITE_SITE_URL ?? "").replace(/\/$/, "");
  const plausible = env.VITE_PLAUSIBLE_DOMAIN ?? "";
  let outDir = resolve(root, "dist");
  return {
    name: "alameh:site-meta",
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    transformIndexHtml(html, ctx) {
      const path = ctx.path.includes("resume") ? "/resume/" : "/";
      let out = html.replace("<!--canonical-->", site ? `<link rel="canonical" href="${site}${path}" />` : "");
      // Vercel Web Analytics: the script is served by Vercel itself, so add it only to builds that
      // run there (VERCEL=1). No npm package, ~1 KB, deferred: the zero-JS /resume/ page stays fast.
      if (process.env.VERCEL && !ctx.server) {
        out = out.replace(
          "</head>",
          `  <script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}</script>\n` +
            `    <script defer src="/_vercel/insights/script.js"></script>\n  </head>`
        );
      }
      if (plausible) {
        out = out.replace(
          "</head>",
          `  <script defer data-domain="${plausible}" src="https://plausible.io/js/script.js"></script>\n  </head>`
        );
      }
      return out;
    },
    async closeBundle() {
      if (!site) return;
      const urls = ["/", "/resume/"].map((u) => `  <url><loc>${site}${u}</loc></url>`).join("\n");
      await writeFile(
        resolve(outDir, "sitemap.xml"),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
      );
      await writeFile(resolve(outDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), prerender(), siteMeta(loadEnv(mode, root, "VITE_"))],
  build: {
    // three.js is big by nature; don't nag about it
    chunkSizeWarningLimit: 1600,
    // never inline fonts as base64 (it bloats the CSS everyone downloads first)
    assetsInlineLimit: (file) => (/\.(woff2?|ttf)$/.test(file) ? false : undefined),
    rolldownOptions: {
      input: {
        main: resolve(root, "index.html"),
        resume: resolve(root, "resume/index.html"),
      },
      output: {
        // vendors in their own chunks: downloaded in parallel, and cached across content deploys
        codeSplitting: {
          // without this, a group swallows its dependencies (React ended up in the post-fx chunk,
          // which made the pre-WebGL-check entry preload three.js)
          includeDependenciesRecursively: false,
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 4 },
            { name: "three", test: /node_modules[\\/]three[\\/]/, priority: 3 },
            { name: "postfx", test: /node_modules[\\/](postprocessing|@react-three[\\/]postprocessing|n8ao|maath)[\\/]/, priority: 2 },
            { name: "ui", test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils|gsap)[\\/]/, priority: 1 },
            // everything else (R3F, drei and their helpers) together: splitting these finer left a
            // helper in the app chunk and made a circular import that broke startup
            // (not the font: main.tsx imports its CSS, and the vendor chunk would follow it into the entry)
            { name: "vendor", test: /node_modules[\\/](?!@fontsource)/, priority: 0 },
          ],
        },
      },
    },
  },
}));
