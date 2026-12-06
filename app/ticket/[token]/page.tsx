import type { Metadata } from "next";
import TicketClient from "@/components/TicketClient";

export const metadata: Metadata = {
  title: "Order ticket",
  description: "Talk to the Yart team about your Yart+ order.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <TicketClient token={token} />;
}
