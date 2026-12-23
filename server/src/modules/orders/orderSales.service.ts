import { ApiError } from "../../utils/ApiError";
import { Order, PLACED_ORDERS } from "./order.model";
import { RESTAURANT_TIME_ZONE } from "../menu/mealSchedule";

const COMPLETED = ["delivered", "collected", "served"];
const STOPPED = ["rejected", "cancelled"];
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 92;

type Group = { _id: string; orders: number; sales: number };

type DishGroup = { _id: string; quantity: number; sales: number };

function startOfDay(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new ApiError(400, "Dates must look like 2026-12-31");
    }

    const start = new Date(`${date}T00:00:00+05:30`);

    if (Number.isNaN(start.getTime())) {
        throw new ApiError(400, "Invalid date");
    }

    return start;
}

function dayName(date: Date) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: RESTAURANT_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(date);
}

function toTotals(groups: Group[]) {
    return groups.map(({ _id, orders, sales }) => ({
        name: _id,
        orders,
        sales
    }));
}

export async function getSalesSummary(from: string, to: string) {
    const start = startOfDay(from);
    const end = new Date(startOfDay(to).getTime() + DAY_MS);
    const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);

    if (days < 1) {
        throw new ApiError(400, "The first date must be before the last date");
    }

    if (days > MAX_DAYS) {
        throw new ApiError(400, `Choose ${MAX_DAYS} days or fewer`);
    }

    const totals = {
        orders: { $sum: 1 },
        sales: { $sum: "$totalAmount" }
    };

    const paid = {
        $sum: {
            $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                "$totalAmount",
                0
            ]
        }
    };

    const [[result], stoppedOrders] = await Promise.all([
        Order.aggregate([
            {
                $match: {
                    status: { $in: COMPLETED },
                    completedAt: { $gte: start, $lt: end }
                }
            },
            {
                $facet: {
                    byDay: [
                        {
                            $group: {
                                _id: {
                                    $dateToString: {
                                        date: "$completedAt",
                                        format: "%Y-%m-%d",
                                        timezone: RESTAURANT_TIME_ZONE
                                    }
                                },
                                ...totals
                            }
                        }
                    ],
                    received: [
                        { $group: { _id: null, amount: paid } }
                    ],
                    byType: [
                        { $group: { _id: "$orderType", ...totals } },
                        { $sort: { sales: -1 } }
                    ],
                    byPayment: [
                        { $group: { _id: "$paymentMethod", ...totals } },
                        { $sort: { sales: -1 } }
                    ],
                    topDishes: [
                        { $unwind: "$items" },
                        {
                            $group: {
                                _id: "$items.name",
                                quantity: { $sum: "$items.quantity" },
                                sales: { $sum: "$items.lineTotal" }
                            }
                        },
                        { $sort: { quantity: -1, _id: 1 } },
                        { $limit: 5 }
                    ]
                }
            }
        ]),

        Order.countDocuments({
            ...PLACED_ORDERS,
            status: { $in: STOPPED },
            createdAt: { $gte: start, $lt: end }
        })
    ]);

    const byDay = result.byDay as Group[];
    const totalSales = byDay.reduce((sum, day) => sum + day.sales, 0);
    const orderCount = byDay.reduce((sum, day) => sum + day.orders, 0);

    return {
        from,
        to,
        totalSales,
        moneyReceived: (result.received[0]?.amount ?? 0) as number,
        orderCount,
        averageOrder: orderCount ? Math.round(totalSales / orderCount) : 0,
        stoppedOrders,
        byDay: Array.from({ length: days }, (_, index) => {
            const date = dayName(new Date(start.getTime() + index * DAY_MS));
            const day = byDay.find(group => group._id === date);

            return {
                date,
                orders: day?.orders ?? 0,
                sales: day?.sales ?? 0
            };
        }),
        byType: toTotals(result.byType),
        byPayment: toTotals(result.byPayment),
        topDishes: (result.topDishes as DishGroup[]).map(dish => ({
            name: dish._id,
            quantity: dish.quantity,
            sales: dish.sales
        }))
    };
}
