# Malm Insights - Transaktionsanalys och Bokföringsvy

Detta är en "vibe-kodad" app för att lättare kunna få en överblick över ens företags bokföring samt allmän ekonomi-översikt. Verktyget stödjer brutna räkneskapsår och bygger på svenska bokföringsprinciper.



---

## Egenskaper & Funktioner

- **Brutna Räkneskapsår (1 apr - 31 mar)**
- **Interaktiv Dashboard (Översikt)**: Visar realtids-KPI:er för Nettoomsättning (klass 3), Rörelsekostnader (klass 4-8), Rörelseresultat och Löner (konto 7220 & lönekonton).
- **Finansiell Trend & Kassaflöde**: Ett interaktivt linje- och stapeldiagram som visar dina månatliga intäkter, kostnader samt det löpande banksaldot på ditt företagskonto (`1930`).
- **Verifikationsutforskare (Verifikat)**: Sök och filtrera bland alla verifikat (grupperade på Serie + Verifikatnummer). Expandera ett verifikat för att se de fullständiga konteringarna. Systemet varnar automatiskt om något verifikat skulle vara i obalans!
- **Huvudbok & Kontoanalys**: Se listan över alla unika konton med total Debet, Kredit och saldo. Klicka på ett konto för att se kontoutdraget med kronologiska transaktioner och ett löpande saldo.
- **Finansiella Rapporter**: Generera automatiskt en förenklad Resultaträkning och en matchande Balansräkning för valda år.
- **Skatteplanering** 
    - Räkna på tjänstepension
    - Räkna på förmånsbil 


---

## Bokföringsregler för Saldoberäkning (Huvudboken)

För att Huvudboken ska visa rätt saldon tillämpar systemet korrekta svenska bokföringsprinciper per kontoklass:
- **Konto Klass 1 (Tillgångar)**: Saldo = Debet - Kredit (t.ex. Företagskonto 1930 ökar vid Debet).
- **Konto Klass 2 (Skulder & Eget Kapital)**: Saldo = Kredit - Debet (t.ex. Leverantörsskulder 2440 ökar vid Kredit).
- **Konto Klass 3 (Rörelseintäkter)**: Saldo = Kredit - Debet (t.ex. Försäljning 3011 ökar vid Kredit).
- **Konto Klass 4-8 (Rörelsekostnader)**: Saldo = Debet - Kredit (t.ex. Löner 7220 ökar vid Debet).
