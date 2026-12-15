
import { Category } from "../categories/category.model";
import { MenuItem } from "./menu.model";
import { CATEGORIES, ITEMS } from "./menuCatalog";

export async function seedMenuCatalog() {
    const categoryOperations = CATEGORIES.map(
        (category, index) => ({
            updateOne: {
                filter: {
                    slug: category.id
                },

                update: {
                    $setOnInsert: {
                        name: category.name,
                        slug: category.id,
                        description: "",
                        imageUrl: "",
                        sortOrder: index,
                        isActive: true
                    }
                },

                upsert: true
            }
        })
    );

    await Category.bulkWrite(categoryOperations);

    const categoryDocuments = await Category.find({
        slug: {
            $in: CATEGORIES.map(category => category.id)
        }
    })
        .select("_id slug")
        .lean();

    const categoryIds = new Map<string, unknown>();

    for (const category of categoryDocuments) {
        categoryIds.set(category.slug, category._id);
    }

    const menuOperations = ITEMS.map((item, index) => {
        const categoryId = categoryIds.get(item.categoryId);

        if (!categoryId) {
            throw new Error(
                `Category not found for menu item: ${item.id}`
            );
        }

        const dietaryTags: string[] = [];

        if (item.isVegetarian) {
            dietaryTags.push("vegetarian");
        }

        if (item.isVegan) {
            dietaryTags.push("vegan");
        }

        return {
            updateOne: {
                filter: {
                    itemId: item.id
                },

                update: {
                    $setOnInsert: {
                        itemId: item.id,
                        name: item.name,
                        description: item.description,
                        categoryId,
                        price: item.price,
                        imageUrl: item.imageUrl,
                        mealPeriod: item.mealPeriod,
                        spiceLevel: item.spiceLevel,
                        dietaryTags,
                        allergens: item.allergens,
                        preparationTimeMinutes:
                            item.preparationMinutes,
                        optionGroups: item.optionGroups,
                        isFeatured: item.isFeatured,
                        isAvailable: !item.isSoldOut,
                        isActive: true,
                        sortOrder: index
                    }
                },

                upsert: true
            }
        };
    });

    const result = await MenuItem.bulkWrite(menuOperations);

    return {
        categoriesProcessed: CATEGORIES.length,
        menuItemsProcessed: ITEMS.length,
        menuItemsInserted: result.upsertedCount
    };
}
