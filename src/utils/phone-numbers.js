import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString
} from 'libphonenumber-js';

const regionNames = new Intl.DisplayNames(['id'], { type: 'region' });
const supportedPhoneCountries = new Set(getCountries());

export const defaultPhoneCountry = 'ID';

export const phoneCountries = getCountries()
  .map(country => ({
    country,
    callingCode: getCountryCallingCode(country),
    name: regionNames.of(country) ?? country
  }))
  .sort((left, right) => {
    if (left.country === defaultPhoneCountry) return -1;
    if (right.country === defaultPhoneCountry) return 1;
    return left.name.localeCompare(right.name, 'id');
  });

export function parsePhoneNumber(value, country = defaultPhoneCountry) {
  if (typeof value !== 'string' || typeof country !== 'string') return null;
  const region = country.toUpperCase();
  if (!supportedPhoneCountries.has(region)) return null;
  const phone = value.trim();
  if (!phone) return null;
  const parsed = parsePhoneNumberFromString(phone, region);
  return parsed?.isValid() ? parsed : null;
}

export function normalizePhoneNumber(value, country = defaultPhoneCountry) {
  return parsePhoneNumber(value, country)?.number ?? null;
}

export function getPhoneNumberVariants(value, country = defaultPhoneCountry) {
  const parsed = parsePhoneNumber(value, country);
  if (!parsed) return [];

  const variants = new Set([
    parsed.number,
    parsed.number.replace(/\D/g, ''),
    parsed.nationalNumber,
    parsed.formatNational().replace(/\D/g, '')
  ]);
  return [...variants];
}

export function splitPhoneNumber(value) {
  const parsed = parsePhoneNumber(value);
  if (!parsed) {
    return { country: defaultPhoneCountry, number: String(value ?? '') };
  }
  return {
    country: parsed.country ?? defaultPhoneCountry,
    number: parsed.nationalNumber
  };
}

export function formatPhoneNumber(value, country = defaultPhoneCountry) {
  const parsed = parsePhoneNumber(value, country);
  return parsed?.formatInternational() ?? String(value ?? '');
}
