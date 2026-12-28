import NextImage from "next/image";
import { useEffect } from "react";

export type StartMenuItem = {
    label: string;
    icon: string;
    onSelect: () => void;
    disabled?: boolean;
    separated?: boolean;
};

export default function StartMenu({ items, onClose }: { items: StartMenuItem[]; onClose: () => void }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <>
            {/* Click-away layer */}
            <div className="fixed inset-0 z-30" onClick={onClose} aria-hidden />
            <div id="start-menu" className="window fixed bottom-10 left-0 z-40 flex w-64">
                <div className="flex w-7 shrink-0 items-end justify-center bg-linear-to-t from-[#000080] to-[#1084d0] py-2">
                    <span className="rotate-180 text-base font-bold tracking-wide whitespace-nowrap text-white [writing-mode:vertical-rl]">
                        JPEG <span className="font-normal">98</span>
                    </span>
                </div>
                <ul className="m-0 flex-1 list-none p-0">
                    {items.map((item) => (
                        <li key={item.label}>
                            {item.separated && (
                                <hr className="mx-1 my-1 border-0 border-t border-[#808080] shadow-[0_1px_0_#fff]" />
                            )}
                            <button
                                type="button"
                                disabled={item.disabled}
                                onClick={() => {
                                    onClose();
                                    item.onSelect();
                                }}
                                className="flex w-full items-center gap-3 bg-transparent! px-2! py-1.5! text-left shadow-none! enabled:hover:bg-[#000080]! enabled:hover:text-white! enabled:focus-visible:bg-[#000080]! enabled:focus-visible:text-white!"
                            >
                                <NextImage
                                    className={`[image-rendering:pixelated] ${item.disabled ? "opacity-40 grayscale" : ""}`}
                                    src={`/images/icons/${item.icon}.png`}
                                    alt=""
                                    width={24}
                                    height={24}
                                />
                                {item.label}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </>
    );
}
