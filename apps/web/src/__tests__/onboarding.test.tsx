/**
 * OnboardingClient — Component Tests (Fixed)
 * Tests the 7-step onboarding flow
 */

import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { OnboardingClient } from "../components/onboarding-client";

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    refresh: jest.fn(),
  }),
}));

// Mock api
jest.mock("../lib/api", () => ({
  api: {
    workspace: {
      list: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    },
    profile: {
      update: jest.fn().mockResolvedValue({}),
      addDevice: jest.fn().mockResolvedValue({}),
      addReminder: jest.fn().mockResolvedValue({}),
    },
    evidence: {
      create: jest.fn().mockResolvedValue({}),
    },
  },
}));

describe("OnboardingClient", () => {
  it("renders step 1 with name input", () => {
    render(<OnboardingClient />);
    expect(screen.getByText("Olá.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Seu nome")).toBeInTheDocument();
  });

  it("disables Continuar when name is empty", () => {
    render(<OnboardingClient />);
    const btn = screen.getByText("Continuar");
    expect(btn).toBeDisabled();
  });

  it("enables Continuar when name is entered", () => {
    render(<OnboardingClient />);
    const input = screen.getByPlaceholderText("Seu nome");
    fireEvent.change(input, { target: { value: "Example User" } });
    const btn = screen.getByText("Continuar");
    expect(btn).not.toBeDisabled();
  });

  it("advances to step 2 on name confirm", () => {
    render(<OnboardingClient />);
    fireEvent.change(screen.getByPlaceholderText("Seu nome"), {
      target: { value: "Example User" },
    });
    fireEvent.click(screen.getByText("Continuar"));
    expect(screen.getByText(/Posso te chamar de/)).toBeInTheDocument();
  });

  it("shows name in confirmation step", () => {
    render(<OnboardingClient />);
    fireEvent.change(screen.getByPlaceholderText("Seu nome"), {
      target: { value: "Example User" },
    });
    fireEvent.click(screen.getByText("Continuar"));
    expect(screen.getByText("Example User")).toBeInTheDocument();
  });

  it("goes back to step 1 when 'Mudar nome' clicked", () => {
    render(<OnboardingClient />);
    fireEvent.change(screen.getByPlaceholderText("Seu nome"), {
      target: { value: "Example User" },
    });
    fireEvent.click(screen.getByText("Continuar"));
    fireEvent.click(screen.getByText("Mudar nome"));
    expect(screen.getByPlaceholderText("Seu nome")).toBeInTheDocument();
  });

  it("advances to step 3 (email) on confirm", () => {
    render(<OnboardingClient />);
    fireEvent.change(screen.getByPlaceholderText("Seu nome"), {
      target: { value: "Example User" },
    });
    fireEvent.click(screen.getByText("Continuar"));
    fireEvent.click(screen.getByText("Sim, pode ser"));
    expect(screen.getByText("Qual seu email?")).toBeInTheDocument();
  });

  it("progress bar shows 7 steps", () => {
    const { container } = render(<OnboardingClient />);
    const dots = container.querySelectorAll(".h-1.rounded-full");
    expect(dots.length).toBe(7);
  });
});
