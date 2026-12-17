# AWX analytics chart builder

This directory contains the in-repository implementation used by AWX analytics
charts. It replaces the `@ansible/react-json-chart-builder` package dependency
while preserving its schema, renderer, and formatting-function API. The source
is MIT licensed; see [LICENSE](./LICENSE).

The legacy `consoleLog` sample click handler remains registered as a no-op;
the AWX analytics schemas do not use it, and production code must not write to
the browser console.

## Consumers and migration

- `ansible-ui` uses the renderer and schema types in AWX analytics reports,
  chart conversion, and report-builder screens.
- The local `aap-ui` `stable-2.7` checkout still depends on the npm package and
  uses the same AWX analytics integration. It needs a matching downstream
  backport after this upstream change lands.
- A local search found no other checked-out application consumers. The package
  repository README will receive a move notice and migration guidance in a
  separate PR. npm deprecation and repository archiving must follow the
  upstream merge and consumer migration.

Keep chart behavior changes separate from this source relocation. Add focused
tests here when changing schema processing or rendering behavior.
