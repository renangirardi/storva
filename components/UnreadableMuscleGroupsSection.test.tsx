import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { sectionItems } from "@/testing/unreadableMuscleGroupFixtures";
import UnreadableMuscleGroupsSection from "./UnreadableMuscleGroupsSection";

// unreadable-muscle-group-records criterion 3: an item per key, whatever its
// type.
const databases = testDatabaseFactory("storva-unreadable-groups-section-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("criterion 3: the section's items", () => {
  it('keeps 5 and "5" apart as React keys', () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <UnreadableMuscleGroupsSection
        db={databases.open()}
        groups={[
          { key: 5, name: "Same" },
          { key: "5", name: "Same" },
        ]}
        headingId="unreadable-groups"
        onGone={() => {}}
      />,
    );

    expect(sectionItems()).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
  });
});
