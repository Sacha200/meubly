import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import FormSelect from "./FormSelect.vue";

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: FormSelect,
  args: {
    id: "category",
    label: "Catégorie",
    options: [
      { value: "chairs", label: "Chaises" },
      { value: "tables", label: "Tables" },
    ],
  },
});

export const Placeholder = meta.story({});

export const Selected = meta.story({ args: { modelValue: "tables" } });

export const Required = meta.story({
  args: { required: true, "onUpdate:modelValue": fn() },
  play: async ({ args, canvas, userEvent }) => {
    const select = canvas.getByRole("combobox", { name: args.label });
    await expect(select).toBeRequired();
    await userEvent.selectOptions(select, "chairs");
    await expect(args["onUpdate:modelValue"]).toHaveBeenLastCalledWith("chairs");
  },
});
