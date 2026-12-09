// Business details printed on documents and shown on the public website.
// Placeholders are marked; confirm them with the owner. Env vars override for deployment.
export const BUSINESS = {
  name: 'Acacia Tents & Events',
  tagline: 'Your event is our responsibility.',
  location: 'Near Garissa Library, Garissa, Kenya',
  phones: ['0720 500 057', '0726 268 492'],
  whatsapp: process.env.BUSINESS_WHATSAPP || '254720500057',
  tiktok: 'https://www.tiktok.com/@acacia.tents.events',
  facebook: 'https://www.facebook.com/p/Acacia-Tent-100076238256855/',
  // PLACEHOLDER until the owner gives the real Paybill / Till.
  mpesa: process.env.BUSINESS_MPESA || 'M-Pesa Paybill/Till: to be confirmed. Pay to 0720 500 057 until then.',
  publicUrl: process.env.PUBLIC_URL || 'https://acacia-tents.onrender.com',
  // PLACEHOLDER terms from the spec.
  terms: [
    'A 50% deposit confirms the booking. Items are held for 3 days after you accept this quote; unpaid holds are released.',
    'The balance is due before setup on the event day.',
    'Prices include setup and take-down within Garissa town. Transport outside town is charged per km.',
    'Damaged or missing items are charged at replacement cost.',
    'Cancellations less than 7 days before the event lose the deposit.'
  ]
};
