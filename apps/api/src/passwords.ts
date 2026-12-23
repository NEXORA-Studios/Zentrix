import { randomInt } from "node:crypto";

const CHARACTER_SETS = ["abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "0123456789", "!@#$%^&*()-_=+"] as const;

const ALPHABET = CHARACTER_SETS.join("");

/** 生成满足 Supabase Auth 复杂度策略的一次性临时密码。 */
export function generateTemporaryPassword(length = 32): string {
    const size = Math.max(length, CHARACTER_SETS.length);
    const characters = CHARACTER_SETS.map((set) => set[randomInt(set.length)]!);
    while (characters.length < size) {
        characters.push(ALPHABET[randomInt(ALPHABET.length)]!);
    }
    for (let index = characters.length - 1; index > 0; index -= 1) {
        const swapIndex = randomInt(index + 1);
        [characters[index], characters[swapIndex]] = [characters[swapIndex]!, characters[index]!];
    }
    return characters.join("");
}
