export const RESTAURANT_LOCATION = {
    lat: 6.9184,
    lng: 79.8545
};

export const DELIVERY_RADIUS_KM = 5;

export function distanceFromRestaurantKm(point: { lat: number; lng: number }) {
    const toRadians = (degrees: number) => degrees * Math.PI / 180;

    const latChange = toRadians(point.lat - RESTAURANT_LOCATION.lat);
    const lngChange = toRadians(point.lng - RESTAURANT_LOCATION.lng);

    const a =
        Math.sin(latChange / 2) ** 2 +
        Math.cos(toRadians(RESTAURANT_LOCATION.lat)) *
        Math.cos(toRadians(point.lat)) *
        Math.sin(lngChange / 2) ** 2;

    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isInsideDeliveryArea(point: { lat: number; lng: number }) {
    return distanceFromRestaurantKm(point) <= DELIVERY_RADIUS_KM;
}
