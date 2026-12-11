# Next.js 16.5 notes (read before writing code)

1. `middleware` is now `src/proxy.ts` exporting `function proxy` (already written; don't add middleware).
2. `cookies()`, `headers()`, `params`, `searchParams` are Promises. Use `PageProps<'/journals/[id]'>`, `LayoutProps<'/x'>`, `RouteContext<'/api/x/[id]'>`; `const { id } = await props.params`.
3. fetch is not cached by default; GET route handlers are dynamic. We don't use `use cache`.
4. After mutations in server actions call `revalidatePath('/path')` (or `refresh()` from `next/cache`). `revalidateTag` needs a 2nd arg ('max').
5. Server actions run one at a time per client: don't `Promise.all` them on the client. With `useActionState`, the action gets `(prevState, formData)`.
6. `app/manifest.ts` returns `MetadataRoute.Manifest` (supports `share_target`).
7. Turbopack is default. `next lint` is removed: run `npx eslint .`.
8. `next/legacy/image` and `images.domains` are deprecated.
