import { useState } from "react";
import type { BunnyAsset } from "../../types";

export type Selection = {
	assets: BunnyAsset[];
	isSelected: (path: string) => boolean;
	toggle: (asset: BunnyAsset) => void;
	remove: (path: string) => void;
	clear: () => void;
	/** The selection differs from the field's value. */
	changed: boolean;
};

function samePaths(a: BunnyAsset[], b: BunnyAsset[]): boolean {
	return a.length === b.length && a.every((asset, index) => asset.path === b[index]?.path);
}

/** The assets staged in a multiple picker, in the order they were picked. */
export function useSelection(initial: BunnyAsset[]): Selection {
	const [assets, setAssets] = useState(initial);
	return {
		assets,
		isSelected: (path) => assets.some((asset) => asset.path === path),
		toggle: (asset) =>
			setAssets((current) =>
				current.some((selected) => selected.path === asset.path)
					? current.filter((selected) => selected.path !== asset.path)
					: [...current, asset],
			),
		remove: (path) => setAssets((current) => current.filter((asset) => asset.path !== path)),
		clear: () => setAssets([]),
		changed: !samePaths(assets, initial),
	};
}
