require("dotenv").config();

const mongoose = require("mongoose");

const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");
const { getMenu } = require("../dist/modules/menu/menu.service");

const {
    createMenuItem,
    updateMenuItem,
    setMenuItemAvailability,
    removeMenuItem
} = require("../dist/modules/menu/menuManagement.service");

jest.setTimeout(30000);

const createdCategoryIds = [];

async function createTestCategory() {
    const category = await Category.create({
        name: "Test Category",
        slug: `test-category-${new mongoose.Types.ObjectId()}`
    });

    createdCategoryIds.push(category._id);

    return category;
}

function createItemInput(categoryId, name = "Test Kottu") {
    return {
        name,
        description: "Chopped roti with vegetables",
        categoryId: categoryId.toString(),
        price: 1250,
        mealPeriod: "all_day"
    };
}

describe("Menu Integration Tests", () => {

    beforeAll(async () => {
        const uri = process.env.MONGODB_TEST_URI;

        if (!uri) {
            throw new Error("MONGODB_TEST_URI is missing");
        }

        const databaseName = new URL(uri).pathname
            .replace(/^\/+/, "")
            .split("/")[0];

        if (databaseName !== "restaurant_ordering_test") {
            throw new Error(
                "Tests can only run against restaurant_ordering_test"
            );
        }

        await mongoose.connect(uri);

        await Promise.all([
            Category.init(),
            MenuItem.init()
        ]);
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await MenuItem.deleteMany({
                categoryId: {
                    $in: createdCategoryIds
                }
            });

            await Category.deleteMany({
                _id: {
                    $in: createdCategoryIds
                }
            });

            await mongoose.disconnect();
        }
    });

    test("creates a menu item with an ID made from its name", async () => {
        const category = await createTestCategory();

        const item = await createMenuItem(
            createItemInput(category._id, "Egg Hoppers")
        );

        expect(item.itemId).toMatch(/^egg-hoppers/);
        expect(item.price).toBe(1250);
        expect(item.isAvailable).toBe(true);
    });

    test("gives a new ID when the name is already used", async () => {
        const category = await createTestCategory();

        const first = await createMenuItem(
            createItemInput(category._id, "Same Name Curry")
        );

        const second = await createMenuItem(
            createItemInput(category._id, "Same Name Curry")
        );

        expect(second.itemId).not.toBe(first.itemId);
    });

    test("rejects a menu item with an unknown category", async () => {
        await expect(
            createMenuItem(
                createItemInput(new mongoose.Types.ObjectId())
            )
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("updates a menu item", async () => {
        const category = await createTestCategory();
        const item = await createMenuItem(createItemInput(category._id));

        const updated = await updateMenuItem(item.itemId, {
            price: 1500,
            spiceLevel: "hot"
        });

        expect(updated.price).toBe(1500);
        expect(updated.spiceLevel).toBe("hot");
    });

    test("marks a menu item as sold out", async () => {
        const category = await createTestCategory();
        const item = await createMenuItem(createItemInput(category._id));

        const updated = await setMenuItemAvailability(item.itemId, false);

        expect(updated.isAvailable).toBe(false);
    });

    test("removed items no longer show on the menu", async () => {
        const category = await createTestCategory();
        const item = await createMenuItem(createItemInput(category._id));

        const menu = await getMenu({
            period: "lunch",
            category: category.slug
        });

        expect(menu.categories[0].items.map(i => i.id)).toContain(item.itemId);

        await removeMenuItem(item.itemId);

        await expect(
            getMenu({
                period: "lunch",
                category: category.slug
            })
        ).resolves.toMatchObject({
            categories: []
        });
    });

    test("returns 404 when updating a removed item", async () => {
        const category = await createTestCategory();
        const item = await createMenuItem(createItemInput(category._id));

        await removeMenuItem(item.itemId);

        await expect(
            updateMenuItem(item.itemId, { price: 900 })
        ).rejects.toMatchObject({
            statusCode: 404
        });
    });

});
