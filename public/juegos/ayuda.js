// Juegos en casa: the "?" button. Each game gets a few pages of picture-first instructions.
// Use: <script src="../ayuda.js"></script> and Ayuda.open("carioca").
(function () {
  const SYM = { "♠": "", "♣": "", "♥": "r", "♦": "r" };
  // a tiny playing card: c("7♥")
  const c = (t, cls = "") => { const s = t.slice(-1), r = t.slice(0, -1); return `<span class="ay-c ${SYM[s] ? "r" : ""} ${cls}"><b>${r}</b><i>${s}</i></span>`; };
  const cards = (...a) => `<span class="ay-cs">${a.map((x) => c(x)).join("")}</span>`;
  const back = (n = 1) => `<span class="ay-cs">${'<span class="ay-c bk"></span>'.repeat(n)}</span>`;
  const ck = (col, n = 1) => `<span class="ay-cs">${`<span class="ay-k ${col}"></span>`.repeat(n)}</span>`;
  const es = (n, e) => `<span class="ay-c es"><b>${n}</b><i>${e}</i></span>`;
  const backThen = () => `<span class="ay-cs">${c("9♣")}<span class="ay-c bk"></span></span>`;
  const big = (e) => `<span class="ay-e">${e}</span>`;
  const chip = (t) => `<span class="ay-chip">${t}</span>`;
  const arrow = `<span class="ay-ar">→</span>`;

  const G = {
    comarca: { name: "Comarca", pages: [
      { t: "Tu turno", rows: [
        [big("🧩"), "Sacas una loseta y la pones junto a otras, calzando los bordes: ciudad con ciudad, camino con camino, pasto con pasto. Puedes girarla; el tablero te marca dónde cabe."],
        [big("♟"), "Después puedes dejar 1 de tus 7 aldeanos en esa loseta: en la ciudad, el camino, la ermita o el pasto, si nadie más está ya en esa parte."],
        [chip("Juntar"), "Partes con aldeanos de distintos jugadores pueden unirse después. Gana quien tenga más aldeanos; si empatan, ganan todos los empatados."],
        [big("🌊"), "La partida parte con el río: sus 13 losetas salen primero y lo alargan hasta un lago en cada punta."]] },
      { t: "Puntos", rows: [
        [chip("Camino"), "Cerrado: 1 punto por loseta. Al final, igual aunque quede abierto."],
        [chip("Ciudad"), "Cerrada: 2 por loseta y 2 por escudo. Al final, abierta: 1 y 1."],
        [chip("Ermita"), "Rodeada por 8 losetas: 9 puntos. Al final: 1 más 1 por cada loseta alrededor."],
        [chip("Pasto"), "Al final, 3 puntos por cada ciudad cerrada que toque el pasto. Al cerrarse algo, sus aldeanos vuelven a tu mano."]] },
      { t: "Posadas y catedrales", rows: [
        [big("🍺"), "Posada: el camino vale 2 por loseta si se cierra, pero 0 si queda abierto al final."],
        [big("⛪"), "Catedral: la ciudad vale 3 por loseta y escudo si se cierra, pero 0 si queda abierta."],
        [chip("Grande"), "Tienes 1 aldeano grande que cuenta como 2 para ganar la mayoría. Al dejar un aldeano, el botón ♟ Grande lo elige."]] },
      { t: "Comerciantes y constructores", rows: [
        [big("🍷") + big("🌾") + big("🧵"), "Quien cierra una ciudad se lleva sus mercancías. Al final, 10 puntos a quien tenga más de cada una."],
        [big("🔨"), "Constructor: va en un camino o ciudad donde ya tienes aldeano. Cada vez que lo agrandas, juegas un turno extra."],
        [big("🐷"), "Cerdo: va en un pasto donde tienes granjero. Cada ciudad cerrada de ese pasto te da 4 en vez de 3."],
        [chip("Elegir"), "Toca el círculo; si ahí cabe más de una pieza, un botón cambia entre aldeano, constructor y cerdo."]] },
      { t: "Abadía y alcalde", rows: [
        [big("⛪"), "Una vez por partida, en vez de jugar la loseta sacada, puedes poner tu abadía en un hoyo cerrado por los cuatro lados. Tapa lo que sea."],
        [chip("Abadía"), "Funciona como ermita y cierra los caminos y ciudades que toca. La loseta sacada queda para el siguiente jugador."],
        [big("🎩"), "Alcalde: va en una ciudad y cuenta como tantos aldeanos como escudos tenga la ciudad (sin escudos no cuenta)."]] },
    ] },
    ajedrez: { name: "Ajedrez", pages: [
      { t: "Cómo se mueven", rows: [
        [big("♙"), "El peón avanza 1 casilla (2 en su primera jugada) y come en diagonal. Al llegar al fondo se corona: eliges en qué se convierte."],
        [big("♘"), "El caballo salta en L: dos casillas y una al lado. Es la única pieza que salta."],
        [big("♗") + big("♖"), "El alfil va en diagonal y la torre en línea recta, todo lo que quieran mientras no haya piezas en medio."],
        [big("♕") + big("♔"), "La dama combina torre y alfil. El rey avanza una casilla en cualquier dirección."]] },
      { t: "Ganar o empatar", rows: [
        [chip("Jaque"), "Si atacan a tu rey, tienes que salvarlo en tu jugada."],
        [chip("Mate") + big("🏆"), "Jaque mate: el rey atacado no tiene cómo escapar. Gana quien lo da."],
        [chip("½"), "Tablas: ahogado, repetir 3 veces la posición, 50 jugadas sin capturas ni peones, o sin material para dar mate."],
        [big("🤖"), "Contra la máquina: 5 niveles. En Muy fácil, Fácil y Medio, Alternativas te muestra tus 3 mejores jugadas."],
        [big("⏱") + big("📚"), "Reloj opcional (obligatorio en Campeón mundial). Tus partidas se guardan solas: repásalas, analízalas o bórralas en Mis partidas."]] },
    ] },
    domino: { name: "Dominó", pages: [
      { t: "Poner fichas", rows: [
        [chip("🁢 × 7"), "Cada uno recibe 7 fichas. La primera mano la abre el doble más alto."],
        [chip("3 ▶") + arrow + chip("3 | 5"), "Pones una ficha que calce con una de las dos puntas de la mesa."],
        [chip("◀ ▶"), "Si calza en las dos puntas, eliges dónde ponerla."],
        [big("🫳"), "Si no tienes ficha: con 2 o 3 jugadores robas del pozo; con 4 pasas."]] },
      { t: "Los puntos", rows: [
        [big("🏁"), "Quien se queda sin fichas gana la mano y suma los puntos que les quedan a los rivales."],
        [big("🔒"), "Tranque: si nadie puede jugar, gana quien suma menos en su mano."],
        [big("👥"), "Con 4 jugadores se juega en parejas; los compañeros quedan enfrentados."],
        [chip("100"), "Gana quien llega primero a 100 puntos."]] },
    ] },
    culebras: { name: "Culebras y escaleras", pages: [
      { t: "Cómo se juega", rows: [
        [chip("🎲") + arrow + big("👣"), "Por turno tiras el dado y tu ficha avanza esas casillas, sola."],
        [big("🪜"), "Si caes al pie de una escalera, subes hasta arriba."],
        [big("🐍"), "Si caes en la cabeza de una culebra, bajas hasta su cola."]] },
      { t: "Llegar al 100", rows: [
        [chip("97") + arrow + chip("🎲 5") + arrow + chip("98"), "Hay que llegar justo al 100: si te pasas, rebotas hacia atrás lo que sobra."],
        [big("🏆"), "Gana quien llega primero al 100."],
        [big("👨‍👩‍👧"), "De 2 a 4 jugadores, cada uno en su teléfono o todos en uno."]] },
    ] },
    poker: { name: "Poker", pages: [
      { t: "Cómo va una mano", rows: [
        [cards("A♠", "K♥"), "Recibes 2 cartas que solo tú ves."],
        [cards("Q♦", "J♣", "10♠") + chip("+1 +1"), "En la mesa salen 5 comunes: el flop (3), el turn (1) y el river (1)."],
        [chip("Pasar · Pagar · Subir"), "Antes de cada carta se apuesta. Si no quieres seguir, te retiras."],
        [big("🏆"), "Gana el pozo la mejor jugada de 5 cartas, o quien queda solo porque los demás se retiraron."]] },
      { t: "Las jugadas, de mayor a menor", rows: [
        [cards("10♥", "J♥", "Q♥", "K♥", "A♥"), "Escalera de color · Póker (4 iguales) · Full (trío + par)"],
        [cards("2♣", "7♣", "9♣", "J♣", "K♣"), "Color (5 de la misma pinta) · Escalera (5 seguidas)"],
        [cards("8♠", "8♥", "8♦"), "Trío · Doble par · Par · Carta alta"],
        [chip("🪙 1.000"), "Todos parten con 1.000 fichas; ciegas 10 y 20. Gana quien se queda con todas."]] },
    ] },
    ruleta: { name: "Ruleta", pages: [
      { t: "Cómo apostar", rows: [
        [big("🪙"), "Elige el valor de la ficha abajo (1, 5, 25, 100 o 500) y toca el paño. Cada toque pone una ficha más."],
        [big("17"), "En el centro de un número: pleno, paga 35 a 1."],
        [big("│"), "En la línea entre dos números: caballo, paga 17 a 1. En la esquina de cuatro: cuadro, paga 8 a 1."],
        [big("⟵"), "En el borde izquierdo de una fila: calle de 3, paga 11 a 1. En el borde, entre dos filas: línea de 6, paga 5 a 1."],
        [big("🔴"), "Rojo, negro, par, impar, 1-18 y 19-36 pagan 1 a 1. Docenas y columnas pagan 2 a 1."]] },
      { t: "El giro", rows: [
        [big("🎡"), "Toca Girar. La bola cae en un número del 0 al 36; las apuestas que lo cubren cobran y las demás se pierden."],
        [big("0"), "Si sale el 0 (verde), solo gana quien apostó al 0: por eso, a la larga, la banca gana un poco."],
        [chip("Repetir"), "Vuelve a poner tus apuestas de la ronda anterior. ×2 las dobla. ↶ quita la última ficha."]] },
      { t: "Solo o en mesa", rows: [
        [big("🎰"), "Solo: juegas contra la banca con tus fichas del casino, las mismas de Frutillitas. Si te quedas sin fichas, hay una recarga gratis al día."],
        [big("👥"), "En mesa: hasta 8 personas, cada una en su teléfono, con 1.000 fichas de la mesa. Cada uno apuesta y toca Listo; quien creó la mesa gira, o gira solo cuando todos están listos."],
        [big("🚫"), "Las fichas son de juego: nunca dinero real."]] }] },
    frutillitas: { name: "Frutillitas", pages: [
      { t: "La máquina", rows: [
        [big("🎰"), "Toca Girar, o tira la palanca. Cada giro cuesta tus líneas por la apuesta por línea."],
        [big("🍒"), "Clásica: 3 rodillos y de 1 a 9 líneas. Paga con 3 iguales en una línea; las cerezas pagan desde el primer rodillo."],
        [big("🍓"), "Gran Frutilla: 5 rodillos y de 1 a 20 líneas. Paga con 3, 4 o 5 iguales desde la izquierda; la frutilla es comodín."],
        [big("⭐"), "3 o más estrellas en cualquier parte pagan y dan 8, 12 o 20 giros gratis, donde todo paga el doble."]] },
      { t: "Las fichas", rows: [
        [big("🪙"), "Usas las fichas del casino, las mismas de la Ruleta. Parten en 1.000."],
        [big("🎁"), "Si te quedas sin fichas, hay una recarga gratis de 1.000 una vez al día."],
        [big("📉"), "Como en un casino de verdad, la máquina devuelve cerca de 95 de cada 100 fichas apostadas: a la larga gana la casa."],
        [chip("Líneas"), "Con − y + eliges cuántas líneas juegas; al cambiarlas se dibujan sobre los rodillos. Más líneas cuestan más por giro, pero ganan más seguido."],
        [chip("Auto"), "Hace 10 giros seguidos; tócalo otra vez para parar. Premios muestra la tabla de pagos."]] }] },
    blackjack: { name: "Blackjack", pages: [
      { t: "Llegar a 21", rows: [
        [chip("🪙 5 · 10 · 25 · 50"), "Arma tu apuesta con las fichas y aprieta «Apostar»."],
        [cards("A♠", "K♥"), "Gana quien se acerca más a 21 sin pasarse. As vale 1 u 11; J, Q y K valen 10."],
        [big("➕"), "«Pedir carta» para sumar; «Plantarse» para quedarte con lo que tienes."],
        [chip("Doblar"), "Con tus 2 primeras cartas puedes duplicar la apuesta y recibir una sola carta más."]] },
      { t: "La banca y los pagos", rows: [
        [backThen(), "La banca muestra una carta. Al final pide hasta tener 17 o más."],
        [chip("1 a 1"), "Si le ganas a la banca, ganas lo que apostaste."],
        [cards("A♦", "Q♠") + chip("3 a 2"), "Blackjack (As + 10 de entrada) paga 3 a 2."],
        [big("🪙"), "Todos parten con 100 fichas; si te quedas sin, recibes 100 más."]] },
    ] },
    ludo: { name: "Ludo", pages: [
      { t: "Salir y avanzar", rows: [
        [chip("🎲 6") + arrow + big("🏁"), "Con un 6 sacas una ficha de tu casa a la salida."],
        [big("🔁"), "Avanzas lo que dice el dado. Das la vuelta al tablero y entras por tu pasillo de color a la meta."],
        [chip("🎲 6") + arrow + big("🎲"), "Con un 6 vuelves a tirar. Tres 6 seguidos: pierdes el turno."]] },
      { t: "Comer y ganar", rows: [
        [big("💥"), "Si caes donde hay una ficha rival, vuelve a su casa. Y tú tiras otra vez."],
        [big("★"), "En las salidas y en las estrellas nadie puede comerte."],
        [chip("Exacto"), "Para entrar a la meta necesitas el número justo."],
        [big("🏆"), "Gana quien lleva sus 4 fichas a la meta primero."]] },
    ] },
    escoba: { name: "Escoba", pages: [
      { t: "Sumar 15", rows: [
        [chip("1 … 7") + chip("Sota 8") , "Cada carta vale su número; la sota 8, el caballo 9 y el rey 10."],
        [es("5", "🍷") + arrow + es("3", "🪙") + es("7", "🪵"), "Juegas una carta y te llevas cartas de la mesa que sumen 15 con ella."],
        [big("🧹"), "Si te llevas todo lo de la mesa, es <b>escoba</b>: un punto."],
        [big("🃏"), "Si tu carta no suma 15 con nada, queda en la mesa."]] },
      { t: "Los puntos", rows: [
        [big("🧹"), "1 punto por cada escoba."],
        [back(3), "1 punto a quien tiene más cartas."],
        [es("4", "🪙") + es("6", "🪙"), "1 punto a quien tiene más oros."],
        [es("7", "🪙"), "1 punto a quien tiene el siete de oros."],
        [chip("Gana a 15"), "1 punto más por tener más sietes. Gana quien llega primero a 15 puntos."]] },
    ] },
    brisca: { name: "Brisca", pages: [
      { t: "Ganar la baza", rows: [
        [es("4", "🗡️") + chip("Triunfo"), "La carta dada vuelta marca el <b>triunfo</b>. Un triunfo le gana a cualquier otra pinta."],
        [chip("As · 3 · Rey · Caballo · Sota · 7 … 2"), "Así es el orden, de mayor a menor."],
        [es("12", "🍷") + arrow + es("1", "🍷"), "Sin triunfo, gana la más alta de la pinta que salió primero. No es obligatorio seguir la pinta."]] },
      { t: "Los puntos", rows: [
        [chip("As 11") + chip("3 10"), "Rey 4 · Caballo 3 · Sota 2 · el resto 0. En total hay 120 puntos."],
        [back(1) + arrow + big("✋"), "Quien gana la baza roba primero y sale en la siguiente."],
        [big("👥"), "Con 4 jugadores se juega en parejas: los compañeros quedan enfrentados."],
        [big("🏆"), "Gana la mano quien junta más de 60 puntos."]] },
    ] },
    bingo: { name: "Bingo", pages: [
      { t: "Cómo se juega", rows: [
        [big("🎱"), "El anfitrión saca los números; salen en el tablero de todos."],
        [big("✅"), "Toca en tu cartón los números que salen."],
        [big("📣"), "¿Completaste la figura? Aprieta el botón para reclamar."],
        [big("🏆"), "El anfitrión revisa tu cartón y confirma el premio."]] },
      { t: "Dos bingos", rows: [
        [chip("Lotería"), "Cartón de 3 filas y 9 columnas, números del 1 al 90. Premios: línea, dos líneas, cartón lleno."],
        [chip("Americano"), "Cartón de 5 × 5, números del 1 al 75. Premios con figuras: línea, L, cuadrado, cartón lleno…"],
        [big("🔊"), "«Activar voz» canta los números en voz alta."],
        [big("🔗"), "El anfitrión invita con «Copiar link» o WhatsApp."]] },
    ] },
    go: { name: "Go", pages: [
      { t: "Lo básico", rows: [
        [big("⚫"), "Negras empiezan. Por turnos, cada uno pone una piedra en un cruce vacío. Las piedras no se mueven."],
        [big("⛂"), "Las libertades son los cruces vacíos pegados a un grupo. Si le quitas todas, lo capturas."],
        [big("🚫"), "No puedes jugar donde tu piedra quedaría sin libertades (salvo que capture), ni repetir la posición de recién: eso es el ko."],
        [big("☝"), "Toca un cruce para ver la piedra; toca otra vez, o Poner aquí, para jugarla."]] },
      { t: "El final y la cuenta", rows: [
        [big("✋"), "Cuando ya no queda nada que ganar, pasa. Si los dos pasan seguido, se cuenta."],
        [big("✕"), "La app marca los grupos que parecen muertos. Toca un grupo para cambiarlo; los dos aceptan la cuenta."],
        [big("▪"), "Cada uno suma sus piedras vivas más los cruces vacíos que rodea solo. Blancas suman 6,5 de komi por salir segundas."],
        [chip("Tableros"), "9 × 9 para aprender, 13 × 13 intermedio, 19 × 19 el clásico."]] },
      { t: "Consejos", rows: [
        [big("👀"), "Un grupo con dos ojos (dos huecos separados por dentro) ya no se puede capturar."],
        [big("📐"), "Al principio, las esquinas y los bordes rinden más que el centro."],
        [big("🤖"), "Contra la máquina: Fácil se equivoca a menudo, Medio piensa una jugada adelante y Difícil prueba miles de finales al azar."]] }] },
    damas: { name: "Damas", pages: [
      { t: "Mover y comer", rows: [
        [ck("w") + arrow + big("↗"), "Los peones avanzan en diagonal, una casilla."],
        [ck("w") + ck("b") + arrow + ck("w"), "Para comer saltas sobre la pieza rival a la casilla vacía de atrás."],
        [big("❗"), "Comer es obligatorio. Si después puedes seguir comiendo, sigues."]] },
      { t: "La dama y el final", rows: [
        [ck("w") + arrow + big("👑"), "El peón que llega al fondo se corona dama."],
        [big("↗↙"), "La dama se mueve y come a lo largo de toda la diagonal."],
        [big("🏆"), "Gana quien deja al otro sin piezas o sin movimientos."]] },
    ] },
    carioca: { name: "Carioca", pages: [
      { t: "Los juegos", rows: [
        [cards("7♠", "7♥", "7♣"), "<b>Trío:</b> 3 cartas del mismo número."],
        [cards("4♥", "5♥", "6♥", "7♥"), "<b>Escala:</b> 4 seguidas de la misma pinta. Puede dar la vuelta: Q‑K‑A‑2."],
        [big("🃏"), "Un comodín por juego reemplaza cualquier carta."],
        [chip("9 rondas"), "Cada ronda pide otro contrato: dos tríos, un trío y una escala… hasta la escala real."]] },
      { t: "Tu turno", rows: [
        [back() + arrow + big("✋"), "1. Roba del mazo o del pozo."],
        [cards("7♠", "7♥", "7♣") + arrow + big("⬇"), "2. Bájate con el contrato de la ronda, si lo tienes."],
        [big("➕"), "3. Ya bajado, agrega cartas a cualquier juego de la mesa."],
        [c("K♣") + arrow + big("🗑"), "4. Bota una carta. Quien se queda sin cartas gana la ronda."],
        [chip("Puntos"), "Lo que queda en la mano: As 20 · J Q K 10 · 🃏 30 · el resto su número. Gana quien suma menos."]] },
    ] },
    nerviosito: { name: "Nerviosito", pages: [
      { t: "Contar y dar vuelta", rows: [
        [back(3), "Se reparte todo el mazo boca abajo. Nadie mira sus cartas."],
        [chip("As · Dos · Tres …"), "Por turno, das vuelta tu carta al centro mientras se cuenta. Después del Rey, de nuevo As."],
        [chip("«Siete»") + arrow + c("7♣"), "¿Coincide la carta con lo que se dijo?"],
        [big("✋"), "¡Todos tocan «¡Mano!» lo más rápido posible!"]] },
      { t: "Quién se lleva el pozo", rows: [
        [big("🐢"), "El último en poner la mano se lleva todas las cartas del centro."],
        [big("😴"), "Quien no la pone a tiempo, también."],
        [big("🙈"), "Poner la mano cuando no coincide: te llevas el pozo."],
        [big("🏆"), "Gana el primero que se queda sin cartas."]] },
    ] },
    ocholoco: { name: "Ocho loco", pages: [
      { t: "Qué carta puedes jugar", rows: [
        [c("K♥") + arrow + c("4♥"), "La misma pinta…"],
        [c("K♥") + arrow + c("K♠"), "…o el mismo número."],
        [c("8♣", "loco") + arrow + chip("♥ ♠ ♦ ♣"), "El <b>8 es loco</b>: va sobre cualquier carta y tú eliges la pinta que sigue."]] },
      { t: "Robar y ganar", rows: [
        [back(3) + arrow + chip("Pasar"), "¿No puedes o no quieres jugar? Roba hasta 3 cartas; después puedes pasar."],
        [big("🏆"), "Gana la ronda quien se queda sin cartas."],
        [chip("Puntos"), "Los demás suman su mano: 8 vale 50 · J Q K 10 · As 1 · el resto su número. Gana quien lleva menos."]] },
    ] },
    solitario: { name: "Solitario", pages: [
      { t: "La meta", rows: [
        [cards("A♠", "2♠", "3♠") + chip("… K"), "Arriba, sube las 4 pintas en orden, del As al Rey."],
        [cards("K♠", "Q♥", "J♣"), "En las columnas, baja de a un número alternando rojo y negro."],
        [c("K♦") + arrow + big("⬜"), "En una columna vacía solo puede ir un Rey."]] },
      { t: "Cómo se juega aquí", rows: [
        [big("👆"), "Toca una carta y se mueve sola a donde puede ir. Si tiembla, no tiene dónde ir."],
        [back() + arrow + c("9♦"), "Toca el mazo para sacar cartas (de a 1 o de a 3)."],
        [big("↶"), "«Deshacer» vuelve atrás. «Terminar ✓» sube todo cuando ya está todo a la vista."]] },
    ] },
    crucigrama: { name: "Crucigrama", pages: [
      { t: "Cómo se llena", rows: [
        [big("👆"), "Toca una casilla: se marca su palabra y arriba del teclado aparece la pista. Tócala de nuevo para cambiar entre horizontal y vertical."],
        [big("⌨"), "Escribe con el teclado de la pantalla; avanza solo a la siguiente casilla vacía."],
        [big("‹ ›"), "Con las flechas de la pista pasas a la palabra anterior o siguiente. También puedes tocar una pista en la lista."]] },
      { t: "Ayudas y niveles", rows: [
        [chip("Revisar"), "Marca en rojo las letras que no calzan."],
        [chip("Letra · Palabra"), "Te muestra la letra de la casilla o la palabra entera, en azul."],
        [chip("Niveles"), "Fácil: unas 9 palabras y los errores se marcan solos. Medio: unas 13. Difícil: hasta 18."],
        [big("🎲"), "12 temas, o una mezcla de todos."]] },
    ] },
    colgadito: { name: "Colgadito", pages: [
      { t: "Adivina la palabra", rows: [
        [big("🔤"), "Toca letras. Si están en la palabra, aparecen; si no, se dibuja una parte del colgadito."],
        [big("😵"), "Si se completa el dibujo antes de adivinar, pierdes."],
        [chip("Niveles"), "Fácil: 8 errores y la pista a la vista. Medio: 6 errores con pista. Difícil: 6 errores y ver la pista cuesta uno."]] },
      { t: "De a dos", rows: [
        [big("🤫"), "En 2 jugadores, uno escribe una palabra secreta y una pista sin que el otro mire."],
        [big("📱"), "Le pasa el teléfono al otro, que trata de adivinarla."],
        [big("🔁"), "Después cambian de lugar."]] },
    ] },
    sopa: { name: "Sopa de letras", pages: [
      { t: "Encuentra las palabras", rows: [
        [big("☝"), "Desliza el dedo desde la primera letra hasta la última de una palabra, en línea recta."],
        [big("🖍"), "Cada palabra encontrada queda marcada con un color y se tacha en la lista."],
        [big("💡"), "Pista: se ilumina la primera letra de una palabra que te falta."]] },
      { t: "Niveles y temas", rows: [
        [chip("Fácil"), "10 × 10; las palabras van de izquierda a derecha o hacia abajo."],
        [chip("Medio"), "12 × 12; también en diagonal."],
        [chip("Difícil"), "14 × 14; en cualquier dirección, también al revés."],
        [big("🎲"), "12 temas (animales, comida chilena, el espacio…) o una mezcla de todos."]] },
    ] },
    sudoku: { name: "Sudoku", pages: [
      { t: "Completa la grilla", rows: [
        [chip("1 a 9"), "Cada fila, cada columna y cada cuadro de 3 × 3 tiene los números del 1 al 9, sin repetir."],
        [big("👆"), "Toca una casilla y luego un número abajo. Bajo cada número ves cuántos te faltan."],
        [big("✎"), "Notas: anota posibilidades chiquitas en una casilla; se borran solas al poner ese número cerca."]] },
      { t: "Niveles y ayudas", rows: [
        [chip("Fácil · Medio"), "Los errores se marcan en rojo. Pistas: sin límite en Fácil, 5 en Medio."],
        [chip("Difícil"), "Solo se marcan los números repetidos; 3 pistas."],
        [chip("Experto"), "Sin pistas. Todos los sudokus tienen una sola solución."]] },
    ] },
    buscaminas: { name: "Buscaminas", pages: [
      { t: "Despeja el campo", rows: [
        [big("⛏"), "Toca una casilla para cavar. La primera nunca tiene mina."],
        [big("2"), "Cada número dice cuántas minas tocan esa casilla, contando las diagonales."],
        [big("🚩"), "Mantén apretado, o cambia a modo Bandera, para marcar donde crees que hay una mina."],
        [big("🏆"), "Ganas al descubrir todas las casillas sin mina."]] },
      { t: "Trucos", rows: [
        [big("⚡"), "Si un número ya tiene todas sus banderas, tócalo y se abren sus vecinas de una vez."],
        [chip("Niveles"), "Fácil 8 × 10 con 10 minas; Medio 10 × 14 con 22; Difícil 12 × 18 con 40."]] }] },
    hanoi: { name: "Torres de Hanói", pages: [
      { t: "Muda la torre", rows: [
        [big("🗼"), "Lleva todos los discos del palo de la izquierda al de la derecha."],
        [big("☝"), "Toca un palo para tomar su disco de arriba y otro palo para dejarlo."],
        [big("🚫"), "Nunca un disco grande sobre uno más chico."],
        [big("🎯"), "Con n discos se puede en 2ⁿ − 1 movimientos: 3 discos en 7, 7 discos en 127."]] }] },
    rompecabezas: { name: "Rompecabezas", pages: [
      { t: "Arma la imagen", rows: [
        [big("🖼"), "Elige una imagen (paisajes naturales o ciudades) y cuántas piezas."],
        [big("☝"), "Arrastra cada pieza desde la bandeja al tablero; si cae cerca de su lugar, se encaja sola."],
        [big("👁"), "Guía muestra la imagen tenue en el tablero. Ordenar vuelve a repartir las piezas sueltas."],
        [chip("Piezas"), "12, 24, 48 u 88."]] }] },
    deslizante: { name: "Puzzle deslizante", pages: [
      { t: "Ordena las fichas", rows: [
        [big("🔢"), "Desliza las fichas al hueco hasta dejarlas en orden: 1, 2, 3… o la imagen completa."],
        [big("↔"), "Toca una ficha en la fila o columna del hueco y se corren todas las que hay entre medio."],
        [big("👁"), "Ver imagen te muestra cómo debe quedar."],
        [chip("Tamaños"), "3 × 3, 4 × 4 o 5 × 5, con números o con imagen."]] }] },
    nonograma: { name: "Nonograma", pages: [
      { t: "Descubre el dibujo", rows: [
        [big("3 1"), "Los números de cada fila y columna dicen los grupos de casillas pintadas, en orden."],
        [big("■"), "Con Pintar rellenas; arrastra el dedo para pintar varias seguidas."],
        [big("✕"), "Con Marcar vacía anotas las que seguro van en blanco."],
        [big("✓"), "Revisar te avisa si alguna casilla está mal. Al completar aparece el dibujo."]] },
      { t: "Cómo pensar", rows: [
        [big("🧠"), "Parte por los números grandes: un 8 en una fila de 10 deja 6 casillas seguras al centro."],
        [chip("Tamaños"), "5 × 5, 10 × 10 y 15 × 15."]] }] },
    kakuro: { name: "Kakuro", pages: [
      { t: "Sumas cruzadas", rows: [
        [big("➕"), "Cada número en diagonal es la suma de las casillas blancas a su derecha o hacia abajo."],
        [big("1-9"), "Usa del 1 al 9, sin repetir dentro de una misma suma."],
        [big("✓"), "Revisar marca los errores; Pista llena una casilla."]] },
      { t: "Sumas que ayudan", rows: [
        [chip("3 en 2"), "Solo 1 + 2."], [chip("4 en 2"), "Solo 1 + 3."], [chip("16 en 2"), "Solo 7 + 9."], [chip("6 en 3"), "Solo 1 + 2 + 3."]] }] },
    tangram: { name: "Tangram", pages: [
      { t: "Siete piezas, una silueta", rows: [
        [big("🔷"), "Cubre la silueta oscura con las 7 piezas, sin montarlas ni dejar huecos."],
        [big("☝"), "Arrastra una pieza para moverla; tócala para girarla un cuarto de vuelta."],
        [big("⇋"), "El romboide verde azulado se da vuelta con Voltear."],
        [big("💡"), "Guía dibuja los bordes de cada pieza en la silueta; Pista pone una pieza en su lugar."]] }] },
    laberinto: { name: "Laberinto", pages: [
      { t: "Encuentra la salida", rows: [
        [big("🟢"), "Partes en el punto verde, arriba a la izquierda."],
        [big("☝"), "Desliza el dedo por los pasillos; tu camino se dibuja en amarillo."],
        [big("↩"), "Si vuelves sobre tu camino, se borra. Borrar lo deja como al principio."],
        [big("★"), "Llega a la estrella, abajo a la derecha. Hay una sola salida."]] },
      { t: "Tamaños", rows: [
        [chip("Fácil"), "8 × 11 casillas."], [chip("Medio"), "12 × 17."], [chip("Difícil"), "16 × 23."],
        [chip("Experto"), "22 × 32, sin el botón Ver salida."]] },
    ] },
    "mahjong-solitario": { name: "Mahjong solitario", pages: [
      { t: "Despeja el tablero", rows: [
        [big("🀄"), "Quita las fichas de a dos: toca dos iguales que estén libres."],
        [big("🔓"), "Una ficha está libre si no tiene otra encima y su lado izquierdo o derecho está despejado."],
        [chip("梅 · 春"), "Las flores calzan con cualquier flor, y las estaciones con cualquier estación."]] },
      { t: "Ayudas y niveles", rows: [
        [big("💡"), "Pista te muestra una pareja libre (en Fácil y Medio)."],
        [big("🔀"), "Mezclar reordena las fichas que quedan cuando no hay parejas libres."],
        [chip("Niveles"), "Fácil: pirámide de 72 fichas. Medio: la tortuga clásica de 144. Difícil: la tortuga sin pistas y con una mezcla."],
        [big("✓"), "Todas las partidas se pueden terminar."]] },
    ] },
    mahjong: { name: "Mahjong", pages: [
      { t: "Las fichas y la meta", rows: [
        [chip("● ‖ 万"), "Tres palos del 1 al 9: círculos, cañas y caracteres. Más vientos (東南西北) y dragones (中 發 y el blanco)."],
        [big("🀄"), "Ganas con 4 grupos y una pareja: escaleras (3 seguidas del mismo palo), tríos o cuartetos. También valen siete parejas."],
        [big("🔄"), "En tu turno robas una ficha y descartas otra. Toca la ficha y luego Descartar."]] },
      { t: "Tomar descartes y puntos", rows: [
        [chip("Trío"), "Cualquiera puede tomar un descarte para un trío, un cuarteto o para ganar."],
        [chip("Escalera"), "Para una escalera, solo puedes tomar el descarte del jugador anterior."],
        [chip("faan"), "La mano vale más con un solo palo, todo tríos, tríos de dragones o de tu viento, mano cerrada o ganar con tu propia ficha."],
        [big("🏆"), "Paga quien descartó la ficha ganadora; si ganas con tu ficha, pagan todos la mitad. Una partida son 4 manos."]] },
    ] },
    trimino: { name: "Triminó", pages: [
      { t: "Dominó de triángulos", rows: [
        [big("▲"), "Cada ficha tiene un número del 0 al 5 en cada esquina. Abre quien tiene el triple más alto."],
        [big("🔗"), "Pon tu ficha junto a otra compartiendo un lado completo; cada esquina que toca debe tener el mismo número."],
        [big("👆"), "Toca una ficha, luego un espacio marcado; tócalo de nuevo o usa Girar para cambiar su posición, y Poner."]] },
      { t: "Los puntos", rows: [
        [chip("+ suma"), "Ganas la suma de los tres números de la ficha que pones."],
        [chip("+50"), "Cerrar un hexágono: seis fichas alrededor de un mismo punto."],
        [chip("−5 · −10"), "Si nada calza robas (−5, hasta 3 veces); si sigue sin calzar, pasas (−10)."],
        [big("🏆"), "Quien se queda sin fichas gana 25 más lo que les quedó a los rivales. Se juega a 300."]] },
    ] },
    rumi: { name: "Rumi", pages: [
      { t: "Arma grupos y escaleras", rows: [
        [chip("7 7 7"), "Grupo: el mismo número en 3 o 4 colores distintos."],
        [chip("4 5 6"), "Escalera: 3 o más números seguidos del mismo color."],
        [big("☺"), "El comodín reemplaza cualquier ficha; si te queda en la mano, vale 30."],
        [big("30"), "Tu primera bajada debe sumar 30 o más, solo con tus fichas."]] },
      { t: "Tu turno", rows: [
        [big("👆"), "Toca fichas de tu mano (o de la mesa, después de abrir) y luego ＋ en un grupo, o Nuevo grupo."],
        [big("✓"), "Cuando todo en la mesa valga, toca Listo. Los grupos en rojo todavía no valen."],
        [big("🂠"), "Si no pones nada, roba una ficha."],
        [big("🏆"), "Quien se queda sin fichas gana los puntos que les quedan a los rivales. Se juega a 100."]] },
    ] },
    galaxia: { name: "Galaxia", pages: [
      { t: "Tu base en Aurora", rows: [
        [big("🛸"), "El Arca aterrizó y es tu cuartel. Toca una máquina para elegirla y toca el suelo para mandarla."],
        [chip("Recursos"), "Perforadoras y Taladros sacan minerales, la Segadora junta comida y las Tolvas los llevan al Arca."],
        [big("🏭"), "Con recursos construyes fábricas, defensas y el Laboratorio; las fábricas hacen 4 unidades a la vez (6 y 8 al mejorarlas)."],
        [chip("Ejército"), "Elige a todo tu ejército con su botón, con un recuadro o con doble toque, y mándalo junto."]] },
      { t: "La Hive", rows: [
        [big("⚠"), "Las oleadas de la Hive llegan desde sus Hatchery. El aviso bajo el mapa chico te dice cuándo y por dónde."],
        [big("🎯"), "Toca un enemigo con tus unidades elegidas para atacarlo. Los recolectores huyen si los golpean."],
        [chip("Mk II · Mk III"), "En el Laboratorio mejoras cada máquina; las Mk III pueden activar Sigilo, que gasta Plasma."],
        [big("🏆"), "Ganas cuando destruyes todos sus Hatchery."]] },
    ] },
    backgammon: { name: "Backgammon", pages: [
      { t: "La meta", rows: [
        [ck("w", 3) + arrow + big("🏠"), "Lleva tus 15 fichas a tu casa (abajo a la derecha) y sácalas. Gana quien las saca primero."],
        [big("↩"), "La flecha suave del tablero muestra hacia dónde avanzas."],
        [chip("🎲 3 · 5"), "Mueves una ficha 3 puntas y otra (o la misma) 5. Dobles: se juegan 4 veces."]] },
      { t: "Comer y bloquear", rows: [
        [ck("b", 2) + big("🚫"), "No puedes caer donde hay 2 o más fichas rivales."],
        [ck("w") + arrow + ck("b"), "Si caes sobre una ficha sola, la comes y va a la barra del centro."],
        [big("⬅"), "Con fichas en la barra, primero tienes que entrarlas."],
        [big("📤"), "Cuando todas tus fichas están en casa, empiezas a sacarlas."]] },
    ] },
  };

  const CSS = `#ayuda{position:fixed;inset:0;z-index:110;background:rgba(10,12,16,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Sora,system-ui,sans-serif;color:#1d1f23}
#ayuda .in{background:#fbfbfa;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));display:grid;gap:14px;animation:ay-up .22s ease-out}
#ayuda.seen .in{animation:none}
@keyframes ay-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
#ayuda .hd{display:flex;align-items:center;gap:8px}
#ayuda .hd small{font-size:12px;font-weight:800;color:#6c6f75;text-transform:uppercase;letter-spacing:.6px;display:block}
#ayuda .hd b{font-size:21px;font-weight:800;display:block}
#ayuda .hd div{flex:1}
#ayuda .x{border:none;background:#eeefef;border-radius:12px;width:40px;height:40px;font-size:19px;font-weight:800;font-family:inherit}
#ayuda .rows{display:grid;gap:10px}
#ayuda .row{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center;background:#f1f1ef;border-radius:16px;padding:10px 12px}
#ayuda .row .v{display:flex;align-items:center;gap:4px;min-width:64px;justify-content:center}
#ayuda .row p{font-size:14px;line-height:1.4;font-weight:600}
#ayuda .ft{display:flex;align-items:center;gap:10px}
#ayuda .dots{flex:1;display:flex;gap:6px}
#ayuda .dots i{width:8px;height:8px;border-radius:50%;background:#d5d6d8}
#ayuda .dots i.on{background:#1d1f23;width:20px;border-radius:4px}
#ayuda .nx{border:none;border-radius:14px;min-height:46px;padding:0 20px;font:inherit;font-weight:800;font-size:15px;background:#1d1f23;color:#fff}
#ayuda .pv{border:none;border-radius:14px;min-height:46px;padding:0 16px;font:inherit;font-weight:800;font-size:15px;background:#eeefef}
.ay-cs{display:inline-flex;gap:2px}
.ay-c{width:26px;height:36px;border-radius:4px;background:#fff;box-shadow:0 1px 0 #cfd1d4,0 2px 4px rgba(0,0,0,.2);display:inline-grid;align-content:center;justify-items:center;line-height:1;color:#1d1f23}
.ay-c b{font-size:12px;font-weight:800}.ay-c i{font-style:normal;font-size:13px}
.ay-c.r{color:#d22f3a}
.ay-c.es i{font-size:14px}
.ay-c.loco{box-shadow:inset 0 0 0 2px #b18cff,0 2px 4px rgba(0,0,0,.2)}
.ay-c.bk{background:repeating-linear-gradient(45deg,#2f6fb5 0 4px,#2a63a3 4px 8px);box-shadow:inset 0 0 0 2px #fff,0 2px 4px rgba(0,0,0,.25)}
.ay-k{width:20px;height:20px;border-radius:50%;display:inline-block}
.ay-k.w{background:radial-gradient(circle at 35% 30%,#fff,#e6dcc8);box-shadow:0 2px 0 #b9ab90}
.ay-k.b{background:radial-gradient(circle at 35% 30%,#5b606a,#17181c);box-shadow:0 2px 0 #0d0e10}
.ay-e{font-size:26px;line-height:1}
.ay-ar{font-weight:800;color:#9a9ca1;margin:0 2px}
.ay-chip{background:#1d1f23;color:#fff;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:800;white-space:nowrap}`;

  function open(key) {
    const g = G[key]; if (!g || document.getElementById("ayuda")) return;
    if (!document.getElementById("ayuda-css")) { const s = document.createElement("style"); s.id = "ayuda-css"; s.textContent = CSS; document.head.appendChild(s); }
    const el = document.createElement("div"); el.id = "ayuda";
    let k = 0;
    const draw = () => {
      const p = g.pages[k], last = k === g.pages.length - 1;
      el.innerHTML = `<div class="in" role="dialog" aria-label="Cómo jugar ${g.name}">
        <div class="hd"><div><small>Cómo jugar ${g.name} · ${k + 1}/${g.pages.length}</small><b>${p.t}</b></div><button class="x" aria-label="Cerrar">✕</button></div>
        <div class="rows">${p.rows.map(([v, t]) => `<div class="row"><span class="v">${v}</span><p>${t}</p></div>`).join("")}</div>
        <div class="ft"><span class="dots">${g.pages.map((_, i) => `<i class="${i === k ? "on" : ""}"></i>`).join("")}</span>
          ${k ? `<button class="pv">‹ Atrás</button>` : ""}<button class="nx">${last ? "¡A jugar!" : "Siguiente ›"}</button></div></div>`;
      el.querySelector(".x").onclick = () => el.remove();
      el.querySelector(".nx").onclick = () => { if (last) el.remove(); else { k++; draw(); } };
      const pv = el.querySelector(".pv"); if (pv) pv.onclick = () => { k--; draw(); };
    };
    el.onclick = (e) => { if (e.target === el) el.remove(); };
    // swipe left and right between the pages
    let x0 = null;
    el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (dx < -50 && k < g.pages.length - 1) { k++; draw(); } else if (dx > 50 && k > 0) { k--; draw(); }
    });
    draw();
    document.body.appendChild(el);
    setTimeout(() => el.classList.add("seen"), 300);
  }
  window.Ayuda = { open };
})();
