# Brick Breaker 3D materials upgrade

- Task ID: `brick-breaker-3d-materials`
- Approval: Justin’s explicit December 7 request to upgrade Brick Breaker’s 3D graphics, under the standing Earnly Arcade improvement authorization.
- Deterministic branch: `automation/queue-brick-breaker-3d-materials`
- Repository/base: `lsddreamming/earnly-arcade` / `main`
- Live evidence: a guest run on the released phone-sized board showed flat gradient brick bars, a largely empty grid field, a simple glow paddle, and minimal material depth despite the widened, readable playfield.
- Trusted evidence: PR #608 is merged and verified live; no open Brick Breaker PR or matching queue branch exists. Root and `www/brickbreaker.html` currently share blob `8fe11c73ce20bbf2911d72cc44019a0aec9372f5`.
- Scope: code-rendered visual upgrade only—beveled/extruded bricks, a projected arena/depth treatment, richer paddle and ball materials, and bounded hit debris/lighting. Preserve existing phone layout, board geometry, collision, speeds, controls, power-ups, level patterns, rewards, plays, paid Continue behavior, saves, accounts, ads, security, native release settings, and Studio/Realms exclusions.
- Acceptance:
  1. The active board presents readable 2.5D/3D depth through perspective/background, brick faces/edges, and stronger lighting without obscuring ball, paddle, drops, or armored/lightning states.
  2. Paddle and ball receive material/specular depth; brick hits add bounded, reduced-motion-safe debris/impact lighting.
  3. Rendering remains deterministic enough for existing physics; no gameplay or economy formula changes.
  4. Root/`www` parity, 320–440px portrait and landscape visibility, pause/quit, next-level, power-up, reward, and Continue regressions pass.
  5. Every applicable exact-head workflow and branch rule passes before a normal expected-head merge; exact main QA, authoritative Pages, live phone play, and post-deploy WebKit are verified before completion.
- Recovery budget: one proven transient rerun and two total corrective actions, as bounded by the control file.
- Exact next action: create the deterministic branch from current `main`, add the queue entry and scoped art/test changes, then open the same-repository PR and wait for exact-head checks.
