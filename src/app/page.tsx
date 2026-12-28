"use client";

import AboutDialog from "@/components/AboutDialog";
import StartMenu, { StartMenuItem } from "@/components/StartMenu";
import init, { compress_jpeg } from "compress-jpeg";
import NextImage from "next/image";
import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from "react";

const PRESETS = [
    { id: "mild", label: "Barely there", value: 10 },
    { id: "meme", label: "Meme-grade", value: 40 },
    { id: "fried", label: "Deep-fried", value: 75 },
    { id: "cursed", label: "Cursed", value: 95 },
];

type View = "split" | "original" | "processed";

function formatBytes(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function generateImageHash(data: Uint8ClampedArray): string {
    let hash = 0;
    for (let i = 0; i < data.length; i += 100) {
        hash = (hash << 5) - hash + data[i];
        hash = hash & hash;
    }
    return hash.toString();
}

export default function Home() {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const originalCanvasRef = useRef<HTMLCanvasElement>(null);
    const processedCanvasRef = useRef<HTMLCanvasElement>(null);
    const busyRef = useRef(false);

    const [compression, setCompression] = useState(40);
    const [view, setView] = useState<View>("split");
    const [dragging, setDragging] = useState(false);
    const [showAbout, setShowAbout] = useState(false);
    const [time, setTime] = useState("");
    const [minimized, setMinimized] = useState(false);
    const [maximized, setMaximized] = useState(false);
    const [startOpen, setStartOpen] = useState(false);
    const [shutDown, setShutDown] = useState(false);

    const [fileName, setFileName] = useState<string | null>(null);
    const [fileSize, setFileSize] = useState<number | null>(null);
    const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

    const [imageUploaded, setImageUploaded] = useState(false);
    const [imageProcessed, setImageProcessed] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState("");

    const [imageHash, setImageHash] = useState<string | null>(null);
    const [lastCompression, setLastCompression] = useState<number | null>(null);
    const [lastProcessedHash, setLastProcessedHash] = useState<string | null>(null);
    const [outputBlob, setOutputBlob] = useState<Blob | null>(null);

    // Taskbar clock (client only, avoids hydration mismatch)
    useEffect(() => {
        const tick = () => setTime(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
        tick();
        const id = setInterval(tick, 15000);
        return () => clearInterval(id);
    }, []);

    // Leaving full screen (e.g. with Esc) also restores the window
    useEffect(() => {
        const onChange = () => {
            if (!document.fullscreenElement) setMaximized(false);
        };
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
    }, []);

    // Any key "restarts" after Shut Down
    useEffect(() => {
        if (!shutDown) return;
        const restart = () => setShutDown(false);
        window.addEventListener("keydown", restart);
        return () => window.removeEventListener("keydown", restart);
    }, [shutDown]);

    function toggleMaximize() {
        const next = !maximized;
        setMaximized(next);
        // Full screen is a bonus: some browsers (iPhone Safari) don't support it
        if (next) document.documentElement.requestFullscreen?.().catch(() => {});
        else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }

    function changeCompression(value: number) {
        setCompression(value);
        setError("");
    }

    function loadFile(file: File) {
        setMinimized(false);

        if (!file.type.startsWith("image/")) {
            setError("That file doesn't look like an image.");
            return;
        }

        setFileName(file.name.replace(/\.[^/.]+$/, ""));
        setFileSize(file.size);

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = originalCanvasRef.current;
                if (!canvas) return;

                canvas.width = img.width;
                canvas.height = img.height;

                const ctx = canvas.getContext("2d");
                if (!ctx) return;
                ctx.drawImage(img, 0, 0);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

                setDims({ w: img.width, h: img.height });
                setImageHash(generateImageHash(imageData.data));
                setImageUploaded(true);
                setImageProcessed(false);
                setOutputBlob(null);
                setError("");
                setLastProcessedHash(null);
                setLastCompression(null);
            };
            if (typeof e.target?.result === "string") img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (file) loadFile(file);
        event.target.value = "";
    }

    function handleDrop(event: DragEvent<HTMLDivElement>) {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files?.[0];
        if (file) loadFile(file);
    }

    const generate = useCallback(async () => {
        if (busyRef.current) return;
        const canvas = originalCanvasRef.current;
        const outCanvas = processedCanvasRef.current;
        if (!canvas || !outCanvas || !canvas.width) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        busyRef.current = true;
        setError("");
        setIsProcessing(true);
        await new Promise((resolve) => setTimeout(resolve, 10));

        try {
            await init();
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const output = compress_jpeg(imageData, compression / 100);

            outCanvas.width = canvas.width;
            outCanvas.height = canvas.height;
            outCanvas.getContext("2d")?.putImageData(output, 0, 0);

            const blob = await new Promise<Blob | null>((res) => outCanvas.toBlob(res, "image/jpeg"));
            setOutputBlob(blob);
            setLastCompression(compression);
            setLastProcessedHash(imageHash);
            setImageProcessed(true);
        } catch (err) {
            console.error("Error processing image:", err);
            setImageProcessed(false);
            setError(`Processing failed: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            busyRef.current = false;
            setIsProcessing(false);
        }
    }, [compression, imageHash]);

    const upToDate = compression === lastCompression && imageHash === lastProcessedHash;

    // Re-run 300ms after the strength or image changes
    useEffect(() => {
        if (!imageUploaded || isProcessing || upToDate || error) return;
        const id = setTimeout(generate, 300);
        return () => clearTimeout(id);
    }, [imageUploaded, isProcessing, upToDate, error, generate]);

    function handleDownload() {
        if (!outputBlob || !imageProcessed || error.length) return;
        const url = URL.createObjectURL(outputBlob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${fileName || "processed"}-artifacts.jpg`;
        link.click();
        URL.revokeObjectURL(url);
    }

    const showOriginal = view !== "processed";
    const showProcessed = view !== "original";

    const statusText = error
        ? "Error"
        : isProcessing
          ? "Compressing…"
          : !imageUploaded
            ? "Ready"
            : imageProcessed && upToDate
              ? "Done"
              : "Working…";

    const startItems: StartMenuItem[] = [
        { label: "Open image…", icon: "open", onSelect: () => fileInputRef.current?.click() },
        { label: "Save as…", icon: "save", onSelect: handleDownload, disabled: !imageProcessed || !!error },
        {
            label: "Surprise me",
            icon: "lens",
            onSelect: () => {
                changeCompression(Math.floor(Math.random() * 101));
                setMinimized(false);
            },
        },
        { label: "Show desktop", icon: "bin", onSelect: () => setMinimized(true), separated: true },
        { label: "Shut Down…", icon: "shutdown", onSelect: () => setShutDown(true), separated: true },
    ];

    return (
        <main className="relative min-h-screen bg-[#008080] pb-16">
            {/* Desktop icons */}
            <nav
                aria-label="Desktop"
                className={`absolute top-4 left-4 z-10 w-20 flex-col gap-5 ${minimized ? "flex" : maximized ? "hidden" : "hidden xl:flex"}`}
            >
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center gap-1 bg-transparent! p-0! text-center text-white shadow-none!"
                >
                    <NextImage
                        className="[image-rendering:pixelated]"
                        src="/images/icons/open.png"
                        alt=""
                        width={40}
                        height={40}
                    />
                    <span className="bg-[#008080] px-1 text-xs">Open Image</span>
                </button>
                <button
                    type="button"
                    onClick={() => setShowAbout(true)}
                    className="flex flex-col items-center gap-1 bg-transparent! p-0! text-center text-white shadow-none!"
                >
                    <NextImage
                        className="[image-rendering:pixelated]"
                        src="/images/icons/about.png"
                        alt=""
                        width={40}
                        height={40}
                    />
                    <span className="bg-[#008080] px-1 text-xs">About</span>
                </button>
            </nav>

            {/* Main window */}
            <div
                className={
                    minimized
                        ? "hidden"
                        : maximized
                          ? "fixed inset-x-0 top-0 bottom-10"
                          : "mx-auto max-w-6xl px-3 pt-6 sm:px-6 lg:pt-10"
                }
            >
                <div className={`window ${maximized ? "flex h-full flex-col" : ""}`}>
                    <div className="title-bar" onDoubleClick={toggleMaximize}>
                        <h1 className="title-bar-text text-base!">JPEG Artifacts Simulator</h1>
                        <div className="title-bar-controls" onDoubleClick={(e) => e.stopPropagation()}>
                            <button type="button" aria-label="Minimize" onClick={() => setMinimized(true)} />
                            <button
                                type="button"
                                aria-label={maximized ? "Restore" : "Maximize"}
                                onClick={toggleMaximize}
                            />
                            <button type="button" aria-label="Help" onClick={() => setShowAbout(true)} />
                        </div>
                    </div>

                    <div className={`window-body ${maximized ? "min-h-0 flex-1 overflow-auto" : ""}`}>
                        {/* Toolbar */}
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                            <button type="button" className="default" onClick={() => fileInputRef.current?.click()}>
                                Open…
                            </button>
                            <button type="button" disabled={!imageProcessed || !!error} onClick={handleDownload}>
                                Save As…
                            </button>
                            <span className="mx-1 hidden h-5 w-px bg-[#808080] sm:block" aria-hidden />
                            <p className="m-0 text-sm">
                                {imageUploaded
                                    ? "Drag the slider to crush the pixels."
                                    : "Drop an image anywhere in the preview area to begin."}
                            </p>
                            <input
                                ref={fileInputRef}
                                id="fileInput"
                                type="file"
                                accept="image/*"
                                onChange={handleInputChange}
                                className="hidden"
                            />
                        </div>

                        <div className="grid gap-3 md:grid-cols-[17rem_1fr]">
                            {/* Controls */}
                            <aside className="flex flex-col gap-3">
                                <fieldset>
                                    <legend>Compression</legend>

                                    {PRESETS.map((p) => (
                                        <div className="field-row" key={p.id}>
                                            <input
                                                id={`preset-${p.id}`}
                                                type="radio"
                                                name="preset"
                                                checked={compression === p.value}
                                                onChange={() => changeCompression(p.value)}
                                            />
                                            <label htmlFor={`preset-${p.id}`}>
                                                {p.label} ({p.value})
                                            </label>
                                        </div>
                                    ))}

                                    <div className="field-row-stacked mt-3">
                                        <label htmlFor="compressionRange">Strength: {compression}</label>
                                        <input
                                            id="compressionRange"
                                            type="range"
                                            min="0"
                                            max="100"
                                            step="1"
                                            value={compression}
                                            className="has-box-indicator"
                                            onChange={(e) => changeCompression(Number(e.target.value))}
                                        />
                                        <div className="flex justify-between text-xs">
                                            <span>None</span>
                                            <span>Maximum</span>
                                        </div>
                                    </div>
                                </fieldset>

                                <small className="text-xs">All processing is done client-side.</small>
                            </aside>

                            {/* Preview area */}
                            <section
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragging(true);
                                }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={handleDrop}
                                aria-label="Preview"
                            >
                                <menu role="tablist" aria-label="View">
                                    {(
                                        [
                                            ["split", "Side by side"],
                                            ["original", "Original"],
                                            ["processed", "Processed"],
                                        ] as [View, string][]
                                    ).map(([id, label]) => (
                                        <li key={id} role="tab" aria-selected={view === id}>
                                            <a
                                                href={`#${id}`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    setView(id);
                                                }}
                                            >
                                                {label}
                                            </a>
                                        </li>
                                    ))}
                                </menu>

                                <div
                                    role="tabpanel"
                                    className={`window relative p-2! ${dragging ? "outline-2 outline-offset-[-6px] outline-[#000080] outline-dashed" : ""}`}
                                >
                                    <div className={`grid gap-3 ${view === "split" ? "lg:grid-cols-2" : ""}`}>
                                        {/* Original */}
                                        <div className={showOriginal ? "" : "hidden"}>
                                            <p className="mt-0 mb-1 text-sm">Original</p>
                                            <div className="sunken-panel max-h-[65vh] min-h-48 overflow-auto bg-white!">
                                                <canvas
                                                    ref={originalCanvasRef}
                                                    className={`block h-auto w-full ${imageUploaded ? "" : "hidden"}`}
                                                    role="img"
                                                    aria-label="Original image"
                                                />
                                                {!imageUploaded && (
                                                    <button
                                                        type="button"
                                                        onClick={() => fileInputRef.current?.click()}
                                                        className="flex h-56 w-full flex-col items-center justify-center gap-2 bg-transparent! shadow-none!"
                                                    >
                                                        <NextImage
                                                            className="[image-rendering:pixelated]"
                                                            src="/images/icons/app.png"
                                                            alt=""
                                                            width={48}
                                                            height={48}
                                                        />
                                                        <span className="text-sm">
                                                            Click to choose an image, or drop one here.
                                                        </span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Processed */}
                                        <div className={showProcessed ? "" : "hidden"}>
                                            <p className="mt-0 mb-1 text-sm">
                                                Processed{imageProcessed ? ` (strength ${lastCompression})` : ""}
                                            </p>
                                            <div className="sunken-panel max-h-[65vh] min-h-48 overflow-auto bg-white!">
                                                <canvas
                                                    ref={processedCanvasRef}
                                                    className={`block h-auto w-full ${imageProcessed && !error ? "" : "hidden"}`}
                                                    role="img"
                                                    aria-label="Processed image"
                                                />
                                                {!(imageProcessed && !error) && (
                                                    <div className="flex h-56 w-full flex-col items-center justify-center gap-2 px-4 text-center">
                                                        <NextImage
                                                            className="[image-rendering:pixelated]"
                                                            src={error ? "/images/error.png" : "/images/icons/app.png"}
                                                            alt=""
                                                            width={48}
                                                            height={48}
                                                        />
                                                        <p className="m-0 text-sm">
                                                            {error
                                                                ? error
                                                                : isProcessing
                                                                  ? "Crunching pixels…"
                                                                  : imageUploaded
                                                                    ? "Waiting for compression."
                                                                    : "Nothing to show yet."}
                                                        </p>
                                                    </div>
                                                )}
                                                {isProcessing && imageProcessed && (
                                                    <div className="absolute top-8 right-2 border border-black bg-[#ffffe1] px-2 py-1 text-xs">
                                                        Updating…
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>
                    </div>

                    {/* Status bar */}
                    <div className="status-bar">
                        <p className="status-bar-field truncate">{fileName ? `${fileName}` : "No file"}</p>
                        <p className="status-bar-field">{dims ? `${dims.w} × ${dims.h} px` : "— × —"}</p>
                        <p className="status-bar-field">
                            {formatBytes(fileSize)} → {formatBytes(outputBlob?.size ?? null)}
                        </p>
                        <p className="status-bar-field">{statusText}</p>
                    </div>
                </div>
            </div>

            {minimized && (
                <p className="pointer-events-none fixed right-3 bottom-12 m-0 bg-[#ffffe1] px-2 py-1 text-xs text-black outline outline-black">
                    Move the lens to inspect the damage.
                </p>
            )}

            {showAbout && <AboutDialog onClose={() => setShowAbout(false)} />}

            {startOpen && <StartMenu items={startItems} onClose={() => setStartOpen(false)} />}

            {shutDown && (
                <button
                    type="button"
                    autoFocus
                    onClick={() => setShutDown(false)}
                    className="fixed inset-0 z-50 flex h-full w-full flex-col items-center justify-center gap-4 bg-black! px-6! text-center shadow-none!"
                >
                    <span className="text-2xl font-bold text-[#ff8c00]">
                        It&apos;s now safe to turn off your computer.
                    </span>
                    <span className="text-sm text-[#808080]">Click or press any key to restart.</span>
                </button>
            )}

            {/* Taskbar */}
            <footer className="window fixed inset-x-0 bottom-0 z-30 flex h-10 items-center gap-2 p-1!">
                <button
                    type="button"
                    className={`relative z-40 flex h-7 items-center gap-2 px-2! font-bold`}
                    style={startOpen ? { boxShadow: "var(--border-field)" } : undefined}
                    aria-expanded={startOpen}
                    aria-controls="start-menu"
                    onClick={() => setStartOpen((open) => !open)}
                >
                    <span className="grid grid-cols-2 gap-px" aria-hidden>
                        <span className="h-2 w-2 bg-[#f00]" />
                        <span className="h-2 w-2 bg-[#0a0]" />
                        <span className="h-2 w-2 bg-[#00f]" />
                        <span className="h-2 w-2 bg-[#fc0]" />
                    </span>
                    Start
                </button>
                <span className="h-6 w-px bg-[#808080]" aria-hidden />
                <button
                    type="button"
                    aria-pressed={!minimized}
                    onClick={() => setMinimized((value) => !value)}
                    className={`flex h-7 max-w-56 min-w-0 flex-1 items-center gap-2 px-2! text-left ${minimized ? "" : "bg-[#dfdfdf]! font-bold"}`}
                    style={minimized ? undefined : { boxShadow: "var(--border-field)" }}
                >
                    <NextImage
                        className="[image-rendering:pixelated]"
                        src="/images/icons/app.png"
                        alt=""
                        width={16}
                        height={16}
                    />
                    <span className="truncate">JPEG Artifacts Simulator</span>
                </button>
                <div className="ml-auto px-3 py-1 text-sm" style={{ boxShadow: "var(--border-field)" }}>
                    {time || "\u00a0"}
                </div>
            </footer>
        </main>
    );
}
