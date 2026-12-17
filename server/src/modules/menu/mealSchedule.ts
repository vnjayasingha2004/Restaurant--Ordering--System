
export const RESTAURANT_TIME_ZONE = "Asia/Colombo";

export type MealPeriod =
    | "breakfast"
    | "lunch"
    | "dinner";

export type MenuPeriod = MealPeriod | "all_day";

export const RESTAURANT_HOURS = {
    openMinute: 8 * 60,
    closeMinute: 24 * 60
};

export const MEAL_SCHEDULE: Record<
    MealPeriod,
    {
        startMinute: number;
        endMinute: number;
    }
> = {
    breakfast: {
        startMinute: 8 * 60,
        endMinute: 11 * 60
    },

    lunch: {
        startMinute: 11 * 60 + 30,
        endMinute: 15 * 60
    },

    dinner: {
        startMinute: 17 * 60,
        endMinute: 24 * 60
    }
};

const MEAL_PERIODS: MealPeriod[] = [
    "breakfast",
    "lunch",
    "dinner"
];

export function getSriLankanMinutes(
    date: Date = new Date()
): number {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: RESTAURANT_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);

    const hour = Number(
        parts.find(part => part.type === "hour")?.value
    );

    const minute = Number(
        parts.find(part => part.type === "minute")?.value
    );

    return hour * 60 + minute;
}

export function getCurrentMealPeriod(
    date: Date = new Date()
): MealPeriod | null {
    const currentMinutes = getSriLankanMinutes(date);

    for (const period of MEAL_PERIODS) {
        const schedule = MEAL_SCHEDULE[period];

        if (
            currentMinutes >= schedule.startMinute &&
            currentMinutes < schedule.endMinute
        ) {
            return period;
        }
    }

    return null;
}

export function getNextMealPeriod(
    date: Date = new Date()
): MealPeriod {
    const currentMinutes = getSriLankanMinutes(date);

    const nextPeriod = MEAL_PERIODS.find(period => {
        return MEAL_SCHEDULE[period].startMinute > currentMinutes;
    });

    return nextPeriod ?? "breakfast";
}

export function getOrderableMenuPeriods(
    date: Date = new Date()
): MenuPeriod[] {
    const currentMinutes = getSriLankanMinutes(date);

    const isRestaurantOpen =
        currentMinutes >= RESTAURANT_HOURS.openMinute &&
        currentMinutes < RESTAURANT_HOURS.closeMinute;

    if (!isRestaurantOpen) {
        return [];
    }

    const currentPeriod = getCurrentMealPeriod(date);

    if (!currentPeriod) {
        return ["all_day"];
    }

    return [currentPeriod, "all_day"];
}

// Backward-compatible name for existing service usage.
export function getMenuPeriodsForTime(
    date: Date = new Date()
): MenuPeriod[] {
    return getOrderableMenuPeriods(date);
}
