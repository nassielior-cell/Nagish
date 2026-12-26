# Limitations and next steps

- A fixed launcher can overlap sticky controls. Test the smallest viewport and switch corners or increase bottom spacing. Native dialogs, fullscreen and the browser's own UI can take priority.
- The panel uses Shadow DOM. Page adjustments affect ordinary host content and can interact with custom CSS and dynamic layouts. Check real forms and critical actions with settings on and off. Cross-origin frames and closed shadow roots need separate attention.
- Preferences may stop persisting when browser storage is disabled. Use the built-in reset and verify the underlying page remains usable.
- Hosting a script grants it page privileges. A pinned copy requires deliberate updates. A stable loader follows its operator's releases.

Further work includes testing additional assistive technology and physical device combinations, and documenting more host layouts where automatic adjustments need a manual fallback. No certification is claimed.
