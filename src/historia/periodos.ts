/**
 * Capítulo 1 de la Historia de España: la prehistoria, en ocho periodos. Las fechas son aproximadas y varían según la
 * zona (el Neolítico llega antes a la costa mediterránea que al interior) y según el yacimiento; aquí van las horquillas
 * habituales de la bibliografía general. «hace» = años antes de hoy, para la línea del tiempo en escala logarítmica.
 */
export type PeriodoId = 'pinf' | 'pmed' | 'psup' | 'meso' | 'neo' | 'cobre' | 'bronce' | 'hierro'
export type Periodo = {
  id: PeriodoId
  nombre: string
  corto: string
  fechas: string
  desde: number
  hasta: number
  quienes: string
  texto: string[]
  cambia: string[]
  /** yacimientos que el texto cita, por título de Wikipedia o nombre de Wikidata */
  ver: string[]
}

export const PERIODOS: Periodo[] = [
  {
    id: 'pinf', nombre: 'Paleolítico inferior', corto: 'Pal. inf.', fechas: 'Hace 1,4 millones – 300.000 años', desde: 1.4e6, hasta: 3e5,
    quienes: 'Los primeros humanos de Europa: Homo antecessor y los antepasados de los neandertales',
    texto: [
      'En el sur de la península aparecen algunas de las huellas humanas más antiguas de Europa. En Orce (Granada), herramientas de piedra y un diente de niño tienen alrededor de 1,4 millones de años. En la sierra de Atapuerca (Burgos), un trozo de mandíbula de la Sima del Elefante ronda los 1,2 millones.',
      'En la Gran Dolina, también en Atapuerca, se describió en 1997 una especie nueva, Homo antecessor, de hace unos 850.000 años. Sus huesos tienen marcas de corte: es uno de los casos de canibalismo más antiguos que se conocen. Más tarde, la Sima de los Huesos reúne restos de casi treinta individuos de hace unos 430.000 años, emparentados con los neandertales.',
      'Son grupos pequeños de cazadores y carroñeros que se mueven siguiendo a los animales. Primero tallan cantos rodados con unos pocos golpes; después llegan los bifaces achelenses, piedras talladas por las dos caras con forma de lágrima.',
    ],
    cambia: ['Primeras herramientas de piedra', 'El bifaz, una navaja suiza de piedra', 'Carroñeo y caza de grandes animales'],
    ver: ['Sierra de Atapuerca', 'Yacimientos de la sierra de Atapuerca', 'Gran Dolina', 'Sima de los Huesos', 'Venta Micena', 'Barranco León', 'Yacimientos de Torralba y Ambrona'],
  },
  {
    id: 'pmed', nombre: 'Paleolítico medio', corto: 'Pal. medio', fechas: 'Hace 300.000 – 42.000 años', desde: 3e5, hasta: 4.2e4,
    quienes: 'Los neandertales',
    texto: [
      'La península es tierra de neandertales. Tallan la piedra con un método muy planificado (el levallois: preparan el núcleo para sacar lascas con la forma que quieren), dominan el fuego y entierran a algunos de sus muertos.',
      'En el Abric Romaní (Barcelona) se conservan hogares y hasta huellas de objetos de madera. En El Sidrón (Asturias), los restos de trece individuos han dado ADN antiguo. En la Cueva de los Aviones (Murcia), unas conchas perforadas y con pigmento, de hace más de 100.000 años, se han atribuido a neandertales: adornos, quizá, antes de que llegara nuestra especie.',
      'Su final es una de las grandes preguntas abiertas. Durante un tiempo se pensó que el sur de la península fue su último refugio; las dataciones más recientes lo discuten.',
    ],
    cambia: ['Talla levallois', 'Fuego controlado y hogares', 'Primeros adornos, posiblemente'],
    ver: ['Abric Romaní', 'Cueva de El Sidrón', 'Cueva del Sidrón', 'Cueva de los Aviones', 'Cueva de Ardales', 'Cueva de El Castillo'],
  },
  {
    id: 'psup', nombre: 'Paleolítico superior', corto: 'Pal. sup.', fechas: 'Hace 42.000 – 11.700 años', desde: 4.2e4, hasta: 1.17e4,
    quienes: 'Homo sapiens, nuestra especie',
    texto: [
      'Llega nuestra especie y, con ella, el gran arte de las cavernas. La cornisa cantábrica reúne uno de los conjuntos más ricos del mundo: Altamira, El Castillo o Tito Bustillo son Patrimonio Mundial. Al aire libre, en Siega Verde (Salamanca), cientos de grabados de caballos, uros y ciervos se asoman al río Águeda.',
      'Es la última glaciación. Hace unos 20.000 años el mar estaba más de cien metros por debajo del nivel actual, así que la costa quedaba kilómetros más afuera que hoy: muchos yacimientos de entonces están bajo el agua. La península fue un refugio templado para gente y animales del norte de Europa.',
      'Las herramientas se hacen más pequeñas y variadas: hojas de sílex, puntas, agujas de hueso y propulsores para lanzar venablos más lejos.',
    ],
    cambia: ['Arte en cuevas y al aire libre', 'Agujas de hueso y ropa cosida', 'Propulsores para cazar'],
    ver: ['Cueva de Altamira', 'cueva de Altamira', 'Cueva de El Castillo', 'Cueva de Tito Bustillo', 'cueva de Tito Bustillo', 'Siega Verde', 'Cueva de Ekain', 'Cueva de la Pileta', 'Cueva del Parpalló', 'Cueva de Nerja', 'Cueva de Santimamiñe'],
  },
  {
    id: 'meso', nombre: 'Epipaleolítico y Mesolítico', corto: 'Mesolít.', fechas: '9700 – 5600 a. C.', desde: 1.17e4, hasta: 7.6e3,
    quienes: 'Los últimos cazadores y recolectores',
    texto: [
      'Se acaba el hielo. Los bosques avanzan, los grandes rebaños se van al norte y la gente caza animales más pequeños, pesca y marisquea: en Asturias quedan enormes montones de conchas, los concheros.',
      'El arco y las flechas con puntas diminutas de sílex (microlitos) se generalizan. En los abrigos del arco mediterráneo aparece el arte levantino: escenas pequeñas de caza, recolección y hasta peleas, pintadas en rojo y negro. Cuándo empezó se discute: unos lo sitúan en este periodo y otros ya en el Neolítico.',
    ],
    cambia: ['Arco y flechas con microlitos', 'Pesca y marisqueo', 'Arte levantino con escenas humanas'],
    ver: ['Barranc de la Valltorta', 'Barranco de la Valltorta', 'Cova dels Cavalls', 'Cueva de los Caballos (Tírig)', 'Roca dels Moros', 'Roca de los Moros', 'Cingle de la Mola Remigia', 'Cueva de la Cocina', 'El Collado (Oliva)', 'Cueva de Santimamiñe'],
  },
  {
    id: 'neo', nombre: 'Neolítico', corto: 'Neolít.', fechas: '5600 – 3200 a. C.', desde: 7.6e3, hasta: 5.2e3,
    quienes: 'Los primeros agricultores y pastores',
    texto: [
      'La agricultura llega por mar desde el Mediterráneo oriental: trigo, cebada, ovejas, cabras y la cerámica decorada con el borde de una concha (cardial). En pocos siglos alcanza toda la costa y luego el interior.',
      'En La Draga (Girona) se conserva un poblado junto a un lago con postes y herramientas de madera. Y aparecen los megalitos: dólmenes y sepulcros de corredor con grandes losas, como el de Menga en Antequera (Málaga), Patrimonio Mundial, o el de Dombate en Galicia. Son tumbas colectivas y también marcas en el paisaje.',
    ],
    cambia: ['Agricultura y ganadería', 'Cerámica', 'Poblados estables', 'Dólmenes'],
    ver: ['Dolmen de Menga', 'Dolmen de Viera', 'Dolmen de Dombate', 'La Draga', 'La Draga (Bañolas)', "Cova de l'Or", 'Cueva de los Murciélagos (Albuñol)', 'Cueva de los Murciélagos de Albuñol', 'Cueva de la Vaquera', 'Cueva de Chaves', 'Cueva de Nerja'],
  },
  {
    id: 'cobre', nombre: 'Edad del Cobre', corto: 'Cobre', fechas: '3200 – 2200 a. C.', desde: 5.2e3, hasta: 4.2e3,
    quienes: 'Calcolítico: metalurgia y grandes poblados',
    texto: [
      'Se empieza a fundir el cobre. Los poblados crecen y se amurallan: Los Millares (Almería) tiene varias líneas de muralla, fortines en los cerros y una necrópolis de tumbas con falsa cúpula. En Valencina de la Concepción (Sevilla) los restos ocupan cientos de hectáreas.',
      'Al final del periodo se extiende por media Europa un mismo estilo de vaso con forma de campana invertida, el campaniforme, que aparece en tumbas junto a puñales de cobre y adornos de oro.',
    ],
    cambia: ['Metal: cobre y oro', 'Murallas y fortines', 'Vaso campaniforme'],
    ver: ['Los Millares', 'Yacimiento de Valencina de la Concepción', 'Valencina de la Concepción', 'Dolmen de Soto', 'Dolmen de Viera', 'Tholos de El Romeral', 'Camino de las Yeseras'],
  },
  {
    id: 'bronce', nombre: 'Edad del Bronce', corto: 'Bronce', fechas: '2200 – 800 a. C.', desde: 4.2e3, hasta: 2.8e3,
    quienes: 'El Argar, las motillas, la cultura talayótica',
    texto: [
      'En el sureste florece El Argar (Almería, Murcia, Granada): poblados en alto, como La Bastida, con murallas y torres, y muertos enterrados bajo las casas con un ajuar que marca su rango. Muchos lo ven como una de las primeras sociedades de clases de Europa occidental.',
      'En La Mancha se levantan las motillas, fortines alrededor de un pozo para llegar al agua del subsuelo en plena sequía. En Baleares nace, ya al final, la cultura talayótica: torres de piedra (talayots) y, en Menorca, navetas funerarias como la des Tudons.',
    ],
    cambia: ['Bronce: cobre y estaño', 'Sociedades jerarquizadas', 'Torres y fortines'],
    ver: ['El Argar', 'La Bastida de Totana', 'La Bastida (Totana)', 'La Bastida', 'Motilla del Azuer', 'Naveta des Tudons', 'Talatí de Dalt', 'Castellón Alto', 'Peñalosa', 'Peñalosa (yacimiento)', 'Las Cogotas'],
  },
  {
    id: 'hierro', nombre: 'Edad del Hierro', corto: 'Hierro', fechas: '800 – 218 a. C.', desde: 2.8e3, hasta: 2.243e3,
    quienes: 'Tartessos, íberos, celtíberos y castreños; fenicios y griegos en la costa',
    texto: [
      'Los fenicios fundan Gadir (Cádiz) y otras factorías en la costa sur; los griegos, Emporion (Ampurias). Con ellos llegan el hierro, el torno de alfarero, el vino y la escritura. En el suroeste, Tartessos deja santuarios como Cancho Roano y el Turuñuelo (Badajoz).',
      'Por la costa mediterránea viven los íberos, en ciudades como Ullastret o Puente Tablas, y escriben en su propia lengua, que todavía no entendemos. En el interior, los celtíberos (Numancia); en el noroeste, los castros con casas redondas (Baroña, Santa Tecla, Coaña).',
      'Con la escritura empieza en rigor la historia; por eso este periodo se llama también protohistoria. La prehistoria peninsular termina en el 218 a. C., cuando Roma desembarca en Ampurias en plena guerra con Cartago.',
    ],
    cambia: ['Hierro y torno de alfarero', 'Escritura íbera', 'Ciudades y castros', 'Comercio con fenicios y griegos'],
    ver: ['Ullastret', 'Numancia', 'Castro de Baroña', 'Monte de Santa Trega', 'Castro de Santa Tecla', 'Castro de Coaña', 'Cancho Roano', 'Casas del Turuñuelo', 'El Turuñuelo', 'Yacimiento de Casas del Turuñuelo', 'Puente Tablas', 'Tossal de Manises', 'Lucentum', 'Cerro de los Santos', 'Talatí de Dalt'],
  },
]
