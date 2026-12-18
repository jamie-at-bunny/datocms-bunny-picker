import { useCallback, useEffect, useState } from "react";
import { listFolder, type StorageZone } from "../../lib/storage";
import type { StorageObject } from "../../types";

export type FolderState = {
	status: "loading" | "ready" | "error";
	/** Folders first, then files, each by name. */
	objects: StorageObject[];
	error: unknown;
	/** The folder loads again while its last listing still shows. */
	reloading: boolean;
	reload: () => void;
};

type Loaded = Omit<FolderState, "reload"> & { folder: string };

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function sortObjects(objects: StorageObject[]): StorageObject[] {
	return [...objects].sort(
		(a, b) =>
			Number(b.IsDirectory) - Number(a.IsDirectory) || byName.compare(a.ObjectName, b.ObjectName),
	);
}

/**
 * The listing of one folder of the zone. Another folder starts from the
 * loading state; a reload of the same folder keeps the last listing on screen.
 */
export function useFolder(zone: StorageZone, folder: string): FolderState {
	const [state, setState] = useState<Loaded>({
		folder,
		status: "loading",
		objects: [],
		error: null,
		reloading: false,
	});
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` loads the folder again.
	useEffect(() => {
		const controller = new AbortController();
		setState((current) =>
			current.folder === folder && current.status === "ready"
				? { ...current, reloading: true }
				: { folder, status: "loading", objects: [], error: null, reloading: false },
		);
		listFolder(zone, folder, controller.signal).then(
			(objects) =>
				setState({
					folder,
					status: "ready",
					objects: sortObjects(objects),
					error: null,
					reloading: false,
				}),
			(error: unknown) => {
				if (controller.signal.aborted) return;
				setState({ folder, status: "error", objects: [], error, reloading: false });
			},
		);
		return () => controller.abort();
	}, [zone, folder, attempt]);

	const reload = useCallback(() => setAttempt((current) => current + 1), []);
	return { ...state, reload };
}
