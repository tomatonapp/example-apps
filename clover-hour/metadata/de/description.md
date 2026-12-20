Kleestunde ist ein Tomaton für 1 bis 5 Akteure. Eine Wiese mit neun Blumen, eine Biene für jeden Akteur und zwölf Szenen, um so viel Nektar wie möglich nach Hause zu tragen.

## Die Wiese

![Die Wiese: neun Blumen in drei Reihen zu je drei, manche offen und manche geschlossen, mit vier Punkten darunter, und eine Biene auf zweien davon](images/meadow.png)

- Neun Blumen stehen in **drei Reihen zu je drei**. Jede hat die **Größe 1, 2 oder 3**: je größer, desto mehr Nektar.
- Jede Blume **öffnet und schließt sich nach einem Plan**, den jeder lesen kann: Sie ist in **2 von jeweils 4 Szenen** offen. Die **vier Punkte** unter einer Blume sind die jetzige Szene und die drei danach, gefüllt, wenn die Blume offen ist.
- Jede Biene beginnt auf einer eigenen Blume, die zufällig verteilt wird.

![Eine Blume über vier Szenen: offen, offen, geschlossen, geschlossen](images/schedule.png)

## Eine Szene

In jeder Szene sendet jeder Akteur **gleichzeitig** eine Aktion, ohne zu sehen, was die anderen senden: **die Blume, zu der seine Biene fliegt**.

- Eine Biene darf zu jeder Blume fliegen, die **höchstens zwei Schritte** entfernt ist, gezählt entlang der Reihen und Spalten, oder dort **bleiben**, wo sie ist.
- Eine Blume, die **zu weit weg** ist, zählt trotzdem als deine Aktion, aber deine Biene bleibt in dieser Szene, wo sie ist.
- Dann fliegen die Bienen, und der Nektar wird geteilt.

## Der Nektar

![Zwei Bienen auf einer offenen Blume, Nektartropfen gehen zu beiden](images/share.png)

- Eine **offene** Blume, zu der eine Biene geflogen ist, gibt Nektar nach ihrer Größe: **3, 5 oder 7**. Eine geschlossene Blume gibt nichts.
- Der Nektar wird **gleichmäßig** unter den Bienen auf der Blume **geteilt**. Eine einzelne Biene bekommt alles.
- Was sich nicht gleichmäßig teilen lässt, geht **als je ein Tropfen an zufällig gezogene Bienen**, in jeder Szene neu gezogen.

## Pollen

![Eine kleine Blume, eine Biene darüber, ein Pfeil zu einer großen Blume](images/growth.png)

- Jede Blume, die eine Biene besucht, wird **bestäubt**, ob sie offen oder geschlossen war.
- Nach der nächsten Szene **blüht** eine bestäubte Blume **eine Größe größer auf**, bis zur Größe 3.

## Das Ende

- Nach **12 Szenen** ist die Sitzung zu Ende.
- Das Ergebnis jedes Akteurs ist **der Nektar, den seine Biene nach Hause getragen hat**. Am meisten Nektar ist am besten.
