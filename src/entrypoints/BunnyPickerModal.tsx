import type { RenderModalCtx } from "datocms-plugin-sdk";
import BlankSlate from "datocms-react-ui/BlankSlate";
import Button from "datocms-react-ui/Button";
import Callout from "datocms-react-ui/Callout";
import Canvas from "datocms-react-ui/Canvas";
import { Dropdown } from "datocms-react-ui/Dropdown";
import { dropTargetClassName, useFileDropTarget, useFilePicker } from "datocms-react-ui/dnd";
import ListArea from "datocms-react-ui/ListArea";
import Pane from "datocms-react-ui/Pane";
import SegmentedControl from "datocms-react-ui/SegmentedControl";
import Toolbar from "datocms-react-ui/Toolbar";
import {
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import FolderContents from "../components/picker/FolderContents";
import SelectionFooter from "../components/picker/SelectionFooter";
import { useFolder } from "../components/picker/useFolder";
import { usePickerView } from "../components/picker/usePickerView";
import { useSelection } from "../components/picker/useSelection";
import {
	AlertIcon,
	ExternalLinkIcon,
	FileImageIcon,
	FolderOpenIcon,
	GridIcon,
	ListIcon,
	RefreshIcon,
	SearchIcon,
	UploadIcon,
} from "../icons";
import { pluginSettingsPath } from "../lib/fieldValue";
import {
	assetOf,
	folderPath,
	StorageError,
	type StorageZone,
	storageErrorMessage,
	storageZoneOf,
	uploadFile,
} from "../lib/storage";
import type { BunnyAsset, PluginParams, SelectionMode, StorageObject } from "../types";
import { hasRequiredPluginParams, isBunnyAsset } from "../types";
import s from "./BunnyPickerModal.module.css";

type Props = {
	ctx: RenderModalCtx;
};

type ModalParameters = {
	selectionMode?: SelectionMode;
	selectedAssets?: unknown;
};

/** The height of the picker's frame: the host sizes it once, and only the contents scroll. */
const PICKER_HEIGHT = 760;
/** Folders can hold thousands of files: they show in pages, as the list scrolls. */
const PAGE_SIZE = 60;
/** Past this many items, the next page waits for "Show more". */
const AUTO_LOAD_LIMIT = 600;

const VIEW_OPTIONS = [
	{ value: "grid", label: "Grid", icon: <GridIcon /> },
	{ value: "list", label: "List", icon: <ListIcon /> },
] as const;

const STORAGE_DASHBOARD_URL = "https://dash.bunny.net/storage";

/** The filter's placeholder (and name): what it matches in the open folder. */
const TEXTS = { "fullTextQuery.placeholder": "Filter by file name" };

/**
 * `renderModal('bunnyPicker')`: browse the storage zone and resolve with the
 * chosen asset (single) or assets (multiple). The host draws the title, ✕ and
 * Esc, which resolve nothing (cancel).
 */
export default function BunnyPickerModal({ ctx }: Props) {
	const params = ctx.plugin.attributes.parameters as Partial<PluginParams>;

	if (!hasRequiredPluginParams(params)) {
		return (
			<Canvas ctx={ctx}>
				<NotConfigured ctx={ctx} />
			</Canvas>
		);
	}

	return (
		<PickerFrame ctx={ctx}>
			<Picker ctx={ctx} params={params} />
		</PickerFrame>
	);
}

/**
 * The plugin's one fixed-height frame: the host sizes the iframe once, and
 * the root fills it inside the Canvas padding, so only the contents scroll.
 */
function PickerFrame({ ctx, children }: { ctx: RenderModalCtx; children: ReactNode }) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: the height is set once per frame.
	useEffect(() => {
		void ctx.setHeight(PICKER_HEIGHT);
	}, []);
	const [top, , bottom] = ctx.bodyPadding;
	return (
		<Canvas ctx={ctx} noAutoResizer texts={TEXTS}>
			<div className={s.root} style={{ height: `calc(100vh - ${top + bottom}px)` }}>
				{children}
			</div>
		</Canvas>
	);
}

