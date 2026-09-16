import { Router } from "express";
import {
  getCoordinates,
  getAutoCompleteSuggestions,
  getDistanceTime
} from "../controllers/map.controller.js";

const mapRouter = Router();

mapRouter.post("/get-coordinates", getCoordinates);
mapRouter.post("/get-suggestions", getAutoCompleteSuggestions);
mapRouter.post("/get-distance-time", getDistanceTime);

export default mapRouter;
