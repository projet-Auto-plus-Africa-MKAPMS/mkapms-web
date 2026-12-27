/** Collapsing header hand-off for the mobile marketplace home only.
 * The zero-height anchor stays in normal flow; the sticky search never serves
 * as a scroll measurement (its position depends on the variable we update). */
export function observeHomeSearchHeader(shell: HTMLElement): () => void {
  const media = window.matchMedia("(max-width: 1023px) and (prefers-reduced-motion: no-preference)");
  let frame: number | null = null;
  let observedHeader: HTMLElement | null = null;
  let observedAnchor: HTMLElement | null = null;
  let pointerUnlock: ReturnType<typeof setTimeout> | null = null;

  function setProperty(name: string, value: string) {
    if (shell.style.getPropertyValue(name) !== value) shell.style.setProperty(name, value);
  }

  function reset() {
    shell.removeAttribute("data-home-header-pointer-lock");
    shell.style.removeProperty("--mka-home-search-top");
    shell.style.removeProperty("--mka-home-measured-header-height");
  }

  function measure() {
    frame = null;
    const header = shell.querySelector<HTMLElement>(".mka-shared-header");
    const anchor = shell.querySelector<HTMLElement>("[data-home-search-anchor]");
    if (header !== observedHeader) {
      if (observedHeader) resizeObserver?.unobserve(observedHeader);
      observedHeader = header;
      if (header) resizeObserver?.observe(header);
    }
    if (anchor !== observedAnchor) {
      if (observedAnchor?.parentElement) resizeObserver?.unobserve(observedAnchor.parentElement);
      observedAnchor = anchor;
      if (anchor?.parentElement) resizeObserver?.observe(anchor.parentElement);
    }
    if (!media.matches || !header || !anchor) {
      reset();
      return;
    }
    const headerHeight = header.getBoundingClientRect().height;
    if (headerHeight <= 0) { reset(); return; }
    const safeTop = Math.min(headerHeight, Math.max(0, Number.parseFloat(getComputedStyle(header).paddingTop) || 0));
    const naturalTop = anchor.getBoundingClientRect().top;
    const searchTop = Math.min(headerHeight, Math.max(safeTop, naturalTop));
    setProperty("--mka-home-measured-header-height", `${headerHeight.toFixed(2)}px`);
    setProperty("--mka-home-search-top", `${searchTop.toFixed(2)}px`);
  }

  // When a keyboard-focused header is pinned, moving focus to the search on
  // pointerdown must not shift the target before its click (notably WebKit).
  function holdPointerTarget(event: PointerEvent) {
    if (!media.matches || !(event.target instanceof Element) || !event.target.closest(".mka-home-search-sticky")) return;
    if (observedHeader && observedHeader.getBoundingClientRect().top >= -2) {
      shell.setAttribute("data-home-header-pointer-lock", "");
    }
  }
  function releasePointerTarget() {
    if (pointerUnlock !== null) clearTimeout(pointerUnlock);
    pointerUnlock = setTimeout(() => { pointerUnlock = null; shell.removeAttribute("data-home-header-pointer-lock"); }, 100);
  }

  function schedule() {
    if (frame === null) frame = requestAnimationFrame(measure);
  }

  // Re-measure late lazy routes, font/layout changes and restored history.
  // Child-list only: our own style writes cannot retrigger this observer.
  const mutationObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(schedule) : null;
  mutationObserver?.observe(shell, { childList: true, subtree: true });
  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
  resizeObserver?.observe(shell);
  shell.addEventListener("pointerdown", holdPointerTarget, true);
  window.addEventListener("pointerup", releasePointerTarget, true);
  window.addEventListener("pointercancel", releasePointerTarget, true);
  window.addEventListener("blur", releasePointerTarget);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  if (typeof media.addEventListener === "function") media.addEventListener("change", schedule);
  else media.addListener(schedule);
  measure();

  return () => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (pointerUnlock !== null) clearTimeout(pointerUnlock);
    shell.removeEventListener("pointerdown", holdPointerTarget, true);
    window.removeEventListener("pointerup", releasePointerTarget, true);
    window.removeEventListener("pointercancel", releasePointerTarget, true);
    window.removeEventListener("blur", releasePointerTarget);
    mutationObserver?.disconnect();
    resizeObserver?.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    window.removeEventListener("pageshow", schedule);
    if (typeof media.removeEventListener === "function") media.removeEventListener("change", schedule);
    else media.removeListener(schedule);
    reset();
  };
}
