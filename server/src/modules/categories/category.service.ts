import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { Category } from "./category.model";
import { MenuItem } from "../menu/menu.model";
import type {
    CreateCategoryBody,
    UpdateCategoryBody
} from "./category.validation";

function makeSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

async function makeUniqueSlug(name: string): Promise<string> {
    const base = makeSlug(name) || "category";
    let slug = base;
    let count = 2;

    while (await Category.exists({ slug })) {
        slug = `${base}-${count}`;
        count++;
    }

    return slug;
}

function checkId(categoryId: string) {
    if (!mongoose.isValidObjectId(categoryId)) {
        throw new ApiError(400, "Invalid category ID");
    }
}

export async function getActiveCategories() {
    return Category.find({ isActive: true })
        .select("name slug description imageUrl sortOrder")
        .sort({
            sortOrder: 1,
            name: 1
        })
        .lean();
}

export async function getAllCategories() {
    return Category.find()
        .sort({
            sortOrder: 1,
            name: 1
        })
        .lean();
}

export async function createCategory(input: CreateCategoryBody) {
    const slug = await makeUniqueSlug(input.name);

    return Category.create({
        ...input,
        slug
    });
}

export async function updateCategory(
    categoryId: string,
    input: UpdateCategoryBody
) {
    checkId(categoryId);

    const category = await Category.findByIdAndUpdate(
        categoryId,
        { $set: input },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    return category;
}

export async function removeCategory(categoryId: string) {
    checkId(categoryId);

    const itemCount = await MenuItem.countDocuments({
        categoryId,
        isActive: true
    });

    if (itemCount > 0) {
        throw new ApiError(
            409,
            "Move or remove the dishes in this category first"
        );
    }

    const category = await Category.findByIdAndUpdate(
        categoryId,
        { $set: { isActive: false } },
        { returnDocument: "after" }
    );

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    return category;
}
