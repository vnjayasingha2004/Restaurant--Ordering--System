import { ApiError } from "../../utils/ApiError";
import { Category } from "../categories/category.model";
import { MenuItem } from "./menu.model";
import { notifyMenuChanged } from "../../sockets/socket";
import type {
    CreateMenuItemBody,
    UpdateMenuItemBody
} from "./menu.validation";

function makeSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

async function makeItemId(name: string): Promise<string> {
    const base = makeSlug(name) || "item";
    let itemId = base;
    let count = 2;

    while (await MenuItem.exists({ itemId })) {
        itemId = `${base}-${count}`;
        count++;
    }

    return itemId;
}

async function checkCategory(categoryId: string) {
    const category = await Category.exists({
        _id: categoryId,
        isActive: true
    });

    if (!category) {
        throw new ApiError(400, "Category not found");
    }
}

export async function getAllMenuItems() {
    return MenuItem.find()
        .populate("categoryId", "name slug")
        .sort({
            sortOrder: 1,
            name: 1
        })
        .lean();
}

export async function createMenuItem(input: CreateMenuItemBody) {
    await checkCategory(input.categoryId);

    const itemId = await makeItemId(input.name);

    const item = await MenuItem.create({
        ...input,
        itemId
    });

    notifyMenuChanged(item.itemId);

    return item;
}

export async function updateMenuItem(
    itemId: string,
    input: UpdateMenuItemBody
) {
    if (input.categoryId) {
        await checkCategory(input.categoryId);
    }

    const item = await MenuItem.findOneAndUpdate(
        { itemId, isActive: true },
        { $set: input },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!item) {
        throw new ApiError(404, "Menu item not found");
    }

    notifyMenuChanged(item.itemId);

    return item;
}

export async function setMenuItemAvailability(
    itemId: string,
    isAvailable: boolean
) {
    const item = await MenuItem.findOneAndUpdate(
        { itemId, isActive: true },
        { $set: { isAvailable } },
        { returnDocument: "after" }
    );

    if (!item) {
        throw new ApiError(404, "Menu item not found");
    }

    notifyMenuChanged(item.itemId);

    return item;
}

export async function removeMenuItem(itemId: string) {
    const item = await MenuItem.findOneAndUpdate(
        { itemId, isActive: true },
        { $set: { isActive: false, isAvailable: false } },
        { returnDocument: "after" }
    );

    if (!item) {
        throw new ApiError(404, "Menu item not found");
    }

    notifyMenuChanged(item.itemId);

    return item;
}
