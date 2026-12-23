# Qualitätsberichte

Die Berichte zeigen die Qualität von stryker-abap selbst, also des TypeScript-Codes der Pakete `@abap/stryker-*`,
nicht von ABAP-Klassen. Der Workflow [`pages.yml`](https://github.com/tobiashofmann/stryker-abap/blob/main/.github/workflows/pages.yml)
erzeugt sie bei jedem Push auf `main` und veröffentlicht sie zusammen mit dieser Seite. Lokal (`npm run docs:dev`)
gibt es sie nicht; dort erzeugt `npm run reports` sie in `site-reports/`.

| Bericht                                                                           | Inhalt                                                                                                                           | Erzeugt von                    |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| <a href="/stryker-abap/reports/coverage/" target="_self">Code-Coverage</a>         | Zeilen-, Zweig- und Funktions-Coverage der Unit-Tests (Vitest, V8) über `packages/*/src`                                         | `npm run reports:tests`        |
| <a href="/stryker-abap/reports/allure/" target="_self">Allure-Bericht</a>          | Ergebnisse der Unit- und End-to-End-Tests je Paket und Datei, Dauer, Fehler, Trend über die letzten Deployments                   | `npm run reports:allure`       |
| <a href="/stryker-abap/reports/sbom-prod.html" target="_self">SBOM (Laufzeit)</a>  | Abhängigkeiten und Lizenzen, die mit den Paketen ausgeliefert werden (CycloneDX, ohne devDependencies)                            | `npm run reports:sbom`         |
| <a href="/stryker-abap/reports/sbom-dev.html" target="_self">SBOM (Entwicklung)</a> | Wie oben, mit allen devDependencies (Build, Tests, Dokumentation)                                                                | `npm run reports:sbom`         |

Die SBOMs gibt es auch als CycloneDX-JSON: <a href="/stryker-abap/reports/sbom.prod.json" target="_self">sbom.prod.json</a>,
<a href="/stryker-abap/reports/sbom.dev.json" target="_self">sbom.dev.json</a>.

## Was die Berichte prüfen

- **Code-Coverage**: welche Zeilen der Pakete die Unit-Tests (`npm test`) ausführen. Die End-to-End-Tests laufen
  gegen den Build in `dist/` und zählen hier nicht mit.
- **Allure**: jeder Test mit Ergebnis und Dauer. Die Trend-Grafiken bauen auf der Historie des zuletzt
  veröffentlichten Berichts auf; der Workflow lädt sie vor dem Erzeugen von der Seite.
- **SBOM**: Lizenzen außerhalb der OSI-Liste und starkes Copyleft (GPL, AGPL) erscheinen als rotes Banner oben im
  Bericht, mit den betroffenen Paketen.
