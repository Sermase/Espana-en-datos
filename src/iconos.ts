import { Building2, Car, Cpu, Droplets, Factory, Fish, FlaskConical, Fuel, GraduationCap, HandCoins, HandHeart, HeartPulse, Hourglass, House, Landmark, Luggage, Mountain, PiggyBank, Plane, Radar, Radio, Receipt, Route, Scale, ScrollText, ShieldCheck, Ship, ShoppingBasket, Thermometer, TrainFront, TreePine, TrendingUp, Trophy, Users, Vote, Wheat, Wind, Zap, type LucideIcon } from 'lucide-react'

/** El icono de cada tema: portada, buscador, pantalla y pie de los temas. */
export const ICONO: Record<string, LucideIcon> = {
  poblacion: Users, sociedad: Building2, seguridad: ShieldCheck, igualdad: Scale, sanidad: HeartPulse, educacion: GraduationCap,
  economia: TrendingUp, vivienda: House, comercio: Ship, hogares: ShoppingBasket, turismo: Luggage, empresas: Factory, migraciones: Plane, derechos: HandHeart, ciencia: FlaskConical, digital: Cpu,
  cuentas: Landmark, impuestos: Receipt, presupuestos: PiggyBank, subvenciones: HandCoins, contratos: ScrollText,
  hoy: Radio, agua: Droplets, aire: Wind, clima: Thermometer, montana: Mountain, agricultura: Wheat,
  energia: Zap, gasolineras: Fuel, coches: Car, visor: Radar, pesca: Fish, trenes: TrainFront, aeropuertos: Plane, carreteras: Route, cultura: Landmark, deporte: Trophy, historia: Hourglass, elecciones: Vote, naturaleza: TreePine,
}
