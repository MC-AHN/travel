import React from 'react';
import { defaultPhoneCountry, phoneCountries } from '../../utils/phone-numbers.js';

export default function PhoneNumberField({
  country = defaultPhoneCountry,
  number,
  onCountryChange,
  onNumberChange,
  required = false,
  autoComplete = 'tel-national',
  placeholder = 'Contoh: 0812xxxxxxxx'
}) {
  return <div className="phone-number-fields">
    <select
      aria-label="Negara dan kode telepon"
      autoComplete="country"
      value={country}
      onChange={event => onCountryChange(event.target.value)}
      required={required}
    >
      {phoneCountries.map(item => <option value={item.country} key={item.country}>
        {item.country === defaultPhoneCountry ? `+${item.callingCode}` : `${item.name} (+${item.callingCode})`}
      </option>)}
    </select>
    <input
      aria-label="Nomor telepon"
      type="tel"
      inputMode="tel"
      autoComplete={autoComplete}
      placeholder={placeholder}
      value={number}
      onChange={event => onNumberChange(event.target.value)}
      required={required}
    />
  </div>;
}
