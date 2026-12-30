// Von Hand gepflegte Liste: Welche Orte gibt es, und welche sind direkt verbunden?
// Koordinaten und Entfernungen holt scripts/build-map-data.mjs aus OpenStreetMap.
// Zeile: id | Name im Spiel | Land | Art | Suchbegriff (leer = Name)
// Art: stadt, hafen, grenze, pass, tunnel, faehre
export const ORTE = `
hamburg|Hamburg|DE|hafen|
bremen|Bremen|DE|hafen|
hannover|Hannover|DE|stadt|
berlin|Berlin|DE|stadt|
rostock|Rostock|DE|hafen|
kiel|Kiel|DE|hafen|
leipzig|Leipzig|DE|stadt|
dresden|Dresden|DE|stadt|
magdeburg|Magdeburg|DE|stadt|
erfurt|Erfurt|DE|stadt|
kassel|Kassel|DE|stadt|
wuerzburg|Würzburg|DE|stadt|
dortmund|Dortmund|DE|stadt|
duisburg|Duisburg|DE|hafen|
koeln|Köln|DE|stadt|
muenster|Münster|DE|stadt|
osnabrueck|Osnabrück|DE|stadt|
frankfurt|Frankfurt am Main|DE|stadt|
mannheim|Mannheim|DE|stadt|
saarbruecken|Saarbrücken|DE|stadt|
stuttgart|Stuttgart|DE|stadt|
karlsruhe|Karlsruhe|DE|stadt|
freiburg|Freiburg im Breisgau|DE|stadt|
nuernberg|Nürnberg|DE|stadt|
muenchen|München|DE|stadt|
amsterdam|Amsterdam|NL|hafen|
rotterdam|Rotterdam|NL|hafen|
eindhoven|Eindhoven|NL|stadt|
venlo|Venlo|NL|grenze|
antwerpen|Antwerpen|BE|hafen|
bruessel|Brüssel|BE|stadt|Bruxelles
luettich|Lüttich|BE|stadt|Liège
luxemburg|Luxemburg|LU|stadt|Luxembourg City
paris|Paris|FR|stadt|
lille|Lille|FR|stadt|
calais|Calais|FR|faehre|
lehavre|Le Havre|FR|hafen|Le Havre
rouen|Rouen|FR|stadt|
rennes|Rennes|FR|stadt|
nantes|Nantes|FR|stadt|
tours|Tours|FR|stadt|
bordeaux|Bordeaux|FR|stadt|
toulouse|Toulouse|FR|stadt|
montpellier|Montpellier|FR|stadt|
marseille|Marseille|FR|hafen|
nizza|Nizza|FR|stadt|Nice
lyon|Lyon|FR|stadt|
dijon|Dijon|FR|stadt|
reims|Reims|FR|stadt|
metz|Metz|FR|stadt|
strassburg|Straßburg|FR|stadt|Strasbourg
clermont|Clermont-Ferrand|FR|stadt|
frejus|Fréjus-Tunnel|FR|tunnel|Modane
montblanc|Mont-Blanc-Tunnel|FR|tunnel|Chamonix
basel|Basel|CH|grenze|
zuerich|Zürich|CH|stadt|
bern|Bern|CH|stadt|
genf|Genf|CH|stadt|Genève
gotthard|Gotthard-Tunnel|CH|tunnel|Göschenen
sanbernardino|San-Bernardino-Tunnel|CH|tunnel|San Bernardino, Mesocco
wien|Wien|AT|stadt|
linz|Linz|AT|stadt|
salzburg|Salzburg|AT|stadt|
innsbruck|Innsbruck|AT|stadt|
graz|Graz|AT|stadt|
villach|Villach|AT|stadt|
brenner|Brennerpass|AT|pass|Brenner, Tirol
mailand|Mailand|IT|stadt|Milano
turin|Turin|IT|stadt|Torino
genua|Genua|IT|hafen|Genova
verona|Verona|IT|stadt|
venedig|Venedig|IT|hafen|Mestre
triest|Triest|IT|hafen|Trieste
bologna|Bologna|IT|stadt|
florenz|Florenz|IT|stadt|Firenze
rom|Rom|IT|stadt|Roma
ancona|Ancona|IT|faehre|
neapel|Neapel|IT|hafen|Napoli
bari|Bari|IT|faehre|
madrid|Madrid|ES|stadt|
barcelona|Barcelona|ES|hafen|
valencia|Valencia|ES|hafen|València
saragossa|Saragossa|ES|stadt|Zaragoza
bilbao|Bilbao|ES|hafen|
irun|Irún|ES|grenze|
lajonquera|La Jonquera|ES|grenze|
murcia|Murcia|ES|stadt|
sevilla|Sevilla|ES|stadt|
algeciras|Algeciras|ES|hafen|
valladolid|Valladolid|ES|stadt|
vigo|Vigo|ES|hafen|
lissabon|Lissabon|PT|hafen|Lisboa
porto|Porto|PT|hafen|
london|London|GB|stadt|
dover|Dover|GB|faehre|
felixstowe|Felixstowe|GB|hafen|
birmingham|Birmingham|GB|stadt|Birmingham, England
manchester|Manchester|GB|stadt|Manchester, England
liverpool|Liverpool|GB|hafen|Liverpool, England
leeds|Leeds|GB|stadt|
bristol|Bristol|GB|stadt|Bristol, England
glasgow|Glasgow|GB|stadt|
holyhead|Holyhead|GB|faehre|
dublin|Dublin|IE|hafen|
cork|Cork|IE|stadt|
kopenhagen|Kopenhagen|DK|stadt|København
aarhus|Aarhus|DK|hafen|
padborg|Padborg|DK|grenze|
goeteborg|Göteborg|SE|hafen|
malmoe|Malmö|SE|stadt|
stockholm|Stockholm|SE|stadt|
oslo|Oslo|NO|stadt|
helsinki|Helsinki|FI|hafen|
turku|Turku|FI|faehre|
warschau|Warschau|PL|stadt|Warszawa
posen|Posen|PL|stadt|Poznań
breslau|Breslau|PL|stadt|Wrocław
kattowitz|Kattowitz|PL|stadt|Katowice
krakau|Krakau|PL|stadt|Kraków
lodz|Łódź|PL|stadt|
danzig|Danzig|PL|hafen|Gdańsk
stettin|Stettin|PL|hafen|Szczecin
prag|Prag|CZ|stadt|Praha
pilsen|Pilsen|CZ|stadt|Plzeň
bruenn|Brünn|CZ|stadt|Brno
ostrau|Ostrau|CZ|stadt|Ostrava
bratislava|Bratislava|SK|stadt|
kosice|Košice|SK|stadt|
budapest|Budapest|HU|stadt|
szeged|Szeged|HU|stadt|
ljubljana|Ljubljana|SI|stadt|
koper|Koper|SI|hafen|
zagreb|Zagreb|HR|stadt|
split|Split|HR|hafen|
sarajevo|Sarajevo|BA|stadt|
belgrad|Belgrad|RS|stadt|Beograd
nis|Niš|RS|stadt|
skopje|Skopje|MK|stadt|
sofia|Sofia|BG|stadt|
plovdiv|Plovdiv|BG|stadt|
bukarest|Bukarest|RO|stadt|București
cluj|Cluj-Napoca|RO|stadt|
timisoara|Timișoara|RO|stadt|
constanta|Constanța|RO|hafen|
thessaloniki|Thessaloniki|GR|hafen|
athen|Athen|GR|stadt|Athens
patras|Patras|GR|faehre|Patra
istanbul|Istanbul|TR|stadt|
vilnius|Vilnius|LT|stadt|
kaunas|Kaunas|LT|stadt|
klaipeda|Klaipėda|LT|hafen|
riga|Riga|LV|hafen|
tallinn|Tallinn|EE|hafen|
`.trim().split('\n').map((z) => {
  const [id, name, land, art, suche] = z.split('|')
  return { id, name, land, art, suche: suche || name }
})

