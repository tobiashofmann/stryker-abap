# stryker-abap

Mutation testing for ABAP: finds out whether your ABAP Unit tests notice when the code is wrong. It works on the files of an abapGit repository, without an SAP system.

This package only starts the command `stryker-abap` of [`@abap/stryker-cli`](https://www.npmjs.com/package/@abap/stryker-cli), so that `npx stryker-abap` also works where that package is not installed. In an ABAP project, install the package itself:

```sh
npm i -D -E @abap/stryker-cli
npx stryker-abap run
```

This needs no config file if the ABAP code is in `src/`. For other settings, install `@abap/stryker-config` and create a `stryker.config.mjs`.

Documentation: [README](https://github.com/tobiashofmann/stryker-abap#readme), [quickstart](https://tobiashofmann.github.io/stryker-abap/quickstart).

stryker-abap is a community project, not affiliated with or endorsed by the Stryker Mutator team. License: Apache-2.0.
