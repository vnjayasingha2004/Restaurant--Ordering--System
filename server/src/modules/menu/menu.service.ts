
import { ApiError } from "../../utils/ApiError";
import { Category } from "../categories/category.model";
import { MenuItem as MenuItemModel } from "./menu.model";

import { getWeeklyBestSellers } from "../orders/orderPopularity.service";
import { getMostOrderedByGuest } from "../orders/orderPersonalization.service";

import {
    getCurrentMealPeriod,
    getNextMealPeriod,
    getOrderableMenuPeriods,
    RESTAURANT_TIME_ZONE,
    type MealPeriod
} from "./mealSchedule";

import type {
    MenuItem as PublicMenuItem,
    MenuCategory,
    MenuOptionGroup
} from "./menuCatalog";

type MenuItemWithPopularity = PublicMenuItem & {
    isBestSellerThisWeek: boolean;
    bestSellerRank: number | null;
    isMostOrderedByYou: boolean;
    mostOrderedByYouRank: number | null;
    isHouseFavorite: boolean;
};

type MenuCategoryResponse = MenuCategory & {
    items: MenuItemWithPopularity[];
};

type MenuResponse = {
    timezone: "Asia/Colombo";
    activePeriod: MealPeriod | null;
    nextPeriod: MealPeriod | null;
    period: MealPeriod;
    categories: MenuCategoryResponse[];
};

type GetMenuOptions = {
    period?: string;
    search?: string;
    category?: string;
    featured?: boolean;
    guestId?: string;
    now?: Date;
};

type StoredCategory = {
    _id: unknown;
    slug: string;
    name: string;
    sortOrder: number;
};

type StoredMenuItem = {
    itemId: string;
    name: string;
    description?: string;
    categoryId: unknown;
    price: number;
    imageUrl?: string;
    mealPeriod: PublicMenuItem["mealPeriod"];
    spiceLevel: PublicMenuItem["spiceLevel"];
    dietaryTags?: string[];
    allergens?: string[];
    preparationTimeMinutes?: number;
    optionGroups?: MenuOptionGroup[];
    isFeatured?: boolean;
    isHouseFavorite?: boolean;
    isAvailable?: boolean;
    sortOrder?: number;
};

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getBestSellerRanks(
    now: Date
): Promise<Map<string, number>> {
    const result = await getWeeklyBestSellers(now, 10);

    const ranks = new Map<string, number>();

    for (const item of result.bestSellers) {
        ranks.set(item.menuItemId, item.rank);
    }

    return ranks;
}

async function getPersonalizedRanks(
    guestId?: string
): Promise<Map<string, number>> {
    const ranks = new Map<string, number>();

    if (!guestId) {
        return ranks;
    }

    const result = await getMostOrderedByGuest(guestId);

    for (const item of result.items) {
        ranks.set(item.menuItemId, item.rank);
    }

    return ranks;
}

function mapMenuItem(
    item: StoredMenuItem,
    bestSellerRanks: Map<string, number>,
    personalizedRanks: Map<string, number>
): MenuItemWithPopularity {
    const dietaryTags = new Set(item.dietaryTags ?? []);

    const bestSellerRank =
        bestSellerRanks.get(item.itemId) ?? null;

    const personalRank =
        personalizedRanks.get(item.itemId) ?? null;

    return {
        id: item.itemId,
        name: item.name,
        description: item.description ?? "",
        price: item.price,
        imageUrl: item.imageUrl ?? "",
        spiceLevel: item.spiceLevel,

        isVegetarian:
            dietaryTags.has("vegetarian") ||
            dietaryTags.has("vegan"),

        isVegan: dietaryTags.has("vegan"),

        allergens: item.allergens ?? [],

        preparationMinutes:
            item.preparationTimeMinutes ?? 15,

        isSoldOut: item.isAvailable === false,

        isFeatured: item.isFeatured === true,

        isHouseFavorite: item.isHouseFavorite === true,

        isBestSellerThisWeek: bestSellerRank !== null,

        bestSellerRank,

        isMostOrderedByYou: personalRank !== null,

        mostOrderedByYouRank: personalRank,

        optionGroups: (item.optionGroups ?? []).map(group => ({
            id: group.id,
            name: group.name,
            minSelect: group.minSelect,
            maxSelect: group.maxSelect,
            options: group.options.map(option => ({
                id: option.id,
                name: option.name,
                priceDelta: option.priceDelta,
                isAvailable: option.isAvailable
            }))
        })),

        mealPeriod: item.mealPeriod
    };
}