// Direkte Verbindungen (in beide Richtungen befahrbar). Fähren erkennt das Skript selbst.
export const KANTEN = `
hamburg-bremen hamburg-hannover hamburg-berlin hamburg-rostock hamburg-kiel hamburg-padborg hamburg-magdeburg
bremen-hannover bremen-osnabrueck bremen-amsterdam
hannover-magdeburg hannover-kassel hannover-osnabrueck hannover-dortmund
berlin-magdeburg berlin-leipzig berlin-dresden berlin-rostock berlin-stettin berlin-posen
rostock-stettin rostock-kopenhagen kiel-goeteborg
leipzig-dresden leipzig-magdeburg leipzig-erfurt leipzig-nuernberg
dresden-prag dresden-breslau
erfurt-kassel erfurt-frankfurt
kassel-frankfurt kassel-dortmund kassel-wuerzburg wuerzburg-nuernberg wuerzburg-frankfurt wuerzburg-stuttgart
dortmund-duisburg dortmund-muenster dortmund-koeln dortmund-frankfurt
muenster-osnabrueck muenster-duisburg
duisburg-koeln duisburg-venlo
koeln-frankfurt koeln-luettich koeln-venlo
frankfurt-mannheim frankfurt-nuernberg
mannheim-karlsruhe mannheim-stuttgart mannheim-saarbruecken
saarbruecken-metz saarbruecken-luxemburg
karlsruhe-stuttgart karlsruhe-freiburg karlsruhe-strassburg
stuttgart-nuernberg stuttgart-muenchen stuttgart-zuerich
freiburg-basel
nuernberg-muenchen nuernberg-pilsen nuernberg-linz
muenchen-salzburg muenchen-innsbruck muenchen-zuerich
venlo-eindhoven eindhoven-rotterdam eindhoven-antwerpen eindhoven-amsterdam
amsterdam-rotterdam rotterdam-antwerpen
antwerpen-bruessel antwerpen-calais
bruessel-luettich bruessel-lille bruessel-luxemburg
luettich-luxemburg luxemburg-metz
lille-calais lille-paris bruessel-paris luettich-reims bordeaux-clermont
calais-dover calais-rouen
paris-rouen paris-reims paris-tours paris-rennes paris-dijon paris-clermont
rouen-lehavre rouen-rennes
rennes-nantes nantes-tours nantes-bordeaux
tours-bordeaux
bordeaux-toulouse bordeaux-irun
toulouse-montpellier toulouse-saragossa
montpellier-marseille montpellier-lyon montpellier-lajonquera montpellier-clermont
marseille-nizza marseille-lyon
nizza-genua
lyon-dijon lyon-clermont lyon-genf lyon-frejus lyon-montblanc
dijon-reims dijon-metz dijon-basel
reims-metz reims-lille
metz-strassburg
strassburg-basel
frejus-turin montblanc-turin montblanc-genf
basel-zuerich basel-bern
zuerich-bern zuerich-gotthard zuerich-sanbernardino zuerich-innsbruck
bern-genf
gotthard-mailand sanbernardino-mailand
wien-linz wien-graz wien-bratislava wien-budapest wien-bruenn
linz-salzburg linz-prag linz-graz
salzburg-villach salzburg-innsbruck
innsbruck-brenner brenner-verona
graz-villach graz-ljubljana graz-zagreb graz-budapest
villach-ljubljana villach-venedig
mailand-turin mailand-genua mailand-verona mailand-bologna
turin-genua genua-florenz genua-bologna
verona-venedig verona-bologna
venedig-triest venedig-bologna
triest-ljubljana triest-koper
bologna-florenz bologna-ancona
florenz-rom
rom-neapel rom-ancona
ancona-bari neapel-bari ancona-patras bari-patras
madrid-saragossa madrid-valencia madrid-valladolid madrid-sevilla madrid-murcia madrid-lissabon
barcelona-saragossa barcelona-valencia barcelona-lajonquera
valencia-murcia valencia-saragossa
saragossa-bilbao
bilbao-irun bilbao-valladolid
irun-valladolid
murcia-algeciras sevilla-algeciras sevilla-lissabon
valladolid-vigo valladolid-porto
vigo-porto porto-lissabon
dover-london london-felixstowe london-birmingham london-bristol london-leeds
felixstowe-birmingham felixstowe-rotterdam
birmingham-manchester birmingham-bristol birmingham-leeds birmingham-holyhead
manchester-liverpool manchester-leeds manchester-glasgow
liverpool-holyhead leeds-glasgow
holyhead-dublin dublin-cork
padborg-aarhus padborg-kopenhagen
aarhus-kopenhagen
kopenhagen-malmoe malmoe-goeteborg malmoe-stockholm
goeteborg-oslo goeteborg-stockholm oslo-stockholm
stockholm-turku turku-helsinki helsinki-tallinn
stettin-posen stettin-danzig
posen-breslau posen-lodz
breslau-kattowitz breslau-lodz breslau-prag
lodz-warschau lodz-danzig lodz-kattowitz
warschau-danzig warschau-posen warschau-krakau warschau-kaunas warschau-vilnius
krakau-kattowitz krakau-kosice
kattowitz-ostrau
prag-pilsen prag-bruenn
bruenn-ostrau bruenn-bratislava
bratislava-budapest bratislava-kosice
kosice-budapest
budapest-szeged budapest-zagreb budapest-cluj budapest-ljubljana
szeged-belgrad szeged-timisoara
ljubljana-zagreb ljubljana-koper
zagreb-split zagreb-belgrad zagreb-sarajevo
split-sarajevo
sarajevo-belgrad
belgrad-nis belgrad-timisoara
nis-sofia nis-skopje
skopje-thessaloniki
sofia-plovdiv sofia-thessaloniki sofia-bukarest
plovdiv-istanbul
bukarest-constanta bukarest-cluj bukarest-timisoara
cluj-timisoara
thessaloniki-athen thessaloniki-istanbul
athen-patras
vilnius-kaunas kaunas-klaipeda kaunas-riga
klaipeda-riga riga-tallinn
`.trim().split(/\s+/).map((p) => p.split('-'))

