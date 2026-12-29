// Ownership: Member 1 (project owner) — UI/UX.
//
// Puts the address found under the map pin into the checkout form, without
// touching anything the guest typed. What we filled in ourselves may change
// again when the pin moves.
type Address = { addressLine1: string; city: string };
type Found = { street: string; area: string };

const roadName = (street: string) => street.replace(/^[\d/\\-]+[a-z]?\s+/i, "").trim().toLowerCase();

/** Does the address name the street under the pin? The house number doesn't matter. */
export function isOnStreet(address: string, street: string): boolean {
  return address.toLowerCase().includes(roadName(street));
}

export function fillAddress(typed: Address, lastFill: Address, found: Found): Address {
  const pick = (now: string, before: string, next: string) => (next && (!now.trim() || now === before) ? next : now);
  return {
    addressLine1: pick(typed.addressLine1, lastFill.addressLine1, found.street),
    city: pick(typed.city, lastFill.city, found.area),
  };
}
