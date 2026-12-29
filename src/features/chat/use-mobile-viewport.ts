"use client";

import { type RefObject, useEffect } from "react";

/** Sotto i 768 px la conversazione è a tutto schermo. */
const MOBILE = "(max-width: 767.98px)";

/**
 * Conversazione a tutto schermo sotto i 768 px: segue la parte visibile della pagina
 * (visualViewport), così con la tastiera aperta il campo di scrittura resta sopra la
 * tastiera anche su iPhone, dove 100dvh non si accorcia. Scrive --vv-height e --vv-top
 * sull'elemento; senza visualViewport resta 100dvh.
 *
 * Mette anche data-chat-open, con cui il layout nasconde intestazione e barra in basso. Lo
 * toglie quando la conversazione non si vede più: tornando all'elenco Next tiene la pagina
 * nascosta nel DOM, e un attributo scritto nel JSX resterebbe.
 */
export function useMobileViewport(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.dataset.chatOpen = "";
    const viewport = window.visualViewport;
    if (!viewport) {
      return () => {
        delete element.dataset.chatOpen;
      };
    }
    const media = window.matchMedia(MOBILE);
    function update() {
      if (!element || !viewport) return;
      if (!media.matches) {
        element.style.removeProperty("--vv-height");
        element.style.removeProperty("--vv-top");
        return;
      }
      element.style.setProperty("--vv-height", `${viewport.height}px`);
      element.style.setProperty("--vv-top", `${viewport.offsetTop}px`);
    }
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    media.addEventListener("change", update);
    return () => {
      delete element.dataset.chatOpen;
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      media.removeEventListener("change", update);
    };
  }, [ref]);
}
