'use strict'
// Shared by the Actions build and browser. Never assume a country code.
function normalizePhone(value) {
  const phone = (value || '').normalize('NFKC')
    .replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[\s().-]/g, '').replace(/^00/, '+')
  if (!/^\+[1-9][0-9]{6,14}$/.test(phone)) {
    throw Error('Enter the phone number with + and the country code.')
  }
  return phone
}

if (typeof module !== 'undefined') module.exports = normalizePhone
