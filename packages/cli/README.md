# @abap/stryker-cli

Part of [stryker-abap](https://github.com/tobiashofmann/stryker-abap), ABAP mutation testing with [StrykerJS](https://stryker-mutator.io/).

Command `stryker-abap`: `run`, `prepare`, `list-mutators`, `explain`, `survivors`, `coverage` and `install-skill`. This is the package to install; it brings the others and StrykerJS.

```sh
npm i -D -E @abap/stryker-cli
npx stryker-abap run
```

This needs no config file if the ABAP code is in `src/`. For other settings, install `@abap/stryker-config` and create a `stryker.config.mjs`.

Documentation: [README](https://github.com/tobiashofmann/stryker-abap#readme), [quickstart](https://github.com/tobiashofmann/stryker-abap/blob/main/docs/quickstart.md).

stryker-abap is a community project, not affiliated with or endorsed by the Stryker Mutator team. License: Apache-2.0.