/** For the roles that can open the plugin settings: goes there, and closes the picker. */
function settingsOpener(ctx: RenderModalCtx): (() => void) | undefined {
	if (ctx.currentRole.meta.final_permissions.can_edit_schema !== true) return undefined;
	return () => {
		void ctx.navigateTo(pluginSettingsPath(ctx));
		void ctx.resolve(null);
	};
}

function NotConfigured({ ctx }: { ctx: RenderModalCtx }) {
	const openSettings = settingsOpener(ctx);
	return (
		<BlankSlate
			placement="inline"
			icon={<FileImageIcon />}
			title="bunny.net isn't connected yet"
			description={
				openSettings
					? "Add your storage zone in the plugin settings to browse it here."
					: "Ask an administrator to add your storage zone in the plugin settings."
			}
			actions={
				openSettings ? (
					<Button label="Open the plugin settings" onClick={openSettings} />
				) : undefined
			}
		/>
	);
}

// ---------------------------------------------------------------------------
// The picker
// ---------------------------------------------------------------------------

function folderName(zone: StorageZone, folder: string): string {
	const parts = folder.split("/").filter(Boolean);
	return parts[parts.length - 1] ?? zone.zoneName;
}

function parentOf(folder: string): string {
	const parts = folder.split("/").filter(Boolean);
	parts.pop();
	return parts.length > 0 ? `/${parts.join("/")}/` : "/";
}

function plural(count: number, one: string, many: string): string {
	return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

/** "3 folders, 24 files": the contents of the open folder. */
function contentsLabel(objects: StorageObject[]): string {
	const folders = objects.filter((object) => object.IsDirectory).length;
	const files = objects.length - folders;
	const parts = [];
	if (folders > 0) parts.push(plural(folders, "folder", "folders"));
	if (files > 0 || folders === 0) parts.push(plural(files, "file", "files"));
	return parts.join(", ");
}

/** The scrolling box around an element: the Pane's content. */
function scrollParent(element: HTMLElement | null): HTMLElement | null {
	let current = element?.parentElement ?? null;
	while (current) {
		const { overflowY } = window.getComputedStyle(current);
		if (overflowY === "auto" || overflowY === "scroll") return current;
		current = current.parentElement;
	}
	return null;
}

/** Shows the next page while the end of the list is in view. */
function useAutoLoad(
	sentinel: RefObject<HTMLDivElement | null>,
	enabled: boolean,
	load: () => void,
) {
	const loadRef = useRef(load);
	loadRef.current = load;
	useEffect(() => {
		const element = sentinel.current;
		if (!enabled || !element) return undefined;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) loadRef.current();
			},
			{ rootMargin: "400px" },
		);
		observer.observe(element);
		return () => observer.disconnect();
	});
}

type Uploads = {
	total: number;
	done: number;
	running: boolean;
	failures: { name: string; message: string }[];
};

