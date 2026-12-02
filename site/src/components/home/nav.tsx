import { app } from "@/lib/links";

/*
 * The top bar, Mitra's own (the owner, 2026-12-02: "copying the topbar is a
 * bot od, we can make that … in our own design"): no row of links, no
 * frosted strip. Only the logo, which the opening's logo flies up into as
 * the page scrolls (opening.tsx), and "Open Mitra" in the app's baby blue.
 * It has no background of its own: a black fade under it appears only when
 * something passes beneath.
 */

export function SiteNav() {
  return (
    <header className="m-nav">
      <a className="m-nav-logo" href="#top" aria-label="Mitra, back to top">
        <span className="m-nav-mark" aria-hidden="true" />
      </a>
      <a className="m-pill m-nav-pill" href={app()}>Open Mitra</a>
    </header>
  );
}
