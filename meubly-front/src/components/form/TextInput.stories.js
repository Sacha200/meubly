import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import TextInput from "./TextInput.vue";

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: TextInput,
  args: { id: "product-name", label: "Nom du produit", placeholder: "Chaise de salle à manger" },
});

export const Empty = meta.story({});

export const Filled = meta.story({ args: { modelValue: "Chaise en chêne" } });

export const RequiredEmail = meta.story({
  args: {
    id: "email",
    label: "Adresse e-mail",
    type: "email",
    placeholder: "vous@example.com",
    required: true,
    "onUpdate:modelValue": fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: args.label });
    await expect(input).toBeRequired();
    await userEvent.type(input, "contact@example.com");
    await expect(args["onUpdate:modelValue"]).toHaveBeenLastCalledWith("contact@example.com");
  },
});
