#!/usr/bin/env node
// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// The command is in @abap/stryker-cli, next to the entry point of the package
await import(new URL('./bin.js', import.meta.resolve('@abap/stryker-cli')).href);
