
import { ApiError } from "../../utils/ApiError";
import { Order } from "./order.model";

type PersonalizedItem = {
    _id: string;
    name: string;
    orderCount: number;
    quantityOrdered: number;
};

const COMPLETED_STATUSES = [
    "delivered",
    "collected",
    "served"
];

const MINIMUM_ORDER_COUNT = 2;
const PERSONALIZED_ITEM_LIMIT = 3;

const GUEST_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getMostOrderedByGuest(
    guestId: string
) {
    const normalizedGuestId = guestId?.trim();

    if (
        !normalizedGuestId ||
        !GUEST_ID_PATTERN.test(normalizedGuestId)
    ) {
        throw new ApiError(400, "Invalid guest ID");
    }

    const results = await Order.aggregate<PersonalizedItem>([
        {
            $match: {
                guestId: normalizedGuestId,

                status: {
                    $in: COMPLETED_STATUSES
                },

                completedAt: {
                    $type: "date"
                }
            }
        },

        {
            $unwind: "$items"
        },

        // Count each food item once per completed order.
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

        // Calculate how frequently each food was ordered.
        {
            $group: {
                _id: "$_id.menuItemId",

                name: {
                    $first: "$name"
                },

                orderCount: {
                    $sum: 1
                },

                quantityOrdered: {
                    $sum: "$quantity"
                }
            }
        },

        // Avoid recommending something ordered only once.
        {
            $match: {
                orderCount: {
                    $gte: MINIMUM_ORDER_COUNT
                }
            }
        },

        {
            $sort: {
                orderCount: -1,
                quantityOrdered: -1,
                name: 1
            }
        },

        {
            $limit: PERSONALIZED_ITEM_LIMIT
        }
    ]);

    return {
        items: results.map((item, index) => ({
            rank: index + 1,
            menuItemId: item._id,
            name: item.name,
            orderCount: item.orderCount,
            quantityOrdered: item.quantityOrdered,
            isMostOrderedByYou: true
        }))
    };
}
