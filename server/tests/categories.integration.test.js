require("dotenv").config();

const mongoose = require("mongoose");

const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");

const {
    getActiveCategories,
    createCategory,
    updateCategory,
    removeCategory
} = require("../dist/modules/categories/category.service");

jest.setTimeout(30000);

const createdCategoryIds = [];

async function addCategory(name) {
    const category = await createCategory({ name });

    createdCategoryIds.push(category._id);

    return category;
}

describe("Category Integration Tests", () => {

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

    test("creates a category with a slug from its name", async () => {
        const category = await addCategory("Rice and Curry Test");

        expect(category.slug).toMatch(/^rice-and-curry-test/);
        expect(category.isActive).toBe(true);
    });

    test("gives a new slug when the name is already used", async () => {
        const first = await addCategory("Short Eats Test");
        const second = await addCategory("Short Eats Test");

        expect(second.slug).not.toBe(first.slug);
    });

    test("updates a category", async () => {
        const category = await addCategory("Desserts Test");

        const updated = await updateCategory(category._id.toString(), {
            description: "Watalappan and curd",
            sortOrder: 5
        });

        expect(updated.description).toBe("Watalappan and curd");
        expect(updated.sortOrder).toBe(5);
    });

    test("hidden categories are left out of the public list", async () => {
        const category = await addCategory("Hidden Test");

        await updateCategory(category._id.toString(), { isActive: false });

        const categories = await getActiveCategories();

        expect(categories.map(c => c.slug)).not.toContain(category.slug);
    });

    test("will not remove a category that still has dishes", async () => {
        const category = await addCategory("Kottu Test");

        await MenuItem.create({
            itemId: `test-kottu-${new mongoose.Types.ObjectId()}`,
            name: "Chicken kottu",
            categoryId: category._id,
            price: 1400,
            mealPeriod: "dinner"
        });

        await expect(
            removeCategory(category._id.toString())
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("removes an empty category", async () => {
        const category = await addCategory("Empty Test");

        const removed = await removeCategory(category._id.toString());

        expect(removed.isActive).toBe(false);
    });

    test("rejects an invalid category ID", async () => {
        await expect(
            updateCategory("not-an-id", { sortOrder: 1 })
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

});
