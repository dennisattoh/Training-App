// Legends XI: player list. One line per player:
// name | short name (blank = automatic) | role | nation | era | rating | trait | extra position group
// Roles: GK CB RB LB DM CM AM RW LW ST. Traits: P pace, F finisher, M playmaker, D dribbler,
// W wall (defending), E engine, A aerial, L leader, C cat-like keeper.
const RAW = `
Lev Yashin||GK|USSR|1960s|94|C|
Gianluigi Buffon||GK|ITA|2000s|93|L|
Manuel Neuer||GK|GER|2010s|93|M|
Dino Zoff||GK|ITA|1970s|91|L|
Gordon Banks||GK|ENG|1960s|91|C|
Iker Casillas||GK|ESP|2000s|91|C|
Peter Schmeichel||GK|DEN|1990s|90|L|
Oliver Kahn||GK|GER|2000s|90|L|
Sepp Maier||GK|GER|1970s|89|C|
Thibaut Courtois||GK|BEL|2020s|89|C|
Alisson Becker|Alisson|GK|BRA|2020s|89|M|
Edwin van der Sar||GK|NED|2000s|88|M|
Petr Čech||GK|CZE|2000s|88|C|
Peter Shilton||GK|ENG|1980s|88||
Gianluigi Donnarumma||GK|ITA|2020s|88|C|
Jan Oblak||GK|SVN|2010s|87|C|
David de Gea||GK|ESP|2010s|86|C|
Marc-André ter Stegen||GK|GER|2010s|86|M|
Mike Maignan||GK|FRA|2020s|86||
Ederson||GK|BRA|2020s|85|M|
Emiliano Martínez|Dibu|GK|ARG|2020s|85|L|
Hugo Lloris||GK|FRA|2010s|85||
Keylor Navas||GK|CRC|2010s|85|C|
David Seaman||GK|ENG|1990s|85||
Ubaldo Fillol||GK|ARG|1970s|85|C|
Jens Lehmann||GK|GER|2000s|84||
Andoni Zubizarreta||GK|ESP|1990s|84||
Gyula Grosics||GK|HUN|1950s|84|M|
Yassine Bounou||GK|MAR|2020s|84||
David Raya||GK|ESP|2020s|84|M|
José Luis Chilavert||GK|PAR|1990s|83|L|
Jordan Pickford||GK|ENG|2020s|82||
André Onana||GK|CMR|2020s|81|M|
Tim Howard||GK|USA|2010s|81||
René Higuita||GK|COL|1990s|79|D|
Franz Beckenbauer||CB|GER|1970s|96|L|M
Paolo Maldini||CB|ITA|1990s|95|W|
Franco Baresi||CB|ITA|1980s|94|L|
Bobby Moore||CB|ENG|1960s|92|L|
Fabio Cannavaro||CB|ITA|2000s|91|W|
Alessandro Nesta||CB|ITA|2000s|91|W|
Virgil van Dijk||CB|NED|2010s|91|A|
Sergio Ramos||CB|ESP|2010s|91|A|
Gaetano Scirea||CB|ITA|1980s|90|M|
Daniel Passarella||CB|ARG|1970s|89|L|
Carles Puyol||CB|ESP|2000s|89|L|
Marcel Desailly||CB|FRA|1990s|89|W|
Thiago Silva|T. Silva|CB|BRA|2010s|89|W|
Elías Figueroa||CB|CHI|1970s|88|W|
Fernando Hierro||CB|ESP|1990s|88|A|
Ronald Koeman||CB|NED|1980s|88|F|
Rio Ferdinand||CB|ENG|2000s|88|P|
John Terry||CB|ENG|2000s|88|L|
Giorgio Chiellini||CB|ITA|2010s|88|W|
William Saliba||CB|FRA|2020s|88|P|
Rúben Dias||CB|POR|2020s|88|L|
Lúcio||CB|BRA|2000s|87|E|
Nemanja Vidić||CB|SRB|2000s|87|A|
Jaap Stam||CB|NED|1990s|87|W|
Mats Hummels||CB|GER|2010s|87|M|
Gerard Piqué||CB|ESP|2010s|87|M|
Vincent Kompany||CB|BEL|2010s|87|L|
Joško Gvardiol||CB|CRO|2020s|87|P|
Ricardo Carvalho||CB|POR|2000s|86|W|
Laurent Blanc||CB|FRA|1990s|86|M|
Raphaël Varane||CB|FRA|2010s|86|P|
Leonardo Bonucci||CB|ITA|2010s|86|M|
Pepe||CB|POR|2010s|86|W|
Marquinhos||CB|BRA|2020s|86||
Antonio Rüdiger||CB|GER|2020s|86|P|
Alessandro Costacurta||CB|ITA|1990s|85||
Sol Campbell||CB|ENG|2000s|85|A|
Tony Adams||CB|ENG|1990s|85|L|
Jürgen Kohler||CB|GER|1990s|85|W|
Jérôme Boateng||CB|GER|2010s|85||
Walter Samuel||CB|ARG|2000s|85|W|
Rafael Márquez||CB|MEX|2000s|85|M|
Kalidou Koulibaly||CB|SEN|2010s|85|W|
Cristian Romero||CB|ARG|2020s|85|W|
Éder Militão||CB|BRA|2020s|85|P|
Gabriel Magalhães|Gabriel|CB|BRA|2020s|85|A|
Andrea Barzagli||CB|ITA|2010s|84||
Roberto Ayala||CB|ARG|2000s|84|A|
Kim Min-jae|Kim|CB|KOR|2020s|84|P|
Pau Cubarsí||CB|ESP|2020s|84|M|
John Stones||CB|ENG|2020s|84|M|
Dean Huijsen||CB|ESP|2020s|83|M|
Micky van de Ven||CB|NED|2020s|83|P|
Jamie Carragher||CB|ENG|2000s|83|L|
Marc Guéhi||CB|ENG|2020s|83||
Lisandro Martínez|Lisandro|CB|ARG|2020s|83|W|
Ledley King||CB|ENG|2000s|82||
Kolo Touré||CB|CIV|2000s|81|E|
Des Walker||CB|ENG|1990s|81|P|
Harry Maguire||CB|ENG|2020s|80|A|
Steve Bruce||CB|ENG|1990s|79|A|
Cafu||RB|BRA|1990s|91|E|
Philipp Lahm||RB|GER|2010s|91|M|
Roberto Carlos|R. Carlos|LB|BRA|2000s|90|P|
Giacinto Facchetti||LB|ITA|1960s|90|F|
Carlos Alberto|C. Alberto|RB|BRA|1970s|89|L|
Paul Breitner||LB|GER|1970s|89|F|M
Nilton Santos||LB|BRA|1950s|89|D|
Dani Alves||RB|BRA|2010s|89|M|
Djalma Santos||RB|BRA|1950s|88|W|
Javier Zanetti||RB|ARG|2000s|88|E|M
Marcelo||LB|BRA|2010s|88|D|
Ruud Krol||LB|NED|1970s|88|M|
Andreas Brehme||LB|GER|1990s|87|F|
Ashley Cole|Ash Cole|LB|ENG|2000s|87|P|
Trent Alexander-Arnold|Trent|RB|ENG|2020s|87|M|
Achraf Hakimi||RB|MAR|2020s|87|P|
Nuno Mendes||LB|POR|2020s|87|P|
Bixente Lizarazu||LB|FRA|1990s|86|E|
Gianluca Zambrotta||RB|ITA|2000s|86|E|
Dani Carvajal||RB|ESP|2010s|86|W|
Andy Robertson||LB|SCO|2020s|86|E|
Berti Vogts||RB|GER|1970s|85|W|
Patrice Evra||LB|FRA|2000s|85|E|
Jordi Alba||LB|ESP|2010s|85|P|
Kyle Walker||RB|ENG|2020s|85|P|
Theo Hernández|Theo|LB|FRA|2020s|85|P|
Alphonso Davies||LB|CAN|2020s|85|P|
João Cancelo||RB|POR|2020s|85|D|
Jules Koundé||RB|FRA|2020s|85||
Manuel Amoros||RB|FRA|1980s|84||
Mauro Tassotti||RB|ITA|1990s|84||
Jeremie Frimpong||RB|NED|2020s|84|P|
Gary Neville||RB|ENG|2000s|83|L|
Marc Cucurella||LB|ESP|2020s|83|E|
Alejandro Grimaldo||LB|ESP|2020s|83|M|
Denis Irwin||LB|IRL|1990s|82||
Stuart Pearce||LB|ENG|1990s|82|L|
Kieran Trippier||RB|ENG|2020s|82|M|
Luke Shaw||LB|ENG|2020s|82||
Ben White||RB|ENG|2020s|81||
Rodri||DM|ESP|2020s|91|M|
Andrea Pirlo||DM|ITA|2000s|91|M|
Frank Rijkaard||DM|NED|1980s|90|W|D
Patrick Vieira||DM|FRA|2000s|90|E|
Sergio Busquets||DM|ESP|2010s|89|M|
N'Golo Kanté|Kanté|DM|FRA|2010s|88|E|
Roy Keane||DM|IRL|1990s|88|L|
Fernando Redondo||DM|ARG|1990s|88|M|
Xabi Alonso||DM|ESP|2000s|88|M|
Joshua Kimmich||DM|GER|2020s|88|M|D
Claude Makélélé||DM|FRA|2000s|87|W|
Casemiro||DM|BRA|2010s|87|W|
Declan Rice||DM|ENG|2020s|87|E|
Edgar Davids||DM|NED|1990s|87|E|
Gennaro Gattuso||DM|ITA|2000s|86|E|
Michael Essien||DM|GHA|2000s|86|E|
Javier Mascherano||DM|ARG|2010s|85|W|D
Dunga||DM|BRA|1990s|85|L|
Didier Deschamps||DM|FRA|1990s|85|L|
Fernandinho||DM|BRA|2010s|85||
Fabinho||DM|BRA|2010s|85|W|
Moisés Caicedo||DM|ECU|2020s|85|E|
Michael Carrick||DM|ENG|2000s|84|M|
Aurélien Tchouaméni||DM|FRA|2020s|84||
Granit Xhaka||DM|SUI|2020s|83|M|
Jorginho||DM|ITA|2020s|83|M|
Nobby Stiles||DM|ENG|1960s|80|E|
Xavi||CM|ESP|2000s|93|M|
Andrés Iniesta||CM|ESP|2010s|93|D|
Lothar Matthäus||CM|GER|1980s|93|L|D
Luka Modrić||CM|CRO|2010s|92|M|
Toni Kroos||CM|GER|2010s|91|M|
Didi||CM|BRA|1950s|90|M|
Johan Neeskens||CM|NED|1970s|89|E|
Steven Gerrard||CM|ENG|2000s|89|L|
Paul Scholes||CM|ENG|2000s|89|M|
Pedri||CM|ESP|2020s|89|M|
Frank Lampard||CM|ENG|2000s|88|F|
Clarence Seedorf||CM|NED|2000s|88|E|
Bastian Schweinsteiger||CM|GER|2010s|88|L|
Michael Ballack||CM|GER|2000s|88|A|
Cesc Fàbregas||CM|ESP|2010s|88|M|
Yaya Touré||CM|CIV|2010s|88|E|
Federico Valverde||CM|URU|2020s|88|E|
Gérson||CM|BRA|1970s|88|M|
Vitinha||CM|POR|2020s|87|M|
Bryan Robson||CM|ENG|1980s|87|L|
Frenkie de Jong||CM|NED|2020s|87|D|
Graeme Souness||CM|SCO|1980s|86|W|
Paul Pogba||CM|FRA|2010s|86|D|
İlkay Gündoğan||CM|GER|2020s|86|M|
Thiago Alcântara|Thiago|CM|ESP|2010s|86|M|
Marco Verratti||CM|ITA|2010s|86|M|
João Neves||CM|POR|2020s|85|E|
Alexis Mac Allister||CM|ARG|2020s|85|M|
Bruno Guimarães||CM|BRA|2020s|85|E|
Ryan Gravenberch||CM|NED|2020s|84|D|
Alan Ball||CM|ENG|1960s|84|E|
Mateo Kovačić||CM|CRO|2020s|84|D|
Enzo Fernández||CM|ARG|2020s|84|M|
Gavi||CM|ESP|2020s|84|E|
Dominik Szoboszlai||CM|HUN|2020s|84|F|
Jordan Henderson||CM|ENG|2010s|82|L|
James Milner||CM|ENG|2010s|81|E|
Park Ji-sung|Park|CM|KOR|2000s|80|E|
Ray Parlour||CM|ENG|1990s|79|E|
Diego Maradona||AM|ARG|1980s|98|D|
Zinedine Zidane||AM|FRA|1990s|96|M|
Michel Platini||AM|FRA|1980s|94|F|
Ronaldinho||AM|BRA|2000s|94|D|
Zico||AM|BRA|1980s|93|F|
Kaká||AM|BRA|2000s|92|P|
Bobby Charlton||AM|ENG|1960s|92|F|
Ruud Gullit||AM|NED|1980s|92|A|
Jude Bellingham||AM|ENG|2020s|91|E|
Kevin De Bruyne||AM|BEL|2010s|91|M|
Sócrates||AM|BRA|1980s|90|M|
Michael Laudrup||AM|DEN|1990s|90|M|
Gianni Rivera||AM|ITA|1960s|90|M|
Pavel Nedvěd||AM|CZE|2000s|90|E|
Rivelino||AM|BRA|1970s|90|F|
Gheorghe Hagi||AM|ROU|1990s|89|F|
Jamal Musiala||AM|GER|2020s|89|D|
Florian Wirtz||AM|GER|2020s|89|M|
Mesut Özil||AM|GER|2010s|88|M|
Rui Costa||AM|POR|1990s|88|M|
Juan Román Riquelme|Riquelme|AM|ARG|2000s|88|M|
Martin Ødegaard||AM|NOR|2020s|88|M|
Cole Palmer||AM|ENG|2020s|88|F|
David Silva|D. Silva|AM|ESP|2010s|88|M|
Wesley Sneijder||AM|NED|2010s|88|F|
Bruno Fernandes||AM|POR|2020s|87|M|
Bernardo Silva|B. Silva|AM|POR|2020s|87|D|
Paul Gascoigne|Gazza|AM|ENG|1990s|87|D|
Phil Foden||AM|ENG|2020s|87|D|
Glenn Hoddle||AM|ENG|1980s|86|M|
Enzo Scifo||AM|BEL|1980s|84|M|
Carlos Valderrama||AM|COL|1990s|84|M|
Jay-Jay Okocha|Okocha|AM|NGA|2000s|84|D|
Santi Cazorla||AM|ESP|2010s|84|M|
Eberechi Eze||AM|ENG|2020s|83|D|
Hidetoshi Nakata||AM|JPN|2000s|82|M|
Tim Cahill||AM|AUS|2000s|80|A|
Lionel Messi||RW|ARG|2010s|98|D|
Cristiano Ronaldo|C. Ronaldo|LW|POR|2010s|97|F|
Garrincha||RW|BRA|1960s|94|D|
George Best||LW|NIR|1960s|93|D|
Neymar||LW|BRA|2010s|92|D|
Rivaldo||LW|BRA|1990s|92|F|
Luís Figo||RW|POR|2000s|91|D|
Lamine Yamal||RW|ESP|2020s|91|D|
Vinícius Júnior|Vinícius|LW|BRA|2020s|91|P|
Mohamed Salah||RW|EGY|2020s|91|F|
Stanley Matthews||RW|ENG|1950s|90|D|
Paco Gento||LW|ESP|1950s|90|P|
Raymond Kopa||RW|FRA|1950s|90|M|
Hristo Stoichkov||LW|BUL|1990s|90|F|
Arjen Robben||RW|NED|2010s|90|D|
Eden Hazard||LW|BEL|2010s|90|D|
Ousmane Dembélé||RW|FRA|2020s|90|D|
Jairzinho||RW|BRA|1970s|89|P|
Franck Ribéry||LW|FRA|2010s|89|D|
Gareth Bale||RW|WAL|2010s|89|P|
Sadio Mané||LW|SEN|2010s|88|P|
Son Heung-min|Son|LW|KOR|2020s|88|F|
David Beckham||RW|ENG|2000s|88|M|
Ryan Giggs||LW|WAL|1990s|88|D|
Bukayo Saka||RW|ENG|2020s|88|D|
Raphinha||RW|BRA|2020s|88|F|
Khvicha Kvaratskhelia|Kvara|LW|GEO|2020s|88|D|
Michael Olise||RW|FRA|2020s|88|M|
Rob Rensenbrink||LW|NED|1970s|87|D|
Ángel Di María||RW|ARG|2010s|87|M|
Marc Overmars||LW|NED|1990s|86|P|
Riyad Mahrez||RW|ALG|2010s|86|D|
Rafael Leão||LW|POR|2020s|86|P|
Désiré Doué||RW|FRA|2020s|85|D|
Raheem Sterling||LW|ENG|2010s|85|P|
Kingsley Coman||LW|FRA|2010s|84|P|
Jesús Navas||RW|ESP|2010s|82|P|
Theo Walcott||RW|ENG|2010s|80|P|
Adama Traoré||RW|ESP|2020s|78|P|
Aaron Lennon||RW|ENG|2000s|78|P|
Pelé||ST|BRA|1960s|98|F|M
Johan Cruyff||ST|NED|1970s|97|D|M
Ronaldo Nazário|Ronaldo|ST|BRA|1990s|96|D|
Alfredo Di Stéfano||ST|ARG|1950s|96|E|M
Ferenc Puskás||ST|HUN|1950s|95|F|
Eusébio||ST|POR|1960s|94|F|
Marco van Basten||ST|NED|1980s|94|F|
Gerd Müller||ST|GER|1970s|94|F|
Kylian Mbappé||ST|FRA|2020s|94|P|
Thierry Henry||ST|FRA|2000s|93|P|
Erling Haaland||ST|NOR|2020s|93|F|
Romário||ST|BRA|1990s|92|F|
Robert Lewandowski||ST|POL|2010s|92|F|
Roberto Baggio||ST|ITA|1990s|92|D|M
Zlatan Ibrahimović|Zlatan|ST|SWE|2010s|91|A|
Andriy Shevchenko||ST|UKR|2000s|91|F|
Luis Suárez||ST|URU|2010s|91|F|
Karim Benzema||ST|FRA|2020s|91|M|
Harry Kane||ST|ENG|2020s|91|F|
Dennis Bergkamp||ST|NED|1990s|91|M|M
Gabriel Batistuta||ST|ARG|1990s|90|F|
George Weah||ST|LBR|1990s|90|P|
Karl-Heinz Rummenigge||ST|GER|1980s|90|F|
Kenny Dalglish||ST|SCO|1980s|90|M|M
Francesco Totti||ST|ITA|2000s|90|M|M
Alessandro Del Piero||ST|ITA|1990s|90|F|M
Didier Drogba||ST|CIV|2000s|89|A|
Samuel Eto'o||ST|CMR|2000s|89|P|
Raúl||ST|ESP|2000s|89|F|
Sergio Agüero||ST|ARG|2010s|89|F|
Wayne Rooney||ST|ENG|2000s|89|E|M
Alan Shearer||ST|ENG|1990s|89|A|
Paolo Rossi||ST|ITA|1980s|89|F|
Mario Kempes||ST|ARG|1970s|89|F|
Sándor Kocsis||ST|HUN|1950s|89|A|
Jürgen Klinsmann||ST|GER|1990s|88|F|
Ruud van Nistelrooy||ST|NED|2000s|88|F|
David Villa||ST|ESP|2010s|88|F|
Robin van Persie||ST|NED|2010s|88|F|
Kevin Keegan||ST|ENG|1970s|88|E|
Jimmy Greaves||ST|ENG|1960s|88|F|
Hugo Sánchez||ST|MEX|1980s|88|F|
Just Fontaine||ST|FRA|1950s|88|F|
Tostão||ST|BRA|1970s|88|M|
Gary Lineker||ST|ENG|1980s|87|F|
Michael Owen||ST|ENG|2000s|87|P|
Fernando Torres||ST|ESP|2000s|87|P|
Miroslav Klose||ST|GER|2000s|87|A|
Christian Vieri||ST|ITA|2000s|87|A|
Ian Rush||ST|WAL|1980s|87|F|
Careca||ST|BRA|1980s|87|F|
Bebeto||ST|BRA|1990s|87|F|
Uwe Seeler||ST|GER|1960s|87|A|
Edinson Cavani||ST|URU|2010s|87|E|
Lautaro Martínez|Lautaro|ST|ARG|2020s|87|F|
Alexander Isak||ST|SWE|2020s|87|D|
Hernán Crespo||ST|ARG|2000s|86|F|
Diego Forlán||ST|URU|2010s|86|F|
Victor Osimhen||ST|NGA|2020s|86|A|
Viktor Gyökeres||ST|SWE|2020s|86|E|
Julián Álvarez||ST|ARG|2020s|86|E|
Filippo Inzaghi||ST|ITA|2000s|85|F|
Robbie Fowler||ST|ENG|1990s|85|F|
Ian Wright||ST|ENG|1990s|85|P|
Romelu Lukaku||ST|BEL|2020s|85|A|
Dimitar Berbatov||ST|BUL|2000s|85|M|
Andy Cole|Andy Cole|ST|ENG|1990s|84|F|
Olivier Giroud||ST|FRA|2010s|84|A|
Edin Džeko||ST|BIH|2010s|84|A|
Hugo Ekitiké||ST|FRA|2020s|84|D|
Jamie Vardy||ST|ENG|2010s|83|P|
Ollie Watkins||ST|ENG|2020s|83|P|
Roger Milla||ST|CMR|1990s|82|F|
Darwin Núñez||ST|URU|2020s|82|P|
Dirk Kuyt||ST|NED|2010s|81|E|
Peter Crouch||ST|ENG|2000s|79|A|
`;

