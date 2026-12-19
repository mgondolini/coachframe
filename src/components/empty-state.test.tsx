import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Users } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { renderWithIntl } from "@/test/render-with-intl";

describe("EmptyState", () => {
  it("mostra titolo, descrizione e azione", () => {
    render(
      <EmptyState
        icon={Users}
        title="Nessun cliente ancora"
        description="Invita il primo cliente per iniziare."
        action={<button type="button">Invita un cliente</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Nessun cliente ancora" })).toBeInTheDocument();
    expect(screen.getByText("Invita il primo cliente per iniziare.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Invita un cliente" })).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("richiama onRetry quando si preme Riprova", async () => {
    const onRetry = vi.fn();
    renderWithIntl(<ErrorState onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Qualcosa non ha funzionato");
    await userEvent.click(screen.getByRole("button", { name: "Riprova" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("non mostra Riprova senza onRetry", () => {
    renderWithIntl(<ErrorState />);
    expect(screen.queryByRole("button", { name: "Riprova" })).not.toBeInTheDocument();
  });
});
