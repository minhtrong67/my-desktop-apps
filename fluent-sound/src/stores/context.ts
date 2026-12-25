import { createContext, useContext } from "solid-js";
import type { AppStore } from "./app";

export const AppContext = createContext<AppStore>();
export const useApp = () => useContext(AppContext);
