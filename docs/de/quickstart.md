# Quickstart

stryker-abap prüft, ob die ABAP-Unit-Tests eines Projekts Fehler im Code bemerken: Es baut kleine Änderungen (Mutanten) in den ABAP-Code ein, z. B. `>` → `>=`, und lässt die Tests gegen jede Änderung laufen. Bleiben die Tests grün, hat der Mutant _überlebt_: Dort fehlt ein Test, oder die Stelle spielt für das Ergebnis keine Rolle. Alles läuft auf Node.js, ohne SAP-System.

## Voraussetzungen

- Node.js 24 oder neuer
- ABAP-Quellen im abapGit-Format (z. B. `src/zcl_order.clas.abap` mit `src/zcl_order.clas.testclasses.abap`), etwa per abapGit oder gCTS aus dem SAP-System exportiert
- Beim ersten Lauf Zugriff auf GitHub: stryker-abap lädt open-abap (Standardklassen wie `CL_ABAP_UNIT_ASSERT` für den Transpiler) und legt es im Cache ab; ohne Zugang `abap.openAbap: { dir }` oder `{ url }` ([`configuration.md`](../reference/configuration.md))

## 1. Installieren

```sh
npm init -y
npm i -D -E @abap/stryker-cli @abap/stryker-config
```

**Bis zur ersten Veröffentlichung auf npm** die Pakete aus einem Klon neben dem Projekt bauen:

```sh
git clone https://github.com/tobiashofmann/stryker-abap.git
cd stryker-abap
npm ci
npm run build
npm pack --workspaces
```

Dann die sechs Dateien im Projekt installieren:

```sh
npm init -y
npm i -D ../stryker-abap/abap-stryker-*.tgz
```

## 2. Konfigurieren

`stryker.config.mjs` im Projektordner:

```js
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  abap: { sourceDirs: ['src'] },
});
```

`defineAbapConfig` ergänzt alles, was Stryker für ABAP braucht (TestRunner, Reporter, Plugins). Alle Optionen: [`configuration.md`](../reference/configuration.md); welche Mutatoren es gibt: [`mutators.md`](../reference/mutators.md). Code, den die Quellen brauchen, der aber nicht mutiert werden soll (Z-Objekte anderer Pakete, DDIC-Stubs), kommt in `abap.dependencyDirs`. Quellen mit neuerer Syntax als 7.57 brauchen `abap.version`, z. B. `'v758'` oder `'Cloud'`.

Laufen die Unit-Tests des Projekts schon auf Node.js, gehört dessen Konfiguration in `abap.transpileConfig` (z. B. `'abap_transpile.json'`): Dateifilter, übersprungene Tests, Setup und Transpiler-Optionen daraus gelten dann auch hier. Die `libs` daraus kommen als Ordner in `abap.dependencyDirs`. Einzelne Tests, die auf Node.js rot sind, lässt `abap.skipTests` weg.

## 3. Laufen lassen

```sh
npx stryker-abap run
```

`run` transpiliert den Code mit allen Mutanten (`prepare`) und startet dann Stryker. Am Ende stehen auf der Konsole eine Tabelle je Datei und je Mutator und die Laufzeit. Ein zweiter Lauf ohne Änderungen verwendet den Build wieder ([`performance.md`](../reference/performance.md)).

Scheitert schon der Lauf ohne Mutanten, laufen die Tests auf Node.js nicht grün; typische Ursachen und Abhilfen stehen in [`known-issues.md`](../known-issues.md) und [`compatibility-matrix.md`](../compatibility-matrix.md).

## 4. Ergebnis ansehen

- `reports/mutation/mutation.html`: zuerst die Stellen, die zu prüfen sind (wo ein Test fehlt oder zu wenig prüft), darunter der ABAP-Code mit allen Mutanten. Wie man damit arbeitet: [Den Bericht lesen](report.md)
- `npx stryker-abap survivors`: alle nicht erkannten Mutanten mit Änderung, Stelle und den Tests, die sie ausgeführt haben
- `npx stryker-abap explain <id>`: ein Mutant im Detail

## 5. Überlebende Mutanten beheben

Für jeden überlebenden Mutanten gibt es drei Wege:

- **Test schärfen:** ein Testfall, der den Unterschied sieht (bei `>` → `>=` der Grenzfall mit gleichen Werten)
- **Code ändern:** wenn der Mutant toten oder überflüssigen Code zeigt
- **Ausnehmen:** wenn er das Verhalten nicht ändern kann (äquivalent), mit einem Kommentar über der Anweisung:
  `" Stryker disable next-line EqualityOperator.GreaterThanBoundary: bei gleichen Werten ist das Ergebnis dasselbe` ([`custom-rules.md`](../reference/custom-rules.md))

Die Entscheidung je Mutant kann ein Coding-Assistent vorbereiten: Der Skill `abap-survivor-analysis` schreibt dazu einen Bericht mit Tabelle ([`ai-skills.md`](../reference/ai-skills.md)).

## 6. In die CI

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npm ci
- run: npx stryker-abap run
- uses: actions/upload-artifact@v4
  if: always()
  with:
    name: mutation-report
    path: reports/mutation/
```

Mit `thresholds.break` in der Konfiguration bricht der Lauf unter einem Mindest-Score ab; der Reporter `abap-dashboard` lädt das Ergebnis ins Stryker-Dashboard ([`reporters.md`](../reference/reporters.md)).

Für einen Pull Request nur die geänderten Methoden testen, dazu die Objekte, deren Tests sich geändert haben:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0 # --since braucht die Historie
- run: npx stryker-abap run --since origin/${{ github.base_ref }}
```

Einzelheiten: [`performance.md`](../reference/performance.md#test-only-what-changed).

## Weiter

- Eigene Mutatoren als Regeln oder JavaScript-Module: [`custom-rules.md`](../reference/custom-rules.md)
- Laufzeit, Cache, inkrementelle Läufe, Zeilen-Coverage: [`performance.md`](../reference/performance.md)
- Wie es funktioniert: [`pipeline.md`](../reference/pipeline.md), [`stryker-plugins.md`](../reference/stryker-plugins.md), [ADR-001](../adr/ADR-001-bridge.md)
