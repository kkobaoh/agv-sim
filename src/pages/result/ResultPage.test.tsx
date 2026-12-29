import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ResultPage } from "./ResultPage";

afterEach(cleanup);

it("実行IDがなければ知らせる", () => {
  render(<ResultPage />);
  expect(screen.getByRole("alert").textContent).toContain("実行IDが指定されていません");
});