// Fähren, die der Routendienst nicht kennt. Überfahrtszeiten aus Fahrplänen (Stand 30.12.2026).
// hafenA/hafenB: [Länge, Breite] der Fährhäfen; die Straßenstücke dorthin berechnet das Skript.
export const FAEHREN = {
  'rostock-kopenhagen': { hafenA: [12.1391, 54.1500], hafenB: [11.9258, 54.5737], km: 52, min: 120, quelle: 'https://scandlines.com/practical/crossing-times' },
  'kiel-goeteborg': { hafenA: [10.1430, 54.3240], hafenB: [11.9440, 57.7000], km: 430, min: 840, quelle: 'https://stenaline.co.uk/routes/kiel-gothenburg' },
  'ancona-patras': { hafenA: [13.5000, 43.6200], hafenB: [21.7200, 38.2300], km: 950, min: 1350, quelle: 'https://www.gtp.gr/ferries/anconaport/patraport' },
  'bari-patras': { hafenA: [16.8650, 41.1360], hafenB: [21.7200, 38.2300], km: 520, min: 990, quelle: 'https://www.ferryhopper.com/en/ferry-routes/direct/ferry-bari-patras' },
  'stockholm-turku': { hafenA: [19.0650, 59.7210], hafenB: [22.2200, 60.4350], km: 240, min: 555, quelle: 'https://www.ferryhopper.com/en/ferry-routes/direct/kapellskar-turku' },
  'felixstowe-rotterdam': { hafenA: [1.2540, 51.9470], hafenB: [4.1200, 51.9780], km: 200, min: 450, quelle: 'https://stenalinefreight.com/routes/hoek-van-holland-harwich/' },
}
