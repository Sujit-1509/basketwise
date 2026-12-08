import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuantityInput } from "./pages/GroceryList";
it("lets the field be cleared and retyped without snapping to 1", () => {
  const change = vi.fn();
  render(<QuantityInput label="Quantity" quantity={4} onChange={change} />);
  const input = screen.getByLabelText("Quantity");
  fireEvent.change(input, { target: { value: "" } });
  expect(input).toHaveValue(null);
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "5" } });
  expect(input).toHaveValue(5);
  expect(change).toHaveBeenCalledWith(5);
});
it("restores the saved quantity when left empty or invalid", () => {
  const change = vi.fn();
  render(<QuantityInput label="Quantity" quantity={3} onChange={change} />);
  const input = screen.getByLabelText("Quantity");
  fireEvent.change(input, { target: { value: "0" } });
  fireEvent.blur(input);
  expect(input).toHaveValue(3);
  expect(change).not.toHaveBeenCalled();
});
it("follows quantity changes made by the plus and minus buttons", () => {
  const { rerender } = render(
    <QuantityInput label="Quantity" quantity={1} onChange={() => {}} />,
  );
  rerender(<QuantityInput label="Quantity" quantity={2} onChange={() => {}} />);
  expect(screen.getByLabelText("Quantity")).toHaveValue(2);
});
