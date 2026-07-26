import express from "express";
import {
    createStore,
    deleteStore,
    getAllStores,
    getStoreById,
    updateStore,
} from "../controllers/store.controller.js";

const storeRouter = express.Router();

storeRouter.get("/", getAllStores);
storeRouter.post("/", createStore);
storeRouter.get("/:id", getStoreById);
storeRouter.patch("/:id", updateStore);
storeRouter.delete("/:id", deleteStore);

export default storeRouter;
