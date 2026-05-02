import type { Meta, StoryObj } from "@storybook/react";

import { OntologyChips } from "@/components/scientific/ontology-chips";

const meta: Meta<typeof OntologyChips> = {
  title: "Scientific/OntologyChips",
  component: OntologyChips,
};
export default meta;

export const Mixed: StoryObj<typeof meta> = {
  args: {
    terms: [
      { ontology: "MeSH", id: "D000544", label: "Alzheimer Disease" },
      { ontology: "Mondo", id: "MONDO_0004975", label: "Alzheimer disease" },
      { ontology: "EFO", id: "EFO_0000249", label: "Alzheimer disease" },
      { ontology: "HPO", id: "HP_0002511", label: "Alzheimer disease type" },
      { ontology: "UBERON", id: "UBERON_0000955", label: "brain" },
    ],
  },
};
