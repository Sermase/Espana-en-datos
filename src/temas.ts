/**
 * Los temas de España en datos, agrupados en cinco grandes áreas. Cada tema tiene su color de acento y su vista
 * principal: no todos son mapas, cada dato se enseña en la forma que mejor le va. Un tema vive en un área,
 * aunque se enlace desde otras (el agua, por ejemplo, también cruza con Energía).
 */
export type AreaId = 'gente' | 'economia' | 'publico' | 'saber' | 'territorio' | 'movilidad' | 'ocio'
export type Tema = {
  id: string
  nombre: string
  lema: string
  /** color de acento del tema, usado en su página y en la portada */
  color: string
  vista: 'mapa' | 'consola' | 'pirámide' | 'relieve'
  area: AreaId
  /** carpeta de la página, si ya está abierta */
  ruta?: string
  /** lo que tendrá cuando se abra (para los temas en preparación) */
  plan?: string
}

/** Cada área tiene su color: el de España en la portada cuando se elige. */
export const AREAS: { id: AreaId; nombre: string; lema: string; color: string }[] = [
  { id: 'gente', nombre: 'Gente', lema: 'Cuántos somos, quién llega y quién se va, cómo vivimos y de qué enfermamos.', color: '#a993ff' },
  { id: 'economia', nombre: 'Economía', lema: 'Lo que ganamos, lo que cuesta vivir, lo que reparte lo público y lo que vendemos al mundo.', color: '#3df5b0' },
  { id: 'publico', nombre: 'Sector público', lema: 'Lo que ingresan y gastan las administraciones, en qué, y a quién ayudan.', color: '#f2b880' },
  { id: 'saber', nombre: 'Conocimiento', lema: 'Lo que estudiamos, lo que investigamos y cómo usamos la tecnología.', color: '#c3f584' },
  { id: 'territorio', nombre: 'Territorio', lema: 'El agua, el clima, las montañas, el campo y el mar.', color: '#3fe6ff' },
  { id: 'movilidad', nombre: 'Energía y movilidad', lema: 'La luz, el combustible y cómo nos movemos.', color: '#ffb02e' },
  { id: 'ocio', nombre: 'Cultura y ocio', lema: 'Nuestra historia, cine, museos, libros y deporte.', color: '#f78fb3' },
]

