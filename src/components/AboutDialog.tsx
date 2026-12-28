import NextImage from "next/image";
import { useEffect } from "react";

const LINKS = [
    { label: "Github", href: "https://github.com/ladiclock", icon: "github" },
    { label: "Source code", href: "https://github.com/ladiclock/jpeg-artifacts-simulator", icon: "source" },
    {
        label: "License",
        href: "https://github.com/ladiclock/jpeg-artifacts-simulator/blob/main/LICENSE",
        icon: "license",
    },
];

export default function AboutDialog({ onClose }: { onClose: () => void }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
            <div
                className="window w-full max-w-sm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="about-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="title-bar">
                    <h2 id="about-title" className="title-bar-text text-sm! font-light">
                        About JPEG Artifacts Simulator
                    </h2>
                    <div className="title-bar-controls">
                        <button type="button" aria-label="Close" onClick={onClose} />
                    </div>
                </div>
                <div className="window-body">
                    <div className="flex gap-4">
                        <NextImage
                            className="h-12 w-12 shrink-0 [image-rendering:pixelated]"
                            src="/images/icons/app.png"
                            alt=""
                            width={48}
                            height={48}
                        />
                        <div>
                            <p className="m-0">
                                Simulates JPEG compression artifacts right in your browser. Your images never leave your
                                device.
                            </p>
                            <p className="mt-3 mb-0 flex items-center gap-1.5">
                                <NextImage src="/images/ladiclock-symbol.svg" alt="" width={16} height={16} />
                                <span>
                                    Open source by{" "}
                                    <a href="https://ladiclock.com" target="_blank" rel="noopener">
                                        Ladiclock
                                    </a>
                                    .
                                </span>
                            </p>
                        </div>
                    </div>

                    <hr className="my-3 border-0 border-t border-[#808080] shadow-[0_1px_0_#fff]" />

                    <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
                        {LINKS.map((link) => (
                            <li key={link.label}>
                                <a
                                    href={link.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5"
                                >
                                    <NextImage src={`/images/icons/${link.icon}.png`} alt="" width={16} height={16} />
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-4 flex justify-end">
                        <button type="button" className="default" autoFocus onClick={onClose}>
                            OK
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
