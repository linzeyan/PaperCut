import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatusBar from "./StatusBar";

describe("StatusBar", () => {
  it("renders instruction text", () => {
    render(<StatusBar instruction="Click to fold" error="" isReplaying={false} />);
    expect(screen.getByText("Click to fold")).toBeInTheDocument();
    expect(document.querySelector(".statusError")).toBeNull();
  });

  it("renders error text when non-empty", () => {
    render(<StatusBar instruction="Do something" error="Bad input" isReplaying={false} />);
    expect(screen.getByText("Bad input")).toBeInTheDocument();
    expect(document.querySelector(".statusError")).toBeTruthy();
  });

  it("shows spinner icon when replaying", () => {
    render(<StatusBar instruction="Replaying" error="" isReplaying={true} />);
    expect(document.querySelector("svg")).toBeTruthy();
    expect(screen.getByText("Replaying")).toBeInTheDocument();
  });

  it("does not show spinner when not replaying", () => {
    render(<StatusBar instruction="Idle" error="" isReplaying={false} />);
    expect(document.querySelector("svg")).toBeNull();
  });
});
