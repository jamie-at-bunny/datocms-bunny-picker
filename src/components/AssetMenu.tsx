import { Dropdown } from "datocms-react-ui/Dropdown";
import IconTrigger from "datocms-react-ui/Dropdown/triggers/IconTrigger";
import { type ReactNode, useCallback, useRef } from "react";
import {
	ArrowDownIcon,
	ArrowUpIcon,
	EllipsisVerticalIcon,
	ExternalLinkIcon,
	ReplaceIcon,
	TrashIcon,
} from "../icons";

type Props = {
	/** Names the row in the trigger's accessible name. */
	filename: string;
	url: string;
	/** Read-only field: only the link. */
	readOnly: boolean;
	onReplace?: () => void;
	onMoveUp?: () => void;
	onMoveDown?: () => void;
	onRemove: () => void;
};

type Change = { key: string; label: string; icon: ReactNode; onPick: () => void };

/** `Dropdown.Menu`'s default distance from its trigger, in pixels. */
const MENU_OFFSET = 4;
/** The room the kit's menu keeps from the edge of the frame, in pixels. */
const MENU_EDGE_ROOM = 30;

/**
 * The field's frame is only as tall as its rows, and the kit fits a menu in
 * the frame (it scrolls inside, or flips up). While a row's menu is open, the
 * frame keeps room for all of it under the trigger: the auto-resizer grows the
 * frame, and the menu takes the room. The kit adds the menu to the page after
 * its ref is set, so it is measured right after.
 */
function useRoomForMenu(trigger: () => HTMLElement | null) {
	const triggerRef = useRef(trigger);
	triggerRef.current = trigger;

	return useCallback((menu: HTMLDivElement | null) => {
		const root = document.documentElement;
		root.style.minHeight = "";
		if (!menu) return;
		queueMicrotask(() => {
			const anchor = triggerRef.current();
			if (!anchor || !menu.isConnected) return;
			const panel = menu.querySelector<HTMLElement>('[role="menu"]') ?? menu;
			const needed =
				anchor.getBoundingClientRect().bottom +
				window.scrollY +
				MENU_OFFSET +
				panel.scrollHeight +
				(panel.offsetHeight - panel.clientHeight) +
				MENU_EDGE_ROOM;
			if (needed > root.getBoundingClientRect().height) {
				root.style.minHeight = `${Math.ceil(needed)}px`;
			}
		});
	}, []);
}

/**
 * The ⋮ of a row of the field: open the file, then the changes (Replace, Move
 * up, Move down), then Remove, last.
 */
export default function AssetMenu(props: Props) {
	const wrapper = useRef<HTMLDivElement>(null);
	const menuRef = useRoomForMenu(
		() => wrapper.current?.querySelector<HTMLElement>("[aria-haspopup]") ?? null,
	);
	const changes: Change[] = [];
	if (props.onReplace) {
		changes.push({
			key: "replace",
			label: "Replace",
			icon: <ReplaceIcon />,
			onPick: props.onReplace,
		});
	}
	if (props.onMoveUp) {
		changes.push({ key: "up", label: "Move up", icon: <ArrowUpIcon />, onPick: props.onMoveUp });
	}
	if (props.onMoveDown) {
		changes.push({
			key: "down",
			label: "Move down",
			icon: <ArrowDownIcon />,
			onPick: props.onMoveDown,
		});
	}

	return (
		<div ref={wrapper}>
			<Dropdown
				triggerComponent={IconTrigger}
				icon={EllipsisVerticalIcon}
				label={`Actions for ${props.filename}`}
			>
				<Dropdown.Menu ref={menuRef} placement="bottom-end">
					<Dropdown.Option icon={<ExternalLinkIcon />} href={props.url} newTab>
						Open in a new tab
					</Dropdown.Option>
					{!props.readOnly && (
						<>
							{changes.length > 0 && <Dropdown.Separator />}
							{changes.map((option) => (
								<Dropdown.Option key={option.key} icon={option.icon} onPick={option.onPick}>
									{option.label}
								</Dropdown.Option>
							))}
							<Dropdown.Separator />
							<Dropdown.Option icon={<TrashIcon />} alert onPick={props.onRemove}>
								Remove
							</Dropdown.Option>
						</>
					)}
				</Dropdown.Menu>
			</Dropdown>
		</div>
	);
}
