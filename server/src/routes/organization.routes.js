import exprees from "express";
import { createOrganization, getAllOrganizations, getOrganizationBySlug, updateOrganization, deleteOrganization } from "../controllers/organization.controller.js";
const orgRouter = exprees.Router();

orgRouter.get("/", getAllOrganizations);
orgRouter.post("/", createOrganization);
orgRouter.get("/:slug", getOrganizationBySlug);
orgRouter.patch("/:id", updateOrganization);
orgRouter.delete("/:id", deleteOrganization);

export default orgRouter;
