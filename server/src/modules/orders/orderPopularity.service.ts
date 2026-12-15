
import { Order } from "./order.model";
import { RESTAURANT_TIME_ZONE } from "../menu/mealSchedule";

type BestSellerResult = {
    _id: string;
    name: string;
    quantitySold: number;
    orderCount: number;
};

function getSriLankanWeekRange(now: Date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: RESTAURANT_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(now);

    const year = Number(
        parts.find(part => part.type === "year")?.value
    );

    const month = Number(
        parts.find(part => part.type === "month")?.value
    );

    const day = Number(
        parts.find(part => part.type === "day")?.value
    );

    // Find Monday of the current Sri Lankan week.
    const localDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    const weekday = localDate.getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;

    const monday = new Date(
        Date.UTC(year, month - 1, day - daysSinceMonday)
    );

    // Sri Lanka uses UTC+5:30.
    const sriLankaOffset = 330 * 60 * 1000;

    const startAt = new Date(
        monday.getTime() - sriLankaOffset
    );

    const endAt = new Date(
        startAt.getTime() + 7 * 24 * 60 * 60 * 1000
    );

    return {
        startAt,
        endAt
    };
}

export async function getWeeklyBestSellers(
    now: Date = new Date(),
    limit: number = 10
) {
    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        throw new Error("Invalid bestseller limit");
    }

    const { startAt, endAt } =
        getSriLankanWeekRange(now);

    const results = await Order.aggregate<BestSellerResult>([
        {
            $match: {
                status: {
                    $in: [
                        "delivered",
                        "collected",
                        "served"
                    ]
                },

                completedAt: {
                    $gte: startAt,
                    $lt: endAt
                }
            }
        },

        {
            $unwind: "$items"
        },

        // Combine duplicate food lines within each order.
        {
            $group: {
                _id: {
                    menuItemId: "$items.menuItemId",
                    orderId: "$_id"
                },

                name: {
                    $first: "$items.name"
                },

                quantity: {
                    $sum: "$items.quantity"
                }
            }
        },

        // Calculate total quantities and order count.
        {
            $group: {
                _id: "$_id.menuItemId",

                name: {
                    $first: "$name"
                },

                quantitySold: {
                    $sum: "$quantity"
                },

                orderCount: {
                    $sum: 1
                }
            }
        },

        {
            $sort: {
                quantitySold: -1,
                orderCount: -1,
                name: 1
            }
        },

        {
            $limit: limit
        }
    ]);

    return {
        timezone: RESTAURANT_TIME_ZONE,

        period: {
            startsAt: startAt,
            endsAt: endAt
        },

        bestSellers: results.map((item, index) => ({
            rank: index + 1,
            menuItemId: item._id,
            name: item.name,
            quantitySold: item.quantitySold,
            orderCount: item.orderCount
        }))
    };
}
