import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatusBar from "./StatusBar";

const sponsor = { sponsorLabel: "Sponsor", sponsorUrl: "https://linzeyan.github.io/support/" };

describe("StatusBar", () => {
  it("renders instruction text", () => {
    render(<StatusBar instruction="Click to fold" error="" isReplaying={false} {...sponsor} />);
    expect(screen.getByText("Click to fold")).toBeInTheDocument();
    expect(document.querySelector(".statusError")).toBeNull();
  });

  it("renders error text when non-empty", () => {
    render(
      <StatusBar instruction="Do something" error="Bad input" isReplaying={false} {...sponsor} />,
    );
    expect(screen.getByText("Bad input")).toBeInTheDocument();
    expect(document.querySelector(".statusError")).toBeTruthy();
  });

  it("shows spinner icon when replaying", () => {
    render(<StatusBar instruction="Replaying" error="" isReplaying={true} {...sponsor} />);
    expect(document.querySelector("svg")).toBeTruthy();
    expect(screen.getByText("Replaying")).toBeInTheDocument();
  });

  it("does not show spinner when not replaying", () => {
    render(<StatusBar instruction="Idle" error="" isReplaying={false} {...sponsor} />);
    expect(document.querySelector("svg")).toBeNull();
  });

  it("opens the support page in a new tab, so unsaved work stays on screen", () => {
    render(<StatusBar instruction="Idle" error="" isReplaying={false} {...sponsor} />);
    const link = screen.getByRole("link", { name: "Sponsor" });
    expect(link).toHaveAttribute("href", "https://linzeyan.github.io/support/");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
