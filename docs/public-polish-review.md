# Public-site polish review

## Before publishing
- Configure and test `support@earnlyarcade.com`: mailbox or forwarding, MX records if required by your mail provider, and a real inbound test. No mail setup was performed.
- The requested social image path `/assets/og-preview.png` is a placeholder. Publish a branded 1200 × 630 PNG there before sharing links, and verify its HTTP response and social preview. The site currently has no such file.
- The 18+ support note uses the owner-provided App Store age rating; verify the listing before merging.
- The old `neon-breach.html` was a separate browser promotional landing page, not a duplicate game. It now uses a static HTML redirect (not an HTTP 301), canonical metadata, and a fallback play link. If hosting supports redirects, prefer a permanent server-side 301 to `/neonbreach.html`; GitHub Pages itself does not expose per-path HTTP redirect rules.
- The Support FAQ already contains no empty “Chat settings & safety” FAQ. The shared chat settings element is dynamic and remains necessary for authenticated moderation/mute controls; do not remove it.
- The existing guest greeting is replaced in both initial markup and runtime guest rendering. Signed-in users retain their personalized Welcome back greeting. Mobile text wraps instead of truncating.

## Sticky header follow-up (not included in this batch)
1. Inventory the existing Home header and the Games, About, Support and Account topbars. Preserve existing route-specific brand/back links, coin/level IDs, profile/avatar links, action order and mobile bottom navigation.
2. Extract a shared header stylesheet using the existing dark background, cyan accent, layout spacing and safe-area conventions. Use semantic header/nav markup with a shared class modifier for route-specific actions. Keep HTML server/static-rendered so navigation works before JS or offline.
3. Introduce sticky positioning only on these five public/application pages, with a safe-area-aware top inset, opaque surface, z-index below dialogs, and anchor scroll offsets. Avoid changing gameplay topbars or desktop navigation globally.
4. Migrate About and Support first, then Games, Account, and Home last. Validate guest and authenticated states, long names/large balances, keyboard navigation, chat overlays, narrow portrait/landscape, and browser back behavior in desktop Chromium and mobile WebKit.
5. Sync tracked www/ mirrors and check offline/PWA behavior. No native release or App Store submission is implied by this web update.
