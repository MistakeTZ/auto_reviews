<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# UI rules

The design system lives in `src/app/globals.css` (tokens) and `src/components/ui/` (components). Follow it; don't invent new styles per page.

- **Colors:** use `brand-*` (reAnswer, navy), `accent-*` (reSpam, burnt orange) and `neutral-*`. Never use raw `indigo/violet/purple/slate/gray` or hex values in class names. Status colors: `emerald` (success), `amber` (warning), `red` (danger).
- **Components first:** `Button`/`buttonClasses`, `Input`/`Textarea`/`Select`/`Field`, `Switch`, `Badge`, `Card`, `Modal`, `Drawer`, `Tabs`, `Pagination`, `PageHeader`, `EmptyState`, `Skeleton`. Inbox pieces are in `src/components/inbox/`.
- **Feedback:** never `alert()`/`confirm()`. Use `toast.success/error` and `await confirmDialog({...})` from `@/components/ui/Feedback`.
- **Shape and type:** radius `rounded-lg` (controls), `rounded-2xl` (cards), `rounded-full` (pills) only. Minimum text size `text-xs` (12px); no `text-[Npx]`. Weights up to `font-bold`; no `font-black`/`font-extrabold`.
- **No decoration:** no gradients, gradient text, colored glow shadows, `backdrop-blur`, blurred blobs, hover lift/scale, pulsing or bouncing elements, scroll-reveal animations, ✨/`Sparkles` icons, or uppercase letter-spaced eyebrow labels. Motion is only for feedback (loading, saving, appearing).
- **Accessibility:** icon-only buttons need `aria-label` (`<Button icon>` enforces it). Use `focus-visible:`, not `focus:`, for rings on buttons. Every input has a label (`Field`).
- **States:** every list has an empty state and a skeleton while loading; every async button uses `loading`.
- **Structure:** keep pages under ~400 lines. Put page-only pieces in `app/<route>/_components/` and pure logic in `app/<route>/_lib/`.
- **Copy:** concrete and plain; describe what the product does, no invented numbers or hype words («автопилот», «мощный», «экосистема»).
