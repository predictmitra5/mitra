/*
 * The website's 404 (WCAG 2.2 AA pass, 2026-12-11): Next.js's own centred
 * "404 · This page could not be found.", kept as plain as it was, with what
 * the built-in one lacks: a main landmark, a title of its own (2.4.2) and a
 * way back to the home page. Base look from globals.css.
 */

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <title>Page not found · Mitra</title>
      <h1>404</h1>
      <p>This page could not be found.</p>
      <Link href="/">Go to Mitra&rsquo;s home page</Link>
    </main>
  );
}
