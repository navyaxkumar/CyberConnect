import { Router } from "express";
import { search } from "../controllers/searchController.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { searchRules } from "../validators/communityValidator.js";

const router = Router();
router.get("/", searchRules, validateRequest, search);
export default router;
