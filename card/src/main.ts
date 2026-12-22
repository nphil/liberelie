/** Loading this module registers the two laundry cards and lists them in Home Assistant's card picker. */
import "./card.ts";
import "./ui/editor.ts";
import { CARD_VERSION } from "./version.ts";

interface CustomCardsWindow extends Window {
  customCards?: Array<Record<string, unknown>>;
}
const registry = window as CustomCardsWindow;
registry.customCards ??= [];
for (const card of [
  { type: "liberelie-pair-card", name: "Liberelie laundry", description: "Your Miele washer and dryer together: time left, what is ready, and the controls that work right now.", preview: true },
  { type: "liberelie-card", name: "Liberelie machine", description: "One Miele washer or dryer.", preview: true },
]) if (!registry.customCards.some((c) => c.type === card.type)) registry.customCards.push(card);
console.info(`Liberelie card ${CARD_VERSION}`);