export const TEMAS: Tema[] = [
  // Gente
  { id: 'poblacion', area: 'gente', nombre: 'Población', lema: 'Los 8.000 municipios en un mapa, y gráficos e históricos desde 1971: cuántos somos, dónde vivimos y cómo envejecemos.', color: '#c49bff', vista: 'pirámide', ruta: './poblacion/index.html' },
  { id: 'sociedad', area: 'gente', nombre: 'Sociedad', lema: 'A qué edad nos vamos de casa, nos casamos y tenemos hijos, cómo son cien hogares y cómo de satisfechos estamos, frente a Europa.', color: '#ff9ecf', vista: 'consola', ruta: './sociedad/index.html' },
  { id: 'seguridad', area: 'gente', nombre: 'Seguridad', lema: 'Los delitos que conoce la policía en cada provincia desde 2010 y en tu ciudad: qué sube, qué baja y dónde.', color: '#7b86ff', vista: 'mapa', ruta: './seguridad/index.html' },
  { id: 'igualdad', area: 'gente', nombre: 'Igualdad', lema: 'Monitor de desigualdad: brecha salarial, techo de cristal, paro juvenil y pobreza por edad y por origen.', color: '#c98cff', vista: 'consola', ruta: './igualdad/index.html' },
  { id: 'sanidad', area: 'gente', nombre: 'Sanidad y salud', lema: 'Cuánto vivimos en cada comunidad, de qué morimos desde 1980, el pulso de las muertes semana a semana, y médicos, camas, gasto y listas de espera.', color: '#ff7b7b', vista: 'consola', ruta: './sanidad/index.html' },
  { id: 'migraciones', area: 'gente', nombre: 'Migraciones', lema: 'Quién llega a España, quién se va y de dónde es cada uno.', color: '#9db8ff', vista: 'mapa', ruta: './migraciones/index.html' },
  { id: 'educacion', area: 'saber', nombre: 'Educación', lema: 'Quién deja de estudiar en Europa y en cada comunidad, el reloj de arena de nuestro nivel de estudios, alumnos por profesor, gasto y qué carreras eligen ellas y ellos.', color: '#7cc8ff', vista: 'consola', ruta: './educacion/index.html' },
  // Dinero
  { id: 'economia', area: 'economia', nombre: 'Macroeconomía', lema: 'PIB, precios, empleo, salarios, vivienda, cuentas públicas y hogares, comparados con Europa.', color: '#3df5b0', vista: 'consola', ruta: './economia/index.html' },
  { id: 'vivienda', area: 'economia', nombre: 'Vivienda', lema: 'Cuánto sube la vivienda, dónde se vende, cuánto se hipoteca y cuánto sube el alquiler en tu municipio.', color: '#ffd166', vista: 'mapa', ruta: './vivienda/index.html' },
  { id: 'comercio', area: 'economia', nombre: 'Comercio', lema: 'Lo que España vende y compra al mundo: países, productos y rutas, con diez años de historia.', color: '#c6f25e', vista: 'mapa', ruta: './comercio/index.html' },
  { id: 'hogares', area: 'economia', nombre: 'Hogares', lema: 'En qué gastan las familias según su edad, su renta y su comunidad, cuánto ahorran, dónde guardan el dinero y cuántas no llegan a fin de mes.', color: '#ff9b85', vista: 'consola', ruta: './hogares/index.html' },
  { id: 'turismo', area: 'economia', nombre: 'Turismo', lema: 'Quién nos visita, cuánto gasta y dónde duerme: turistas por país, el reloj de las noches de hotel desde 1999, las provincias y ciudades más turísticas, los pisos turísticos y Europa.', color: '#ff9f43', vista: 'consola', ruta: './turismo/index.html' },
  { id: 'empresas', area: 'economia', nombre: 'Empresas e industria', lema: 'El latido de las empresas que nacen y cierran cada mes, de qué tamaño son, dónde están y lo que fabrica la industria.', color: '#9fb3c8', vista: 'consola', ruta: './empresas/index.html' },
  // Sector público
  { id: 'cuentas', area: 'publico', nombre: 'Cuentas públicas', lema: 'Ingresos, gastos, déficit y deuda del Estado, las comunidades, los ayuntamientos y la Seguridad Social.', color: '#7fd4c8', vista: 'consola', ruta: './cuentas/index.html' },
  { id: 'impuestos', area: 'publico', nombre: 'Impuestos', lema: 'Cuánto se recauda, de qué impuestos y cómo cambia cada mes.', color: '#f2b880', vista: 'consola', ruta: './impuestos/index.html' },
  { id: 'derechos', area: 'publico', nombre: 'Derechos sociales', lema: 'Cuánto dedicamos a pensiones, sanidad, paro y familias frente a Europa, la escalera de la pobreza que quitan las prestaciones y las comunidades.', color: '#ffb4a2', vista: 'consola', ruta: './derechos/index.html' },
  { id: 'presupuestos', area: 'publico', nombre: 'Presupuestos', lema: 'El presupuesto de tu ayuntamiento, euro a euro por vecino, comparado con los de su tamaño.', color: '#9fc5ff', vista: 'mapa', ruta: './presupuestos/index.html' },
  { id: 'elecciones', area: 'publico', nombre: 'Elecciones', lema: 'Los resultados de las generales en el hemiciclo, lo que cuesta un escaño, quién suma la mayoría y cómo sería el Congreso sin la ley D\'Hondt.', color: '#d9e4ec', vista: 'consola', ruta: './elecciones/index.html' },
  { id: 'subvenciones', area: 'publico', nombre: 'Subvenciones', lema: 'Quién da ayudas públicas, a quién y para qué: Estado, comunidades y ayuntamientos.', color: '#e0a8ff', vista: 'consola', ruta: './subvenciones/index.html' },
  { id: 'contratos', area: 'publico', nombre: 'Contratos públicos', lema: 'Qué compran las administraciones, cómo, con cuántas ofertas, a quién y por cuánto, con lo último publicado.', color: '#c8b6ff', vista: 'consola', ruta: './contratos/index.html' },
  // Conocimiento
  { id: 'ciencia', area: 'saber', nombre: 'Ciencia e innovación', lema: 'Cuánto invertimos en investigar frente a Europa, quién lo hace y quién lo paga, en qué comunidades y para qué.', color: '#c3f584', vista: 'consola', ruta: './ciencia/index.html' },
  { id: 'digital', area: 'saber', nombre: 'Tecnología', lema: 'Cien personas de cada edad conectándose desde 2006, qué hacemos en internet según la edad, compras en línea y empresas que usan inteligencia artificial, frente a Europa.', color: '#7ff0e0', vista: 'consola', ruta: './digital/index.html' },
  // Territorio
  { id: 'hoy', area: 'territorio', nombre: 'España hoy', lema: 'Lo que pasa ahora mismo: terremotos, avisos meteorológicos, la temperatura frente a lo normal, lo que publica el BOE y el precio de la luz.', color: '#ff5fd2', vista: 'mapa', ruta: './hoy/index.html' },
  { id: 'agua', area: 'territorio', nombre: 'Agua', lema: 'Embalses, ríos, lluvia, consumo y energía hidroeléctrica, semana a semana.', color: '#3fe6ff', vista: 'mapa', ruta: './agua/index.html' },
  { id: 'aire', area: 'territorio', nombre: 'Aire', lema: 'Cómo está el aire ahora en cada estación de medición, y lo que emitimos desde 1990: gases de efecto invernadero y contaminantes, sector a sector.', color: '#a6f2d8', vista: 'mapa', ruta: './aire/index.html' },
  { id: 'naturaleza', area: 'territorio', nombre: 'Naturaleza', lema: 'Los parques nacionales año a año, de qué está cubierto el suelo de cada región, cuánto bosque hay y cuánto territorio protegemos.', color: '#7ddc8c', vista: 'mapa', ruta: './naturaleza/index.html' },
  { id: 'clima', area: 'territorio', nombre: 'Clima', lema: 'Las rayas del calentamiento de cada observatorio desde los años cincuenta, los días de 35 °C, las noches tropicales y la lluvia.', color: '#ff7a59', vista: 'mapa', ruta: './clima/index.html' },
  { id: 'montana', area: 'territorio', nombre: 'Montaña y nieve', lema: 'La silueta de las cumbres, la nieve de hoy y la prevista en cada estación de esquí y los días con nieve de cada invierno.', color: '#d6ecff', vista: 'relieve', ruta: './montana/index.html' },
  { id: 'agricultura', area: 'territorio', nombre: 'Campo', lema: 'Qué produce el campo y cuánto vale, lo que España pone en Europa, la granja de cerdos, ovejas y vacas frente a las personas y cada comunidad.', color: '#8fd16a', vista: 'mapa', ruta: './agricultura/index.html' },
  { id: 'pesca', area: 'territorio', nombre: 'Mar y pesca', lema: 'Lo que pesca la flota española y lo que se cría, frente a Europa, y un puerto con cada año menos barcos.', color: '#5fd3e6', vista: 'consola', ruta: './pesca/index.html' },
  // Energía y movilidad
  { id: 'energia', area: 'movilidad', nombre: 'Energía', lema: 'De dónde sale la electricidad, cuánto cuesta cada hora, de dónde viene el gas y cuánto CO₂ emite. En directo.', color: '#ffb02e', vista: 'consola', ruta: './energia/index.html' },
  { id: 'gasolineras', area: 'movilidad', nombre: 'Gasolineras', lema: 'El precio de hoy en las 12.000 gasolineras: la más barata cerca de ti, por provincia y por marca.', color: '#ff5f7e', vista: 'mapa', ruta: './gasolineras/index.html' },
  { id: 'coches', area: 'movilidad', nombre: 'Coches', lema: 'Los turismos que se matriculan cada mes por combustible, marca y provincia, y lo viejo que está el parque.', color: '#5df0d0', vista: 'mapa', ruta: './coches/index.html' },
  { id: 'visor', area: 'movilidad', nombre: 'Ahora mismo', lema: 'Mapa en directo: trenes con su retraso, cercanías, incidencias de tráfico y aviones en el aire, a pantalla completa.', color: '#ffcf5c', vista: 'mapa', ruta: './visor/index.html' },
  { id: 'trenes', area: 'movilidad', nombre: 'Trenes', lema: 'Los trenes de alta velocidad y larga distancia moviéndose por el mapa según su horario, y cuánto viajamos en tren frente a Europa.', color: '#8fb4ff', vista: 'mapa', ruta: './trenes/index.html' },
  { id: 'aeropuertos', area: 'movilidad', nombre: 'Aeropuertos', lema: 'Pasajeros de cada aeropuerto año a año y mes a mes, el pulso del verano y un tablero de salidas con las rutas con más viajeros.', color: '#b8a6ff', vista: 'mapa', ruta: './aeropuertos/index.html' },
  { id: 'carreteras', area: 'movilidad', nombre: 'Carreteras', lema: 'Las vidas que se han dejado de perder en la carretera desde 1990, quién muere y dónde, y la red de autopistas y los coches frente a Europa.', color: '#ff8a5c', vista: 'mapa', ruta: './carreteras/index.html' },
  // Cultura y ocio
  { id: 'historia', area: 'ocio', nombre: 'Historia de España', lema: 'Capítulo 1, la prehistoria: del primer humano en Orce y Atapuerca a la llegada de Roma, con sus yacimientos en el mapa.', color: '#f0d9a8', vista: 'mapa', ruta: './historia/index.html' },
  { id: 'cultura', area: 'ocio', nombre: 'Cultura', lema: 'El Patrimonio de la Humanidad y los museos en el mapa, cuánto vamos al cine o al teatro frente a Europa, las ciudades y el empleo cultural.', color: '#f78fb3', vista: 'consola', ruta: './cultura/index.html' },
  { id: 'deporte', area: 'ocio', nombre: 'Deporte', lema: 'Las medallas olímpicas de España Juegos a Juegos y por deporte, los estadios con su aforo y cuánta gente trabaja en el deporte.', color: '#5ee6a8', vista: 'consola', ruta: './deporte/index.html' },
]
