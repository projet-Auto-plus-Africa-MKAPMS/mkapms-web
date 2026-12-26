/** Distinguish broken lazy module/CSS preload from ordinary rendering errors.
 * Do not refresh pages automatically on generic network/runtime exceptions. */
export function isChunkLoadFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ChunkLoadError") return true;
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk [\w.-]+ failed|unable to preload CSS/i.test(error.message);
}

/** A stale entry bundle can point at deleted chunks after a deployment.
 * Session storage is keyed by pathname only (no potentially private query),
 * and written before reload; storage denied means manual retry only. */
export function reserveChunkReload(pathname: string, storage: Pick<Storage,"getItem"|"setItem">): boolean {
  try {
    const key=`mkapms:chunk-reload:${pathname}`;
    if(storage.getItem(key)==="1")return false;
    storage.setItem(key,"1");
    return storage.getItem(key)==="1";
  }catch{return false;}
}
