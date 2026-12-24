import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import MuscleGroupsScreen from "@/components/MuscleGroupsScreen";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";
import { seededGroupId } from "./exerciseFixtures";
import { putRawRecord } from "./rawIndexedDb";

// These screens wait on fake-indexeddb, which is slow when files run together.
configure({ asyncUtilTimeout: 4000 });

export const SECTION = "Unreadable muscle groups";
export const LABEL = "Unreadable muscle group";
export const EXPLANATION =
  "storva can't read this muscle group, so it can't be renamed or chosen. " +
  "Nothing has been deleted.";
export const DELETE = "Delete muscle group that can't be read";
export const UNNAMED_QUESTION =
  "Delete the muscle group that can't be read? This can't be undone.";

export type StoredGroup = Record<string, unknown> & { id: string };

/** The stored record of a seeded group. */
export async function storedGroup(
  db: StorvaDatabase,
  name: string,
): Promise<StoredGroup> {
  const id = await seededGroupId(db, name);
  return { ...(await db.muscleGroups.get(id))! };
}

/** Writes a record past the schemas, unseen by the live reads. */
export function writeGroupUnseen(
  db: StorvaDatabase,
  record: object,
): Promise<void> {
  return putRawRecord(db.name, db.muscleGroups.name, record as never);
}

/** Damages a seeded group outside Dexie and returns it as now stored. */
export async function damageGroup(
  db: StorvaDatabase,
  name: string,
  damage: Record<string, unknown>,
): Promise<StoredGroup> {
  const record = { ...(await storedGroup(db, name)), ...damage };
  await writeGroupUnseen(db, record);
  return record;
}

export const nullNamePeito = (db: StorvaDatabase) =>
  damageGroup(db, "Peito", { name: null });

/** The Brief's first state: bad-date `Peito` and `Costas` named `{}`. */
export async function twoDamaged(db: StorvaDatabase) {
  return {
    costas: await damageGroup(db, "Costas", { name: {} }),
    peito: await damageGroup(db, "Peito", { createdAt: "yesterday" }),
  };
}

/** `/settings/muscle-groups`, once loaded. */
export async function renderGroups(db: StorvaDatabase) {
  const user = userEvent.setup();
  const view = render(withAppShell(createElement(MuscleGroupsScreen), { db }));
  await screen.findByLabelText("New muscle group");
  return { user, ...view };
}

export const sectionHeading = () =>
  screen.getByRole("heading", { level: 2, name: SECTION });
export const addField = () => screen.getByLabelText("New muscle group");
export const sectionItems = () =>
  within(screen.getByRole("region", { name: SECTION })).getAllByRole(
    "listitem",
  );
export const deleteButton = (suffix = "") =>
  screen.findByRole("button", { name: `${DELETE}${suffix}` });
export const lines = (element: Element) =>
  Array.from(
    element.querySelectorAll(":scope > p"),
    (line) => line.textContent,
  );