const ROLE_GROUP = { GK: 'G', CB: 'D', RB: 'D', LB: 'D', DM: 'M', CM: 'M', AM: 'MF', RW: 'FM', LW: 'FM', ST: 'F' };
const PARTICLES = ['van', 'de', 'di', 'der', 'ter', 'da', 'dos', 'le', 'mac'];

function priceFor(ovr, role) {
  const p = 8 * Math.pow(1.13, ovr - 75) * (role === 'GK' ? 0.75 : 1);
  return Math.max(5, Math.round(p));
}

function autoShort(name) {
  const w = name.split(' ');
  if (w.length === 1) return name;
  for (let i = 1; i < w.length - 1; i++) {
    if (PARTICLES.includes(w[i].toLowerCase())) {
      const s = w.slice(i).join(' ');
      return s[0].toUpperCase() + s.slice(1);
    }
  }
  return w[w.length - 1];
}

const PLAYERS = (() => {
  const list = RAW.trim().split('\n').map((line, i) => {
    const [name, short, role, nat, era, ovr, trait, extra] = line.split('|');
    const r = +ovr;
    const groups = ROLE_GROUP[role] + (extra || '');
    return {
      id: i, name, short: short || autoShort(name), auto: !short, role, nat, era, ovr: r,
      trait: trait || '', groups: [...new Set(groups.split(''))], price: priceFor(r, role),
    };
  });
  // Two players with the same automatic short name get their first initial.
  const count = {};
  list.forEach(p => { count[p.short] = (count[p.short] || 0) + 1; });
  list.forEach(p => { if (p.auto && count[p.short] > 1) p.short = p.name[0] + '. ' + p.short; });
  return list;
})();

