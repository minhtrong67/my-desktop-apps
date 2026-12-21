import { createContext, useContext } from "react";

/** True while the page or tab holding this component is on screen. Kept-alive views use it to refresh. */
export const PageActive = createContext(true);
export const usePageActive = () => useContext(PageActive);
