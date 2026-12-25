import { call } from "./ipc";
import type { RouteRequest, RouteResult, RoutingCapability, SavedRoute } from "../types";

export const routingService = {
  capability: () => call<RoutingCapability>("get_routing_capability"),
  route: (request: RouteRequest) => call<RouteResult>("route_application", { request }),
  resetAll: () => call<void>("reset_all_routing"),
  saveRoutes: (routes: SavedRoute[]) => call<void>("save_routing_preferences", { routes }),
  clearSaved: () => call<void>("clear_saved_routes"),
};
