export function applyBufferPaths(
    data: Record<string, unknown>,
    bufferPaths: string[][] | undefined,
    buffers: ArrayBuffer[] | undefined
): Record<string, unknown> {
    if (!bufferPaths || !buffers || bufferPaths.length === 0) {
        return data;
    }

    for (const [i, path] of bufferPaths.entries()) {
        const buffer = buffers[i];
        if (buffer === undefined) break;
        const finalKey = path.at(-1);
        if (finalKey === undefined) continue;

        // Navigate to the parent object
        let current: Record<string, unknown> = data;
        for (const key of path.slice(0, -1)) {
            if (current[key] === undefined || current[key] === null) {
                current[key] = {};
            }
            current = current[key] as Record<string, unknown>;
        }

        // Set the buffer at the final key
        current[finalKey] = buffer;
    }

    return data;
}

/**
 * Extract buffers from message data at specified paths.
 *
 * This is the reverse of applyBufferPaths - used when sending
 * messages from the frontend to the kernel.
 *
 * @param data - The message data object (mutated in place, buffer values set to null)
 * @param bufferPaths - Array of paths where buffers should be extracted from
 * @returns Array of extracted buffers (or undefined for paths that don't exist)
 */
export function extractBuffers(data: Record<string, unknown>, bufferPaths: string[][] | undefined): ArrayBuffer[] {
    if (!bufferPaths || bufferPaths.length === 0) {
        return [];
    }

    const buffers: ArrayBuffer[] = [];

    for (const path of bufferPaths) {
        const finalKey = path.at(-1);
        if (finalKey === undefined) {
            buffers.push(new ArrayBuffer(0));
            continue;
        }

        // Navigate to the parent object
        let current: Record<string, unknown> = data;
        let found = true;

        for (const key of path.slice(0, -1)) {
            if (current[key] === undefined || current[key] === null || typeof current[key] !== "object") {
                found = false;
                break;
            }
            current = current[key] as Record<string, unknown>;
        }

        if (found) {
            const value = current[finalKey];

            if (value instanceof ArrayBuffer) {
                buffers.push(value);
                // Replace with null in the data (per protocol spec)
                current[finalKey] = null;
            } else if (ArrayBuffer.isView(value) && value.buffer instanceof ArrayBuffer) {
                // Handle typed arrays (Uint8Array, etc.) with ArrayBuffer backing
                buffers.push(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
                current[finalKey] = null;
            } else {
                // Path exists but value is not a buffer
                buffers.push(new ArrayBuffer(0));
            }
        } else {
            // Path not found
            buffers.push(new ArrayBuffer(0));
        }
    }

    return buffers;
}

/**
 * Convert an ArrayBuffer or Uint8Array to a base64 string.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = "";
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary);
}

/**
 * Build a media src URL from a widget value that may be a string or binary data.
 *
 * Handles all value types sent by the Jupyter widget protocol:
 * - Binary data (ArrayBuffer/Uint8Array) from from_url() or from_file()
 * - Data URLs, HTTP URLs, or absolute paths (passed through)
 * - Plain base64 strings (wrapped in a data URL)
 * - Falsy values (returns undefined)
 */
export function buildMediaSrc(
    value: string | ArrayBuffer | Uint8Array | null | undefined,
    mediaType: string,
    format: string
): string | undefined {
    if (!value) return undefined;

    if (value instanceof ArrayBuffer || value instanceof Uint8Array) {
        const base64 = arrayBufferToBase64(value);
        return `data:${mediaType}/${format};base64,${base64}`;
    }

    if (typeof value === "string") {
        if (value.startsWith("data:") || value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/")) {
            return value;
        }
        return `data:${mediaType}/${format};base64,${value}`;
    }

    return undefined;
}

/**
 * Find all ArrayBuffer values in an object and return their paths.
 *
 * Useful for automatically detecting buffer paths when sending data.
 *
 * @param data - The data object to scan
 * @param prefix - Current path prefix (for recursion)
 * @returns Array of paths to ArrayBuffer values
 */
export function findBufferPaths(data: Record<string, unknown>, prefix: string[] = []): string[][] {
    const paths: string[][] = [];

    for (const [key, value] of Object.entries(data)) {
        const currentPath = [...prefix, key];

        if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
            paths.push(currentPath);
        } else if (value !== null && typeof value === "object" && !Array.isArray(value)) {
            // Recurse into nested objects
            paths.push(...findBufferPaths(value as Record<string, unknown>, currentPath));
        }
    }

    return paths;
}
