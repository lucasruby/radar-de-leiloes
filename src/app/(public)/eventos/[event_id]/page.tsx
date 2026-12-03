import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { EventDetailClient } from "./event-detail-client";
import { Suspense } from "react";

interface PageProps {
  params: Promise<{ event_id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { event_id } = await params;
  const event = await db.event.findUnique({
    where: { event_id },
    select: { title: true, location_city: true, location_state: true, event_date: true, organizer: true },
  });

  if (!event) {
    return { title: "Evento não encontrado" };
  }

  const dateStr = new Date(event.event_date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return {
    title: `${event.title} | ${event.location_city}/${event.location_state} | ${dateStr} | Radar de Leilões`,
    description: `Leilão: ${event.title} em ${event.location_city}/${event.location_state} no dia ${dateStr}. ${event.organizer ? `Organizado por ${event.organizer}.` : ""} Veja todos os lotes disponíveis.`,
    openGraph: {
      title: `${event.title} | ${event.location_city}/${event.location_state}`,
      description: `Leilão em ${dateStr}${event.organizer ? ` por ${event.organizer}` : ""}`,
      type: "website",
    },
  };
}

export default async function EventDetailPage({ params }: PageProps) {
  const { event_id } = await params;

  const event = await db.event.findUnique({
    where: { event_id },
    include: {
      lots: {
        orderBy: [
          { asset_type: "asc" },
          { minimum_bid: "asc" },
        ],
      },
    },
  });

  if (!event) {
    notFound();
  }

  // Convert Decimal fields to numbers for client component
  const eventForClient = {
    ...event,
    lots: event.lots.map((lot) => ({
      ...lot,
      appraisal_value: Number(lot.appraisal_value),
      minimum_bid: Number(lot.minimum_bid),
      discount_pct: Number(lot.discount_pct),
      attributes: lot.attributes as Record<string, unknown>,
      raw_payload: lot.raw_payload as Record<string, unknown>,
    })),
  };

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando evento...</div>}>
      <EventDetailClient event={eventForClient as any} />
    </Suspense>
  );
}