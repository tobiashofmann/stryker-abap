# Den Bericht lesen

`npx stryker-abap run` schreibt den Bericht nach `reports/mutation/mutation.html`, eine einzelne Datei für jeden Browser. Er beantwortet zuerst eine Frage: **Wo muss ich etwas tun?**

![Der Anfang des Berichts: 2 Stellen zu prüfen, an einer prüfen die Tests zu wenig, eine führt kein Test aus](../images/report/places-to-check.png)

Das Beispiel ist die Klasse `zcl_stmt_cond` aus einem kleinen Beispielprojekt, mit absichtlich abgeschwächten Tests. Der Bericht selbst ist auf Englisch.

## Was zu tun ist und was in Ordnung ist

| Im Bericht | Bedeutung | Was tun? |
|---|---|---|
| **No test runs this code** | Kein Test erreicht die Methode | Einen Test schreiben |
| **Tests check too little** | Tests führen die Anweisung aus, aber keiner schlägt fehl, wenn sie sich ändert | Einen Testfall oder eine Prüfung ergänzen |
| **Accepted** | Ein Kommentar `Stryker disable` sagt, warum die Änderung keine Rolle spielt | Nichts |
| **In order** | Die Tests haben jede Änderung in der Klasse bemerkt | Nichts |

Jede Anweisung ist ein Eintrag, auch wenn dort mehrere Änderungen unbemerkt blieben. Code, den kein Test ausführt, ist ein Eintrag je Methode.

## Eine Stelle bearbeiten

Der erste Eintrag im Bild:

```abap
rv = COND #( WHEN iv_age < 18 THEN `minor` ELSE `adult` ).
```

1. **No test fails when:** Kein Test schlägt fehl, wenn aus `<` ein `<=` wird oder aus `18` eine `17` oder `19`. Die Tests prüfen also nicht, wo die Grenze liegt.
2. **Tests that run it** nennt die Tests, die man zuerst ansehen sollte: `minor_until_17` und `adult_from_18`. Sie führen die Zeile aus, aber mit den Altern 5 und 40, weit weg von der Grenze.
3. **Next step** schlägt einen Testfall an der Grenze vor. Mit 17 und 18 statt 5 und 40 bemerken die Tests alle drei Änderungen. Die Zahl der Tests bleibt gleich.

Der Vorschlag richtet sich nach der Art der Änderung, den Code selbst kennt der Bericht nicht. Manchmal gibt es nichts zu testen, weil das Ergebnis in beiden Fällen stimmt (äquivalenter Mutant). Dann den Code vereinfachen oder den angebotenen Kommentar kopieren, vor die Anweisung setzen und `<reason>` durch die Begründung ersetzen:

```abap
" Stryker disable next-line EqualityOperator.GreaterThanBoundary: bei gleichen Werten ist das Ergebnis dasselbe
IF iv_a > iv_b.
```

Nach dem nächsten Lauf steht die Stelle mit der Begründung unter „Accepted“. Mehr zu diesen Kommentaren: [`custom-rules.md`](../reference/custom-rules.md).

## Eine Klasse oder einen Test ansehen

Ein Klick auf eine Stelle öffnet ihre Klasse. Die ganze Seite zeigt dann nur diese Klasse: ihre Stellen, ihre Mutatoren, ihren Code. Ein zweiter Klick auf die Stelle springt zum Code. „Show all places“ führt zurück.

Wer im Reiter „Tests“ eine Testdatei auswählt, sieht nur die Stellen, die deren Tests ausführen.

## Welche Arten von Änderungen unbemerkt bleiben

![Die Mutator-Tabelle einer Klasse mit erkannten, überlebenden und nicht ausgeführten Mutanten je Gruppe](../images/report/mutators.png)

Die Tabelle „Mutators“ zählt die Änderungen nach ihrer Art. Viele Überlebende bei `EqualityOperator` heißen zum Beispiel, dass in den Tests Grenzwerte fehlen. Ein Klick auf eine Zahl filtert den Bericht darunter auf diese Mutanten, ein Klick auf eine Gruppe zeigt ihre Operatoren. Alle Mutatoren: [`mutators.md`](../reference/mutators.md).

## Alle Mutanten im Code

![Der ABAP-Code der Klasse mit Markierungen in Zeile 10 und Zeile 21](../images/report/code.png)

Ganz unten steht der ABAP-Code. Jeder Punkt ist ein Mutant: Rot hat überlebt, Orange hat kein Test ausgeführt. Ein Klick darauf zeigt die Änderung. Erkannte Mutanten erscheinen erst, wenn „Killed“ angehakt ist.

## Gut zu wissen

- Der farbige Balken und seine Zahlen gelten immer für das ganze Projekt, auch wenn eine Klasse ausgewählt ist.
- Ein Test, der im Reiter „Tests“ nur als „covering“ erscheint, ist nicht nutzlos: Stryker hört beim ersten Test auf, der eine Änderung bemerkt. Andere Tests würden sie vielleicht auch bemerken.
- Der Score muss nicht 100 % sein. Die Liste der Stellen sagt mehr als die Zahl.

Dieselben Stellen auf der Konsole: `npx stryker-abap survivors`. Einzelheiten zu allen Ausgabeformaten: [`reporters.md`](../reference/reporters.md).