const TRAITS = {
  P: 'Speedster', F: 'Finisher', M: 'Playmaker', D: 'Dribbler', W: 'Brick wall',
  E: 'Engine', A: 'Air power', L: 'Leader', C: 'Cat reflexes',
};

// Match attributes, derived from role and rating, then lifted by the trait.
function attrsFor(p) {
  if (p.attrs) return Object.assign({}, p.attrs);
  const o = p.ovr;
  const t = {
    GK: { kee: 0, pas: -28, sho: -60, dri: -45, def: -40, pac: -30, aer: -10 },
    CB: { kee: -80, pas: -12, sho: -35, dri: -18, def: 0, pac: -12, aer: 0 },
    RB: { kee: -80, pas: -8, sho: -28, dri: -10, def: -3, pac: -2, aer: -15 },
    LB: { kee: -80, pas: -8, sho: -28, dri: -10, def: -3, pac: -2, aer: -15 },
    DM: { kee: -80, pas: -3, sho: -20, dri: -10, def: -2, pac: -14, aer: -10 },
    CM: { kee: -80, pas: 0, sho: -10, dri: -5, def: -12, pac: -12, aer: -16 },
    AM: { kee: -80, pas: 0, sho: -5, dri: 0, def: -35, pac: -9, aer: -22 },
    RW: { kee: -80, pas: -8, sho: -6, dri: 0, def: -40, pac: 0, aer: -24 },
    LW: { kee: -80, pas: -8, sho: -6, dri: 0, def: -40, pac: 0, aer: -24 },
    ST: { kee: -80, pas: -14, sho: 0, dri: -6, def: -45, pac: -5, aer: -8 },
  }[p.role];
  const a = {};
  for (const k in t) a[k] = Math.max(15, Math.min(99, o + t[k]));
  const boost = { P: ['pac'], F: ['sho'], M: ['pas'], D: ['dri'], W: ['def'], E: ['def', 'pac'], A: ['aer'], C: ['kee'], L: [] }[p.trait] || [];
  boost.forEach(k => { a[k] = Math.min(99, a[k] + (boost.length > 1 ? 4 : 7)); });
  if (p.role === 'GK' && p.trait === 'M') a.pas = Math.min(99, a.pas + 12);
  return a;
}

