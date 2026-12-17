import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import {
    getActiveCategories,
    getAllCategories,
    createCategory,
    updateCategory,
    removeCategory
} from "./category.service";
import type {
    CreateCategoryBody,
    UpdateCategoryBody
} from "./category.validation";

import { ApiError } from "../../utils/ApiError";

function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => Promise<unknown>
): RequestHandler {
    return (req, res, next) => {
        void handler(req, res, next).catch(next);
    };
}

function getParam(req: Request, name: string): string {
    const value = req.params[name];

    if (typeof value !== "string" || value.length === 0) {
        throw new ApiError(400, `Invalid ${name}`);
    }

    return value;
}

export const getAll = asyncHandler(async (req, res) => {
    const categories = await getActiveCategories();

    res.status(200).json({
        success: true,
        message: "Categories retrieved successfully",
        data: categories
    });
});

export const getAllForStaff = asyncHandler(async (req, res) => {
    const categories = await getAllCategories();

    res.status(200).json({
        success: true,
        message: "Categories retrieved successfully",
        data: categories
    });
});

export const create = asyncHandler(async (req, res) => {
    const category = await createCategory(req.body as CreateCategoryBody);

    res.status(201).json({
        success: true,
        message: "Category created successfully",
        data: category
    });
});

export const update = asyncHandler(async (req, res) => {
    const category = await updateCategory(
        getParam(req, "id"),
        req.body as UpdateCategoryBody
    );

    res.status(200).json({
        success: true,
        message: "Category updated successfully",
        data: category
    });
});

export const remove = asyncHandler(async (req, res) => {
    await removeCategory(getParam(req, "id"));

    res.status(200).json({
        success: true,
        message: "Category removed successfully"
    });
});
