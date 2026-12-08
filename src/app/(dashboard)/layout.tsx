"use client";

import React from "react";
import { CommandShell } from "@/components/command-center/CommandShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CommandShell>{children}</CommandShell>;
}
