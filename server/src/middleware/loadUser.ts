import { RequestHandler } from "express";

import { getSessionUser } from "../modules/users/auth.service";
import { readCookie, SESSION_COOKIE } from "../utils/cookies";

export const loadUser: RequestHandler = (req, res, next) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);

    if (!token) {
        return next();
    }

    getSessionUser(token)
        .then((user) => {
            if (user) {
                req.user = { id: user.id, role: user.role };
            }

            next();
        })
        .catch(next);
};
