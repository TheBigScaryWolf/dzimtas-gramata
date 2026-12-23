# Dzimtas koks

Privāts ģimenes ciltskoks. Visi vārdi, gadi, bildes un pieraksti ir šifrēti
(AES-256-GCM, PBKDF2-SHA256, 600 000 iterāciju) un tiek atšifrēti pārlūkā pēc paroles.
Paroli izsniedz īpašnieks.

## Faili

| Fails | Kas tajā ir |
| --- | --- |
| `index.html` | Paroles lapa. Atšifrē `kniga.enc` un atver to. |
| `kniga.enc` | Šifrēta lapa ar visiem datiem: `dati` (cilvēki un ģimenes), `portreti`, `arhivs` (pieraksti un bildes), zīmētais koks. |
| `b/*.enc` | Bildes, katra savā šifrētā failā (12 baitu iv + AES-256-GCM). Atslēga `ba` ir blokā `dati`. Pārlūks ielādē tikai tās, kuras skatās. |
| `koks.js` | Koka kods: sākuma ekrāns, skati, meklēšana, kartītes. Bez datiem. |
| `izkartojums.js` | Kartīšu vietas aprēķins. |
| `koks.css` | Izskats. |
| `tools/kniga.cjs` | Atslēdz un aizslēdz `kniga.enc` lokāli. |
| `tests/koks.test.cjs` | Pilna pārbaude četros ekrāna izmēros. |

## Kā mainīt

Kodu maina tieši `koks.js`, `izkartojums.js` vai `koks.css`. Datus maina tā:

```sh
export BOOK_PASS=…
node tools/kniga.cjs atslegt kniga.enc /tmp/saturs.html
# labo /tmp/saturs.html
node tools/kniga.cjs aizslegt /tmp/saturs.html kniga.enc
```

Pēc tam `index.html` nomaina `kniga.enc?v=…` vērtību, un, ja mainīts kods, arī `?v=…`
vērtības `saturs.html` beigās un sākumā, lai pārlūki neņem veco versiju.

Datu lauki blokā `dati`: `g` ir ģimeņu grupas, `gen` paaudzes rinda, `o` vieta rindā,
`u` partneri un kopīgie bērni, `extra` vecāku saites ārpus grupām, `br` dzimtu krāsas,
`marks` norāda, vai kartītē ir bildes (1), pieraksti (2) un grāmatas (4). Blokā `arhivs` katram
cilvēkam ir `notes`, `photos` un, ja viņš ko sarakstījis, `books` (`t` nosaukums, `y` gads, `d` apraksts,
`u` saite, `free` brīvi lasāma, `k:'r'` raksts, nevis grāmata).

## Pirms publicēšanas

```sh
BOOK_PASS=… CHROMIUM_PATH=/usr/bin/google-chrome node tests/koks.test.cjs .
```

**Šis repozitorijs ir publisks.** Vārdi, gadi, ID un parole nedrīkst parādīties ne failos,
ne failu nosaukumos, ne commit tekstos, ne zaru nosaukumos. Tests pārbauda failus, bet ne commit tekstus.
