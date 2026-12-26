# How a preference reaches the page

```mermaid
flowchart LR
    A[Generator] --> B[Script tag or framework component]
    B --> C[Stable loader]
    C --> D[Versioned runtime and styles]
    D --> E[Shadow DOM panel]
    E --> F[Reversible host styles]
    E <--> G[Origin-local preferences]
```

1. [The generator](site/main.ts) updates a separate preview frame. [The model](site/model.ts) validates colors, placement and the statement decision. The statement helper escapes user data and labels its output as a draft.
2. [The loader](src/loader.ts) reads script attributes, resolves assets relative to its own URL and checks runtime integrity. A second installation sees the existing API. Failure leaves the host usable.
3. [The panel](src/widget.ts) chooses a language, handles focus, exposes a nonmodal dialog and records preferences. It uses a shadow root to isolate its own UI.
4. [Adaptations](src/adaptations.ts) deliberately affect the surrounding page. Text scaling, contrast and color inversion must restore host state when reset or destroyed. [Preference validation](src/preferences.ts) handles conflicting values and unavailable storage.
5. [The builder](scripts/build.mjs) renders both languages, emits the public folder, checks the frozen assets and enforces size limits. React and Next.js exist in compatibility fixtures. The visitor widget loads no framework.

For a dynamic page, `window.AccessibilityWidget` exposes `ready`, `status`, `init()`, `refresh()`, `open()`, `close()` and `destroy()`. Destroy removes the mounted UI and adaptations. Reset separately to clear saved preferences.
