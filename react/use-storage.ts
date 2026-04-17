// useStorage.svelte.ts
import { browser } from '$app/environment';

type StorageType = "localStorage" | "sessionStorage";

export function useStorage<T>(
    key: string,
    initialValue: T,
    storageType: StorageType = "localStorage"
) {
    // 1. Initialize state with a rune
    let storedValue = $state<T>(initialValue);

    // Helper to serialize/deserialize
    const parse = (val: string | null): T => {
        if (val === null) return initialValue;
        try {
            if (typeof initialValue === "string") return val as T;
            if (typeof initialValue === "number") return Number(val) as T;
            if (typeof initialValue === "boolean") return (val === "true") as T;
            return JSON.parse(val);
        } catch {
            return initialValue;
        }
    };

    const serialize = (val: T): string => {
        return typeof val === "string" || typeof val === "number" || typeof val === "boolean" 
            ? String(val) 
            : JSON.stringify(val);
    };

    // 2. Initial sync from storage on mount
    if (browser) {
        const item = window[storageType].getItem(key);
        if (item !== null) {
            storedValue = parse(item);
        }
    }

    // 3. Listen for cross-tab changes
    $effect(() => {
        if (!browser) return;

        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === key && e.storageArea === window[storageType]) {
                storedValue = parse(e.newValue);
            }
        };

        window.addEventListener("storage", handleStorageChange);
        return () => window.removeEventListener("storage", handleStorageChange);
    });

    // 4. Return an object with a getter and a setter (best practice for Runes)
    return {
        get value() {
            return storedValue;
        },
        set value(newValue: T) {
            storedValue = newValue;
            if (browser) {
                const serialized = serialize(newValue);
                window[storageType].setItem(key, serialized);
                
                // Dispatch local event so other instances in the same tab update
                window.dispatchEvent(new StorageEvent("storage", {
                    key,
                    newValue: serialized,
                    storageArea: window[storageType]
                }));
            }
        }
    };
}
