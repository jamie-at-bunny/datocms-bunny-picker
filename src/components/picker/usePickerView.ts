import { useCallback, useState } from "react";

export type PickerView = "grid" | "list";

/** Every plugin shares the origin of the plugins CDN: the key starts with the plugin's name. */
const STORAGE_KEY = "bunny-net-datocms-plugin:picker-view";

function readView(): PickerView {
	try {
		return window.localStorage.getItem(STORAGE_KEY) === "list" ? "list" : "grid";
	} catch {
		return "grid";
	}
}

/** Grid or list, remembered per browser when storage is available. */
export function usePickerView(): [PickerView, (view: PickerView) => void] {
	const [view, setView] = useState<PickerView>(readView);
	const change = useCallback((next: PickerView) => {
		setView(next);
		try {
			window.localStorage.setItem(STORAGE_KEY, next);
		} catch {
			// Storage can be unavailable in a sandboxed frame: the choice just isn't remembered.
		}
	}, []);
	return [view, change];
}
