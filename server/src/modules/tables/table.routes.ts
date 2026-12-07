import { Router } from "express";
import { finishCleaning } from "./table.controller";
import { requireRole } from "../../middleware/requireRole";

const router = Router();

router.patch(
    "/:id/finish-cleaning",
    requireRole("staff", "admin"),
    finishCleaning
);

export default router;