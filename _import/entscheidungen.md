# Ungarn auf der Karte, Datenentscheidungen (10.12.2026)

Quelle: hu-operating-checked.json (15) und hu-active-checked.json (14), Nachtlauf 9.12.2026 mit Gegenprüfung. Bau: build_hu.py, Ergebnis hu-map-entries.json (10 aktiv, 14 Betrieb).

## Betrieb (14 von 15)
- Drin: Miskolc, Győr, Szentlőrinc, Szeged Stadt, Tura (Strom), Hódmezővásárhely, Makó, Szentes, Veresegyház, Bóly, Uni Szeged Kaskaden.
- Mit "Status open, not verified": Mosonmagyaróvár (O12), Csongrád (O13), Mórahalom (O14), keine Quelle zum heutigen Betrieb bzw. Tiefe offen.
- Raus: Kistelek (O15), einzige Quelle EU-Projektseite 2009, kein Beleg für Betrieb.
- Szeged Stadt (O04) und Uni-Kaskaden (O11) teilen sich den Pin (shares_pin_with).
- Szentes Betrieb (O08) mit pipeline_at_site HU-P06 (Uni-Ausschreibung Szentes).
- Ausgeschlossen schon im Nachtlauf: Mátészalka, Vasvár, Berekfürdő, Zalakaros (Bad), Széchenyi (Bad) u. a.

## Aktiv (10 von 14)
- In execution, Status open: P01 MVM Zsana/Kiskunhalas, P02 Bayer Construct Szilas (Budapest XV).
- In tender, Status open: P06 Uni Szeged Szentes (Frist 3.7.2026 vorbei, Zuschlag nicht belegt).
- In preparation: P03 Kálócfa, P04 Belezna, P05 Ercsi (laufendes Verfahren Nov 2026, ohne Chip), P07 Mezőcsát, P08 Zalaegerszeg, P09 Tótkomlós, P13 Mercedes Kecskemét (alle außer P05 mit Status open).
- Raus: P10 Bőcs (Bescheid ändert nur den Inhaber, Tiefe/Bestand offen), P11 Lajoskomárom (Gewächshaus, Tiefe nicht belegt), P12 Tab (545 m, Schwimmbad, später Thermalwasser-Ebene), P14 FEBA Zsana (mögliche Doppelung mit MVM P01, gleiche Gemeinde und Tiefe).

## Texte
- Ungarische Zitate in Statuszeilen durch englische Wiedergabe ersetzt (Texte nur Englisch). Lange Zeilen gekürzt (O02, O04, O09, P01, P02, P06), nur Weglassen, nichts Neues.
- Quellen ohne Datum tragen "(undated)".
- Lizenzen: keine Ebene für HU (kein Register gelesen, nur Győr-Konzession).
- Jahre für den Zeitraffer belegt: Miskolc 2013, Tura 2017 (Regierungsdokumente "seit 2017"); übrige offen.
- changed/change_kind erst am Release-Tag (ca. 23.12.2026).
