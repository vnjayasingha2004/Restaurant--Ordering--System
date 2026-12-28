
const {
    getCurrentMealPeriod,
    getOrderableMenuPeriods
} = require("../dist/modules/menu/mealSchedule");

describe("Sri Lankan meal schedule", () => {

    test("shows breakfast during breakfast hours", () => {
        const time = new Date("2026-12-07T02:30:00Z");

        expect(getCurrentMealPeriod(time)).toBe("breakfast");
    });

    test("shows lunch during lunch hours", () => {
        const time = new Date("2026-12-07T06:00:00Z");

        expect(getCurrentMealPeriod(time)).toBe("lunch");
    });

    test("shows dinner during dinner hours", () => {
        const time = new Date("2026-12-07T11:30:00Z");

        expect(getCurrentMealPeriod(time)).toBe("dinner");
    });

    test("returns no active meal between meal periods", () => {
        const time = new Date("2026-12-07T05:30:00Z");

        expect(getCurrentMealPeriod(time)).toBe(null);
    });

    test("returns only the current meal and all-day items", () => {
        const time = new Date("2026-12-07T06:00:00Z");

        expect(getOrderableMenuPeriods(time)).toEqual([
            "lunch",
            "all_day"
        ]);
    });

    test("still takes dinner orders late in the evening", () => {
        const time = new Date("2026-12-07T18:00:00Z");

        expect(getCurrentMealPeriod(time)).toBe("dinner");
        expect(getOrderableMenuPeriods(time)).toEqual([
            "dinner",
            "all_day"
        ]);
    });

    test("stops taking orders after midnight", () => {
        const time = new Date("2026-12-07T18:45:00Z");

        expect(getCurrentMealPeriod(time)).toBe(null);
        expect(getOrderableMenuPeriods(time)).toEqual([]);
    });

});
