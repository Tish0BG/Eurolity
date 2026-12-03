import { cities, routes } from './board'
import { extraCities, extraRoutes } from './atlas3'
export const tableCities = [...cities, ...extraCities]
export const tableRoutes = [...routes, ...extraRoutes]
export const citiesFor = (s: { version: number }) =>
  s.version >= 3 ? tableCities : cities
export const routesFor = (s: { version: number }) =>
  s.version >= 3 ? tableRoutes : routes
