import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { getMenu, getMenuItemById } from "./menu.service";
import {
    getAllMenuItems,
    createMenuItem,
    updateMenuItem,
    setMenuItemAvailability,
    removeMenuItem
} from "./menuManagement.service";
import type {
    CreateMenuItemBody,
    UpdateMenuItemBody
} from "./menu.validation";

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

function getQuery(req: Request, name: string): string | undefined {
    const value = req.query[name];

    if (value === undefined) {
        return undefined;
    }

    if (typeof value !== "string") {
        throw new ApiError(400, `Invalid ${name}`);
    }

    return value;
}

export const getAll = asyncHandler(async (req, res) => {
    const featured = getQuery(req, "featured");

    const menu = await getMenu({
        period: getQuery(req, "period"),
        search: getQuery(req, "search"),
        category: getQuery(req, "category"),
        featured: featured === undefined ? undefined : featured === "true",
        guestId: req.header("x-guest-id")
    });

    res.status(200).json({
        success: true,
        message: "Menu retrieved successfully",
        data: menu
    });
});

export const getOne = asyncHandler(async (req, res) => {
    const item = await getMenuItemById(
        getParam(req, "itemId"),
        req.header("x-guest-id")
    );

    res.status(200).json({
        success: true,
        message: "Menu item retrieved successfully",
        data: item
    });
});

export const getAllForStaff = asyncHandler(async (req, res) => {
    const items = await getAllMenuItems();

    res.status(200).json({
        success: true,
        message: "Menu items retrieved successfully",
        data: items
    });
});

export const create = asyncHandler(async (req, res) => {
    const item = await createMenuItem(req.body as CreateMenuItemBody);

    res.status(201).json({
        success: true,
        message: "Menu item created successfully",
        data: item
    });
});

export const update = asyncHandler(async (req, res) => {
    const item = await updateMenuItem(
        getParam(req, "itemId"),
        req.body as UpdateMenuItemBody
    );

    res.status(200).json({
        success: true,
        message: "Menu item updated successfully",
        data: item
    });
});

export const changeAvailability = asyncHandler(async (req, res) => {
    const item = await setMenuItemAvailability(
        getParam(req, "itemId"),
        req.body.isAvailable
    );

    res.status(200).json({
        success: true,
        message: "Menu item availability updated",
        data: item
    });
});

export const remove = asyncHandler(async (req, res) => {
    await removeMenuItem(getParam(req, "itemId"));

    res.status(200).json({
        success: true,
        message: "Menu item removed successfully"
    });
});
