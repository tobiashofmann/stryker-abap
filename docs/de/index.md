---
layout: home

hero:
  name: stryker-abap
  text: Mutationstests für ABAP
  tagline: Finden, was die ABAP-Unit-Tests übersehen – ohne SAP-System, auf Node.js, mit StrykerJS als Host.
  actions:
    - theme: brand
      text: Quickstart
      link: /de/quickstart
    - theme: alt
      text: Mutatoren
      link: /reference/mutators
    - theme: alt
      text: Qualitätsberichte
      link: /de/quality-reports
    - theme: alt
      text: GitHub
      link: https://github.com/tobiashofmann/stryker-abap

features:
  - title: Mutanten als Schaltstellen
    details: Die Mutanten werden als Schaltstellen in den ABAP-Code eingebaut. Ein Build reicht für alle Mutanten, Stryker schaltet sie zur Laufzeit um.
  - title: ABAP Unit auf Node.js
    details: Der abaplint-Transpiler übersetzt Code und Tests nach JavaScript, open-abap liefert die Standardklassen. Es braucht kein SAP-System und keine Lizenz.
  - title: Ein Bericht, der sagt, was zu tun ist
    details: Der HTML-Bericht beginnt mit den Stellen, an denen ein Test fehlt oder zu wenig prüft, jeweils mit dem nächsten Schritt. Darunter steht der ABAP-Code mit allen Mutanten. Dazu kommen JSON, Klartext, Dashboard und LCOV.
    link: /de/report
    linkText: Den Bericht lesen
  - title: Eigene Regeln und Skills
    details: Eigene Mutatoren gehen deklarativ oder als JavaScript-Modul, Disable-Kommentare schalten einzelne Stellen ab. Ein Skill für Coding-Assistenten bewertet die überlebenden Mutanten.
---

## Worum es geht

stryker-abap prüft, ob die ABAP-Unit-Tests eines Projekts Fehler im Code bemerken. Es baut kleine Änderungen
(Mutanten) in den Code ein, z. B. `>` → `>=`, und lässt die Tests gegen jede Änderung laufen. Bleiben die Tests grün,
hat der Mutant _überlebt_: Dort fehlt ein Test, oder die Stelle spielt für das Ergebnis keine Rolle.

```sh
npx stryker-abap run
```

Liegt der ABAP-Code in `src/`, braucht es dafür keine Konfigurationsdatei; andere Einstellungen beschreibt der [Quickstart](/de/quickstart#_2-konfigurieren-optional).

Der Bericht liegt danach in `reports/mutation/mutation.html`. Er beginnt mit den Stellen, die zu prüfen sind:

[![Der Anfang des Berichts: 2 Stellen zu prüfen, an einer prüfen die Tests zu wenig, eine führt kein Test aus](../images/report/places-to-check.png)](/de/report)

Wie man damit arbeitet: [Den Bericht lesen](/de/report).

Auf Deutsch gibt es diese Seite, den [Quickstart](/de/quickstart), [Den Bericht lesen](/de/report) und die [Qualitätsberichte](/de/quality-reports).
Referenz, Interna und Architekturentscheidungen sind auf Englisch, der Sprache des Projekts.

## Pakete

| Paket                    | Inhalt                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `@abap/stryker-engine`   | Parser (abapGit-Ordner, abaplint), Mutatoren und Registry, eigene Regeln und Plugins                       |
| `@abap/stryker-abap-lib` | ABAP-Klasse `ZCL_STRYKER_ABAP` (Schaltstellen) im abapGit-Format                                           |
| `@abap/stryker-cli`      | Kommando `stryker-abap` (`run`, `prepare`, `list-mutators`, `explain`, `survivors`, `coverage`)            |
| `@abap/stryker-config`   | `defineAbapConfig()` für `stryker.config.mjs`                                                              |
| `@abap/stryker-pipeline` | Schemata, Downport, Transpilieren, Postprozessor, `mapping.json`                                           |
| `@abap/stryker-plugin`   | StrykerJS-Plugins: Ignore-Plugin, TestRunner `abap-unit`, Reporter `abap-html`, `abap-json` und weitere    |
| `stryker-abap`           | Startet das Kommando von `@abap/stryker-cli`, für `npx stryker-abap` ohne Installation                     |

Wie das Projekt selbst getestet wird – Code-Coverage, Testergebnisse, Abhängigkeiten und Lizenzen – zeigen die
[Qualitätsberichte](/de/quality-reports).

## Danksagung und Lizenz

stryker-abap ist ein Community-Projekt, nicht verbunden mit dem Stryker-Mutator-Team und nicht von ihm unterstützt.
Es baut auf [StrykerJS](https://stryker-mutator.io/) und
[mutation-testing-elements](https://github.com/stryker-mutator/mutation-testing-elements), auf
[abaplint](https://github.com/abaplint/abaplint), dem [abaplint-Transpiler](https://github.com/abaplint/transpiler),
[open-abap](https://github.com/open-abap/open-abap) und [weapon-regex](https://github.com/stryker-mutator/weapon-regex).
Lizenz: [Apache License 2.0](https://github.com/tobiashofmann/stryker-abap/blob/main/LICENSE).
