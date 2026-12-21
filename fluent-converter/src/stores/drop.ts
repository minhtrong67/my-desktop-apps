import { createSignal } from "solid-js";
export const [dragging, setDragging] = createSignal(false);
export const overviewDropState = (over: boolean) => setDragging(over);
