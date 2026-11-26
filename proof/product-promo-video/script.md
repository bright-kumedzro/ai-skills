# Reveal teaser: script (42 s, 16:9, 1920x1080, 25 fps)

Copy rule: one idea per scene, about 10 words or fewer on screen. All claims come from the README and your brief.

| # | Time | Scene | On-screen copy | Footage |
|---|------|-------|----------------|---------|
| 1 | 0.0-3.5 | Hook | "A page people scroll past." / "Give it one moment they stop for." | None. Type only on #0c0c0c. |
| 2 | 3.5-7.0 | Facts as fragments | Four chips: "No dependencies" / "12-14 kB an effect" / "Reduced-motion ready" / "Draws only on screen". Then: "Light enough to forget." | None. Chips drift in around the line. |
| 3 | 7.0-10.5 | Name reveal | "Reveal" / "26 scroll effects. One npm package." | None. Wordmark in Plus Jakarta Sans 800, accent #33adff glow. |
| 4 | 10.5-19.5 | Visitor scrolls the landing page | Eyebrow "IMAGE REVEALS" / "One picture takes another apart." / "Fire. Shadow clones. A page curl." | Real effects from the local site: fire (3 s), shadow clone (3 s), page curl (3 s), in a browser frame. Small Caveat note: "18 of them". |
| 5 | 19.5-27.5 | Scroll effects page | Eyebrow "SCROLL EFFECTS" / "Your words. Your numbers." / "8 effects for your own content." | Real /scroll page: words light up (3 s), a number counts up (2.5 s), the chrome heading settles in gold (2.5 s). |
| 6 | 27.5-36.0 | A developer adds it | Eyebrow "FOR DEVELOPERS" / "Three lines. Done." / "From npm, no setup." | Real /use page: `npm i @brightkumedzro/reveal` typed, then the three-line snippet. Labels "npm" and "GitHub" on screen. |
| 7 | 36.0-42.0 | Close | BK mark / "Free and open source." / reveal.brightkumedzro.com | End card held 3 s or more. Music fades over the last 2.8 s. |

Footage notes
- All footage is the Reveal site served locally (http://localhost:5179). It is public with no login, and nothing is submitted.
- The image reveals use the site's deterministic capture mode, because headless WebGL runs too slowly to record in real time.
- The BK mark appears only at the end.
- Facts that are not shown as copy, per your brief: no tracking, no network requests, WebGL2 needed with a CSS fallback.
