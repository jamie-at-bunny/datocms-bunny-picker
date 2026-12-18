import EntityRow from "datocms-react-ui/EntityRow";
import MediaCard from "datocms-react-ui/MediaCard";
import { Table, type TableColumn, useLocalStorageTableLayout } from "datocms-react-ui/Table";
import TimeCell from "datocms-react-ui/Table/cells/TimeCell";
import { formatBytes } from "datocms-react-ui/utils/format";
import { FolderIcon } from "../../icons";
import { objectPath, type StorageZone } from "../../lib/storage";
import type { StorageObject } from "../../types";
import { buildCdnUrl, getExtension } from "../../types";
import AssetPreview from "../AssetPreview";
import styles from "./FolderContents.module.css";
import type { PickerView } from "./usePickerView";

type Props = {
	zone: StorageZone;
	/** The folders and files to show, folders first. */
	objects: StorageObject[];
	view: PickerView;
	multiple: boolean;
	isSelected: (path: string) => boolean;
	/** Something is selected: the cards' checkboxes stay visible. */
	hasSelection: boolean;
	onOpenFolder: (folder: StorageObject) => void;
	/** Single picker: chooses the file. Multiple: adds it to the selection, or takes it out. */
	onPick: (file: StorageObject) => void;
};

/** The contents of the open folder, as a grid of cards or as a table. */
export default function FolderContents(props: Props) {
	return props.view === "list" ? <ContentsTable {...props} /> : <ContentsGrid {...props} />;
}

function openInNewTab(url: string) {
	window.open(url, "_blank", "noopener,noreferrer");
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

/**
 * Folders, then files, as cards about as wide as the Media Area's. A folder
 * card opens the folder. A file card picks the file (single) or selects it
 * (multiple, with a checkbox in its caption).
 */
function ContentsGrid({
	zone,
	objects,
	multiple,
	isSelected,
	hasSelection,
	onOpenFolder,
	onPick,
}: Props) {
	return (
		<div className={styles.grid}>
			{objects.map((object) =>
				object.IsDirectory ? (
					<MediaCard
						key={object.Guid}
						caption={{ text: object.ObjectName }}
						onClick={() => onOpenFolder(object)}
					>
						<span className={styles.folderMedia}>
							<FolderIcon />
						</span>
					</MediaCard>
				) : (
					<FileCard
						key={object.Guid}
						zone={zone}
						file={object}
						multiple={multiple}
						selected={isSelected(objectPath(zone, object))}
						hasSelection={hasSelection}
						onPick={() => onPick(object)}
					/>
				),
			)}
		</div>
	);
}

function FileCard({
	zone,
	file,
	multiple,
	selected,
	hasSelection,
	onPick,
}: {
	zone: StorageZone;
	file: StorageObject;
	multiple: boolean;
	selected: boolean;
	hasSelection: boolean;
	onPick: () => void;
}) {
	const path = objectPath(zone, file);
	const caption = { text: file.ObjectName };
	const options = [
		{
			label: "Open in a new tab",
			onClick: () => openInNewTab(buildCdnUrl(zone.cdnHostname, path)),
		},
	];
	const media = (
		<AssetPreview
			cdnHostname={zone.cdnHostname}
			path={path}
			filename={file.ObjectName}
			width={400}
			fit="contain"
			className={styles.media}
		/>
	);
	return multiple ? (
		<MediaCard
			caption={caption}
			options={options}
			selection={{ selected, onSelect: onPick, checkbox: hasSelection ? "always" : "hover" }}
		>
			{media}
		</MediaCard>
	) : (
		<MediaCard caption={caption} options={options} selection={{ selected, onSelect: onPick }}>
			{media}
		</MediaCard>
	);
}

// ---------------------------------------------------------------------------
// Table
// ---------------------------------------------------------------------------

type Row = { object: StorageObject; zone: StorageZone };

/** Bunny's dates are UTC without a zone designator. */
function isoDate(value: string): string {
	return /(?:Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`;
}

function NameCell({ object, zone }: Row) {
	const path = objectPath(zone, object);
	return (
		<EntityRow
			layout="row"
			image={
				object.IsDirectory ? (
					<span className={styles.folderSwatch}>
						<FolderIcon />
					</span>
				) : (
					<AssetPreview
						cdnHostname={zone.cdnHostname}
						path={path}
						filename={object.ObjectName}
						width={96}
					/>
				)
			}
			title={object.ObjectName}
		/>
	);
}

const COLUMNS: TableColumn<Row>[] = [
	{
		name: "name",
		label: "Name",
		minWidth: 200,
		truncate: false,
		renderCell: (row) => <NameCell {...row} />,
	},
	{
		name: "kind",
		label: "Kind",
		priority: 1,
		renderCell: ({ object }) =>
			object.IsDirectory
				? "Folder"
				: getExtension(object.ObjectName).replace(/^\./, "").toUpperCase() || "File",
	},
	{
		name: "size",
		label: "Size",
		priority: 2,
		renderCell: ({ object }) => (object.IsDirectory ? null : formatBytes(object.Length)),
	},
	{
		name: "modified",
		label: "Modified",
		priority: 3,
		renderCell: ({ object }) => <TimeCell value={isoDate(object.LastChanged)} />,
	},
];

const DEFAULT_LAYOUT = {
	columns: [
		{ name: "name", width: 4 },
		{ name: "kind", width: 1 },
		{ name: "size", width: 1 },
		{ name: "modified", width: 1.5 },
	],
};

/** Every plugin shares the origin of the plugins CDN: the key starts with the plugin's name. */
const LAYOUT_STORAGE_KEY = "bunny-net-datocms-plugin:picker-columns";

const FOLDER_SELECTION = { selected: false, onSelect: () => {}, disabled: true };

/**
 * Folders, then files, as rows. A folder row opens the folder. A file row
 * picks the file (single, the current one is the active row) or selects it
 * (multiple, with a checkbox; a folder's checkbox is disabled).
 */
function ContentsTable({ zone, objects, multiple, isSelected, onOpenFolder, onPick }: Props) {
	const [layout, setLayout] = useLocalStorageTableLayout(LAYOUT_STORAGE_KEY, DEFAULT_LAYOUT);

	return (
		<Table
			columns={COLUMNS}
			layout={layout}
			onLayoutChange={setLayout}
			checkboxes={multiple ? { alwaysVisible: true } : undefined}
		>
			<Table.Header />
			<Table.Body>
				{objects.map((object) => {
					const row = { object, zone };
					if (object.IsDirectory) {
						// With checkboxes, every row has one: a folder's is disabled, it can't be chosen.
						return (
							<Table.Row
								key={object.Guid}
								row={row}
								onOpen={() => onOpenFolder(object)}
								selection={multiple ? FOLDER_SELECTION : undefined}
							/>
						);
					}
					const selected = isSelected(objectPath(zone, object));
					return multiple ? (
						<Table.Row
							key={object.Guid}
							row={row}
							selection={{ selected, onSelect: () => onPick(object) }}
						/>
					) : (
						<Table.Row
							key={object.Guid}
							row={row}
							onOpen={() => onPick(object)}
							active={selected}
						/>
					);
				})}
			</Table.Body>
		</Table>
	);
}
