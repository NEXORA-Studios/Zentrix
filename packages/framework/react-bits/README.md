# React Bits

This workspace contains the React Bits registry's TypeScript + Tailwind (`*-TS-TW`) components, with the project's existing customization of `JellyRadio.tsx` preserved. Components are imported individually as `@zentrix/package-react_bits/components/<Component>`.

Use `pnpm dlx shadcn@latest add @react-bits/<Component>-TS-TW --dry-run` from this directory to preview an addition or update. Shared Tailwind styles live in `../shadcn-ui/src/styles/globals.css` and already scan this package. Review any suggested overwrites before applying them.

This package disables `noUncheckedIndexedAccess` locally because upstream components assume that indexed array and uniform-map reads exist. The shared TypeScript configuration used by other packages is unchanged.
