import { RentalLocation } from '../types';

export const RENTAL_LOCATIONS: RentalLocation[] = [
  {
    id: 'loc-bh',
    city: 'Beverly Hills, CA',
    hubName: 'Beverly Hills Flagship Hub',
    address: '420 N Rodeo Dr, Beverly Hills, CA 90210',
    airportCode: 'LAX',
    conciergeDelivery: true,
  },
  {
    id: 'loc-sf',
    city: 'San Francisco, CA',
    hubName: 'San Francisco & SFO Hub',
    address: '780 Mission St, San Francisco, CA 94103',
    airportCode: 'SFO',
    conciergeDelivery: true,
  },
  {
    id: 'loc-mia',
    city: 'Miami, FL',
    hubName: 'Miami South Beach Hub',
    address: '1450 Collins Ave, Miami Beach, FL 33139',
    airportCode: 'MIA',
    conciergeDelivery: true,
  },
  {
    id: 'loc-ny',
    city: 'New York, NY',
    hubName: 'Manhattan Tribeca Hub',
    address: '215 Hudson St, New York, NY 10013',
    airportCode: 'JFK',
    conciergeDelivery: true,
  },
  {
    id: 'loc-lv',
    city: 'Las Vegas, NV',
    hubName: 'Las Vegas Strip & Private Aviation Hub',
    address: '3720 Las Vegas Blvd S, Las Vegas, NV 89158',
    airportCode: 'LAS',
    conciergeDelivery: true,
  },
  {
    id: 'loc-atx',
    city: 'Austin, TX',
    hubName: 'Austin Domain Concierge Hub',
    address: '11600 Century Oaks Terrace, Austin, TX 78758',
    airportCode: 'AUS',
    conciergeDelivery: true,
  },
  {
    id: 'loc-chi',
    city: 'Chicago, IL',
    hubName: 'Chicago Gold Coast Hub',
    address: '910 N Michigan Ave, Chicago, IL 60611',
    airportCode: 'ORD',
    conciergeDelivery: true,
  },
  {
    id: 'loc-sea',
    city: 'Seattle, WA',
    hubName: 'Seattle Waterfront Hub',
    address: '1420 Fifth Ave, Seattle, WA 98101',
    airportCode: 'SEA',
    conciergeDelivery: true,
  },
];

export const VALID_LOCATION_CITIES = RENTAL_LOCATIONS.map((l) => l.city);

export const FLEET_CATEGORIES = ['All', 'Sports', 'Luxury', 'Electric', 'SUV', 'Sedan'] as const;

export function isValidRentalLocation(city: string): boolean {
  return RENTAL_LOCATIONS.some(
    (loc) => loc.city.toLowerCase() === city.trim().toLowerCase()
  );
}

export function normalizeRentalLocation(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  const exact = RENTAL_LOCATIONS.find((l) => l.city.toLowerCase() === trimmed);
  if (exact) return exact.city;
  const byHub = RENTAL_LOCATIONS.find((l) => l.hubName.toLowerCase() === trimmed);
  if (byHub) return byHub.city;
  return null;
}

export function getLocationDetails(city: string): RentalLocation | undefined {
  return RENTAL_LOCATIONS.find((l) => l.city.toLowerCase() === city.trim().toLowerCase());
}
