import express, {type Express} from "express";
import path from "node:path";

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
  app.use(express.static(clientDir,{index:false,setHeaders(res,filename){const value=frontendCacheControl(filename,clientDir);if(value)res.setHeader("Cache-Control",value);}}));
  app.use(express.static(rootPublicDir,{index:false}));
  app.use("/assets",(_req,res)=>{res.set("Cache-Control","no-store").status(404).type("text/plain").send("Asset not found");});
}
