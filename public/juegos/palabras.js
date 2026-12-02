// Banco de palabras de Juegos en casa: lo usan la Sopa de letras, el Colgadito y el Crucigrama.
// Cada tema trae palabras con su pista. En las grillas se escriben sin tildes (la Ñ se mantiene).
window.PALABRAS = (() => {
  const T = (id, nombre, emoji, lista) => ({ id, nombre, emoji, palabras: lista.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [p, d] = l.split("|"); return { p: p.trim(), d: d.trim() }; }) });
  const temas = [
    T("animales", "Animales", "🐾", `
      PERRO|El mejor amigo del ser humano
      GATO|Maúlla y ronronea
      CABALLO|Se monta y relincha
      VACA|Nos da leche y muge
      OVEJA|Su lana nos abriga
      CONEJO|Orejas largas y salta
      TORTUGA|Lleva su casa en la espalda
      ELEFANTE|El de la trompa larga
      JIRAFA|El animal más alto
      LEON|El rey de la selva
      TIGRE|Felino de rayas
      CEBRA|Caballo a rayas blancas y negras
      MONO|Trepa árboles y come plátanos
      DELFIN|Mamífero marino muy inteligente
      BALLENA|El animal más grande del mar
      PINGUINO|Ave que no vuela y nada en el frío
      CONDOR|Ave del escudo de Chile
      HUEMUL|Ciervo del escudo de Chile
      PUDU|El ciervo más pequeño del mundo
      LLAMA|Camélido del altiplano
      ZORRO|Astuto, de cola esponjosa
      BUHO|Ave nocturna de ojos grandes
      ARAÑA|Teje su tela con ocho patas
      ABEJA|Hace miel
      MARIPOSA|Antes fue oruga
      CANGURO|Salta y lleva a su cría en una bolsa
      OSO|Grande y peludo, hiberna
      LORO|Ave que repite palabras
      PULPO|Tiene ocho tentáculos
      CAMELLO|Tiene jorobas y vive en el desierto`),
    T("frutas", "Frutas y verduras", "🍎", `
      MANZANA|Fruta roja o verde, de Blancanieves
      PLATANO|Fruta amarilla y alargada
      NARANJA|Fruta y color a la vez
      FRUTILLA|Roja con semillitas por fuera
      SANDIA|Verde por fuera, roja por dentro
      MELON|Dulce y de cáscara dura
      UVA|Crece en racimos
      PERA|Fruta con forma de campana
      LIMON|Ácido y amarillo
      PALTA|Verde, cremosa, va en el pan
      CEREZA|Pequeña y roja, de a pares
      DURAZNO|Fruta de piel aterciopelada
      KIWI|Café por fuera, verde por dentro
      PIÑA|Tropical, con corona de hojas
      MANGO|Fruta tropical anaranjada
      TOMATE|Rojo, va en la ensalada chilena
      LECHUGA|Hoja verde de la ensalada
      ZANAHORIA|Naranja, les gusta a los conejos
      PAPA|Tubérculo de las papas fritas
      CEBOLLA|Te hace llorar al cortarla
      CHOCLO|Mazorca de la humita
      ZAPALLO|Grande y naranja, va en la cazuela
      PEPINO|Verde, alargado y fresco
      BROCOLI|Parece un arbolito verde
      AJO|Diente muy aromático
      ARVEJA|Semillas verdes en vaina
      BETARRAGA|Raíz de color morado
      ESPINACA|Hoja verde de Popeye
      POROTO|Legumbre de los porotos granados
      LENTEJA|Legumbre pequeña y redonda`),
    T("paises", "Países", "🌎", `
      CHILE|País largo y angosto
      ARGENTINA|Vecino del otro lado de la cordillera
      PERU|Vecino del norte, de Machu Picchu
      BOLIVIA|Vecino con el salar de Uyuni
      BRASIL|El país más grande de Sudamérica
      URUGUAY|País de Montevideo
      PARAGUAY|País de Asunción
      COLOMBIA|País del café y de Bogotá
      MEXICO|País de los mariachis
      CANADA|País de la hoja de arce
      ESPAÑA|País de Madrid y la paella
      FRANCIA|País de la torre Eiffel
      ITALIA|Tiene forma de bota
      ALEMANIA|País de Berlín
      PORTUGAL|País de Lisboa
      JAPON|El país del sol naciente
      CHINA|País de la Gran Muralla
      INDIA|País del Taj Mahal
      EGIPTO|País de las pirámides
      AUSTRALIA|País de los canguros
      RUSIA|El país más grande del mundo
      GRECIA|Cuna de los Juegos Olímpicos
      MARRUECOS|País de Rabat, al norte de África
      CUBA|Isla del Caribe, de La Habana
      IRLANDA|Isla verde del trébol
      NORUEGA|País de los fiordos
      SUECIA|País de Estocolmo
      KENIA|País africano de safaris
      TURQUIA|País entre Europa y Asia
      ECUADOR|País que lleva el nombre de una línea imaginaria`),
    T("deportes", "Deportes", "⚽", `
      FUTBOL|Once contra once con una pelota
      TENIS|Raqueta, red y pelota amarilla
      NATACION|Deporte en la piscina
      CICLISMO|Deporte en bicicleta
      ATLETISMO|Correr, saltar y lanzar
      BASQUETBOL|Se encesta en un aro
      VOLEIBOL|Se pasa la pelota sobre una red alta
      RUGBY|Balón ovalado y tackles
      BOXEO|Deporte con guantes en un ring
      GOLF|Palos y hoyos en el pasto
      ESQUI|Se baja la nieve con tablas
      SURF|Se corren olas
      KARATE|Arte marcial con cinturones
      JUDO|Arte marcial de proyecciones
      REMO|Se avanza en el agua con palas
      HOCKEY|Se juega con palo y bocha
      RODEO|Deporte nacional de Chile
      AJEDREZ|Deporte mental de reyes y peones
      ESGRIMA|Combate con espadas
      PATINAJE|Deslizarse con ruedas o cuchillas
      ESCALADA|Subir por la roca
      MARATON|Carrera de 42 kilómetros
      ARQUERO|Defiende el arco
      GOL|Lo que todos gritan en el fútbol
      PELOTA|Se patea o se lanza
      CANCHA|Donde se juega el partido
      ARBITRO|Hace cumplir las reglas
      MEDALLA|Premio de oro, plata o bronce
      TROFEO|Copa que se lleva el campeón
      EQUIPO|Grupo que juega junto`),
    T("cuerpo", "El cuerpo", "🫀", `
      CABEZA|Arriba del cuello
      OJO|Con él vemos
      OREJA|Con ella oímos
      NARIZ|Con ella olemos
      BOCA|Con ella comemos y hablamos
      DIENTE|Se cepilla tres veces al día
      LENGUA|Nos deja sentir sabores
      CUELLO|Une la cabeza con el cuerpo
      HOMBRO|Donde empieza el brazo
      BRAZO|Va del hombro a la mano
      CODO|Dobla el brazo
      MANO|Tiene cinco dedos
      DEDO|Hay veinte en total
      UÑA|Crece en la punta del dedo
      PIERNA|Nos sostiene al caminar
      RODILLA|Dobla la pierna
      PIE|Va dentro del zapato
      TOBILLO|Une el pie con la pierna
      CORAZON|Late sin parar
      PULMON|Respira; tenemos dos
      ESTOMAGO|Ahí llega la comida
      CEREBRO|Piensa y recuerda
      HUESO|Hay 206 en el esqueleto
      MUSCULO|Se fortalece con ejercicio
      PIEL|Cubre todo el cuerpo
      PELO|Crece en la cabeza
      CEJA|Pelitos sobre el ojo
      ESPALDA|Lado de atrás del tronco
      OMBLIGO|Recuerdo del cordón umbilical
      SANGRE|Líquido rojo que recorre el cuerpo`),
    T("casa", "La casa", "🏠", `
      COCINA|Donde se preparan las comidas
      LIVING|Donde se recibe a las visitas
      DORMITORIO|Donde se duerme
      BAÑO|Tiene ducha y lavamanos
      JARDIN|Tiene pasto y flores
      VENTANA|Por ella entra la luz
      PUERTA|Se abre para entrar
      TECHO|Nos protege de la lluvia
      ESCALERA|Sirve para subir de piso
      CAMA|Mueble para dormir
      SILLA|Para sentarse a la mesa
      MESA|Donde se come
      SILLON|Asiento cómodo del living
      LAMPARA|Da luz de noche
      ESPEJO|Refleja tu cara
      ALFOMBRA|Cubre el piso
      CORTINA|Tapa la ventana
      ROPERO|Guarda la ropa
      ALMOHADA|Apoya la cabeza al dormir
      FRAZADA|Abriga en la cama
      REFRIGERADOR|Mantiene fría la comida
      HORNO|Para hornear pan y queques
      TETERA|Para hervir agua del té
      PLATO|Donde se sirve la comida
      CUCHARA|Para tomar la sopa
      TENEDOR|Tiene dientes y pincha
      CUCHILLO|Sirve para cortar
      LLAVE|Abre la puerta
      RELOJ|Marca la hora
      ESTUFA|Calienta en invierno`),
    T("naturaleza", "Naturaleza", "🌿", `
      MONTAÑA|Elevación grande de tierra
      VOLCAN|Montaña que puede echar lava
      RIO|Agua que corre hacia el mar
      LAGO|Agua rodeada de tierra
      MAR|Agua salada que cubre gran parte del planeta
      PLAYA|Arena junto al mar
      ISLA|Tierra rodeada de agua
      DESIERTO|Lugar muy seco, como Atacama
      BOSQUE|Muchos árboles juntos
      SELVA|Bosque tropical muy húmedo
      GLACIAR|Río de hielo
      CASCADA|Caída de agua
      VALLE|Tierra baja entre montañas
      CORDILLERA|Cadena de montañas, como los Andes
      ARBOL|Tiene tronco, ramas y hojas
      FLOR|Parte colorida de la planta
      HOJA|Verde, cae en otoño
      SEMILLA|De ella nace una planta
      PIEDRA|Trozo duro de roca
      ARENA|Granitos de la playa
      NUBE|Flota en el cielo
      LLUVIA|Agua que cae de las nubes
      NIEVE|Lluvia helada y blanca
      VIENTO|Aire en movimiento
      ARCOIRIS|Siete colores después de la lluvia
      RAYO|Luz de la tormenta
      SOL|La estrella de nuestro sistema
      LUNA|Satélite de la Tierra
      ESTRELLA|Brilla de noche en el cielo
      TIERRA|Nuestro planeta`),
    T("oficios", "Oficios", "👷", `
      DOCTOR|Cura a los enfermos
      ENFERMERA|Cuida a los pacientes
      PROFESOR|Enseña en el colegio
      BOMBERO|Apaga incendios
      CARABINERO|Policía de Chile
      PILOTO|Maneja el avión
      CARTERO|Reparte las cartas
      PANADERO|Hace el pan
      COCINERO|Prepara la comida en un restorán
      CARPINTERO|Trabaja la madera
      ELECTRICISTA|Arregla la luz
      GASFITER|Arregla las cañerías en Chile
      MECANICO|Arregla autos
      ARQUITECTO|Diseña edificios
      INGENIERO|Diseña máquinas y puentes
      ABOGADO|Defiende en un juicio
      DENTISTA|Cuida los dientes
      VETERINARIO|Médico de animales
      AGRICULTOR|Cultiva la tierra
      PESCADOR|Saca peces del mar
      PINTOR|Pinta casas o cuadros
      MUSICO|Toca un instrumento
      ACTOR|Actúa en el teatro
      ESCRITOR|Escribe libros
      PERIODISTA|Cuenta las noticias
      ASTRONAUTA|Viaja al espacio
      CIENTIFICO|Investiga en un laboratorio
      JARDINERO|Cuida las plantas
      FOTOGRAFO|Saca fotos
      CHOFER|Maneja un vehículo`),
    T("comida", "Comida chilena", "🥟", `
      EMPANADA|De pino, se come en Fiestas Patrias
      CAZUELA|Sopa con presa, papa y zapallo
      HUMITA|Masa de choclo envuelta en hojas
      PAILA|La marina es una sopa de mariscos
      SOPAIPILLA|Masa frita, con o sin pebre
      PEBRE|Salsa de tomate, cebolla y cilantro
      CHARQUICAN|Guiso de zapallo, papa y carne
      POROTOS|Granados, con choclo y albahaca
      COMPLETO|Hot dog con palta, tomate y mayo
      CHORRILLANA|Papas fritas con carne y huevo
      CURANTO|Se cocina en un hoyo en Chiloé
      MOTE|Va con huesillo en verano
      KUCHEN|Torta de origen alemán del sur
      ALFAJOR|Dulce relleno de manjar
      MANJAR|Dulce de leche chileno
      CALZONROTO|Masa frita con azúcar flor
      MARRAQUETA|Pan crujiente, también llamado batido
      HALLULLA|Pan redondo y plano
      CHURRASCO|Sándwich de carne
      ASADO|Carne a la parrilla
      ANTICUCHO|Brocheta del dieciocho
      CHAPALELE|Masa de papa de Chiloé
      LECHEASADA|Postre de leche y huevo al horno
      SEMOLA|Postre con caramelo
      PICARONES|Masa frita de zapallo con chancaca
      ENSALADA|Tomate con cebolla, la chilena
      CEVICHE|Pescado crudo con limón
      ONCE|Comida de la tarde en Chile
      TECITO|Lo que se toma en la once
      CHANCACA|Melaza de los picarones`),
    T("musica", "Música", "🎸", `
      GUITARRA|Instrumento de seis cuerdas
      PIANO|Tiene teclas blancas y negras
      VIOLIN|Se toca con arco y va en el hombro
      BATERIA|Tambores y platillos
      FLAUTA|Se sopla y tiene agujeros
      TROMPETA|Instrumento de bronce con pistones
      ARPA|Muchas cuerdas en un marco grande
      CHARANGO|Guitarrita andina
      ACORDEON|Se abre y se cierra como un fuelle
      TAMBOR|Se golpea con las manos o palillos
      MARACAS|Se agitan y suenan
      CELLO|Violín grande que se toca sentado
      SAXOFON|Instrumento curvo del jazz
      CANCION|Música con letra
      MELODIA|Sucesión de notas que se recuerda
      RITMO|El pulso de la música
      NOTA|Do, re, mi…
      ACORDE|Varias notas juntas
      CORO|Grupo que canta junto
      ORQUESTA|Muchos músicos con un director
      CONCIERTO|Presentación de música en vivo
      CUECA|Baile nacional de Chile
      RAP|Música de rimas habladas
      ROCK|Música de guitarras eléctricas
      JAZZ|Música de improvisación
      PARTITURA|Música escrita en un pentagrama
      MICROFONO|Amplifica la voz
      AUDIFONOS|Para escuchar música solo
      DISCO|Álbum de canciones
      ESCENARIO|Donde tocan los músicos`),
    T("espacio", "El espacio", "🚀", `
      PLANETA|Gira alrededor de una estrella
      MERCURIO|Planeta más cercano al Sol
      VENUS|Planeta más brillante del cielo
      MARTE|El planeta rojo
      JUPITER|El planeta más grande
      SATURNO|El planeta de los anillos
      URANO|Planeta que gira acostado
      NEPTUNO|Planeta azul más lejano
      COMETA|Bola de hielo con cola
      ASTEROIDE|Roca que viaja por el espacio
      GALAXIA|Miles de millones de estrellas juntas
      ORBITA|Camino de un planeta alrededor del Sol
      COHETE|Nave que despega hacia el espacio
      SATELITE|Gira alrededor de un planeta
      TELESCOPIO|Para ver objetos lejanos
      ECLIPSE|Cuando la Luna tapa al Sol
      CONSTELACION|Grupo de estrellas que forma una figura
      METEORO|Estrella fugaz
      GRAVEDAD|Fuerza que nos mantiene en el suelo
      ATMOSFERA|Capa de aire del planeta
      CRATER|Hoyo dejado por un impacto
      NEBULOSA|Nube de gas donde nacen estrellas
      AGUJERONEGRO|Ni la luz escapa de él
      ASTRONAUTA|Viaja al espacio
      OBSERVATORIO|Lugar para mirar el cielo, como Paranal
      ESTACION|La espacial gira alrededor de la Tierra
      LUNA|Satélite de la Tierra
      SOL|Nuestra estrella
      UNIVERSO|Todo lo que existe
      VIALACTEA|Nuestra galaxia`),
    T("colores", "Colores y formas", "🎨", `
      ROJO|Color de la sangre
      AZUL|Color del cielo despejado
      VERDE|Color del pasto
      AMARILLO|Color del sol en los dibujos
      NARANJO|Color entre rojo y amarillo
      MORADO|Color de la berenjena
      ROSADO|Color del algodón de azúcar
      CAFE|Color del chocolate
      NEGRO|Color de la noche
      BLANCO|Color de la nieve
      GRIS|Color de las nubes de lluvia
      CELESTE|Azul clarito
      DORADO|Color del oro
      PLATEADO|Color de la plata
      TURQUESA|Entre azul y verde
      CIRCULO|Redondo, sin esquinas
      CUADRADO|Cuatro lados iguales
      TRIANGULO|Tiene tres lados
      RECTANGULO|Cuatro lados, dos largos
      ROMBO|Cuadrado de lado, como un diamante
      OVALO|Redondo y alargado, como un huevo
      ESTRELLA|Tiene puntas
      CORAZON|Forma del amor
      ESFERA|Redonda como una pelota
      CUBO|Como un dado
      PIRAMIDE|Base cuadrada y punta arriba
      CILINDRO|Como una lata
      CONO|Como un helado al revés
      LINEA|Une dos puntos
      ESPIRAL|Gira y gira hacia adentro`),
  ];
  // en las grillas: mayúsculas sin tildes ni espacios, conservando la Ñ
  const norm = (s) => s.toUpperCase().replace(/Ñ/g, "\u0001").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0001/g, "Ñ").replace(/[^A-ZÑ]/g, "");
  return { temas, norm, tema: (id) => temas.find((t) => t.id === id) };
})();