export async function getMenu(
    options: GetMenuOptions = {}
): Promise<MenuResponse> {
    const now = options.now ?? new Date();

    const activePeriod = getCurrentMealPeriod(now);

    const nextPeriod = activePeriod
        ? null
        : getNextMealPeriod(now);

    const requestedPeriod = options.period?.trim();

    const validPeriods: MealPeriod[] = [
        "breakfast",
        "lunch",
        "dinner"
    ];

    if (
        requestedPeriod &&
        !validPeriods.includes(requestedPeriod as MealPeriod)
    ) {
        throw new ApiError(400, "Invalid meal period");
    }

    const period =
        (requestedPeriod as MealPeriod | undefined) ??
        activePeriod ??
        nextPeriod ??
        "breakfast";

    const search = options.search?.trim();
    const categorySlug = options.category?.trim();

    if (search && search.length > 100) {
        throw new ApiError(400, "Search query is too long");
    }

    const categoryFilter = {
        isActive: true,
        ...(categorySlug ? { slug: categorySlug } : {})
    };

    const categories = await Category.find(categoryFilter)
        .select("slug name sortOrder")
        .sort({
            sortOrder: 1,
            name: 1
        })
        .lean() as unknown as StoredCategory[];

    if (categorySlug && categories.length === 0) {
        throw new ApiError(404, "Category not found");
    }

    const searchRegex = search
        ? new RegExp(escapeRegex(search), "i")
        : undefined;

    const itemFilter = {
        isActive: true,

        categoryId: {
            $in: categories.map(category => category._id)
        },

        mealPeriod: {
            $in: [period, "all_day"]
        },

        ...(options.featured !== undefined
            ? { isFeatured: options.featured }
            : {}),

        ...(searchRegex
            ? {
                $or: [
                    { name: searchRegex },
                    { description: searchRegex }
                ]
            }
            : {})
    };

    const menuItems = await MenuItemModel.find(itemFilter)
        .sort({
            sortOrder: 1,
            name: 1
        })
        .lean() as unknown as StoredMenuItem[];

    // Calculate weekly and personalized popularity.
    const [
        bestSellerRanks,
        personalizedRanks
    ] = await Promise.all([
        getBestSellerRanks(now),
        getPersonalizedRanks(options.guestId)
    ]);

    const itemsByCategory =
        new Map<string, MenuItemWithPopularity[]>();

    for (const category of categories) {
        itemsByCategory.set(String(category._id), []);
    }

    for (const item of menuItems) {
        const categoryItems = itemsByCategory.get(
            String(item.categoryId)
        );

        if (categoryItems) {
            categoryItems.push(
                mapMenuItem(
                    item,
                    bestSellerRanks,
                    personalizedRanks
                )
            );
        }
    }

    const menuCategories = categories
        .map(category => ({
            id: category.slug,
            name: category.name,
            items: itemsByCategory.get(String(category._id)) ?? []
        }))
        .filter(category => category.items.length > 0);

    return {
        timezone: RESTAURANT_TIME_ZONE,
        activePeriod,
        nextPeriod,
        period,
        categories: menuCategories
    };
}

export async function getMenuItemById(
    itemId: string,
    guestId?: string
): Promise<MenuItemWithPopularity> {
    const item = await MenuItemModel.findOne({
        itemId: itemId.trim(),
        isActive: true
    }).lean() as unknown as StoredMenuItem | null;

    if (!item) {
        throw new ApiError(404, "Menu item not found");
    }

    const categoryExists = await Category.exists({
        _id: item.categoryId,
        isActive: true
    });

    if (!categoryExists) {
        throw new ApiError(404, "Menu item not found");
    }

    const [
        bestSellerRanks,
        personalizedRanks
    ] = await Promise.all([
        getBestSellerRanks(new Date()),
        getPersonalizedRanks(guestId)
    ]);

    return mapMenuItem(
        item,
        bestSellerRanks,
        personalizedRanks
    );
}

export async function isMenuItemOrderable(
    itemId: string,
    date: Date = new Date()
): Promise<boolean> {
    const orderablePeriods = getOrderableMenuPeriods(date);

    if (orderablePeriods.length === 0) {
        return false;
    }

    const item = await MenuItemModel.findOne({
        itemId: itemId.trim(),
        isActive: true,
        isAvailable: true,
        mealPeriod: {
            $in: orderablePeriods
        }
    })
        .select("categoryId")
        .lean() as { categoryId: unknown } | null;

    if (!item) {
        return false;
    }

    const categoryExists = await Category.exists({
        _id: item.categoryId,
        isActive: true
    });

    return Boolean(categoryExists);
}