// ---------- family players ----------
// Family players are typed in on the device (nothing personal lives in this code). They all
// start at the same rating and price, and improve with logged training, matches and,
// when it is on this device, the training app.
const FAMILY_BASE = 80;
const XP_PER_POINT = 40;
const KID_ATTRS = ['pac', 'sho', 'pas', 'dri', 'def', 'kee'];
const KID_ATTR_NAME = { pac: 'Pace', sho: 'Shooting', pas: 'Passing', dri: 'Dribbling', def: 'Defending', kee: 'Goalkeeping' };
const ROLE_WEIGHTS = {
  GK: { kee: 1 },
  CB: { def: 0.6, pas: 0.15, pac: 0.15, dri: 0.1 },
  RB: { def: 0.4, pac: 0.3, pas: 0.2, dri: 0.1 },
  LB: { def: 0.4, pac: 0.3, pas: 0.2, dri: 0.1 },
  DM: { def: 0.45, pas: 0.35, pac: 0.1, dri: 0.1 },
  CM: { pas: 0.4, def: 0.2, dri: 0.2, sho: 0.1, pac: 0.1 },
  AM: { pas: 0.35, dri: 0.35, sho: 0.2, pac: 0.1 },
  RW: { dri: 0.35, pac: 0.35, sho: 0.2, pas: 0.1 },
  LW: { dri: 0.35, pac: 0.35, sho: 0.2, pas: 0.1 },
  ST: { sho: 0.5, dri: 0.2, pac: 0.2, pas: 0.1 },
  ANY: { pas: 0.25, dri: 0.2, def: 0.2, sho: 0.15, pac: 0.2 },
};
const FAMILY = {};
function kidBonus(k, link) {
  const b = {};
  KID_ATTRS.forEach(a => {
    const fromXp = Math.floor(((k.xp && k.xp[a]) || 0) / XP_PER_POINT);
    b[a] = Math.min(18, fromXp + Math.floor((link && link[a]) || 0));
  });
  return b;
}
function familyPlayer(k, link) {
  const role = k.role === 'ANY' ? 'CM' : k.role;
  const a = attrsFor({ role, ovr: FAMILY_BASE, trait: '' });
  const b = kidBonus(k, link);
  KID_ATTRS.forEach(x => { a[x] = Math.min(99, a[x] + b[x]); });
  a.aer = Math.min(99, a.aer + Math.floor((b.def + b.sho) / 4));
  const w = ROLE_WEIGHTS[k.role] || ROLE_WEIGHTS.CM;
  let lift = 0;
  for (const x in w) lift += w[x] * b[x];
  const ovr = Math.min(97, FAMILY_BASE + Math.floor(lift + 1e-9));
  const groups = k.role === 'ANY' ? ['M', 'D', 'F'] : [...new Set(ROLE_GROUP[k.role].split(''))];
  return {
    id: 1000 + k.id, name: k.name, short: k.name, role: k.role === 'ANY' ? 'Any' : k.role, nat: 'Family', era: 'Family',
    ovr, trait: '', groups, price: priceFor(ovr, 'CM'), attrs: a, bonus: b, family: true, kid: k.id, lift,
  };
}
function setFamily(kids, linkFor) {
  for (const id in FAMILY) delete FAMILY[id];
  kids.forEach(k => { FAMILY[1000 + k.id] = familyPlayer(k, linkFor ? linkFor(k) : null); });
}
function playerById(id) {
  if (id >= 1000) return FAMILY[id] || { id, name: 'Trialist', short: 'Trialist', role: 'CM', nat: '', era: '', ovr: 70, trait: '', groups: ['D', 'M', 'F'], price: 5, family: true, gone: true };
  return PLAYERS[id];
}
