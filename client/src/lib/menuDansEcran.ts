import { useLayoutEffect, type RefObject } from "react";

const MARGE = 8;

/** Partie de l'écran où un menu est réellement visible : hors en-têtes et barres fixes, hors zones qui le couperaient. */
function limitesVisibles(zone: HTMLElement): { haut: number; bas: number } {
  const ecran = window.visualViewport;
  let haut = ecran?.offsetTop ?? 0;
  let bas = haut + (ecran?.height ?? window.innerHeight);
  for (let parent = zone.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowY === "visible") continue;
    const cadre = parent.getBoundingClientRect();
    haut = Math.max(haut, cadre.top);
    bas = Math.min(bas, cadre.bottom);
  }
  const enteteCompact = zone.closest(".alhud-compact-shell")?.querySelector("header.alhud-approved-header");
  if (enteteCompact) haut = Math.max(haut, enteteCompact.getBoundingClientRect().bottom);
  document.querySelectorAll("header, nav").forEach((barre) => {
    if (!["fixed", "sticky"].includes(getComputedStyle(barre).position)) return;
    const cadre = barre.getBoundingClientRect();
    if (!cadre.height) return;
    if (cadre.top <= 0) haut = Math.max(haut, cadre.bottom);
    else if (cadre.bottom >= window.innerHeight) bas = Math.min(bas, cadre.top);
  });
  return { haut: haut + MARGE, bas: bas - MARGE };
}

/**
 * Garde dans l'écran le menu `[data-menu-ecran]` ouvert depuis une zone de saisie (téléphone, paysage, clavier
 * ouvert, ordinateur) : juste au-dessus de la zone, et s'il n'y a pas la place, il descend par-dessus elle.
 * Plus haut que l'écran, il défile. La zone doit être l'élément positionné auquel le menu est ancré.
 */
export function useMenuDansEcran(zone: RefObject<HTMLElement>, ouvert: boolean | string | null): void {
  useLayoutEffect(() => {
    const ancre = zone.current;
    const menu = ancre?.querySelector<HTMLElement>("[data-menu-ecran]");
    if (!ouvert || !ancre || !menu) return;
    const placer = () => {
      const cadre = ancre.getBoundingClientRect();
      const { haut, bas } = limitesVisibles(ancre);
      const espace = Math.max(0, Math.floor(bas - haut));
      const compact = !!ancre.closest(".alhud-compact-shell");
      const hauteur = compact
        ? (menu.style.maxHeight = `${Math.min(espace, 350)}px`, menu.getBoundingClientRect().height)
        : Math.min(menu.scrollHeight + menu.offsetHeight - menu.clientHeight, bas - haut);
      const basDuMenu = Math.min(bas, Math.max(cadre.top - MARGE, haut + hauteur));
      if (!compact) menu.style.maxHeight = `${espace}px`;
      menu.style.bottom = `${Math.round(cadre.bottom - basDuMenu)}px`;
    };
    placer();
    const observateur = new ResizeObserver(placer);
    observateur.observe(ancre);
    observateur.observe(menu);
    window.addEventListener("resize", placer);
    window.addEventListener("scroll", placer, true);
    window.visualViewport?.addEventListener("resize", placer);
    window.visualViewport?.addEventListener("scroll", placer);
    return () => {
      observateur.disconnect();
      window.removeEventListener("resize", placer);
      window.removeEventListener("scroll", placer, true);
      window.visualViewport?.removeEventListener("resize", placer);
      window.visualViewport?.removeEventListener("scroll", placer);
    };
  }, [zone, ouvert]);
}