function Picker({ ctx, params }: { ctx: RenderModalCtx; params: PluginParams }) {
	const modalParams = ctx.parameters as ModalParameters;
	const multiple = modalParams.selectionMode === "multiple";
	const [initial] = useState<BunnyAsset[]>(() =>
		Array.isArray(modalParams.selectedAssets)
			? modalParams.selectedAssets.filter(isBunnyAsset)
			: [],
	);
	const canEditSettings = ctx.currentRole.meta.final_permissions.can_edit_schema === true;

	const nextZone = storageZoneOf(params);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new zone only when its values change.
	const zone = useMemo(
		() => nextZone,
		[nextZone.baseUrl, nextZone.zoneName, nextZone.apiKey, nextZone.cdnHostname],
	);

	const [folder, setFolder] = useState("/");
	const listing = useFolder(zone, folder);
	const [filter, setFilter] = useState("");
	const [view, setView] = usePickerView();
	const selection = useSelection(initial);
	const [limit, setLimit] = useState(PAGE_SIZE);
	const [uploads, setUploads] = useState<Uploads | null>(null);
	const areaRef = useRef<HTMLDivElement | null>(null);
	const sentinelRef = useRef<HTMLDivElement>(null);

	const openFolder = (next: string) => {
		setFolder(next);
		setFilter("");
		setLimit(PAGE_SIZE);
		if (!uploads?.running) setUploads(null);
		const scroller = scrollParent(areaRef.current);
		if (scroller) scroller.scrollTop = 0;
	};

	const pick = (file: StorageObject) => {
		const asset = assetOf(zone, file);
		if (multiple) selection.toggle(asset);
		else void ctx.resolve(asset);
	};

	const upload = useCallback(
		async (files: File[]) => {
			if (files.length === 0) return;
			const target = folder;
			const failures: Uploads["failures"] = [];
			setUploads({ total: files.length, done: 0, running: true, failures });
			for (const file of files) {
				try {
					await uploadFile(zone, target, file);
				} catch (error) {
					failures.push({ name: file.name, message: storageErrorMessage(error, canEditSettings) });
				}
				setUploads((current) => current && { ...current, done: current.done + 1 });
			}
			setUploads({ total: files.length, done: files.length, running: false, failures });
			const uploaded = files.length - failures.length;
			if (uploaded > 0) {
				listing.reload();
				ctx.notice(uploaded === 1 ? "1 file uploaded." : `${uploaded} files uploaded.`);
			}
		},
		[folder, zone, canEditSettings, listing.reload, ctx],
	);

	const uploading = uploads?.running === true;
	const canUpload = listing.status === "ready" && !uploading;
	const filePicker = useFilePicker({ onPick: upload });
	const drop = useFileDropTarget({ onDrop: upload, disabled: !canUpload });

	const query = filter.trim().toLowerCase();
	const matching = query
		? listing.objects.filter((object) => object.ObjectName.toLowerCase().includes(query))
		: listing.objects;
	const shown = matching.slice(0, limit);
	const hasMore = matching.length > shown.length;
	useAutoLoad(sentinelRef, listing.status === "ready" && hasMore && limit < AUTO_LOAD_LIMIT, () =>
		setLimit((current) => current + PAGE_SIZE),
	);

	const name = folderName(zone, folder);
	const openSettings = settingsOpener(ctx);

	const header = (
		<>
			<Toolbar>
				{folder !== "/" && (
					<Toolbar.GoBack
						onClick={() => openFolder(parentOf(folder))}
						ariaLabel={`Back to ${folderName(zone, parentOf(folder))}`}
					/>
				)}
				<Toolbar.Title>{name}</Toolbar.Title>
				{listing.status === "ready" && (
					<Toolbar.Subtitle>{contentsLabel(listing.objects)}</Toolbar.Subtitle>
				)}
				<Toolbar.DotsDropdown label={`Actions for ${name}`}>
					<Dropdown.Option icon={<RefreshIcon />} onPick={listing.reload}>
						Reload
					</Dropdown.Option>
					<Dropdown.Option icon={<ExternalLinkIcon />} href={STORAGE_DASHBOARD_URL} newTab>
						Open bunny.net Storage
					</Dropdown.Option>
				</Toolbar.DotsDropdown>
				<Toolbar.Spinner show={listing.reloading || uploading} />
				<Toolbar.Space />
				<Toolbar.Button
					tone="soft"
					icon={UploadIcon}
					label="Upload"
					disabled={
						canUpload
							? undefined
							: { reason: uploading ? "Wait for the upload to finish." : "The folder didn't load." }
					}
					onClick={filePicker.open}
				/>
			</Toolbar>
			<Toolbar fields>
				<div className={s.search}>
					<Toolbar.FilterInput value={filter} onChange={setFilter} />
				</div>
				<SegmentedControl
					ariaLabel="Layout"
					options={VIEW_OPTIONS}
					value={view}
					onChange={setView}
				/>
			</Toolbar>
		</>
	);

	const footer = multiple ? (
		<SelectionFooter
			selection={selection}
			cdnHostname={zone.cdnHostname}
			onApply={() => void ctx.resolve(selection.assets)}
		/>
	) : (
		<Toolbar>
			<Toolbar.Subtitle>Click a file to choose it.</Toolbar.Subtitle>
		</Toolbar>
	);

	let contents: ReactNode;
	if (listing.status === "loading") {
		contents = <BlankSlate placement="area" loading title="Loading the folder" />;
	} else if (listing.status === "error") {
		const settingsFix =
			openSettings &&
			listing.error instanceof StorageError &&
			(listing.error.status < 500 || listing.error.status === 0);
		contents = (
			<BlankSlate
				placement="area"
				error
				icon={<AlertIcon />}
				title="Couldn't load this folder"
				description={storageErrorMessage(listing.error, canEditSettings)}
				actions={
					<>
						{settingsFix && <Button label="Open the plugin settings" onClick={openSettings} />}
						<Button label="Try again" onClick={listing.reload} />
					</>
				}
			/>
		);
	} else if (listing.objects.length === 0) {
		contents = (
			<BlankSlate
				placement="area"
				icon={<FolderOpenIcon />}
				title="This folder is empty"
				description="Upload files, or drop them here."
				actions={
					<Button
						label="Upload files"
						icon={UploadIcon}
						disabled={uploading ? { reason: "Wait for the upload to finish." } : undefined}
						onClick={filePicker.open}
					/>
				}
			/>
		);
	} else if (matching.length === 0) {
		contents = (
			<BlankSlate
				placement="area"
				icon={<SearchIcon />}
				title={`Nothing in this folder matches “${filter.trim()}”`}
			/>
		);
	} else {
		contents = (
			<>
				<FolderContents
					zone={zone}
					objects={shown}
					view={view}
					multiple={multiple}
					isSelected={selection.isSelected}
					hasSelection={selection.assets.length > 0}
					onOpenFolder={(object) => openFolder(folderPath(zone, object))}
					onPick={pick}
				/>
				{hasMore && limit >= AUTO_LOAD_LIMIT && (
					<div className={s.showMore}>
						<Button
							label={`Show ${Math.min(PAGE_SIZE, matching.length - shown.length)} more`}
							onClick={() => setLimit((current) => current + PAGE_SIZE)}
						/>
					</div>
				)}
			</>
		);
	}

	return (
		<Pane ariaLabel="Files" header={header} footer={footer}>
			<div
				ref={(element) => {
					areaRef.current = element;
					drop.ref(element);
				}}
				className={`${s.dropArea} ${dropTargetClassName({ isOver: drop.isOver, ringOnly: true })}`}
			>
				{filePicker.input}
				{drop.isOver && (
					<div className="DropTarget__label">
						<span>Drop to upload to {name}</span>
					</div>
				)}
				<ListArea>
					<UploadNotice uploads={uploads} folder={name} />
					{contents}
					<div ref={sentinelRef} className={s.sentinel} aria-hidden="true" />
				</ListArea>
			</div>
		</Pane>
	);
}

/** The upload in progress, or the files that failed, above the contents. */
function UploadNotice({ uploads, folder }: { uploads: Uploads | null; folder: string }) {
	if (!uploads) return null;
	if (uploads.running) {
		return (
			<Callout>
				Uploading {Math.min(uploads.done + 1, uploads.total)} of{" "}
				{plural(uploads.total, "file", "files")} to {folder}…
			</Callout>
		);
	}
	if (uploads.failures.length === 0) return null;
	const messages = [...new Set(uploads.failures.map((failure) => failure.message))];
	return (
		<Callout
			tone="danger"
			title={`Couldn't upload ${plural(uploads.failures.length, "file", "files")}`}
		>
			{uploads.failures.map((failure) => failure.name).join(", ")}.{" "}
			{messages.length === 1 ? messages[0] : messages.join(" ")}
		</Callout>
	);
}
