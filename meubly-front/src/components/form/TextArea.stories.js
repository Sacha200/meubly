import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import TextArea from "./TextArea.vue";

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: TextArea,
  args: {
    id: "description",
    label: "Description",
    placeholder: "Décrivez le meuble",
  },
});

export const Empty = meta.story({});

export const Filled = meta.story({
  args: { modelValue: "Table en chêne massif.\nPlateau extensible.", rows: 6 },
});

export const Required = meta.story({
  args: { required: true, "onUpdate:modelValue": fn() },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: args.label });
    await expect(input).toBeRequired();
    await userEvent.type(input, "Chêne massif");
    await expect(args["onUpdate:modelValue"]).toHaveBeenLastCalledWith("Chêne massif");
  },
});
