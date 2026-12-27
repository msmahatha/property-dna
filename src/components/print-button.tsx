"use client";
import { Button } from "./ui/button";
export const PrintButton = () => <Button variant="secondary" className="mt-5 print:hidden" onClick={() => window.print()}>Print or save as PDF</Button>;
