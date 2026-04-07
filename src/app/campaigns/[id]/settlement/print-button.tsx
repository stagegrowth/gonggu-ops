"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="btn-secondary print:hidden"
    >
      인쇄
    </button>
  );
}
