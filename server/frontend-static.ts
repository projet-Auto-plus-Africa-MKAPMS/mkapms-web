import express, {type Express} from "express";
import path from "node:path";
import {readFile} from "node:fs/promises";

/** Safari may retain the first manifest before React changes the head.
 * Serve the independent IA identity in the initial document, not via JS. */
export function intelligenceInstallHtml(html:string):string {
  const entry=html
    .replace(/(<link\s+rel="manifest"\s+href=")[^"]+("[^>]*>)/i,"$1/manifest-intelligence.webmanifest$2")
    .replace(/(<link\s+rel="apple-touch-icon"\s+href=")[^"]+("[^>]*>)/i,"$1/icon-intelligence-vitrine-v2-180.png$2")
    .replace(/(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]+("[^>]*>)/i,"$1AL-HUDHUD·M$2")
    .replace(/(<link\s+rel="icon"[^>]*href=")[^"]+("[^>]*>)/i,"$1/icon-intelligence-vitrine-v2-192.png$2")
    .replace(/<title>[\s\S]*?<\/title>/i,"<title>AL-HUDHUD·M</title>");
  // Never send the marketplace install metadata if the template contract changed.
  if(!entry.includes('rel="manifest" href="/manifest-intelligence.webmanifest"')||
     !entry.includes('rel="apple-touch-icon" href="/icon-intelligence-vitrine-v2-180.png"')||
     !entry.includes('name="apple-mobile-web-app-title" content="AL-HUDHUD·M"')){
    throw new Error("Identité d’installation AL-HUDHUD·M absente du document");
  }
  // This public launch URL is already excluded by the SEO policy. Preserve
  // its noindex even when the ordinary SEO renderer is not available.
  const noindex='<meta name="robots" content="noindex" />';
  return entry.includes("<!--SEO-->") ? entry.replace("<!--SEO-->",noindex) : entry.replace(/<\/head>/i,noindex+"</head>");
}

/** COMMAND private PWA: public shell metadata only. No account data or role. */
export function commandInstallHtml(html:string):string {
  const entry=intelligenceInstallHtml(html)
    .replaceAll("/manifest-intelligence.webmanifest","/manifest-command.webmanifest")
    .replaceAll("/icon-intelligence-vitrine-v2-180.png","/icon-command-private-180.png")
    .replaceAll("/icon-intelligence-vitrine-v2-192.png","/icon-command-private-192.png")
    .replaceAll("AL-HUDHUD·M","MKA.P-MS COMMAND")
    .replace('name="apple-mobile-web-app-status-bar-style" content="black-translucent"','name="apple-mobile-web-app-status-bar-style" content="default"');
  return entry;
}

/** Only fingerprinted Vite build resources may use immutable caching. */
export function frontendCacheControl(filename:string,clientDir:string): string|undefined {
  if(path.extname(filename).toLowerCase()===".html")return "no-cache, must-revalidate";
  const relative=path.relative(clientDir,filename).split(path.sep).join("/");
  if(/^assets\/[^/]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/.test(relative))return "public, max-age=31536000, immutable";
  return undefined;
}

/** Real files first, then reject missing build assets before SPA routing.
 * A stale .js URL must not receive index.html (HTTP 200, wrong MIME). */
export function installFrontendStatic(app:Express,clientDir:string,rootPublicDir:string){
  // Standalone entry and its scoped app namespace only: no change to MAIN, the embedded
  // /intelligences assistant, or Direction/PDG. The route was already noindex.
  app.get(/^\/intelligence(?:\/connexion|\/app(?:\/.*)?)?\/?$/i,async (_req,res)=>{
    try {
      const html=intelligenceInstallHtml(await readFile(path.join(clientDir,"index.html"),"utf8"));
      res.set({"Cache-Control":"no-cache, must-revalidate","X-Robots-Tag":"noindex"}).type("html").send(html);
    } catch {
      res.set({"Cache-Control":"no-store","X-Robots-Tag":"noindex"}).status(503).type("text/plain").send("AL-HUDHUD·M : application temporairement indisponible");
    }
  });
  // No change to ordinary /admin or MAIN. The installation URL deliberately
  // carries the app selector; deep routes stay in that private namespace.
  // Scoped login has no public signup; page/API authorization is unchanged.
  app.get(/^\/admin(?:\/connexion|\/app(?:\/.*)?)?\/?$/i,async(req,res,next)=>{
    if(!/^\/admin\/(?:connexion\/?$|app(?:\/|$))/i.test(req.path)&&req.query.app!=="command")return next();
    try {
      const html=commandInstallHtml(await readFile(path.join(clientDir,"index.html"),"utf8"));
      res.set({"Cache-Control":"no-cache, must-revalidate","X-Robots-Tag":"noindex"}).type("html").send(html);
    } catch {res.set({"Cache-Control":"no-store","X-Robots-Tag":"noindex"}).status(503).type("text/plain").send("COMMAND : application temporairement indisponible");}
  });
  app.use(express.static(clientDir,{index:false,setHeaders(res,filename){const value=frontendCacheControl(filename,clientDir);if(value)res.setHeader("Cache-Control",value);}}));
  app.use(express.static(rootPublicDir,{index:false}));
  app.use("/assets",(_req,res)=>{res.set("Cache-Control","no-store").status(404).type("text/plain").send("Asset not found");});
}
