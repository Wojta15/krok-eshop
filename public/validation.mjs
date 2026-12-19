export const MAX_QUANTITY = 10;
export const MAX_LINES = 30;

const rules = {
  firstName: [2, 50, null, 'Jméno musí mít 2 až 50 znaků.'],
  lastName: [2, 50, null, 'Příjmení musí mít 2 až 50 znaků.'],
  email: [5, 120, /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/, 'Zadej platný e-mail.'],
  phone: [9, 20, /^(?:\+420)?[0-9]{9}$/, 'Zadej české telefonní číslo s devíti číslicemi.'],
  street: [3, 100, /[0-9]/, 'Zadej ulici a číslo domu.'],
  city: [2, 80, null, 'Zadej město o délce 2 až 80 znaků.'],
  zip: [5, 6, /^[0-9]{5}$/, 'Zadej PSČ s pěti číslicemi.']
};

export function validateCustomer(input) {
  const customer = {};
  const errors = {};
  for (const [field, [min, max, pattern, message]] of Object.entries(rules)) {
    const value = typeof input?.[field] === 'string' ? input[field].trim() : '';
    const normalized = ['phone', 'zip'].includes(field) ? value.replace(/\s/g, '') : value;
    customer[field] = normalized;
    if (value.length < min || value.length > max || (pattern && !pattern.test(normalized))) errors[field] = message;
  }
  return { customer, errors };
}

export function validCartItem(item) {
  if (typeof item?.productId !== 'string') return false;
  const { productId, size, quantity } = item;
  const inRange = (number, min, max) => Number.isInteger(number) && number >= min && number <= max;
  return /^[a-z0-9-]{1,60}$/.test(productId) && inRange(size, 30, 55) && inRange(quantity, 1, MAX_QUANTITY);
}